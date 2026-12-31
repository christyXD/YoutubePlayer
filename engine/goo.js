import { settings } from './settings.js';
import { FONT } from './font.js';
import { GRAFFITI } from './graffiti.js';

// Le nom du morceau, formé par les bulles. Un 808 lance le mouvement : les bulles voisines sont poussées l'une après l'autre
// vers leur lettre, et chacune en apporte un morceau. Les lettres se complètent en désordre, à des hauteurs différentes.
// Le mot ne s'arrête jamais : il défile vers le haut avec les bulles. Au 808 suivant, les bulles
// voisines viennent engloutir les lettres, comme elles s'engloutissent entre elles : voir feast() dans lava.js. Une lettre est une seule matière, façon slime. lava.js choisit les bulles, blobs.js dessine.
// L'unité est la même partout : UNIT pixels de l'île. L'alphabet est dans font.js ou graffiti.js, de 0 à 10 de haut.
const FIRST = [3, 6];        // secondes avant la première fois, quand un morceau commence
const SPREAD = [.6, 1.5];    // entre deux fois : au hasard, autour de settings.visual.every
const READY = 6;             // avant l'heure, temps pendant lequel les bulles affluent
const STAY = .35;            // le temps de le lire : ensuite, le prochain 808 le referme
const LATEST = 20;           // sans basse, il se referme tout seul
const MEET = .62;            // part du trajet où les bulles poussées se touchent : la lettre commence à sortir
const CARVE = .4;             // temps pour qu'une lettre sorte du choc
const MELD = .2;             // pendant ce temps, la masse des bulles et la lettre se mélangent : aucun saut de l'une à l'autre
const FLOW = 1.1;            // la matière la plus proche de la bulle y coule d'abord, le reste s'étire derrière
const FULL = 9;              // au plus tard, tout est avalé
const CROSS = [6.5, 8.5];     // secondes pour traverser l'île quand aucune bulle ne monte, avec le tas : chaque lettre la sienne
const PACE = [.62, .85];      // sinon, vitesse de chaque lettre par rapport à une bulle moyenne : parmi les plus calmes, pour se lire
const SHORT = .68, ROOMY = 45;   // dans la pilule, encore un peu moins, sinon le mot sort avant d'être avalé ; hauteur où ça ne compte plus
const CASCADE = .07;         // d'une lettre à la suivante, en moyenne, dans un ordre à moitié au hasard
const JOIN = [.12, .24];     // d'une bulle à la suivante, dans une même lettre
const STEP = .9;             // la matière est une file de points serrés, qu'on ne distingue pas
const DRIP = [1.2, 4.2], BEADED = 6;      // longueur d'une coulure, et ses points
export const UNIT = 1.6, TALL = 13;       // hauteur d'une lettre, épaisseur comprise, dans le repère de l'alphabet
export const BEADS = 512, COLUMNS = 64;   // points au plus ; colonnes où le dessin les cherche
const REACH = 8;             // au-delà, un point ne se voit plus

const between = (low, high) => low + (high - low) * Math.random();
const ramp = t => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

// Vif dès le départ, puis doux : la matière chassée par le choc.
const burst = t => { const k = Math.min(1, Math.max(0, t)); return 1 - (1 - k ** 1.35) ** 2.6; };

// Une police : ses traits, et comment les épaissir.
//   wider, narrowest : élargissement des lettres, surtout des plus étroites, pour que leurs trous s'ouvrent
//   fat, sizes       : demi-épaisseur de la matière par rapport au trait, et ses limites
function font({ strokes, wider, narrowest, ...look }) {
  const letters = Object.fromEntries(Object.entries(strokes).map(([letter, lines]) => {
    const width = Math.max(...lines.flat().map(([x]) => x)), wide = width < 1.5 ? 1 : Math.max(wider, narrowest / width);
    return [letter, lines.map(line => line.map(([x, y, r]) => [(x - width / 2) * wide, y - 5, r]))];
  }));
  return { ...look, letters };
}
const FONTS = {
  hand: font({ strokes: FONT, wider: 1.35, narrowest: 7.6, fat: 3.6, sizes: [1.1, 1.55] }),
  graffiti: font({ strokes: GRAFFITI, wider: 1.12, narrowest: 6.8, fat: .72, sizes: [1.2, 1.7] }),
};
const chosen = () => FONTS[settings.visual.font] ?? FONTS.hand;

