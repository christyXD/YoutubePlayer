import { Blobs, HOLES } from './blobs.js';
import { Ball, RING, Roam } from './ball.js';
import { Pool } from './pool.js';
import { paletteOf } from './ambience.js';
import { Goo, UNIT } from './goo.js';
import { Cling, TACKY } from './cling.js';
import { pick, secondOf, styleOf } from './tints.js';
import { HEATS } from './heat.js';
import { live, settings, smooth, calm } from './settings.js';

// Le mouvement des bulles, en pixels de l'île. Le dessin est dans blobs.js.
const random = (a, b) => a + Math.random() * (b - a);

// Force des déformations à 2, 3, 4 et 5 bosses. Peu de la première : elle donne des ovales.
const BUMPS = [.045, .09, .05, .02];

// Deux ondes de rythmes différents par valeur : la forme change sans jamais se répéter.
const breathe = () => BUMPS.flatMap(force => [0, 1].map(() => ({
  force: force * random(.7, 1.3), slow: random(.35, .7), fast: random(.9, 1.6), from: random(0, 9), to: random(0, 9),
})));

const VEILED = 185;        // luminosité maximale d'une bulle blanche dans le lecteur ouvert
const DRIFT = .13;         // promenade des couleurs d'une bulle sur la pochette, en part de celle-ci
const BLACK = [0, 0, 0], ROUND = Array(8).fill(0);
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const RISE = [2.6, 4.6];   // montée moyenne d'une bulle, en pixels par seconde à vitesse 1
// Caractère d'une bulle : aucune ne va à la même vitesse que sa voisine, ni tout droit.
const temper = () => ({
  pace: Math.exp(random(-.6, .55)),              // la plus lente va trois fois moins vite que la plus rapide
  surge: random(.2, .55), often: random(.25, .7),    // elle accélère et ralentit
  sway: random(.6, 2.6), swing: random(.14, .42), veer: random(-.7, .7),   // elle se balance et dérive
  bow: random(-1, 1),                                // courbe d'une goutte
});
const LULL = [.45, 1];            // secondes entre deux gouttes du tas quand aucun son ne les lance
const STOP = .14, START = .3;   // pendant un silence du morceau : secondes pour se figer, puis pour repartir
const WIDEST = 2.4;        // l'image ne grandit pas au-delà avec la matière reprise
const JOIN = .16;           // secondes pour qu'une bulle reprise par la boule en montre l'image
const AT_ONCE = 2;         // trous ouverts en même temps, pas plus : l'image doit rester lisible
const HEAL = .5;          // et pour refermer un trou
const TEAR = .75;          // secondes au moins entre deux arrachements de la grosse bulle
const VISIT = [14, 22];    // secondes que passe la cover entière dans l'île
const CROSSING = 8;        // au tempo : temps qu'il faut pour traverser l'île
const SMOOTH = .7;          // secondes pour changer d'allure : une frappe gonfle les bulles, sans faire sauter leur montée

// Fusion, façon agar.io : deux bulles s'attirent mollement, un col se forme entre elles, puis la plus grosse
// se penche et avale l'autre. Sa durée est dans settings.lava.swallow.
const CLOSE = 11;          // distance à laquelle elles commencent à s'attirer
const LURE = 2.4;          // et à quelle vitesse, au plus près
const TOUCH = .35;         // l'engloutissement commence quand le col se forme, en part du rayon de la petite
const LEAN = 10;           // force avec laquelle les deux se penchent l'une vers l'autre
const SNAP = { lure: 7, touch: -.2, time: .42 };   // fusion vive : les mêmes, et sa durée en secondes
const HURRY = 1.7;         // sur un morceau rapide, l'engloutissement accélère au plus d'autant

// Lampe à lave : rien n'entre ni ne sort. Les durées sont en temps de lave, qui suit la vitesse ou le tempo.
const MASS = 45;           // matière d'une bulle moyenne : son rayon au carré
const BIGGEST = 11.5;      // rayon qu'une bulle ne dépasse jamais
const HEAVY = 8.6;         // au-delà, elle peut se diviser en repartant
const DWELL = [.6, 7];     // pause contre un bord, le temps de chauffer ou de refroidir
const APART = 9;           // après une division, temps avant de pouvoir fusionner à nouveau
const INERTIA = 1.3;       // temps pour prendre sa vitesse
const SUNK = .55;          // posée contre un bord, part du rayon qui reste entre lui et son centre

// Boules lancées par le tas (pool.js) à chaque basse, en vraies secondes. La matière est visqueuse : ce qui
// se détache reste relié par un fil, qui s'étire, s'affine et casse.
const DROPS = 8;                        // à la fois
const DROP = [5.6, 8.8];                // rayon : celui des bulles
const FLIGHT = h => .13 + h * .0008;    // du tas au bord d'en face
const FALL = h => .17 + h * .0012;      // du plafond au sol
const STICK = [.03, .1];                // collée avant de couler
const PEEL = .13;                       // temps pour se décoller avant de tomber pour de bon
const SIDE = .25;                       // part de la largeur d'où une boule peut viser le côté
const BOUNCE = 2;                       // rebond des boules : 1 discret, 2 bien élastique
const REACH = 2.5;                      // longueur du fil quand il casse, en rayons de la boule
const THREAD = [[.03, .62], [.3, .42], [.55, .36], [.8, .5]];   // le fil : place entre l'attache et la boule, et épaisseur

// Le nom (goo.js) : avant l'heure, des bulles voisines se rapprochent doucement en un seul groupe. Le 808 les tasse un peu,
// et chaque lettre sort là où est sa bulle. Les autres continuent de naître et de monter.
const COMERS = 4;                       // avant l'heure, bulles de plus par seconde
const BACK = .8;                        // le mot formé, celles qu'il a prises sont remplacées une à une
const PLENTY = 1.5, MOST = 26;          // bulles à réunir par lettre, et au plus
const FIT = 3, SIZES = [15, 34];      // hauteur d'une lettre, par rapport au rayon de sa bulle ; la plus petite et la plus grande
const PATIENCE = 7;                     // secondes d'attente avant de se contenter d'un groupe moins bien formé
const SPACE = [1.24, 1.6];              // d'une lettre à la suivante, en hauteurs ; et d'un mot à l'autre
const LOOSE = 1.14;                     // le groupe est un peu plus large que le mot : c'est ce que le 808 resserre
const GLIDE = [26, 17];                 // vitesse des bulles qui se regroupent, au plus : de côté, et en hauteur
const GATHER = 4.5;                     // elles commencent tant de secondes avant l'heure
const SLIM = .34;                       // serrées, elles maigrissent pour ne pas se coller : rayon au plus, en hauteurs de lettre
const SUNKEN = .32;                     // il se forme en bas, à peine entré dans l'île : le reste du temps, il monte
const PLACED = 6;                       // une bulle est arrivée à cette distance de sa place
const LEVELS = .7;                      // jamais en ligne : écart de hauteur d'une bulle avec le milieu du groupe, au plus, en hauteurs de lettre
const JOINS = [0, 1.6], HASTE = [.8, 1.6];     // chacune rejoint le groupe à son moment, en secondes, et à sa vitesse
const ASIDE = 60;                       // les autres bulles contournent les lettres
const BEHIND = .85;                     // taille des bulles qui passent derrière le nom
// Puis les bulles l'avalent, comme elles s'avalent entre elles.
const PREY = 70, AGAIN = 40;            // jusqu'où une bulle va chercher une lettre ; ce que coûte d'en prendre une deuxième
const CHASE = 62, NEAR = 1.5;           // sa vitesse, au plus ; distance où le col se forme
const BITE = .42, STUFFED = 9.6;        // durée, en part de settings.lava.swallow ; rayon qu'elle ne dépasse pas
const TURNS = [.08, .3];                // d'une bulle qui attaque à la suivante : on voit chaque bouchée
const LOW = .4;                         // hauteur du tas, tant que le nom est là

export class Lava {
  constructor(canvas) {
    this.canvas = canvas;
    this.screen = new Blobs(canvas);
    this.time = 0;
    this.clock = 0;        // secondes, arrêtées avec les bulles
    this.still = false;    // les bulles se figent, puis repartent en douceur
    this.going = 1;        // 0 figées, 1 en mouvement
    this.beat = 0;         // force des basses, de 0 à 1 et plus
    this.rate = null;      // allure du moment, qui suit celle voulue en douceur
    this.pace = null;      // temps par seconde du morceau, ou rien : vitesse des réglages
    this.lamp = false;     // la lave redescend au lieu de sortir par le haut
    this.splash = false;   // à la place des bulles, un tas au sol qui lance des gouttes à chaque basse
    this.pool = new Pool();
    this.goo = new Goo();  // le nom du morceau, creusé dans les bulles
    this.text = null;      // { name, area, playing } : ce qu'il faut écrire, ou rien
    this.shrunk = 1;       // taille des bulles : un peu plus petites derrière le mot
    this.team = [];        // bulles qui se regroupent pour l'écrire
    this.extra = 0;        // bulles de plus, le temps de réunir de quoi l'écrire
    this.plenty = 1;       // nombre de bulles, par rapport à celui des réglages
    this.empty = false;    // la cover en boule, sans autre bulle qu'elle : stage.js
    this.magnet = null;    // point [x, y] de l'île qui attire les bulles, ou rien
    this.patch = null;     // pochette floutée, et présence sur les bulles des couleurs prises dessus, de 0 à 1
    this.own = 0;
    this.palette = null;   // ou les couleurs de l'ambiance, voir ambience.js
    this.heat = null;      // ou un coloris thermique, voir heat.js
    this.logos = [];       // icônes auxquelles des bulles peuvent coller, en px depuis le centre de l'île
    this.cling = new Cling();
    this.lull = 0;         // secondes avant la prochaine goutte, sans musique ou en pause
    this.listening = false;   // un morceau joue : ce sont ses basses qui les décrochent
    this.photo = null;     // miniature à changer en boule, donnée par music.js ; en px depuis le coin de l'île
    this.ball = null;
    this.matter = null;    // l'image dont les bulles sont faites, voir blobs.js
    this.guests = 0;       // la cover entière passe parfois en grosse bulle : secondes entre deux, ou 0
    this.guest = null;     // elle, pendant qu'elle passe ; `wait` : secondes avant la prochaine
    this.wait = random(3, 7);
    this.holes = [];       // les trous que ses morceaux y ont laissés, et son contour
    this.edge = null;
    this.host = null;      // la grosse bulle, à l'image d'avant : centre et demi-axes sur la toile
    this.roam = null;      // sa vie dans le cadre de la grosse bulle, voir ball.js
    this.blobs = [];
    this.resize(126, 36);
  }

