import { ACROSS, FAR, WIDE } from './blobs.js';

// Les bulles qui s'accrochent aux logos des applications. Au départ, aucun logo n'en porte : une bulle qui passe
// touche le contour, s'y étale, puis une basse la décroche. D'autres ne collent jamais, et passent derrière.
export const TACKY = .82;          // part des bulles qui savent coller, et donc se décoller
const BEATS = [1, 4];              // basses avant de se décrocher
const ALONE = [3, 8];              // secondes, sans basse pour la décrocher
const MOST = 14, EACH = 5;         // bulles collées en tout, et par logo
const SPLAT = [.3, .45], PEEL = .16;   // s'étaler : durée et rebond ; se décoller : durée
const FLING = [38, 70];            // élan en se décrochant, puis il se perd
const LAG = { time: .42, bounce: .72, most: 20 };   // retard du goo quand son logo bouge : ressort, et écart au plus en px
const STIR = { reach: 16, drag: .55, most: 420 };   // un logo qui bouge remue les bulles autour : portée, part de sa vitesse, et vitesse au plus

const random = (a, b) => a + Math.random() * (b - a);

export class Cling {
  constructor() {
    this.stuck = [];
    this.before = new Map();     // où était chaque logo à l'image d'avant
  }

  // Distance d'un point au contour d'un logo, en px : [distance, vers où elle grandit].
  away({ outline, size, x: cx, y: cy }, x, y) {
    const read = (px, py) => {
      const u = (px - cx) / size / ACROSS + .5, v = (py - cy) / size / ACROSS + .5;
      const inside = n => Math.min(.985, Math.max(.015, n)), hu = inside(u), hv = inside(v);
      const at = (a, b) => outline[Math.min(WIDE - 1, b) * WIDE + Math.min(WIDE - 1, a)];
      const s = hu * WIDE - .5, t = hv * WIDE - .5, i = Math.floor(s), j = Math.floor(t), p = s - i, q = t - j;
      const d = (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q;
      return (d / 255 * FAR + Math.hypot(u - hu, v - hv) * ACROSS) * size;
    };
    const d = read(x, y), step = 1.5, gx = read(x + step, y) - read(x - step, y), gy = read(x, y + step) - read(x, y - step), long = Math.hypot(gx, gy);
    return [d, long > .05 ? [gx / long, gy / long] : null];
  }

  // `logos` et les bulles sont en px depuis le centre de l'île. 
  step(dt, lava, logos) {
    const { zoom, w, h } = lava, place = b => [(b.x - w / 2) * zoom, (b.y - h / 2) * zoom];
    this.stir(dt, lava, logos);
    if (logos.length) for (const b of [...lava.blobs]) {
      if (!b.tacky || b.eater || b.leaving || b.size < .8 || (lava.splash && b.where !== 'fly' && b.where !== 'fall')) continue;
      if (this.stuck.length >= MOST || lava.blobs.some(o => o.eater === b)) continue;
      const [x, y] = place(b), r = lava.radius(b) * zoom;
      if (r < 6) continue;
      let near = Infinity, touched = null;
      for (const logo of logos) {
        const [d, normal] = this.away(logo, x, y);
        if (d < near) { near = d; touched = { logo, d, normal }; }
      }
      // Elle doit arriver du dehors : une bulle déjà derrière un logo continue son chemin.
      if (near > r + 2) { b.outside = true; continue; }
      if (!b.outside || near > r * .95 || !touched.normal) continue;
      b.outside = false;
      const { logo, d, normal } = touched;
      if (this.stuck.filter(one => one.key === logo.key).length >= EACH) continue;
      lava.blobs.splice(lava.blobs.indexOf(b), 1);
      this.stuck.push({
        b, r, normal, key: logo.key, on: 0, speed: 0, at: null, lag: [0, 0], pull: [0, 0], going: false, wait: 0,
        spot: [(x - normal[0] * d - logo.x) / logo.size, (y - normal[1] * d - logo.y) / logo.size], from: d,
        beats: Math.round(random(BEATS[0] - .5, BEATS[1] + .5)), time: random(...ALONE),
      });
      lava.kick(b, ...normal, 3);
    }
    for (const one of [...this.stuck]) {
      const { b, normal, spot } = one, logo = logos.find(logo => logo.key === one.key);
      if (logo) one.logo = logo;
      else one.going = true;                       // l'application n'est plus là
      if (!lava.listening && (one.time -= dt) < 0) one.going = true;
      if (one.going) one.wait -= dt;
      const leaving = one.going && one.wait <= 0, [time, bounce] = leaving ? [PEEL * 2, 0] : SPLAT;
      const f = 2 * Math.PI / time;
      for (let k = 0; k < 2; k++) {
        one.speed += (f * f * ((leaving ? 0 : 1) - one.on) - 2 * (1 - bounce) * f * one.speed) * dt / 2;
        one.on = Math.max(0, one.on + one.speed * dt / 2);
      }
      // La bulle s'enfonce dans le contour à mesure qu'elle s'étale.
      const { x, y, size } = one.logo, out = one.from + (-one.r * .25 - one.from) * Math.min(1, one.on);
      const at = [x + spot[0] * size, y + spot[1] * size];
      this.trail(one, at, dt);
      one.at = at;
      b.x = (at[0] + normal[0] * out + one.lag[0]) / zoom + w / 2;
      b.y = (at[1] + normal[1] * out + one.lag[1]) / zoom + h / 2;
      if (leaving && one.on < .12) this.free(one, lava);
    }
  }

  // Le logo est parti sans lui : le goo reste en arrière, puis revient en rebondissant.
  trail(one, at, dt) {
    const { lag, pull } = one, f = 2 * Math.PI / LAG.time;
    for (const i of [0, 1]) {
      lag[i] -= one.at ? at[i] - one.at[i] : 0;
      for (let k = 0; k < 2; k++) {
        pull[i] -= (f * f * lag[i] + 2 * (1 - LAG.bounce) * f * pull[i]) * dt / 2;
        lag[i] += pull[i] * dt / 2;
      }
    }
    const long = Math.hypot(...lag);
    if (long > LAG.most) for (const i of [0, 1]) lag[i] *= LAG.most / long;
  }

  // Un logo qui grossit ou tremble entraîne les bulles libres autour de lui.
  stir(dt, lava, logos) {
    const { zoom, w, h } = lava;
    for (const { key, x, y, size } of logos) {
      const old = this.before.get(key);
      this.before.set(key, { x, y, size });
      if (!old || !dt || Math.abs(x - old.x) + Math.abs(y - old.y) + Math.abs(size - old.size) < .05) continue;
      for (const b of lava.blobs) {
        const dx = (b.x - w / 2) * zoom - x, dy = (b.y - h / 2) * zoom - y, away = Math.hypot(dx, dy) || 1;
        const near = Math.min(1, 1 - (away - size / 2 - b.r * zoom) / STIR.reach);
        if (near <= 0) continue;
        // Vitesse du logo à cet endroit : son déplacement, plus son bord qui avance quand il grossit.
        const grown = (size - old.size) / 2 / away, v = [(x - old.x + dx * grown) / dt, (y - old.y + dy * grown) / dt];
        const speed = Math.hypot(...v), part = near * STIR.drag * Math.min(1, STIR.most / (speed || 1)) * dt / zoom;
        b.x += v[0] * part;
        b.y += v[1] * part;
        lava.kick(b, v[0], v[1], Math.min(STIR.most, speed) * near * dt * .035);
      }
    }
    if (this.before.size > logos.length) for (const key of this.before.keys()) if (!logos.some(logo => logo.key === key)) this.before.delete(key);
  }

  free(one, lava) {
    const { b, normal } = one, force = random(...FLING), side = random(-.5, .5);
    this.stuck.splice(this.stuck.indexOf(one), 1);
    b.fling = [(normal[0] - normal[1] * side) * force + one.pull[0] * .3, (normal[1] + normal[0] * side) * force + one.pull[1] * .3];
    if (lava.splash) Object.assign(b, { where: 'fall', since: 0, tie: null, vx: b.fling[0], vy: 0 });
    lava.kick(b, ...normal, 6);
    lava.blobs.push(b);
  }

  // Une basse : celles dont c'est le tour se décrochent, pas toutes au même instant.
  hit() {
    for (const one of this.stuck) this.loosen(one);
  }

  // Une application secouée par la souris : pour ses bulles, autant qu'une basse.
  shake(key) {
    for (const one of this.stuck) if (one.key === key) this.loosen(one);
  }

  loosen(one) {
    if (one.going) return;
    if (one.on > .5 && --one.beats <= 0) Object.assign(one, { going: true, wait: random(0, .07) });
    else one.speed -= 4;                           // elle tressaille, mais tient
  }

  // Tout redevient des bulles, sans élan : l'onglet se ferme.
  drop(lava) {
    for (const { b } of this.stuck) lava.blobs.push(b);
    this.stuck = [];
  }
}