// Des points régulièrement espacés le long d'un trait.
function walk(stroke) {
  const long = stroke.reduce((sum, [x, y], i) => sum + (i ? Math.hypot(x - stroke[i - 1][0], y - stroke[i - 1][1]) : 0), 0);
  const count = Math.max(1, Math.round(long / STEP)), points = [];
  let i = 1, done = 0;
  for (let n = 0; n <= count; n++) {
    const at = long * n / count;
    let part = 0;
    for (; ; i++) {
      part = Math.hypot(stroke[i][0] - stroke[i - 1][0], stroke[i][1] - stroke[i - 1][1]) || 1e-6;
      if (done + part >= at || i === stroke.length - 1) break;
      done += part;
    }
    const t = Math.min(1, (at - done) / part);
    points.push([0, 1, 2].map(k => stroke[i - 1][k] + (stroke[i][k] - stroke[i - 1][k]) * t));
  }
  return points;
}

// Une main tremblante, jamais la même : chaque lettre est étirée, penchée, gondolée et inégale, au hasard.
function sloppy() {
  const [wide, high, lean, bow] = [between(.88, 1.16), between(.9, 1.1), between(-.16, .16), between(-.02, .02)];
  const waves = Array.from({ length: 3 }, (_, i) => ({ often: between(.28, .5) * (1 + i * .6), turn: between(0, 6.3), from: between(0, 6.3), much: between(.35, .75) / (1 + i * .5), to: between(0, 6.3) }));
  const lumps = [between(0, 6.3), between(0, 6.3), between(.35, .7), between(.35, .7)], heavy = between(-.03, .03);
  return (x, y, r) => {
    let px = x * wide - lean * y + bow * y * y, py = y * high;
    for (const { often, turn, from, much, to } of waves) {
      const s = Math.sin((x * Math.cos(turn) + y * Math.sin(turn)) * often + from) * much;
      px += s * Math.cos(to);
      py += s * Math.sin(to);
    }
    // Plus grasse par endroits, plus maigre à d'autres.
    const fat = 1 + heavy * y + .17 * Math.sin(x * lumps[2] + lumps[0]) + .17 * Math.sin(y * lumps[3] + lumps[1]);
    return [px, py, r * Math.max(.72, fat)];
  };
}

// Une lettre, et les bulles qui la font. `tall` : hauteur voulue ; `at` : son centre ; tout est en unités.
// `start` : quand la première bulle part ; `high` : hauteur de l'île. `bubbles` : [{ x, y, to, r, lasts, heart, skin, source }], poussées de `x`, `y` jusqu'à `to` ; `source` : la bulle de lava.js.
function carve(strokes, { fat, sizes }, { tall, at, bubbles, start, high }) {
  const scale = tall / TALL, tilt = between(-.12, .12), shaky = sloppy(), flow = between(0, 6.3), beads = [];
  const add = (px, py, thick, more) => {
    const hx = at[0] + (px - tilt * py) * scale, hy = at[1] + (py + tilt * px) * scale;
    beads.push({ hx, hy, r: thick * scale, eager: between(.8, 1.2), ...more });
  };
  for (const stroke of strokes) for (const [px, py, pr] of walk(stroke)) {
    const [sx, sy, thick] = shaky(px, py, Math.min(sizes[1], Math.max(sizes[0], pr * fat)));
    if (beads.some(bead => Math.hypot(bead.px - sx, bead.py - sy) < STEP * .55)) continue;
    add(sx, sy, thick, { px: sx, py: sy });
  }
  // Des coulures pendent là où rien ne passe en dessous.
  const drips = [], under = beads.filter(a => !beads.some(o => o.py > a.py + .8 && Math.abs(o.px - a.px) < 1.4)).sort(() => Math.random() - .5);
  for (const root of under) {
    if (drips.length > 1 || drips.some(drip => Math.abs(drip.root.px - root.px) < 2.2)) continue;
    drips.push({ root, most: between(...DRIP) * scale, len: 0, v: 0, often: between(.35, .8), from: between(0, 6.3) });
  }
  for (const drip of drips) for (let i = 1; i <= BEADED; i++) {
    const down = i / BEADED;            // large à la racine, fin au milieu, une goutte au bout
    add(drip.root.px, drip.root.py, .55 + .6 * (1 - down) ** 2 + .5 * Math.exp(-(((down - 1) / .2) ** 2)), { drip, down });
  }
  // Chaque point vient de la bulle la plus proche, et la remplit jusqu'à son bord ; en maigrissant, ils ouvrent les trous.
  const come = (bead, bubble) => {
    const dx = bead.hx - bubble.to[0], dy = bead.hy - bubble.to[1], away = Math.hypot(dx, dy) || .01, inside = Math.min(away, bubble.r * .22) / away;
    Object.assign(bead, { bubble, ox: dx * inside, oy: dy * inside, r0: bubble.r - away * inside });
  };
  const far = (bead, { to: [x, y] }) => Math.hypot(bead.hx - x, bead.hy - y);
  // Les bulles arrivent une à une. Une bulle qui porte deux lettres part avec la première.
  let turn = start;
  for (const bubble of bubbles) {
    bubble.start = Math.min(bubble.start ?? 99, turn);
    bubble.born = bubble.start + bubble.lasts * MEET;
    turn = bubble.start + between(...JOIN);
  }
  for (const bead of beads) come(bead, bubbles.reduce((a, o) => (far(bead, o) < far(bead, a) ? o : a)));
  for (const bubble of bubbles) if (!beads.some(bead => bead.bubble === bubble)) {
    beads.filter(bead => beads.filter(o => o.bubble === bead.bubble).length > 4).sort((a, z) => far(a, bubble) - far(z, bubble)).slice(0, 4).forEach(bead => come(bead, bubble));
  }
  // Son courant : elle monte par à-coups doux, se balance et penche, sans suivre les autres. Elle garde un peu de l'élan du choc.
  const [vx, vy] = [0, 1].map(i => bubbles.reduce((sum, o) => sum + o.to[i] - [o.x, o.y][i], 0) / bubbles.length);
  const drift = { t: 0, up: 0, vy: 0, pace: between(...PACE) * Math.min(1, SHORT + (1 - SHORT) * Math.max(0, high - 22) / (ROOMY - 22)), x: 0, y: 0, lean: 0, speed: Math.max(3, high - tall) / between(...CROSS), often: between(1, 1.9), from: between(0, 6.3), sway: between(.5, 1.5), slow: between(.7, 1.3), to: between(0, 6.3), roll: between(.04, .11),
    push: [Math.max(-2.5, Math.min(2.5, vx * .2)), Math.max(-2, Math.min(2, vy * .2))] };
  return { at, tall, drift, beads, drips, flow, scale, bubbles, born: Math.max(...bubbles.map(({ born }) => born)) };
}