  // `zoom` : grossit les bulles. `room` : taille de la toile, plus grande que l'île si elle va changer
  // de taille ; elle est centrée dessus.
  resize(width, height, zoom = 1, room = [width, height]) {
    this.room = room;
    this.scale = this.density ?? Math.max(2, devicePixelRatio);
    const [w, h] = room.map(n => Math.round(n * this.scale));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      Object.assign(this.canvas, { width: w, height: h });
      Object.assign(this.canvas.style, { width: `${room[0]}px`, height: `${room[1]}px` });
    }
    const W = width / zoom, H = height / zoom;
    if (W === this.w && H === this.h && zoom === this.zoom) return;
    const { w: oldW = W, h: oldH = H, zoom: old = zoom } = this, change = old / zoom;
    this.release(this.goo.release());         // l'île change de taille : les lettres redeviennent des bulles
    Object.assign(this, { w: W, h: H, zoom });
    // Les bulles déjà là ne bougent pas à l'écran, puis prennent leur nouvelle taille en douceur.
    for (const b of this.blobs) {
      b.x = (b.x - oldW / 2) * change + W / 2;
      b.y = (b.y - oldH / 2) * change + H / 2;
      b.size *= change;
      if (b.gap) b.gap = b.gap.map(n => n * change);
      if (b.x < 8 || b.x > W - 8 || b.y < 4 || b.y > H + 16) b.leaving = true;
    }
    while (this.lacking()) this.blobs.push({ ...this.spawn(true), size: 0 });
    // Nouvelle taille, nouveaux voyages : sinon toutes repartiraient ensemble, du même endroit.
    for (const b of this.blobs) {
      b.way = Math.random() < .5 ? -1 : 1;
      b.wait = random(0, 3);
      this.aim(b);
    }
  }

  // Le morceau de la miniature dont une bulle est faite ; il l'accompagne et glisse lentement.
  piece(b) {
    if (!this.matter) return null;
    b.cut ??= [this.splash ? b.x / this.w : random(.15, .85), random(.2, .8)];
    const t = this.clock;
    // Un bout arraché à l'image la garde telle quelle ; il tourne lentement sur lui-même.
    if (b.torn) return [...b.cut, b.scrap * (t - b.born), b.torn, b.join ?? 0];
    return [b.cut[0] + .05 * Math.sin(t * .31 + b.phase), b.cut[1] + .05 * Math.cos(t * .27 + b.phase * 2), 0, 0, b.join ?? 0];
  }

  // La miniature, une boule parmi les autres : voir ball.js. `shapes` : les bulles, déjà dans le repère de la toile.
  slab(dt, width, height, shapes) {
    const { room } = this, photo = this.photo ? this.stroll(dt, width, height) : this.visit(dt, width, height);
    if (this.photo) this.guest = null;
    if (!photo) { this.ball = this.roam = this.host = this.edge = this.hosted = this.view = null; this.holes = []; for (const b of this.blobs) if (b.taken) b.taken = b.join = 0; return null; }
    this.ball ??= new Ball();
    const rest = { ...photo, x: photo.x + (room[0] - width) / 2, y: photo.y + (room[1] - height) / 2, whole: calm ? 0 : photo.whole };
    const shape = this.ball.step(calm ? 0 : dt, rest, shapes.filter(({ b }) => !b.torn || this.clock - b.born > 1));
    this.edge = shape.ring;
    const view = this.roam ? this.widen(dt, rest, shape, shapes, width, height) : { width: rest.width, height: rest.height, shift: [0, 0] };
    this.host = this.roam && { ...rest, ...view, x: shape.x, y: shape.y };
    if (this.roam) this.mend(dt, shapes); else this.holes = [];
    return { ...photo, ...shape, ...view, holes: this.holes.map(({ cut, wide, open }) => [...cut, wide * smooth(0, 1, open)]) };
  }

  // Un pas de sa vie. Contre un bord, elle s'écrase.
  live(dt) {
    const wall = this.roam.step(dt);
    if (wall === null || !this.ball) return;
    this.ball.poke(wall, .9, -120);
    for (const side of [-1, 1]) this.ball.poke(wall + side * random(1.1, 2), .5, 80);
  }

  // Un coup du son l'a lancée : des bouts d'elle se détachent, surtout à l'arrière. Chacun emporte ce qu'il montre, et laisse un
  // trou à cet endroit : rien de l'image n'est jamais là deux fois. Un fil de matière s'étire derrière lui, puis lâche.
  shed(way, power) {
    const { host: { x, y, a, b, width, height, shift }, edge, holes, zoom, room } = this, small = Math.min(a, b);
    if (!edge) return;
    const put = (dx, dy, more) => this.blobs.push({ ...this.spawn(false), size: 1, born: this.clock, ...more,
      x: (x + dx - room[0] / 2) / zoom + this.w / 2, y: (y + dy - room[1] / 2) / zoom + this.h / 2 });
    for (let n = 1 + Math.round(random(0, 1.1) * power), tries = 14; n && tries--;) {
      if (this.blobs.length > this.count() * 1.6 + 8 || holes.length >= AT_ONCE) return;
      const angle = way + Math.PI + random(-1, 1) * random(.6, 3), cos = Math.cos(angle), sin = Math.sin(angle), wide = small * random(.18, .3);
      // La place du bord, et l'endroit de l'image qui s'y trouve : le même calcul que dans blobs.js.
      const i = ((Math.round(angle / 2 / Math.PI * RING) % RING) + RING) % RING, far = edge[2 * i], from = Math.max(far * .7, far - wide * random(.05, .3)), part = from / far;
      const seen = part * (far + (edge[2 * i + 1] - far) * smooth(.35, 1, part)), cut = [.5 + (cos * seen - shift[0]) / width / 2, .5 + (sin * seen - shift[1]) / height / 2];
      if (holes.some(({ cut: [u, v], wide: other }) => Math.hypot((u - cut[0]) * 2 * width, (v - cut[1]) * 2 * height) < (other + wide) * .92)) continue;
      const fast = random(1.7, 3.6) * small / zoom * (.5 + .5 * power), fling = [cos * fast + random(-14, 14), sin * fast + random(-14, 14)], r = wide / zoom;
      const fall = this.splash ? fling[0] * .5 : 0;
      put(cos * from, sin * from, { r, fling, vx: fall, cut, scrap: random(-.3, .3), torn: wide });
      holes.push({ b: this.blobs.at(-1), cut, wide, open: 1 });
      if (this.matter.sliced > .5) for (const [thin, slow] of [[.4, .55], [.3, .25]]) {
        put(cos * from * .9, sin * from * .9, { r: r * thin, fling: fling.map(n => n * slow), vx: fall, cut, brief: random(.2, .45) });
      }
      n--;
    }
  }

  // L'image grandit avec la matière reprise, sans se déformer : elle couvre la boule et tout ce qui s'y est collé.
  widen(dt, rest, { x, y }, shapes, width, height) {
    const { room } = this, sides = [[x, room[0], width, rest.a, rest.width], [y, room[1], height, rest.b, rest.height]].map(([at, all, seen, half, size], axis) => {
      let low = -half, high = half;
      for (const { b, r, ...one } of shapes) {
        if (!(b.join > 0)) continue;
        const from = one[axis ? 'y' : 'x'] - at;
        low = Math.min(low, from - r * 1.5);
        high = Math.max(high, from + r * 1.5);
      }
      // Ce qui sort de l'île ne compte pas. La marge est celle où l'image commence à fondre.
      const pad = 26 * Math.min(1, rest.b / 86);
      return [Math.max(low, (all - seen) / 2 - at) - pad, Math.min(high, (all + seen) / 2 - at) + pad, size];
    });
    const goal = Math.min(WIDEST, Math.max(1, ...sides.map(([low, high, size]) => (high - low) / 2 / size)));
    const view = this.view ??= { grow: 1, shift: [0, 0] }, ease = rate => 1 - Math.exp(-dt * rate);
    view.grow += (goal - view.grow) * ease(goal > view.grow ? 10 : 1.2);
    sides.forEach(([low, high, size], i) => {
      const spare = size * view.grow, least = high - spare, most = low + spare;
      const to = least > most ? (least + most) / 2 : Math.min(most, Math.max(least, 0));
      view.shift[i] += (to - view.shift[i]) * ease(8);
    });
    return { width: rest.width * view.grow, height: rest.height * view.grow, shift: [...view.shift] };
  }

  // Un trou reste ouvert tant que son morceau existe, ou qu'une bulle ne l'a pas bouché. Une bulle qui touche la boule est
  // reprise : elle devient la suite de l'image, glisse jusqu'au trou le plus proche et le comble.
  mend(dt, shapes) {
    const { host: { x, y, a, b, width, height, shift }, edge, holes, zoom } = this, was = this.hosted ?? [x, y];
    const spot = ({ cut }) => [x + shift[0] + (cut[0] - .5) * 2 * width, y + shift[1] + (cut[1] - .5) * 2 * height];
    const bond = 20 * Math.min(1, b / 86);      // distance à laquelle deux matières se soudent à l'œil
    this.hosted = [x, y];
    for (const { b: one, x: px, y: py, r } of shapes) {
      const age = this.clock - (one.born ?? -9);
      if (one.brief && age > one.brief) one.leaving = true;      // le fil lâche
      if (one.leaving) continue;
      const dx = px - x, dy = py - y, far = Math.hypot(dx, dy), i = ((Math.round(Math.atan2(dy, dx) / 2 / Math.PI * RING) % RING) + RING) % RING;
      // Elle touche la boule, ou une autre qui la touche : de proche en proche, tout ce qui est collé devient l'image.
      // La matière visible déborde du rayon, d'où ces distances larges.
      one.near = far - edge[2 * i] < r * 1.7 + bond * 1.3 || shapes.some(o => o.b !== one && o.b.near && Math.hypot(o.x - px, o.y - py) < (o.r + r) * 1.5 + bond);
      if (one.brief && one.near) one.join = Math.min(1, (one.join ?? 0) + dt / JOIN);
      if (one.brief || (one.torn && age < 1.3) || one.where === 'wait' || one.where === 'sink') continue;
      if (!one.taken && one.near && r > 2) {
        one.taken = true;
        const own = holes.find(hole => hole.b === one), free = holes.filter(hole => !hole.by);
        const near = own ?? free.sort((h, k) => Math.hypot(spot(h)[0] - px, spot(h)[1] - py) - Math.hypot(spot(k)[0] - px, spot(k)[1] - py))[0];
        if (near) near.by = one;
      }
      if (!one.taken) continue;
      one.join = Math.min(1, (one.join ?? 0) + dt / JOIN);
      // Elle suit la boule, et s'y enfonce.
      const hole = holes.find(({ by }) => by === one), [tx, ty] = hole ? spot(hole) : [x + dx * .3, y + dy * .3], k = 1 - Math.exp(-dt * (hole ? 1.9 : 1.1));
      one.x += (x - was[0] + (tx - px) * k) / zoom;
      one.y += (y - was[1] + (ty - py) * k) / zoom;
      if (hole && Math.hypot(tx - px, ty - py) < hole.wide * .7) hole.shut = true;
      if (!hole && (dx / a) ** 2 + (dy / b) ** 2 < .4) one.leaving = true;
    }
    this.holes = holes.filter(hole => {
      const { b: bit, by } = hole, gone = one => one.leaving || !this.blobs.includes(one);
      if (by && by !== bit && gone(by)) hole.by = null;
      // Le bout s'est éloigné : la matière revient aussitôt, la cover ne reste pas trouée.
      if (this.clock - bit.born > .45) hole.shut = true;
      if (hole.shut || gone(bit)) hole.open -= dt / HEAL;
      // L'image est revenue à sa place : le morceau encore dehors n'est plus que de la matière.
      if (hole.shut && bit !== by && bit.torn) bit.torn = Math.max(.01, bit.torn * Math.exp(-dt / .3));
      return hole.open > 0;
    });
  }

  // La vidéo du grand lecteur part de sa place, puis le son la pousse dans tout le cadre.
  stroll(dt, width, height) {
    const { photo } = this, free = photo.whole ** 3;
    if (!photo.roam || calm) { this.roam = null; return photo; }
    // Elle peut toucher les bords, et même s'y écraser un peu.
    const place = (n, size, half) => { const edge = half * .9; return size > edge * 2 ? edge + n * (size - 2 * edge) : size / 2; };
    this.roam ??= new Roam(photo.from ?? [.5, .06]);
    this.live(dt);
    const { a, b } = photo, [u, v] = this.roam.at;
    return { ...photo, x: photo.x + (place(u, width, a) - photo.x) * free, y: photo.y + (place(v, height, b) - photo.y) * free };
  }

  // La cover entière, en grosse bulle : elle entre par le bas, se laisse pousser par les coups du son, puis sort par le haut.
  visit(dt, width, height) {
    const { matter, goo } = this;
    if (!matter || calm) return this.guest = null;
    if (!this.guest) {
      // Jamais pendant que les bulles écrivent le nom.
      if (!this.guests || goo.state !== 'off' || goo.near() || (this.wait -= dt) > 0) return null;
      this.wait = this.guests * random(.6, 1.4);
      this.guest = { at: 0, size: random(.88, 1.08), long: random(...VISIT) };
      this.ball = null;
      this.roam = new Roam([random(.1, .9), random(.3, .9)]);
    }
    const one = this.guest, W = this.w * this.zoom, H = this.h * this.zoom, shape = matter.picture.width / matter.picture.height;
    // Réglage coupé, ou nom à écrire : elle finit de monter plus vite.
    if ((one.at += dt / one.long * (this.guests && !goo.near() ? 1 : 3)) > 1) return this.guest = null;
    this.live(dt);
    const b = Math.min(.43 * H, 18 + .19 * H, .3 * W / shape) * one.size, a = b * shape, out = b * 1.35 + 6;
    const [u, v] = this.roam.at, x = a * 1.02 + u * (W - 2.04 * a), low = Math.min(b * .95, H / 2), inside = low + v * (H - 2 * low);
    const y = inside + (H + out - inside) * (1 - smooth(0, .16, one.at)) - (inside + out) * smooth(.84, 1, one.at);
    return { x: x + (width - W) / 2, y: y + (height - H) / 2, a, b, n: 2.1, whole: 1, width: a * 1.22, height: b * 1.22, fit: Math.min(1, b / 86), veil: 1 };
  }

  // L'image dont les bulles sont faites : son fondu quand elle change, et l'étendue où elle s'étale.
  image(dt) {
    const { matter } = this;
    if (!matter) return this.shot = null;
    if (this.host) this.real = [this.host.width, this.host.height];
    if (this.shot?.picture !== matter.picture) this.shot = { picture: matter.picture, fresh: this.shot && !calm ? 0 : 1 };
    this.shot.fresh = Math.min(1, this.shot.fresh + dt / .35);
    const high = Math.min(88, 14 + .45 * this.h * this.zoom);
    return { ...matter, real: this.real, fresh: this.shot.fresh, sheet: [high * matter.picture.width / matter.picture.height, high] };
  }

  present() { return this.blobs.filter(b => !b.leaving).length; }

  // Dans la lampe, on compte la matière et non les bulles : elles fusionnent et se divisent sans cesse.
  mass() { return this.blobs.reduce((sum, b) => sum + (b.leaving ? 0 : b.r * b.r), 0); }
  lacking() { return this.splash ? false : this.lamp ? this.mass() + 20 < this.count() * MASS : this.present() < this.count(); }

  // Dans une île plus grande, il faut plus de bulles pour garder le même aspect.
  count() { return this.empty ? 0 : Math.round(settings.lava.count * this.plenty * Math.sqrt(this.w * this.h / (126 * 36)) + this.extra); }

  // `tints` : voir tints.js. `texture` : 'grain', une seule couleur au cœur et la deuxième au bord ;
  // 'cover', la même chose, mais chaque bulle a ses deux couleurs, prises sur l'image floue ;
  // 'image', les teintes de 'cover' pour les lettres et les logos, et la matière de l'image pour le reste, voir `matter` ;
  // 'ambience', de même, mais dans la palette de l'ambiance ; 'smooth', un aplat ; ou un coloris thermique de heat.js.
  color(dt, texture, tints) {
    const style = styleOf(texture, tints), shaded = style === 'grain', [main] = tints.tones;
    const target = shaded ? Array(4).fill(main) : tints.stops;
    const k = calm ? 1 : 1 - Math.exp(-dt / .2);
    // Sans deuxième couleur, une voisine de la première, plus foncée.
    const rim = shaded ? tints.tones[1] ?? secondOf(tints).map(n => n * .5) : null;
    this.rim = rim && rim.map((n, c) => (this.rim ? this.rim[c] + (n - this.rim[c]) * k : n));
    // Un coloris thermique choisi comme couleur garde ici sa carte de chaleur.
    const thermal = texture in HEATS ? texture : ['smooth', 'grain', 'cover'].includes(texture) && tints.rainbow in HEATS ? tints.rainbow : null, heated = HEATS[thermal] ?? null;
    const seen = ['cover', 'image', 'ambience'].includes(style) || heated;
    // Derrière le texte blanc du lecteur ouvert, une bulle blanche est adoucie.
    if (heated) {                    // d'une pochette à l'autre, ses couleurs fondent
      const { ramp } = (live.heats ?? HEATS)[thermal], part = this.heat?.name === thermal && !calm ? 1 - Math.exp(-dt / .5) : 1;
      this.heat = { ...heated, name: thermal, ramp: ramp.map((color, i) => color.map((n, c) => { const from = part < 1 ? this.heat.ramp[i][c] : n; return from + (n - from) * part; })) };
    } else this.heat = null;
    this.palette = style === 'ambience' ? paletteOf(tints, this.clock, this.zoom > 1 ? VEILED : 255) : null;
    if (seen) this.patch = tints.patch;
    this.own += ((seen ? 1 : 0) - this.own) * k;
    if (!seen && this.own < .004) this.own = 0;
    if (this.own) for (const b of [...this.pool.spots, ...this.blobs, ...this.cling.stuck.map(one => one.b)]) this.tint(b, calm ? 1 : 1 - Math.exp(-dt / .6));
    this.stops = target.map((stop, i) => stop.map((n, c) => {
      const from = this.stops?.[i][c] ?? n;
      return from + (n - from) * k;
    }));
  }

  // Les deux couleurs d'une bulle. Elle les emporte avec elle, et elles changent lentement.
  tint(b, k) {
    if (this.heat) {                         // la carte de chaleur fait le reste : seulement de quoi les distinguer
      b.warm ??= random(0, 255);
      b.heart = b.heart?.map(n => n + (b.warm - n) * k) ?? Array(3).fill(b.warm);
      b.skin ??= BLACK;
      return;
    }
    if (this.palette) {
      const { hearts, skins } = this.palette, all = [...this.pool.spots, ...this.blobs, ...this.cling.stuck.map(one => one.b)];
      if (b.hue === undefined) {             // la couleur la moins portée en ce moment
        const worn = hearts.map((_, i) => all.filter(o => o.hue === i).length + .5 * Math.random());
        b.hue = worn.indexOf(Math.min(...worn));
      }
      b.heart = b.heart?.map((n, c) => n + (hearts[b.hue][c] - n) * k) ?? hearts[b.hue];
      b.skin = b.skin?.map((n, c) => n + (skins[b.hue][c] - n) * k) ?? skins[b.hue];
      return;
    }
    if (b.patch !== this.patch) {          // nouvelle bulle ou nouvelle pochette : deux points bien différents
      const others = [...this.pool.spots, ...this.blobs].filter(o => o !== b && o.patch === this.patch && o.heart).map(o => o.heart);
      const farthest = (from, tries) => {
        let best = null, most = -1;
        for (let i = 0; i < tries; i++) {
          const spot = [random(.1, .9), random(.1, .9)], color = pick(this.patch, ...spot);
          const gap = Math.min(999, ...from.map(other => apart(other, color)));
          if (gap > most) { most = gap; best = spot; }
        }
        return best;
      };
      b.patch = this.patch;
      b.core = farthest(others, 5);
      b.edge = farthest([pick(this.patch, ...b.core)], 5);
    }
    const t = this.clock;
    const wander = ([u, v], turn) => pick(this.patch, u + DRIFT * Math.sin(t * .37 + b.phase + turn), v + DRIFT * Math.cos(t * .29 + b.phase * 2 + turn));
    const heart = wander(b.core, 0), edge = wander(b.edge, 2);
    // Pochette d'une seule couleur : le bord fonce, sinon la bulle serait plate.
    const shade = .5 + .4 * smooth(20, 110, apart(heart, edge)), skin = edge.map(n => n * shade);
    b.heart = b.heart?.map((n, c) => n + (heart[c] - n) * k) ?? heart;
    b.skin = b.skin?.map((n, c) => n + (skin[c] - n) * k) ?? skin;
  }

  spawn(anywhere) {
    const { w: W, h: H } = this;
    const b = {
      r: random(5.2, 8.2), rise: random(...RISE), phase: random(0, 9),
      nature: temper(), life: breathe(), stretch: 1, stretchV: 0,
      wobble: [0, 0, 0, 0], wobbleV: [0, 0, 0, 0],   // ovale (2) puis triangle (2)
      tacky: Math.random() < TACKY, outside: false, fling: null,   // sait-elle coller à un logo ? voir cling.js
      size: 1, leaving: false,                       // rapport à sa taille normale ; en train de disparaître
      eater: null, eaten: 0, r0: 0, gap: null, x: W / 2, y: 0,
      way: -1, speed: 0, wait: 0, alone: 0, goal: 0, to: null,   // dans la lampe : voir float()
      where: 'fall', since: 0, due: 0, hold: 0, from: null, spot: null, side: 0, vx: 0, vy: 0, tie: null,   // pour une boule du tas : voir fly()
      round: 0, held: 0, slim: 1, meals: null, hunt: 0, chase: [0, 0],                      // sortie d'une lettre, elle ne rétrécit pas tout de suite en haut
    };
    let best = -1;
    for (let i = 0; i < 8; i++) {                    // la place la plus libre sur 8 essais
      const x = random(16, W - 16);
      const room = Math.min(60, ...this.blobs.map(o => Math.abs(o.x - x) + Math.max(0, 20 - o.y)));
      if (room > best) { best = room; b.x = x; }
    }
    b.y = anywhere ? random(12, H + 8) : H + b.r * 1.6 + random(0, 18);
    if (anywhere && Math.random() < .5) b.way = 1;
    this.aim(b);
    return b;
  }

  // Vitesse du moment d'une bulle, vers le haut ou le bas, puis sur le côté.
  climb({ rise, phase, nature }) { return rise * nature.pace * (1 + nature.surge * Math.sin(this.time * nature.often + phase * 3)); }
  drift({ phase, nature }) { return nature.veer + nature.sway * Math.sin(this.time * nature.swing + phase) + .3 * nature.sway * Math.sin(this.time * nature.swing * 2.7 + phase * 5); }

  // Prochain voyage : jusqu'où aller, et vers quelle place libre glisser en chemin.
  aim(b) {
    const { w: W, h: H } = this, edge = b.r * SUNK;
    // La plupart touchent le bord d'en face, quelques-unes font demi-tour avant.
    const short = Math.random() < .25 ? random(.1, .35) * H : 0;
    b.goal = b.way < 0 ? edge + short : H - edge - short * .5;
    let best = -1;
    for (let i = 0; i < 10; i++) {
      const x = Math.min(W - 14, Math.max(14, b.x + random(-.4, .4) * W));
      const room = Math.min(40, ...this.blobs.filter(o => o !== b).map(o => Math.abs((o.to ?? o.x) - x)));
      if (room > best) { best = room; b.to = x; }
    }
  }

  // Un pas dans la lampe : chaude elle monte, froide elle redescend, avec une pause contre chaque bord.
  float(b, flow) {
    b.alone -= flow;
    b.wait -= flow;
    // Elle a pu grossir en route : son but et sa place restent dans l'île.
    const edge = b.r * SUNK, within = y => Math.min(this.h - edge, Math.max(edge, y));
    const left = (within(b.goal) - b.y) * b.way;     // chemin restant
    const wanted = b.wait > 0 ? 0 : b.way * this.climb(b) * Math.min(1, .12 + Math.max(0, left) / 7);
    b.speed += (wanted - b.speed) * (1 - Math.exp(-flow / INERTIA));
    b.y += b.speed * flow;
    // Poussée dehors par une autre, elle revient en douceur.
    b.y += (within(b.y) - b.y) * (1 - Math.exp(-flow * 1.5));
    b.x += (b.to - b.x) * (1 - Math.exp(-flow * .07));
    if (left > .4 || b.wait > 0) return;
    b.way = -b.way;
    b.wait = random(...DWELL);
    this.aim(b);
    if (b.r > HEAVY && this.present() < this.count()) this.divide(b);
  }

  // Hauteur de la surface du tas, dans le repère des bulles.
  surface(x) { return this.h * (1 - this.pool.height(x / this.w)); }

  // Coup de basse, de force 0 à 1 : la surface se soulève à quelques endroits, et une boule en sort.
  throw(force) {
    const { w: W, h: H, pool } = this, jets = Math.round(random(1.4, 2.2) + W / H * .25 * force), shift = Math.random();
    for (let i = 0; i < jets; i++) {
      const x = Math.min(W - 14, Math.max(14, (i + shift * .8 + random(0, .2)) / jets * W));
      pool.push(x / W, random(1.1, 1.9) * (.5 + .5 * force), .3);
      for (let k = 0; k < (Math.random() < .35 * force ? 2 : 1) && this.flying() < DROPS; k++) {
        const r = random(...DROP) * (k ? .65 : 1), { patch, core, edge, heart, skin, hue } = pool.spot(x / W);
        const b = { ...this.spawn(false), r, x: x + k * random(-9, 9), where: 'wait', due: .02 + k * .08 + random(0, .05), hold: random(...STICK), patch, core, edge, heart, skin, hue };
        b.y = this.surface(b.x) + r * 1.1;
        this.blobs.push(b);
      }
    }
  }

  // Avalée lentement, une boule ne doit pas empêcher la suivante de partir.
  flying() { return this.blobs.filter(b => settings.lava.fusion === 'snap' || b.where !== 'sink').length; }

  // Où le fil est accroché : au tas, dont la surface bouge, ou à un bord.
  root({ tie }) { return [tie.x, tie.pool ? this.surface(tie.x) + 2 : tie.y]; }

  // Étirement du fil : 0 tout court, 1 quand il casse. Il s'use aussi avec le temps.
  strain(b) {
    const [x, y] = this.root(b);
    return Math.hypot(b.x - x, b.y - y) / (b.r * REACH) + (b.tie.age ?? 0) * 2.2;
  }

  // Le tas suit la boule qu'il retient, puis se rétracte d'un coup quand le fil lâche.
  pull(b, dt) {
    b.tie.age = (b.tie.age ?? 0) + dt;
    const strain = this.strain(b), { pool, x } = b.tie;
    if (pool && strain < 1) this.pool.push(x / this.w, 9 * (1 - strain * .6) * dt, .2);
    if (strain < 1.2) return;
    if (pool) this.pool.push(x / this.w, -1.3, .2);
    b.tie = null;
    b.stretchV -= 5 * BOUNCE;       // la boule aussi revient sur elle-même, et tremble
  }

  // Un pas d'une boule : encore dans le tas, en vol, collée au plafond ou à un côté, en chute.
  fly(b, dt) {
    const { w: W, h: H } = this, edge = b.r * SUNK, haste = .8 + .35 * b.nature.pace, gravity = 2 * H / FALL(H) ** 2 * haste;
    const across = (x, margin) => Math.min(W - margin, Math.max(margin, x));
    const enter = where => { b.where = where; b.since = 0; };
    b.since += dt;
    if (b.tie) this.pull(b, dt);
    if (b.where === 'wait') {
      b.y = this.surface(b.x) + b.r * 1.1;
      if ((b.due -= dt) > 0) return;
      b.from = [b.x, b.y];
      b.tie = { x: b.x, pool: true };
      // Une sur trois ne va pas jusqu'au bord : elle monte, tourne et retombe.
      if (Math.random() < .33) {
        b.vy = -Math.sqrt(2 * gravity * b.y * random(.5, .85));
        b.vx = random(-.35, .35) * H;
        enter('fall');
        b.since = PEEL;
        return;
      }
      const near = Math.min(b.x, W - b.x) < W * SIDE && Math.random() < .6;
      b.side = !near ? 0 : b.x < W / 2 ? -1 : 1;
      b.spot = b.side ? [b.side < 0 ? edge : W - edge, random(.3, .7) * this.surface(b.side < 0 ? 0 : W)] : [across(b.x + random(-.35, .35) * H, 14), edge];
      enter('fly');
    } else if (b.where === 'fly') {
      const p = Math.min(1, b.since * haste / FLIGHT(H)), k = p ** 1.25;
      b.x = across(b.from[0] + (b.spot[0] - b.from[0]) * k + b.nature.bow * .14 * H * Math.sin(Math.PI * p), edge);
      b.y = b.from[1] + (b.spot[1] - b.from[1]) * k;
      if (p < 1) return;
      this.kick(b, b.side, b.side ? 0 : -1, 2.5 * BOUNCE);
      enter('stuck');
    } else if (b.where === 'stuck') {
      if (b.side) b.y += 14 * dt;                  // sur un côté, elle glisse déjà un peu
      if (b.since < b.hold) return;
      b.vy = 0;
      b.vx = b.side ? -b.side * random(.1, .3) * H : random(-.06, .06) * H;
      b.tie = b.side ? { x: b.side < 0 ? 0 : W, y: b.y } : { x: b.x, y: 0 };
      enter('fall');
    } else if (b.where === 'fall') {
      // Elle coule d'abord, retenue par son fil, puis tombe.
      const loose = Math.min(1, b.since / PEEL) ** 1.5 * (b.tie && !b.tie.pool ? .6 : 1);
      b.vy += gravity * loose * dt;
      b.y += b.vy * dt;
      b.x = across(b.x + b.vx * loose * dt, edge);
      if (b.vy < 0 || b.y < this.surface(b.x) - b.r * .5) return;
      // Elle touche le tas : elle le creuse, et la vague s'éloigne.
      this.pool.push(b.x / W, -.2 * BOUNCE * b.r, Math.max(.16, b.r * 1.3 / H));
      this.kick(b, 0, 1, 2 * BOUNCE);
      b.stretchV -= 4 * BOUNCE;
      b.tie = null;
      enter('sink');
    } else {
      // Le tas la freine et l'avale, plus ou moins vite.
      const [slowest, brake] = settings.lava.fusion === 'snap' ? [20, 9] : [12 / Math.max(.5, settings.lava.swallow / 2), 11];
      b.vy = Math.max(slowest, b.vy * Math.exp(-dt * brake));
      b.y += b.vy * dt;
      if (b.y > this.surface(b.x) + b.r * .9) b.leaving = true;
    }
  }

  // Ce qui traîne derrière une boule : son fil, ou une simple pointe quand elle file. [x, y, rayon] à chaque fois.
  trail(b) {
    if (b.tie) {
      const [x, y] = this.root(b), thin = .5 * this.strain(b) ** 1.2;
      return THREAD.map(([at, thick]) => [x + (b.x - x) * at, y + (b.y - y) * at, b.r * (thick - thin)]);
    }
    if (b.where !== 'fall' || !b.vy) return [];
    const speed = Math.hypot(b.vx, b.vy), tail = Math.min(1, speed / (this.h * 4));
    return [[b.x - b.vx / speed * b.r * 1.05, b.y - b.vy / speed * b.r * 1.05, b.r * .42 * tail]];
  }

  // Allongement d'une boule : écrasée contre un bord, étirée dans le sens où elle file.
  flight(b) {
    if (b.where === 'stuck') return b.side ? 1 + .25 * BOUNCE : 1 - .2 * BOUNCE;
    if (b.where === 'sink') return 1 - .12 * BOUNCE;
    if (b.where === 'fall') return 1 + .22 * Math.min(1, Math.abs(b.vy) / (this.h * 3));
    if (b.where !== 'fly') return 1;
    const dx = Math.abs(b.spot[0] - b.from[0]), dy = Math.abs(b.spot[1] - b.from[1]);
    return 1 + .3 * (dy - dx) / (dx + dy + .01);
  }

  // Deux bulles au même endroit rayonnent autant qu'une seule de la même matière : la coupure ne se voit
  // pas. L'une part tout de suite, l'autre traîne, et le pont entre elles s'étire puis casse.
  divide(b) {
    const share = random(.4, .6), side = Math.random() < .5 ? -1 : 1;
    const twin = { ...b, nature: temper(), r: b.r * Math.sqrt(share), rise: random(...RISE), phase: b.phase + random(1, 3), wobble: [...b.wobble], wobbleV: [...b.wobbleV] };
    b.r *= Math.sqrt(1 - share);
    twin.wait = 0;
    b.wait += 2;
    b.alone = twin.alone = APART;
    this.blobs.push(twin);
    this.aim(twin);
    b.to = Math.min(this.w - 14, Math.max(14, b.x + side * 16));
    twin.to = Math.min(this.w - 14, Math.max(14, b.x - side * 16));
  }

  // Rétrécit en arrivant en haut, au lieu d'être coupée par le bord.
  radius(b) { return this.lamp || (b.eater && !b.gap) ? b.r : b.r * (1 - smooth(-15, -3, -b.y) * (1 - b.held)); }

  kick(b, dx, dy, force) {
    const a = Math.atan2(dy, dx), k = force * settings.lava.jelly;
    b.wobbleV[0] += Math.cos(2 * a) * k;
    b.wobbleV[1] += Math.sin(2 * a) * k;
    b.wobbleV[2] += Math.cos(3 * a) * k * .55;
    b.wobbleV[3] += Math.sin(3 * a) * k * .55;
  }

  // Coup de basse : chaque bulle tremble dans une direction au hasard. `power` : force du coup, de 0 à 1.
  hit(force, power) {
    const written = this.goo.state !== 'off', places = this.goo.due && this.places();
    if (places) this.write(places);
    else this.goo.hit(power);
    if (this.splash && !written && !places) this.throw(power);
    this.cling.hit();
    this.ball?.hit(force * Math.min(1.3, .6 + .5 * (power || 0)), !!this.roam);
    if (this.host && this.roam) {
      const push = Math.min(1.5, Math.sqrt(force) * (.55 + .6 * (power || 0))), way = this.roam.hit(push);
      this.ball?.poke(way, .7, 90 * push);
      // Il lui faut le temps de se refaire : un coup sur deux environ, sur un morceau rapide.
      if (this.clock - (this.roam.shed ?? -9) > TEAR) { this.roam.shed = this.clock; this.shed(way, push); }
    }
    for (const b of this.blobs) {
      const a = random(0, 2 * Math.PI);
      this.kick(b, Math.cos(a), Math.sin(a), 1.5 * force);
    }
  }

  // Les bulles qui peuvent devenir une lettre : visibles, et qui ne sont pas en train de fusionner.
  ripe() { return this.blobs.filter(b => !b.leaving && !b.torn && !b.eater && !this.blobs.some(o => o.eater === b) && b.where !== 'wait' && b.where !== 'sink' && b.y > 2 && b.y < this.h + b.r * .4); }

  // Un mot centré sur `middle` : la place de chaque lettre, et leur hauteur. `radius` : rayon moyen de ses bulles.
  layout(text, middle, radius, loose = 1) {
    const [left, , wide] = this.text.area, steps = text.map(({ gap }, i) => (i ? SPACE[gap ? 1 : 0] : 0)), long = steps.reduce((a, n) => a + n, 1);
    const tall = Math.min(SIZES[1], this.h * .62, wide / long, Math.max(SIZES[0], radius * FIT)), half = tall * long * loose / 2;
    let x = Math.min(left + wide - half, Math.max(left + half, middle)) - half + tall * loose / 2;
    if (half * 2 > wide) x = left + (wide - half * 2) / 2 + tall * loose / 2;
    return { tall, spots: steps.map(n => (x += n * tall * loose)) };
  }

  // Bientôt l'heure : des bulles déjà voisines forment un groupe, qui se resserre en flottant. Aucune ne vient de loin d'un coup.
  rally(dt) {
    if (!this.goo.near() || this.goo.wait > GATHER || !this.text || this.splash) {
      if (this.lamp) for (const { b } of this.team) this.aim(b);
      for (const { b } of this.team) b.slim = 1;
      this.team = [];
      return;
    }
    const text = this.goo.text(), ripe = this.ripe().filter(b => !b.fling);
    this.team = this.team.filter(({ b }) => ripe.includes(b));
    const { team } = this, taken = new Set(team.map(({ b }) => b)), others = ripe.filter(b => !taken.has(b));
    const room = b => ripe.map(o => Math.abs(o.x - b.x)).sort((a, z) => a - z).slice(0, text.length).reduce((sum, n) => sum + n, 0);
    while (others.length && team.length < text.length) {
      const middle = team.reduce((sum, { b }) => sum + b.x, 0) / team.length, score = team.length ? b => Math.abs(b.x - middle) : room;   // la première : là où elles sont le plus serrées
      const next = others.reduce((a, b) => (score(b) < score(a) ? b : a));
      others.splice(others.indexOf(next), 1);
      team.push({ b: next, lift: random(.25, 1) * (Math.random() < .5 ? -1 : 1), aside: random(-.16, .16), rise: 0, wait: random(...JOINS), haste: random(...HASTE), v: [0, 0] });
    }
    if (!team.length) return;
    team.sort((a, z) => a.b.x - z.b.x);
    const { tall, spots } = this.layout(text, team.reduce((sum, { b }) => sum + b.x, 0) / team.length, this.girth(text), LOOSE);
    const low = this.h - tall * SUNKEN, high = tall * .5 + 2, spread = Math.min(tall * LEVELS, (low - high) * .35);
    team.forEach((one, j) => {
      if ((one.wait -= dt) > 0) return;          // pas encore son tour : elle flotte comme les autres
      const { b } = one, at = (j + .5) / team.length * text.length, i = Math.floor(at);
      // Moins de bulles que de lettres : chacune se met entre les siennes.
      const x = team.length < text.length ? spots[0] + (spots.at(-1) - spots[0]) * (j + .5) / team.length : spots[i] + one.aside * tall;
      // Arrivée, elle ne s'arrête pas : elle continue de monter et de se balancer jusqu'à la basse.
      if (one.off < PLACED) one.rise = Math.min(tall * .3, one.rise + 3.5 * b.nature.pace * dt);
      const y = Math.max(high, low - spread + spread * (.75 * one.lift + .45 * Math.sin(this.time * (.7 + b.nature.often) + b.phase)) - one.rise);
      Object.assign(one, { i, off: Math.max(Math.abs(b.x - x), Math.abs(b.y - y) * .8) });
      const wanted = [(x - b.x) * 1.3, (y - b.y) * 1.1].map((v, k) => Math.max(-GLIDE[k], Math.min(GLIDE[k], v)) * one.haste);
      one.v = one.v.map((v, k) => v + (wanted[k] - v) * (1 - Math.exp(-dt / .45)));
      b.x += (one.v[0] + this.drift(b) * .5) * dt;
      b.y += one.v[1] * dt;
      b.held = 1;
      b.slim = Math.min(1, tall * SLIM / b.r);
    });
    if (team.length >= text.length && team.every(({ off = 99 }) => off < PLACED)) this.goo.hurry();
  }

  // Rayon moyen de la matière réunie pour une lettre.
  girth(text) { return Math.sqrt(this.team.reduce((sum, { b }) => sum + b.r ** 2, 0) / Math.min(text.length, this.team.length || 1)); }

  // Où va chaque lettre, et avec quelles bulles ; ou rien si le groupe n'est pas encore formé.
  places() {
    const text = this.goo.text(), relax = Math.min(1, -this.goo.wait / PATIENCE), { team } = this, { h: H } = this;
    if (this.splash) return this.spouts(text);
    if (team.length < text.length * (1 - .5 * Math.floor(relax)) || team.some(({ off = 99 }) => off > PLACED * (1 + 2 * relax))) return null;
    const middle = team.reduce((sum, { b }) => sum + b.x, 0) / team.length, { tall, spots } = this.layout(text, middle, this.girth(text));
    return spots.map((spot, i) => {
      const own = team.filter(one => one.i === i).map(({ b }) => b), group = own.length ? own : [team.reduce((a, one) => (Math.abs(one.b.x - spot) < Math.abs(a.b.x - spot) ? one : a)).b];
      const y = group.reduce((sum, b) => sum + b.y, 0) / group.length;
      return { group, tall, x: spot, y: Math.min(H - tall * SUNKEN, Math.max(tall * .5 + 2, y)) };
    });
  }

  // Avec le tas, chaque lettre sort de sa surface, juste en dessous d'elle.
  spouts(text) {
    const { w: W, h: H } = this, [left, , wide] = this.text.area, { tall, spots } = this.layout(text, left + wide * random(.35, .65), H * .5 / FIT), top = tall * .5 + 3, low = Math.max(top, H * (1 - LOW * .5) - tall * .4);
    return spots.map(x => {
      const { heart, skin } = this.pool.spot(x / W), b = { ...this.spawn(false), x, y: this.surface(x) + 2, r: tall / FIT, heart, skin, spout: true };
      return { group: [b], x, y: random(Math.min(top, low), low), tall };
    });
  }

  // Le 808 pousse ces bulles les unes contre les autres : chacune s'écrase dans sa lettre, à deux pas de là.
  write(places) {
    const pushed = new Map();
    for (const { group, x, y, tall } of places) for (const b of group) {
      const way = Math.atan2(b.y - y, b.x - x), aside = group.length > 1 ? tall * .24 : 0, to = [x + Math.cos(way) * aside, y + Math.sin(way) * aside];
      const known = pushed.get(b);
      if (known) { known.to = known.to.map((n, i) => (n + to[i] / UNIT) / 2); continue; }     // elle porte deux lettres
      const { heart, skin } = b, far = Math.hypot(b.x - to[0], b.y - to[1]);
      pushed.set(b, { x: b.x / UNIT, y: b.y / UNIT, to: to.map(n => n / UNIT), r: b.r * b.size * this.shrunk / UNIT, lasts: Math.min(.4, .2 + far / 120), heart, skin, source: b });
      if (!b.spout) this.remove(b);
      Object.assign(b, { eater: null, eaten: 0, gap: null, slim: 1 });       // une fusion en cours s'arrête là
    }
    this.extra = this.splash ? 0 : this.present() - this.count() + this.extra;      // pas toutes d'un coup, sous le mot
    this.team = [];
    this.goo.write(places.map(({ group, x, y, tall }) => ({ tall: tall / UNIT, at: [x / UNIT, y / UNIT], bubbles: group.map(b => pushed.get(b)) })), this.h / UNIT);
  }

  // Le nom s'est dissous : ses bulles reprennent leur route.
  release(bubbles) {
    for (const { source: b, cx, cy, r } of bubbles) {
      if (this.blobs.length > MOST + 11) return;
      if (cy * UNIT < -2) continue;                 // sortie par le haut
      Object.assign(b, { x: Math.min(this.w - 6, Math.max(6, cx * UNIT)), y: Math.min(this.h, cy * UNIT), r: r * UNIT / this.shrunk, size: 1, slim: 1, way: Math.random() < .5 ? -1 : 1, where: 'fall', since: 0, spout: false, round: 1, held: 1 });
      this.aim(b);
      this.blobs.push(b);
    }
  }

  // Qui mange quoi : la bulle la plus proche, deux lettres chacune au plus. S'il n'y en a pas, il en arrive une d'en bas.
  serve(letters) {
    const { w: W, h: H } = this, hungry = this.blobs.filter(b => !b.leaving && !b.eater && b.where !== 'wait' && b.where !== 'sink' && b.y > 0 && b.y < H + b.r);
    const cost = (b, [x, y]) => ((b.meals?.length ?? 0) > 1 ? Infinity : Math.hypot(b.x - x, b.y - y) + (b.meals?.length ? AGAIN : 0));
    let turn = 0;
    const waiting = letters.map(letter => ({ letter, at: this.middle(letter) }));
    while (waiting.length) {
      let best = { away: PREY, i: 0, b: null };
      waiting.forEach(({ at }, i) => { for (const b of hungry) { const away = cost(b, at); if (away < best.away) best = { away, i, b }; } });
      const [{ letter, at }] = waiting.splice(best.i, 1);
      let { b } = best;
      if (!b) {
        const x = Math.min(W - 12, Math.max(12, at[0] + random(-12, 12))), { patch, core, edge, heart, skin, hue } = this.splash ? this.pool.spot(x / W) : {};
        b = { ...this.spawn(false), x, ...(this.splash && { patch, core, edge, heart, skin, hue }) };
        b.y = this.splash ? this.surface(x) + b.r * 1.1 : H + b.r * 1.2;
        this.blobs.push(b);
        hungry.push(b);
      }
      if (!b.meals) {
        Object.assign(b, { meals: [], hunt: -turn, chase: [0, 0], tie: null });
        turn += random(...TURNS);
      }
      b.meals.push(letter);
      letter.eater = b;
    }
  }

  middle({ at, drift }) { return [(at[0] + drift.x) * UNIT, (at[1] + drift.y) * UNIT]; }

  // Les bulles avalent le nom : chacune rejoint sa lettre, un col se forme, puis la matière coule dedans et la fait grossir.
  feast(dt) {
    const { goo } = this;
    if (goo.state !== 'closing') {
      for (const b of this.blobs) if (b.meals) this.sated(b);
      return;
    }
    const orphans = goo.letters.filter(({ gone, eater }) => !gone && !this.blobs.includes(eater));
    if (orphans.length) this.serve(orphans);
    for (const b of this.blobs) {
      const letter = b.meals?.[0];
      if (!letter) continue;
      b.held = 1;
      if ((b.hunt += dt) < 0) continue;
      const [x, y] = this.middle(letter), lost = y < -letter.tall * UNIT * .5;
      b.y += letter.drift.vy * UNIT * dt;          // elle monte avec sa lettre
      const dx = x - b.x, dy = y - b.y, away = Math.hypot(dx, dy) || .01;
      const speed = Math.min(CHASE, away * 3.4) * (letter.mouth ? .55 : smooth(0, .5, b.hunt));
      b.chase = b.chase.map((v, i) => v + ([dx, dy][i] / away * speed - v) * (1 - Math.exp(-dt / .16)));
      b.x += b.chase[0] * dt;
      b.y += b.chase[1] * dt;
      if (!letter.mouth && !lost) {
        const gap = Math.min(...letter.beads.map(bead => Math.hypot(bead.x * UNIT - b.x, bead.y * UNIT - b.y) - bead.thick * UNIT)) - b.r * b.size;
        if (gap > NEAR && b.hunt < 2.5) continue;
        goo.bite(letter, { x: b.x / UNIT, y: b.y / UNIT });
        this.kick(b, dx, dy, 1.6);
      }
      if (lost) letter.mouth ??= {};            // sortie par le haut
      const before = smooth(.1, .95, letter.eaten ?? 0), area = (letter.tall * UNIT) ** 2 * .05;
      letter.eaten = Math.min(1, (letter.eaten ?? 0) + dt / (settings.lava.fusion === 'snap' ? SNAP.time * 1.4 : Math.max(.5, settings.lava.swallow * BITE)));
      const p = letter.eaten;
      b.r = Math.max(b.r, Math.min(STUFFED, Math.sqrt(b.r ** 2 + (smooth(.1, .95, p) - before) * area)));
      Object.assign(letter.mouth, { x: b.x / UNIT, y: b.y / UNIT, heart: b.heart, skin: b.skin });
      this.kick(b, dx, dy, LEAN * .6 * Math.sin(Math.PI * p) * dt);
      if (p < 1 && !lost) continue;
      letter.gone = true;
      letter.beads = [];
      this.kick(b, dx, dy, -1.8);
      b.stretchV -= .9 * settings.lava.jelly;
      b.meals.shift();
      b.hunt = -.05;
      if (!b.meals.length) this.sated(b);
    }
  }

  // Repue, elle reprend sa route ; au-dessus du tas, elle y retombe.
  sated(b) {
    Object.assign(b, { meals: null, where: 'fall', since: 0, vx: 0, vy: 0 });
    if (this.lamp) this.aim(b);
  }

  // Fusion vive : la grosse gobe l'autre d'un coup, et gicle.
  snap(b, dt) {
    const big = b.eater;
    b.eaten += dt / SNAP.time;
    const k = 1 - Math.exp(-dt * (4 + b.eaten * 14));
    b.x += (big.x - b.x) * k;
    b.y += (big.y - b.y) * k;
    const r = b.r0 * Math.sqrt(Math.max(0, 1 - b.eaten ** 2));
    big.r = Math.min(BIGGEST, Math.sqrt(big.r ** 2 + Math.max(0, b.r ** 2 - r ** 2)));
    b.r = r;
    if (b.eaten < 1) return;
    this.kick(big, b.x - big.x + .01, b.y - big.y, -3.4);
    big.stretchV -= 1.6 * settings.lava.jelly;
    this.remove(b);
  }

  // Un pas d'engloutissement : la petite s'attarde au bord, plonge, puis se dissout dans la grosse.
  // Au même endroit, deux bulles dessinent la même forme qu'une seule de leur matière réunie : rien ne saute.
  swallow(b, dt) {
    const big = b.eater, before = b.r;
    b.eaten = Math.min(1, b.eaten + dt / (settings.lava.swallow * (.65 + .35 * b.r0 / 6.7)));
    const p = b.eaten, dive = smooth(0, .9, p) ** 1.25, turn = b.nature.bow * .7 * dive;
    const [x, y] = b.gap, cos = Math.cos(turn), sin = Math.sin(turn);
    b.x = big.x + (x * cos - y * sin) * (1 - dive);
    b.y = big.y + (x * sin + y * cos) * (1 - dive);
    if (this.lamp) {        // rien ne sort de la lampe
      b.x = Math.min(this.w, Math.max(0, b.x));
      b.y = Math.min(this.h, Math.max(0, b.y));
    }
    const lean = LEAN * Math.sin(Math.PI * Math.min(1, p / .8)) * dt, share = b.r0 / Math.max(big.r, b.r0);
    this.kick(big, x, y, lean * share);
    this.kick(b, x, y, lean);
    b.r = b.r0 * Math.sqrt(1 - smooth(.6, 1, p));
    big.r = Math.min(BIGGEST, Math.sqrt(big.r ** 2 + before ** 2 - b.r ** 2));
    if (p < 1) return;
    this.kick(big, x, y, -2.2 * share);
    big.stretchV -= .9 * share * settings.lava.jelly;
    this.remove(b);
  }

  remove(b) {
    for (const o of this.blobs) if (o.eater === b) o.eater = null;
    this.blobs.splice(this.blobs.indexOf(b), 1);
  }

  step(dt) {
    const { speed, stretch, fusion } = settings.lava, quick = fusion === 'snap', { w: W, h: H } = this, count = this.count();
    const wanted = this.pace ? this.pace * (H + 16) / CROSSING / ((RISE[0] + RISE[1]) / 2) : speed * (1 + 1.5 * this.beat);
    this.rate = (this.rate ?? wanted) + (wanted - (this.rate ?? wanted)) * (1 - Math.exp(-dt / SMOOTH));
    const flow = dt * this.rate;
    this.time += flow;
    this.goo.lift = this.splash ? null : (RISE[0] + RISE[1]) / 2 * flow / dt / UNIT;
    while (this.lacking()) this.blobs.push(this.spawn(false));
    const written = this.goo.state !== 'off', readable = this.goo.state === 'shown';
    this.feast(dt);
    this.rally(dt);
    const team = new Set(this.team.filter(({ wait }) => wait <= 0).map(({ b }) => b));
    for (const b of this.blobs) {
      b.held *= Math.exp(-dt / .7);
      b.round *= Math.exp(-dt / .35);
      if (readable && !this.splash && !b.eater) for (const { at: [x, y], tall, drift } of this.goo.letters ?? []) {
        const dx = b.x - (x + drift.x) * UNIT, dy = b.y - (y + drift.y) * UNIT, near = 1 - Math.hypot(dx, dy) / (tall * UNIT * .7 + b.r);
        if (near <= 0) continue;
        b.x += Math.max(-1, Math.min(1, dx / 5)) * near * ASIDE * dt;
        b.size *= Math.exp(-7 * near * dt);              // elle passe plus petite, sans s'entasser sous le mot
      }
    }
    // L'île a rétréci : une bulle de trop s'efface, une à la fois.
    if (this.lamp && !this.splash && this.mass() > (count - Math.min(0, this.extra)) * MASS + 70 && !this.blobs.some(b => b.leaving)) {
      const extra = this.blobs.findLast(b => !b.eater && !b.meals && !team.has(b));
      if (extra) extra.leaving = true;
    }

    const free = this.blobs.filter(b => !b.eater && !b.leaving && !(b.meals && b.hunt >= 0) && !team.has(b));     // une bulle qui mange n'obéit qu'à feast(), une du groupe qu'à rally()
    for (const b of free) {
      if (this.splash) this.fly(b, dt);
      else if (this.lamp) this.float(b, flow);
      else b.y -= this.climb(b) * flow;
      if (b.fling) {
        b.x += b.fling[0] * dt;
        b.y += b.fling[1] * dt;
        b.fling = Math.hypot(...b.fling) > 1 ? b.fling.map(n => n * Math.exp(-dt / .22)) : null;
      }
      if (this.magnet) {
        const dx = this.magnet[0] - b.x, dy = this.magnet[1] - b.y, away = Math.hypot(dx, dy) || 1;
        const pull = Math.min(1, away / 8) * 34 * Math.exp(-((away / 55) ** 2)) * dt;
        b.x += dx / away * pull;
        b.y += dy / away * pull;
      }
      if (!this.splash) b.x = Math.min(W - 12, Math.max(12, b.x + this.drift(b) * flow));
    }

    const out = free.reduce((sum, b) => sum + (b.where === 'wait' ? 0 : b.r * b.r * Math.PI), 0) / (W * H) * .6;
    this.pool.step(dt, this.splash && (written ? LOW : 1), W / H, this.beat, this.splash ? out : 0);

    // Celles du tas ne s'attirent pas : elles ne font que se toucher.
    if (!this.splash) for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) {
      let big = free[i], small = free[j];
      if (big.eater || small.eater || big.meals || small.meals) continue;
      if (small.r > big.r) [big, small] = [small, big];
      const rs = this.radius(small);
      // Rien ne doit se perdre : pas de fusion au-delà de la plus grosse taille.
      if (this.lamp && (big.alone > 0 || small.alone > 0 || Math.hypot(big.r, small.r) > BIGGEST
        || this.blobs.some(b => b.eater === big || b.eater === small))) continue;
      if (rs < 1.5 || big.y > H + 4 || small.y > H + 6) continue;
      const dx = small.x - big.x, dy = small.y - big.y, dist = Math.hypot(dx, dy) || .01;
      const gap = dist - this.radius(big) - rs;
      if (gap < CLOSE) {
        const pull = (1 - Math.max(0, gap) / CLOSE) * (quick ? SNAP.lure : LURE) * flow;
        small.x -= dx / dist * pull; small.y -= dy / dist * pull;
        big.x += dx / dist * pull * .45; big.y += dy / dist * pull * .45;
      }
      if (quick) {
        if (gap >= SNAP.touch * rs) continue;
        Object.assign(small, { eater: big, eaten: 0, r: rs, r0: rs, gap: null });
        for (const b of this.blobs) if (b.eater === small) Object.assign(b, { eater: big, ...(b.gap && { eaten: 0, r0: b.r, gap: null }) });
        this.kick(big, dx, dy, 2.4);
        continue;
      }
      // Une bulle qui mange n'est pas mangée en même temps.
      if (gap < TOUCH * rs && !this.blobs.some(b => b.eater === small)) {
        Object.assign(small, { eater: big, eaten: 0, r0: small.r, gap: [small.x - big.x, small.y - big.y] });
      }
    }

    for (const { b } of this.cling.stuck) this.quiver(b, dt, 1, 70, 3.2, [0, 0, 0, 0]);
    for (const b of [...this.blobs]) {
      b.size += ((b.leaving ? 0 : b.slim) - b.size) * (1 - Math.exp(-dt / .12));
      if (b.leaving) {
        if (b.size < .03) this.remove(b);
        continue;
      }
      if (b.eater) {
        if (!b.gap) this.snap(b, dt);
        else this.swallow(b, dt * Math.min(HURRY, Math.sqrt(Math.max(.2, flow / dt / speed)) || 1));
        if (b.eaten >= 1) continue;
      } else if (b.y < 4 && !this.lamp && b.held < .1) {
        this.remove(b);
        continue;
      }
      // Dans la lampe : allongée en route, aplatie contre un bord.
      const target = this.splash ? this.flight(b) : !this.lamp ? 1 + stretch * smooth(-34, -9, -b.y)
        : 1 + .035 * Math.abs(b.speed) - .16 * (1 - smooth(b.r * SUNK, b.r * 1.3, Math.min(b.y, H - b.y)));
      const [stiff, damp] = this.splash ? [600, 14 / BOUNCE] : [70, 3.2];
      const tail = this.lamp ? 0 : -.16 * stretch * smooth(-34, -10, -b.y);
      this.quiver(b, dt, target, stiff, damp, [.03 * Math.sin(this.time * 1.3 + b.phase), 0, 0, tail]);
    }
  }

  // Tremblement élastique : l'allongement va vers `target`, les bosses vers `rest`.
  quiver(b, dt, target, stiff, damp, rest) {
    b.stretchV += (stiff * (target - b.stretch) - damp * b.stretchV) * dt;
    b.stretch = Math.min(2, Math.max(this.splash ? .5 : .7, b.stretch + b.stretchV * dt));
    for (let i = 0; i < 4; i++) {
      const w = i < 2 ? 12 : 16;
      b.wobbleV[i] += (w * w * (rest[i] - b.wobble[i]) - 3 * b.wobbleV[i]) * dt;
      b.wobble[i] = Math.min(.38, Math.max(-.38, b.wobble[i] + b.wobbleV[i] * dt));
    }
  }

  // Forme du moment : la vie propre de la bulle, plus les secousses des fusions.
  bumps(b) {
    return b.life.map(({ force, slow, fast, from, to }, i) => (1 - b.round) * ((b.wobble[i] ?? 0) + settings.lava.shape * force
      * (.65 * Math.sin(this.time * slow + from) + .35 * Math.sin(this.time * fast + to))));
  }

  // Le nom à dessiner, s'il y en a un : chaque lettre passe de la couleur de sa bulle à celles de l'ensemble.
  word(left, top) {
    const { goo, zoom, palette } = this;
    if (!goo.letters) return null;
    const four = palette && [0, 2, 1, 3].map(i => palette.hearts[i]);
    const paint = (u, v) => {
      if (this.heat) return { heart: Array(3).fill(255 * u), skin: BLACK };
      if (four) {
        const i = Math.min(2, Math.floor(u * 3)), heart = four[i].map((n, c) => n + (four[i + 1][c] - n) * (u * 3 - i));
        return { heart, skin: heart.map(n => n * .72) };
      }
      return this.patch ? { heart: pick(this.patch, .08 + .84 * u, v), skin: pick(this.patch, .92 - .84 * u, 1 - v).map(n => n * .6) } : { heart: BLACK, skin: BLACK };
    };
    const packed = goo.pack(paint, this.w / UNIT, this.h / UNIT);
    return packed && { ...packed, x: left, y: top, size: UNIT * zoom };
  }

  // `width` et `height` : partie visible de la toile, autour de son centre.
  draw(dt, width = this.room[0], height = this.room[1]) {
    this.going += ((this.still ? 0 : 1) - this.going) * (1 - Math.exp(-dt / (this.still ? STOP : START)));
    if (this.still && this.going < .004) this.going = 0;
    dt *= this.going;
    this.clock += dt;
    if (!calm) {
      const { name = '', playing = false } = this.text ?? {};
      this.release(this.goo.step(dt, name, playing));
      // Les bulles affluent, puis le flux redevient normal.
      const lack = this.goo.near() && !this.splash ? Math.min(MOST, this.goo.text().length * PLENTY) - (this.count() - this.extra) : 0;
      this.extra = lack > 0 ? Math.min(lack, this.extra + COMERS * dt) : this.extra < 0 ? Math.min(0, this.extra + BACK * dt) : Math.max(0, this.extra - COMERS * 2 * dt);
      this.shrunk += ((this.goo.state === 'shown' ? BEHIND : 1) - this.shrunk) * (1 - Math.exp(-dt / .4));
    }
    if (!calm && this.splash && !this.listening && this.goo.state === 'off' && (this.lull -= dt) < 0) {
      this.lull = random(...LULL);
      this.throw(.2);
    }
    if (this.cling.stuck.length && !this.logos.length) this.cling.drop(this);
    if (!calm) { this.step(dt / 2); this.step(dt / 2); this.cling.step(dt, this, this.logos); } else this.pool.step(dt, this.splash, this.w / this.h, 0, 0);
    const { zoom, room } = this, shapes = [];
    const left = (room[0] - this.w * zoom) / 2, top = (room[1] - this.h * zoom) / 2;
    if (!(calm && this.splash)) for (const b of this.blobs) {
      const r = this.radius(b) * b.size * this.shrunk * (this.splash ? 1 : 1 + .4 * this.beat);
      const colors = [...(b.heart ?? BLACK), ...(b.skin ?? BLACK), this.piece(b)];
      if (r > .2) shapes.push([left + b.x * zoom, top + b.y * zoom, r * zoom, b.stretch, ...this.bumps(b), ...colors]);
      if (this.splash && !b.leaving) for (const [x, y, thick] of this.trail(b)) {
        if (thick > .8) shapes.push([left + x * zoom, top + y * zoom, thick * b.size * this.shrunk * zoom, 1, ...ROUND, ...colors]);
      }
    }
    // Poussées, les bulles s'étirent dans leur élan ; dès le choc, elles fondent dans la lettre.
    for (const { cx, cy, r, x, y, to, rush, gone, out, solid, source: b } of new Set(this.goo.letters?.flatMap(({ bubbles }) => bubbles))) if (!out || solid < 1) {
      const k = gone, mass = out ? 1 - solid : 1, way = 2 * Math.atan2(to[1] - y, to[0] - x);
      b.round = k * k;
      const bumps = this.bumps(b);
      bumps[0] += rush * Math.cos(way);
      bumps[1] += rush * Math.sin(way);
      shapes.unshift([left + cx * UNIT * zoom, top + cy * UNIT * zoom, r * UNIT * zoom * mass * (1 + .4 * this.beat * (1 - k)), b.stretch + (1 - b.stretch) * k, ...bumps, ...(b.heart ?? BLACK), ...(b.skin ?? BLACK), this.piece(b)]);
    }
    const met = this.matter && this.blobs.map(b => ({ b, x: left + b.x * zoom, y: top + b.y * zoom, r: this.radius(b) * b.size * this.shrunk * zoom }));
    // Collée à un logo, une bulle s'aplatit : sa matière passe dans le contour.
    const middle = [room[0] / 2, room[1] / 2], logos = [...new Set(this.cling.stuck.map(one => one.logo))];
    const coats = this.cling.stuck.map(({ b, r, on, at, lag, logo }) => {
      // Tiré en arrière par un logo qui bouge, le goo reprend du corps et s'étire.
      const drawn = Math.min(1, Math.hypot(...lag) / 14), flat = Math.min(1, on) * (1 - .4 * drawn), swell = 1 + .3 * this.beat;
      shapes.push([left + b.x * zoom, top + b.y * zoom, r * (1 - .55 * flat), b.stretch, ...this.bumps(b), ...(b.heart ?? BLACK), ...(b.skin ?? BLACK), this.piece(b)]);
      return { x: middle[0] + at[0] + lag[0] * .45, y: middle[1] + at[1] + lag[1] * .45, wide: 2 + r * .95 * on, thick: -6 + (6 + r * .52 * swell) * on, logo: logos.indexOf(logo), phase: b.phase, heart: b.heart, skin: b.skin };
    });
    this.screen.draw(shapes, this.stops, this.scale, width, height, this.rim, performance.now() / 1000 % 1000, this.own, this.pool, this.word(left, top),
      logos.map(one => ({ ...one, x: middle[0] + one.x, y: middle[1] + one.y })), coats, this.slab(dt, width, height, met), this.image(dt),
      this.heat && { kind: this.heat, cell: 9.5 * zoom, glow: .16 * Math.min(1.5, this.beat) });
  }
}