export class Goo {
  constructor() {
    this.name = '';
    this.font = chosen();
    this.wait = between(...FIRST);
    this.letters = null;     // le nom en cours, ou rien
    this.state = 'off';      // 'shown', puis 'closing'
    this.due = false;        // l'heure est venue : il attend les bulles qu'il faut, et une basse
    this.pulse = 0;          // dernière basse, qui s'éteint
    this.age = 0;
    this.lift = null;        // vitesse de montée d'une bulle moyenne, en unités par seconde, ou rien
    this.time = 0;
    this.data = new Float32Array(BEADS * 4 * 4);
  }

  // Lettres à écrire, sans les espaces ; `gap` : un mot commence ici.
  text() { return [...this.name].flatMap((letter, i, all) => (letter === ' ' ? [] : [{ letter, gap: all[i - 1] === ' ' }])); }

  // Les bulles sont prêtes avant l'heure : la prochaine basse suffit, sans les faire attendre.
  hurry() { this.wait = Math.min(this.wait, 0); }

  // Les bulles doivent affluer : c'est bientôt l'heure.
  near() { return this.state === 'off' && this.playing && !!this.name && this.wait < READY; }

  // Avance d'un pas. Renvoie les bulles à rendre, quand le nom s'est refermé.
  step(dt, name, playing) {
    this.age += dt;
    this.time += dt;
    this.pulse *= Math.exp(-4.5 * dt);
    this.playing = playing;
    const other = name !== this.name || this.font !== chosen();
    if (other) {
      this.name = name;
      this.font = chosen();
      this.wait = between(...FIRST);
    }
    if (this.state === 'off') {
      if (playing && name) this.wait -= dt;
      this.due = playing && !!name && this.wait <= 0;
      return [];
    }
    if (this.state === 'shown' && (other || !name || this.age > LATEST)) this.close();
    if (this.state === 'shown' && this.age > 1 && this.letters.every(({ at, drift, tall }) => at[1] + drift.y < -tall)) return this.release();      // il a défilé jusqu'en haut
    this.move(dt);
    if (this.state !== 'closing') return [];
    if (this.age > FULL || this.letters.every(({ gone }) => gone)) return this.release();
    const spare = this.spare ?? [];
    this.spare = null;
    return spare;
  }

  // `places` : pour chaque lettre, dans l'ordre, où elle va et ses bulles. Voir carve().
  write(places, high) {
    const text = this.text(), last = text.length - 1;
    // De gauche à droite dans l'ensemble, mais jamais une par une comme une machine à écrire.
    const order = text.map((_, i) => ({ i, at: i / Math.max(1, last) + between(-.45, .45) })).sort((a, z) => a.at - z.at).map(({ i }) => i);
    const starts = [];
    order.reduce((at, i) => { starts[i] = at; return at + CASCADE * between(.3, 1.7); }, 0);
    this.letters = text.map(({ letter }, i) => carve(this.font.letters[letter], this.font, { ...places[i], start: starts[i], high }));
    this.ready = Math.max(...this.letters.map(({ born }) => born)) + CARVE + STAY;
    this.state = 'shown';
    this.due = false;
    this.age = 0;
  }

  // Le mot n'attend plus que d'être avalé, chaque lettre là où elle est.
  close() {
    this.state = 'closing';
    this.age = 0;
    // Les bulles pas encore arrivées reprennent leur route.
    this.spare = [...new Set(this.letters.flatMap(({ bubbles }) => bubbles))].filter(({ out }) => !out);
    for (const letter of this.letters) {
      letter.beads = letter.beads.filter(({ bubble }) => bubble.out);
      letter.gone = !letter.beads.length || letter.at[1] + letter.drift.y < -letter.tall * .5;
    }
  }

  // Une bulle touche la lettre : elle l'avale en commençant par le côté où elle est. `mouth` : { x, y, heart, skin }, tenu à jour par lava.js.
  bite(letter, mouth) {
    const away = letter.beads.map(({ x, y }) => Math.hypot(x - mouth.x, y - mouth.y)), near = Math.min(...away), far = Math.max(...away) - near || 1;
    letter.beads.forEach((bead, i) => { bead.rank = (away[i] - near) / far; });
    Object.assign(letter, { mouth, eaten: 0 });
  }

  // Le nom redevient des bulles, tout de suite.
  release() {
    if (!this.letters) return [];
    // Celles d'une lettre avalée sont passées dans la bulle qui l'a mangée.
    const left = this.letters.filter(({ gone, mouth }) => !gone && !mouth).flatMap(({ bubbles }) => bubbles), bubbles = [...new Set([...left, ...this.spare ?? []])];
    this.spare = null;
    this.letters = null;
    this.state = 'off';
    this.wait = settings.visual.every * between(...SPREAD);
    return bubbles;
  }

  // Basse pendant que le nom est là : la matière gonfle à peine et les gouttes s'étirent. Une fois lu, il se fait engloutir.
  hit(power) {
    if (this.state !== 'shown') return;
    if (this.age > this.ready) return this.close();
    this.pulse = Math.max(this.pulse, power);
    for (const { drips, scale } of this.letters) for (const drip of drips) drip.v += between(2, 7) * power * scale;
  }

  move(dt) {
    const closing = this.state === 'closing', t = this.time;
    for (const letter of this.letters) {
      const { beads, drips, flow, bubbles, scale, born, drift, at } = letter, past = this.age - born;
      const s = drift.t += dt, begun = ramp(s / .5), glide = 1 - Math.exp(-s / .55);
      // La même montée que les bulles, du choc jusqu'à la dernière bouchée, et jamais à vitesse constante.
      drift.vy = -(this.lift === null ? drift.speed : this.lift * drift.pace) * (1 + .4 * Math.sin(s * drift.often + drift.from)) * ramp(.4 + s / .4);
      drift.up += drift.vy * dt;
      drift.x = begun * drift.sway * Math.sin(s * drift.slow + drift.to) + drift.push[0] * glide;
      drift.y = drift.up + drift.push[1] * glide * Math.exp(-s / 2);
      drift.lean = begun * drift.roll * Math.sin(s * drift.slow * 1.3 + drift.from);
      // Le coup part fort, puis s'amortit : aucune ne rebondit.
      for (const bubble of bubbles) {
        const p = closing ? 1 : Math.min(1, Math.max(0, this.age - bubble.start) / bubble.lasts), e = 1 - (1 - p) ** 3, goal = bubble.to;
        bubble.cx = bubble.x + (goal[0] - bubble.x) * e + drift.x;
        bubble.cy = bubble.y + (goal[1] - bubble.y) * e + drift.y;
        bubble.gone = p;
        bubble.rush = Math.min(.3, Math.hypot(bubble.to[0] - bubble.x, bubble.to[1] - bubble.y) / bubble.r * .12) * Math.min(1, p * 8) * (1 - p) ** 2;
        bubble.past = closing ? 9 : this.age - bubble.born;
        bubble.out = bubble.past > 0;
        bubble.solid = ramp(bubble.past / MELD);      // 0 : encore une bulle ; 1 : un morceau de lettre
      }
      for (const drip of drips) {
        const goal = closing ? 0 : ramp((past - CARVE) / 1.6) * drip.most * (.35 + .65 * (.5 + .5 * Math.sin(t * drip.often + drip.from)));
        drip.v = (drip.v + (closing ? 90 : 26) * (goal - drip.len) * dt) * Math.exp(-(closing ? 12 : 4) * dt);
        drip.len = Math.max(0, drip.len + drip.v * dt);
      }
      const open = ({ eager, bubble }) => (closing ? 1 : burst(bubble.past / CARVE * eager));
      for (const bead of beads) {
        const k = open(bead), wave = .16 * scale * Math.sin(t * 1.4 + bead.hy * .5 + flow);
        const hang = bead.drip ? bead.down * bead.drip.len : 0;
        const x0 = bead.bubble.cx + bead.ox, y0 = bead.bubble.cy + bead.oy;
        const hx = bead.hx + drift.x - drift.lean * (bead.hy - at[1]), hy = bead.hy + drift.y + drift.lean * (bead.hx - at[0]);
        bead.x = x0 + (hx + wave - x0) * k;
        bead.y = y0 + (hy + hang - y0) * k;
        // Des renflements descendent lentement le long de la matière.
        const full = bead.r * (1 + .15 * Math.sin(bead.hy * 1.1 - t * 1.5 + bead.hx * .5 + flow) + .13 * this.pulse);
        bead.thick = bead.r0 + (full - bead.r0) * k;
        bead.settled = k;
        if (letter.mouth) this.sink(bead, letter);
      }
      // Serrés ou au même endroit, des points ne comptent pas double : la matière garde son épaisseur.
      const here = beads.filter(({ bubble, thick }) => bubble.out && thick > .02);
      for (const a of here) a.weight = Math.min(1, a.bubble.solid * 2.2) / here.reduce((sum, o) => sum + Math.exp(-((a.x - o.x) ** 2 + (a.y - o.y) ** 2) / 1.6), 0);
    }
  }

  // Un point de matière coule dans la bulle qui l'avale : il s'étire vers elle, prend sa couleur, et s'y perd.
  sink(bead, { mouth, eaten }) {
    const k = ramp(eaten * (1 + FLOW) - bead.rank * FLOW), dive = k ** 1.2;
    bead.x += (mouth.x - bead.x) * dive;
    bead.y += (mouth.y - bead.y) * dive;
    bead.thick *= 1 - ramp((k - .4) / .6);
    bead.settled = 1 - ramp(k * 1.6);
    bead.mouth = mouth;
  }

  // Les points, de gauche à droite : x, y, rayon, poids. Puis, par colonne, lesquels y regarder, et enfin leurs couleurs :
  // cœur et part du chemin faite, puis bord. `paint` : couleurs à un endroit, de 0 à 1. `wide`, `high` : l'île, en unités.
  pack(paint, wide, high) {
    const { data, time: t } = this, seen = this.letters.flatMap(({ beads }) => beads).filter(({ bubble, y, thick }) => bubble.out && thick > .02 && y > -REACH).slice(0, BEADS).sort((a, b) => a.x - b.x);
    if (!seen.length) return null;
    const left = seen[0].x - REACH, span = seen.at(-1).x + REACH - left;
    seen.forEach((bead, i) => {
      // Tout l'ensemble dérive : une lettre n'est jamais d'une seule teinte.
      const u = bead.x / wide - .5, v = bead.y / high - .5, { settled } = bead, bubble = bead.mouth ?? bead.bubble;
      const aim = paint(.5 + .5 * Math.sin(u * 3.4 + t * .5 + 1.1 * Math.sin(v * 1.6 - t * .43 + u * 2)), .5 + .3 * Math.sin(t * .37 + u * 4 + v * 2));
      const color = part => aim[part].map((n, c) => ((bubble[part]?.[c] ?? n) * (1 - settled) + n * settled) / 255);
      data.set([bead.x, bead.y, bead.thick, bead.weight], 4 * i);
      data.set([...color('heart'), settled], 4 * (2 * BEADS + i));
      data.set(color('skin'), 4 * (3 * BEADS + i));
    });
    let first = 0, last = 0;
    for (let c = 0; c < COLUMNS; c++) {
      const from = left + span * c / COLUMNS - REACH, to = left + span * (c + 1) / COLUMNS + REACH;
      while (first < seen.length && seen[first].x < from) first++;
      while (last < seen.length && seen[last].x < to) last++;
      data.set([first, last, 0, 0], 4 * (BEADS + c));
    }
    return { data, left, wide: span };
  }
}
