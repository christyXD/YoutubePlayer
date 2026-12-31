import { calm } from './settings.js';
import { spotsOf, tintsOf } from './tints.js';

// Le nom du morceau pris dans le slime : des lettres en plastique, noyées dedans, qui remontent une par une et dans le désordre.
// Du plastique solide et lisse : la souris les pousse sans les déformer, elles se poussent entre elles, et la matière ne les couvre que quand elles percent ou qu'elle les avale. Le dessin est dans sticky.js, à partir de TOYS.
// Longueurs en part de la hauteur de la toile, y vers le haut, comme dans sticky.js.
export const MOST = 26;                    // lettres à la fois
const CELL = 256, CAP = 144, FAT = 13;     // px : case d'une lettre, hauteur d'une capitale, trait qui l'arrondit
const REACH = 32;                          // px autour du bord où la distance est connue
const PUFF = 24;                           // px : largeur du bombé
const FIRST = [1.5, 3.5];                  // secondes avant la première fois, quand un morceau commence
const SPREAD = [.6, 1.5];                  // entre deux fois : au hasard, autour du réglage
const DRAIN = 2.2, SWALLOW = 2;           // secondes pour que le slime la quitte, et pour qu'il la recouvre
const NEXT = [.16, .8];                    // d'une lettre à la suivante : sur une basse, sinon après ce délai
const STAY = 5.5, EACH = .18;              // secondes à la surface, et en plus par lettre
const CANDY = ['#ffd21f', '#1557d8', '#ff5fa2', '#ff8420', '#e3242b', '#8a5cf0', '#18b8c9', '#f4f1ea'].map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));

const between = (a, b) => a + (b - a) * Math.random();
const ease = (value, target, seconds, dt) => value + (target - value) * (1 - Math.exp(-dt / seconds));

export const TOYS = `
uniform sampler2D glyphs;      // une case par lettre : distance au bord, bombé
uniform int many;
uniform float cells;
uniform vec4 toys[${MOST}];    // centre, demi-côté de la case, angle
uniform vec4 inks[${MOST}];    // couleur, et profondeur : 0 à la surface, 1 au fond
uniform vec4 signs[${MOST}];   // sa case, combien le slime la recouvre, 1 si elle s'enfonce, son hasard
// Un bloc de plastique vu de biais : une face plate au bord à peine cassé, et sa tranche. wall : 0 sur la face, 1 sur la tranche ;
// foot : du haut au pied de la tranche ; coat : le slime posé dessus à cet endroit, et lip, le bourrelet au bord de ce slime.
struct Toy { float cover, skirt, wall, foot, deep, coat, lip, dome; vec3 side, ink; vec2 spot; };
// Ce que le slime laisse sur elle : il quitte d'abord le haut et le milieu, coule vers le bas, et s'accroche en langues et en fils.
float coating(vec2 o, float tall, float much, float seed) {
  float tongue = .5 + 1.1 * noise(vec2(o.x * 3.6 + seed, o.y * 1.4 + much * 1.3)) + .22 * noise(vec2(o.x * 8. - seed, o.y * 2.6 + much * 2.));
  float thread = pow(1. - min(1., abs(noise(vec2(o.x * 2.6 + seed * 2., o.y * 1.7 + much * .6))) * 7.), 2.);
  float field = .4 * (1. - tall) + .36 * clamp(tongue, 0., 1.) + .24 * clamp(.5 - .55 * o.y, 0., 1.) + .3 * thread * 4. * much * (1. - much);
  return smoothstep(0., .3, field + much * 1.2 - 1.);
}
// Le bombé très flou, en quatre lectures : une seule laisserait voir des carrés dans les reflets.
float dome(vec2 uv) {
  vec2 size = vec2(textureSize(glyphs, 4)), t = uv * size - .5, f = fract(t), g = 1. - f;
  vec2 a = g * g * g / 6., d = f * f * f / 6., b = 2. / 3. - f * f * (1. - .5 * f), low = a + b, high = 1. - low;
  vec4 at = (floor(t).xyxy + vec4(b / low - .5, d / high + 1.5)) / size.xyxy;
  return low.y * (low.x * textureLod(glyphs, at.xy, 4.).y + high.x * textureLod(glyphs, at.zy, 4.).y)
    + high.y * (low.x * textureLod(glyphs, at.xw, 4.).y + high.x * textureLod(glyphs, at.zw, 4.).y);
}
float edgeAt(int i, vec2 q, float lod) {
  if (max(abs(q.x), abs(q.y)) > .98) return 0.;
  return textureLod(glyphs, vec2((signs[i].x + .5 + .5 * q.x) / cells, .5 - .5 * q.y), lod).x;
}
// La lettre à cet endroit. Au fond elle est floue, et la surface la fait onduler.
Toy toyAt(vec2 at, vec2 bend, float pixel) {
  Toy found = Toy(0., 0., 0., 0., 0., 0., 0., 0., vec3(0.), vec3(0.), vec2(0.));
  for (int i = 0; i < many; i++) {
    float z = toys[i].z, deep = clamp(inks[i].a, 0., 1.);
    vec2 o = at - toys[i].xy;
    if (z <= 0. || deep >= 1. || length(o) > z * 1.8 + .2) continue;
    if (dot(o, o) > z * z * 3.2) continue;
    o += bend * z * .6 * deep;
    float s = sin(toys[i].w), c = cos(toys[i].w), grain = ${CELL / 2}. * pixel / z;
    mat2 turn = mat2(c, -s, s, c);
    vec2 q = turn * o / z;
    // Son pied est plus loin de nous : on le voit décalé vers le bas, et vers le milieu de l'écran.
    vec2 away = (vec2(aspect, 1.) * .5 - toys[i].xy) * .22;                 // comme leanOf()
    vec2 lean = turn * (vec2(0., -.13) + away / max(1., length(away) / .08)) * (1. - deep);
    if (max(abs(q.x), abs(q.y)) > 1.25) continue;
    float skin = signs[i].y, veil = smoothstep(.72, .96, skin);
    float lod = max(0., log2(max(grain, .001))) + deep * 4. + veil * 2.6, edge = max(grain / ${2 * REACH}. * .75, .005) + .2 * deep + .14 * veil;
    vec2 uv = vec2((signs[i].x + .5 + .5 * q.x) / cells, .5 - .5 * q.y);
    bool within = max(abs(q.x), abs(q.y)) < .98;
    float top = edgeAt(i, q, lod), puff = within ? textureLod(glyphs, uv, lod).y : 0., foot = edgeAt(i, q - lean, lod + 1.);
    float coat = coating(o / z, puff, skin, signs[i].w), fade = smoothstep(.99, .86, max(abs(q.x), abs(q.y))), fade2 = smoothstep(.99, .86, max(abs(q.x - lean.x), abs(q.y - lean.y)));
    // Additionnés en douceur : le plus grand des deux laisserait un pli à leur rencontre.
    float round = 1. - (1. - smoothstep(.04, .52, top) * fade) * (1. - smoothstep(.04, .52, foot) * fade2);
    found.skirt = 1. - (1. - found.skirt) * (1. - round * (1. - deep) * (1. - .8 * veil));
    found.lip = max(found.lip, 4. * coat * (1. - coat) * smoothstep(.3, .6, max(top, foot)) * (1. - deep));
    // La peau qui se tend au-dessus d'elle avant de céder, et le creux qu'elle laisse en coulant.
    float wide = skin <= 0. || !within ? 0. : dome(uv) * smoothstep(.96, .7, max(abs(q.x), abs(q.y)));
    found.dome += wide * (signs[i].z > .5 ? skin * ((1. - deep) * (1. - deep) - .4 * sin(3.1416 * smoothstep(.25, 1., deep))) : skin * (1. - deep) * 1.3);
    // La face, puis la tranche : la première coupe du bloc qui passe par ici.
    float face = smoothstep(.5 - edge, .5 + edge, top), whole = face, down = 0.;
    vec2 hit = q;
    if (face < 1. && max(top, foot) > .02) {
      float last = top, best = top;
      bool met = false;
      for (int k = 1; k <= 12; k++) {
        float t = float(k) / 12., x = edgeAt(i, q - lean * t, lod);
        if (!met && x > .5) { met = true; down = t - (x - .5) / max(.001, x - last) / 12.; }
        else if (!met && x > best) down = t;
        best = max(best, x);
        last = x;
      }
      whole = max(face, smoothstep(.5 - edge, .5 + edge, best));
      hit = q - lean * down;
    }
    float seen = whole * (1. - found.cover);                               // les premières passent devant
    if (seen <= 0.) continue;
    vec2 e = vec2((6. + 5. * deep + grain) / ${CELL / 2}., 0.);
    float wall = 1. - face / whole;
    vec2 at2 = wall > .5 ? hit : q, climb = vec2(edgeAt(i, at2 - e, lod) - edgeAt(i, at2 + e, lod), edgeAt(i, at2 - e.yx, lod) - edgeAt(i, at2 + e.yx, lod));
    climb = climb * turn / max(length(climb), .004);                       // vers dehors, dans le sens de l'écran
    float broken = 1. - smoothstep(0., .08, top - .5);              // l'arête, à peine cassée
    vec3 side = normalize(mix(vec3(climb * broken * broken * 1.1, 1.), vec3(climb, .22), wall));
    found.cover += seen;
    found.wall += seen * wall; found.foot += seen * down * wall; found.deep += seen * deep; found.coat += seen * coat;
    found.side += seen * side; found.ink += seen * inks[i].rgb; found.spot += seen * o / z;
  }
  if (found.cover > 0.) {
    float all = 1. / found.cover;
    found.wall *= all; found.foot *= all; found.deep *= all; found.coat *= all; found.ink *= all; found.spot *= all;
    found.side = normalize(found.side);
  }
  return found;
}`;

// ---- Le dessin des lettres : grasses et rondes, comme en mousse ----------------------------------------------------

// Distance au carré, en px, au point plein le plus proche : d'abord par colonnes, puis par lignes. `part` : combien un point est
// plein, de 0 à 1 ; ceux du bord le sont à moitié, sans quoi il serait en escalier.
function squares(part) {
  const far = new Float64Array(CELL * CELL).map((_, i) => (part(i) <= 0 ? 1e9 : Math.max(0, .5 - part(i)) ** 2));
  const line = new Float64Array(CELL), low = new Int32Array(CELL), from = new Float64Array(CELL + 1);
  // Chaque point est le creux d'une parabole : on ne garde que les plus basses.
  for (const [step, next] of [[CELL, 1], [1, CELL]]) for (let k = 0; k < CELL; k++) {
    for (let i = 0; i < CELL; i++) line[i] = far[k * next + i * step];
    let last = 0;
    low[0] = 0; from[0] = -1e9; from[1] = 1e9;
    for (let i = 1; i < CELL; i++) {
      let cross;
      do { const j = low[last]; cross = (line[i] - line[j] + i * i - j * j) / (2 * (i - j)); } while (cross <= from[last] && --last > -1);
      low[++last] = i; from[last] = cross; from[last + 1] = 1e9;
    }
    for (let i = 0, n = 0; i < CELL; i++) {
      while (from[n + 1] < i) n++;
      far[k * next + i * step] = line[low[n]] + (i - low[n]) ** 2;
    }
  }
  return far;
}

const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
Object.assign(pen.canvas, { width: CELL, height: CELL });
const drawn = new Map();
// Rend { data, wide } : les px de sa case, et sa largeur en part d'une capitale.
function glyph(letter) {
  if (drawn.has(letter)) return drawn.get(letter);
  pen.clearRect(0, 0, CELL, CELL);
  Object.assign(pen, { font: `800 ${CAP / .727}px Inter, sans-serif`, textAlign: 'center', lineJoin: 'round', lineWidth: FAT, fillStyle: '#fff', strokeStyle: '#fff' });
  const line = CELL / 2 + CAP / 2, { width } = pen.measureText(letter), narrow = Math.min(1, (CELL - 24 - FAT) / width);
  pen.setTransform(narrow, 0, 0, 1, CELL / 2, 0);
  pen.fillText(letter, 0, line);
  pen.strokeText(letter, 0, line);
  pen.setTransform(1, 0, 0, 1, 0, 0);
  const { data } = pen.getImageData(0, 0, CELL, CELL), solid = i => data[4 * i + 3] / 255;
  const outside = squares(solid), inside = squares(i => 1 - solid(i)), tall = new Float32Array(CELL * CELL);
  for (let i = 0; i < tall.length; i++) {
    const away = 1 - Math.min(1, Math.sqrt(inside[i]) / PUFF);
    tall[i] = Math.sqrt(1 - away * away);
  }
  // Le milieu d'un trait n'est pas une arête.
  for (let pass = 0; pass < 3; pass++) for (const step of [2, 2 * CELL]) {
    const old = tall.slice();
    for (let i = 2 * step; i < tall.length - 2 * step; i++) tall[i] = (old[i - 2 * step] + old[i - step] + old[i] + old[i + step] + old[i + 2 * step]) / 5;
  }
  // Adoucie avant d'être arrondie à 256 niveaux : l'arête, agrandie, ne doit pas onduler.
  const reach = tall.map((_, i) => Math.sqrt(inside[i]) - Math.sqrt(outside[i]));
  for (let pass = 0; pass < 4; pass++) for (const step of [1, CELL]) {
    const old = reach.slice();
    for (let i = step; i < reach.length - step; i++) reach[i] = (old[i - step] + 2 * old[i] + old[i + step]) / 4;
  }
  // Ce qu'elle occupe vraiment dans sa case, de -1 à 1, y vers le haut.
  const box = [1, 1, -1, -1];
  for (let i = 0; i < reach.length; i++) if (reach[i] > 0) {
    const x = (i % CELL) / CELL * 2 - 1, y = 1 - Math.floor(i / CELL) / CELL * 2;
    if (x < box[0]) box[0] = x;
    if (y < box[1]) box[1] = y;
    if (x > box[2]) box[2] = x;
    if (y > box[3]) box[3] = y;
  }
  const pixels = new Uint8Array(4 * CELL * CELL);
  for (let i = 0; i < tall.length; i++) {
    pixels[4 * i] = 255 * Math.min(1, Math.max(0, .5 + reach[i] / (2 * REACH)));
    pixels[4 * i + 1] = 255 * tall[i];
  }
  const made = { pixels, box, wide: (width * narrow + FAT) / CAP };
  drawn.set(letter, made);
  return made;
}

// ---- Leur place ----------------------------------------------------------------------------------------------------

const TIGHT = .1, GAP = .55, LOOSE = 1.75, ROW = 1.5;   // entre deux lettres, entre deux mots, au plus d'écart pour remplir, d'une ligne à l'autre ; en capitales
const long = row => [...row].reduce((sum, letter) => sum + (letter === ' ' ? GAP : glyph(letter).wide + TIGHT), 0);

// Coupe un texte en `count` lignes à peu près égales, entre deux mots. Un mot seul ne se coupe que si `split`.
function rowsOf(text, count, split) {
  if (count === 1) return [text];
  const cuts = [...text].flatMap((letter, i) => (split || letter === ' ' ? [i] : [])).filter(i => i > 0);
  const rows = [];
  let from = 0;
  for (let k = 1; k < count; k++) {
    const goal = text.length * k / count, cut = cuts.filter(i => i > from).reduce((best, i) => (best === null || Math.abs(i - goal) < Math.abs(best - goal) ? i : best), null);
    if (cut === null) return null;
    rows.push(text.slice(from, cut).trim());
    from = cut;
  }
  return [...rows, text.slice(from).trim()].every(Boolean) ? [...rows, text.slice(from).trim()] : null;
}

// Le nom réparti dans les zones [x, y, largeur, hauteur], y vers le bas : { letter, x, y, cap }, dans l'ordre de lecture.
function lay(name, boxes) {
  const parts = boxes.length > 1 && name.length > 1 ? rowsOf(name, 2, !name.includes(' ')) ?? [name] : [name];
  return parts.flatMap((text, n) => {
    const [x, y, w, h] = boxes[n];
    let best = null;
    for (let count = 1; count <= 4; count++) {
      const rows = rowsOf(text, count, boxes.length > 1);
      if (!rows) continue;
      const cap = Math.min(w / Math.max(...rows.map(long)), h / (1.3 + ROW * (count - 1)), h * .74);
      if (!best || cap > best.cap * 1.04) best = { rows, cap };
    }
    const { rows, cap } = best, high = cap * ROW + Math.max(0, h - cap * (1.3 + ROW * (rows.length - 1))) / (rows.length + 1) * .6;
    return rows.flatMap((row, r) => {
      const stretch = Math.min(LOOSE, w / (long(row) * cap)), middle = y + h / 2 + (r - (rows.length - 1) / 2) * high;
      let at = x + w / 2 - long(row) * cap * stretch / 2;
      return [...row].flatMap(letter => {
        const wide = (letter === ' ' ? GAP : glyph(letter).wide + TIGHT) * cap * stretch, here = at + wide / 2;
        at += wide;
        return letter === ' ' ? [] : [{ letter, zone: boxes[n], x: here, y: middle, cap, spare: Math.max(0, h / rows.length - cap * 1.35) }];
      });
    });
  });
}

// Au hasard, mais jamais deux voisines de suite tant que c'est possible.
function scattered(count) {
  const left = Array.from({ length: count }, (_, i) => i), order = [];
  while (left.length) {
    const free = left.filter(i => Math.abs(i - (order.at(-1) ?? -9)) > 1), from = free.length ? free : left;
    order.push(...left.splice(left.indexOf(from[Math.floor(Math.random() * from.length)]), 1));
  }
  return order;
}

// ---- Des corps solides : posées au même niveau, elles se poussent et ne passent jamais l'une sur l'autre ------------

const SPACE = .035;                        // entre deux lettres, en part de leur demi-case
// Où tombe le pied du bloc, comme dans toyAt.
function leanOf({ x, y, deep }, aspect) {
  const ax = (aspect / 2 - x) * .22, ay = (.5 - y) * .22, far = Math.max(1, Math.hypot(ax, ay) / .08), up = 1 - Math.min(1, Math.max(0, deep));
  return [ax / far * up, (ay / far - .13) * up];
}
// Le rectangle, tourné avec elle, qui contient sa face et sa tranche.
function bodyOf(pose, aspect) {
  const { x, y, z, angle, box } = pose, c = Math.cos(angle), s = Math.sin(angle), [lx, ly] = leanOf(pose, aspect), u = c * lx + s * ly, v = c * ly - s * lx;
  const [x0, x1, y0, y1] = [box[0] + Math.min(0, u) - SPACE, box[2] + Math.max(0, u) + SPACE, box[1] + Math.min(0, v) - SPACE, box[3] + Math.max(0, v) + SPACE], mx = (x0 + x1) / 2 * z, my = (y0 + y1) / 2 * z;
  return { x: x + c * mx - s * my, y: y + s * mx + c * my, w: (x1 - x0) / 2 * z, h: (y1 - y0) / 2 * z, c, s };
}
// Le plus court chemin pour séparer deux rectangles tournés : [x, y] à ajouter au second, ou rien s'ils ne se touchent pas.
function overlap(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.hypot(dx, dy) > Math.hypot(a.w, a.h) + Math.hypot(b.w, b.h)) return null;
  let least = Infinity, way = null;
  for (const [nx, ny] of [[a.c, a.s], [-a.s, a.c], [b.c, b.s], [-b.s, b.c]]) {
    const span = ({ w, h, c, s }) => w * Math.abs(nx * c + ny * s) + h * Math.abs(ny * c - nx * s);
    const gap = dx * nx + dy * ny, deep = span(a) + span(b) - Math.abs(gap);
    if (deep <= 0) return null;
    if (deep < least) { least = deep; way = [nx * Math.sign(gap || 1), ny * Math.sign(gap || 1)]; }
  }
  return way.map(n => n * least);
}
// Écarte les poses qui se touchent, chacune de sa moitié. `within` les garde dans leur zone. Rend vrai si plus rien ne se touche.
function settle(poses, aspect, rounds, within) {
  for (let round = 0; round < rounds; round++) {
    const bodies = poses.map(pose => bodyOf(pose, aspect));
    const move = (i, x, y) => { poses[i].x += x; poses[i].y += y; bodies[i].x += x; bodies[i].y += y; };
    let touched = false;
    for (let i = 0; i < poses.length; i++) for (let j = i + 1; j < poses.length; j++) {
      const push = overlap(bodies[i], bodies[j]);
      if (!push) continue;
      if (Math.hypot(...push) > 2e-4) touched = true;
      const heavy = poses[i].z ** 2 / (poses[i].z ** 2 + poses[j].z ** 2);      // une grande bouge moins
      move(i, -push[0] * (1 - heavy) * 1.02, -push[1] * (1 - heavy) * 1.02);
      move(j, push[0] * heavy * 1.02, push[1] * heavy * 1.02);
    }
    if (within) poses.forEach((pose, i) => {
      const { x, y, w, h, c, s } = bodies[i], [x0, y0, x1, y1] = within[i], a = w * Math.abs(c) + h * Math.abs(s), b = w * Math.abs(s) + h * Math.abs(c);
      const back = [x1 - x0 < 2 * a ? 0 : Math.max(0, x0 + a - x) + Math.min(0, x1 - a - x), y1 - y0 < 2 * b ? 0 : Math.max(0, y0 + b - y) + Math.min(0, y1 - b - y)];
      if (Math.hypot(...back) > 2e-4) touched = true;
      move(i, ...back);
    });
    if (!touched) return true;
  }
  return false;
}

// ---- Leurs couleurs ------------------------------------------------------------------------------------------------

const apart = (a, b) => Math.hypot(...a.map((n, i) => n - b[i]));
// `inks` : 'cover' (l'ambiance de la pochette), 'candy' (du plastique de toutes les couleurs) ou 'base'. Une par lettre, toutes
// différentes, et jamais celle du slime.
function dip(count, inks, cover, slime) {
  let colors;
  if (inks === 'candy') colors = [...CANDY].sort(() => Math.random() - .5);
  else {
    const tints = inks === 'cover' && cover ? cover : tintsOf({ match: true }), kept = tints.spots, { patch } = tints, side = Math.sqrt(patch.length / 3);
    colors = spotsOf(tints, Math.min(12, Math.max(4, count))).map(([u, v]) => { const i = 3 * (Math.floor(v * side) * side + Math.floor(u * side)); return patch.slice(i, i + 3); });
    tints.spots = kept;                    // les bulles gardent les leurs
    // L'image floue délave : on leur rend leur éclat.
    colors = colors.map(color => {
      const most = Math.max(...color, 1), mean = color.reduce((a, b) => a + b) / 3, lit = Math.max(1, 170 / most);
      return color.map(n => Math.min(255, Math.max(0, (mean + (n - mean) * 1.45) * lit)));
    });
  }
  const chosen = [];
  for (let i = 0; i < count; i++) {
    const first = colors[i % colors.length];
    let color = first;
    for (let k = 1; k < 9 && (apart(color, slime) < 95 || chosen.some(one => apart(one, color) < 42)); k++) {
      const part = Math.ceil(k / 2) * .19, goal = k % 2 ? 255 : 0;
      color = first.map(n => n + (goal - n) * part);
    }
    chosen.push(color);
  }
  return chosen;
}

export class Letters {
  constructor() {
    this.wait = between(...FIRST);
    this.list = [];            // { letter, x, y, z, angle, ink, deep, speed, goal }
    this.queue = [];           // celles qui doivent encore bouger
    this.rising = false;
    this.since = 0;
    this.name = '';
    this.fit = 1;              // leur taille, quand elles manquent de place
  }

  // Il en reste à dessiner.
  get shown() { return this.list.some(one => one.deep < 1); }
  // Les cases à mettre dans l'image, une par lettre différente.
  get cells() { return [...new Set(this.list.map(one => one.letter))]; }

  // `word` : { name, boxes, every, inks, cover, playing }, les zones en px CSS ; ou rien. `tall` : hauteur de la toile. `slime` : sa couleur.
  // `cone` : la masse qui bondit, voir sticky.js ; elle les jette vers nous, moins fort que la matière. `hand` : { x, y, vx, vy, grip }, la souris dans la matière.
  step(dt, word, hit, tall, slime, aspect, cone, hand) {
    const name = word?.name ?? '';
    if (name !== this.name) {              // autre morceau, ou plus de place pour lui : ce qui est là replonge
      if (this.list.length) this.sink();
      if (!this.shown) { this.name = name; this.list = []; this.queue = []; this.wait = between(...FIRST); }
    } else if (!this.list.length && name && word.playing) {
      this.wait -= dt;
      // Une lettre dessinée par image, avant d'en avoir besoin : toutes d'un coup, ça se verrait.
      const missing = [...name].find(letter => letter !== ' ' && !drawn.has(letter));
      if (missing) glyph(missing);
      else if (this.wait <= 0) this.begin(word, slime);
    }
    if (!this.list.length) return;
    const fresh = name === this.name;
    if (fresh) this.places(name, word.boxes, tall, aspect).forEach(({ x, y, z }, i) => {
      const one = this.list[i];
      if (one.z) { one.x = ease(one.x, x, .12, dt); one.y = ease(one.y, y, .12, dt); one.z = ease(one.z, z, .12, dt); }
      else Object.assign(one, { x, y, z });
    });
    // L'une après l'autre, chacune sur une basse, ou au bout d'un moment.
    this.since += dt;
    if (this.queue.length && this.since > NEXT[0] && (hit > 0 || this.since > this.pause)) {
      const one = this.list[this.queue.shift()];
      one.goal = this.rising ? 0 : 1.12;
      this.since = 0;
      this.pause = this.rising ? between(.45, NEXT[1]) : between(.16, .4);
    } else if (!this.queue.length && this.rising && this.since > STAY + EACH * this.list.length) this.sink();
    for (const one of this.list) {
      one.age += dt;
      if (calm) { one.deep = ease(one.deep, one.goal, .4, dt); one.coat = 0; continue; }
      // Elle pousse la peau, qui la suit, puis craque et coule. Au départ, le slime grimpe d'abord sur elle, puis l'aspire.
      const leaving = one.goal > 0 && one.deep < 1, most = one.goal ? 1 : one.deep < .3 ? 0 : 1;
      one.coat = most > one.coat ? Math.min(most, one.coat + dt / SWALLOW) : Math.max(most, one.coat - dt / DRAIN);
      const aim = leaving && one.coat < .93 ? .1 * one.coat : one.goal, pull = aim > .5 ? 2.3 : one.pull;
      for (let i = 0; i < 2; i++) {
        one.speed += (pull * pull * (aim - one.deep) - 2 * (one.goal ? 1 : .6) * pull * one.speed) * dt / 2;
        one.deep += one.speed * dt / 2;
      }
    }
    this.jostle(dt, aspect, cone, hand);
    if (!this.rising && !this.queue.length && !this.shown) { this.list = []; this.wait = (word?.every ?? 20) * between(...SPREAD); }
  }

  // Leur place au calme : au hasard autour de leur ligne, puis écartées. Trop serrées, elles rapetissent toutes un peu.
  places(name, boxes, tall, aspect) {
    const key = [name, boxes, tall, aspect].join();
    if (this.key === key) return this.spots;
    this.key = key;
    const laid = lay(name, boxes).slice(0, this.list.length), within = laid.map(({ zone: [x, y, w, h] }) => [x / tall, 1 - (y + h) / tall, (x + w) / tall, 1 - y / tall]);
    this.walls = within.map(([x0, y0, x1, y1]) => [x0 - .025, y0 - .025, x1 + .025, y1 + .025]);     // un peu de jeu quand on les bouscule
    for (let size = 1; size > .5; size *= .93) {
      this.spots = laid.map((spot, i) => {
        const one = this.list[i], cap = spot.cap * size;
        return { x: (spot.x + one.dx * cap) / tall, y: 1 - (spot.y + one.dy * (cap * .16 + spot.spare * .32)) / tall, z: cap * one.big * CELL / CAP / 2 / tall, angle: one.angle, deep: 0, box: glyph(one.letter).box };
      });
      // Le nom doit rester lisible : sur une ligne, chacune reste à droite de la précédente.
      const read = () => this.spots.every((spot, i) => !i || laid[i].y !== laid[i - 1].y || laid[i].zone !== laid[i - 1].zone || spot.x - this.spots[i - 1].x > .3 * (glyph(this.list[i].letter).wide + glyph(this.list[i - 1].letter).wide) * CAP / CELL * 2 * spot.z);
      if (settle(this.spots, aspect, 30, within) && read()) break;
    }
    return this.spots;
  }

  // Lourdes et prises dans la pâte : la souris les entraîne, elles reviennent lentement, et poussent celles qu'elles touchent.
  jostle(dt, aspect, cone, hand) {
    const sway = calm ? 0 : 1, time = Math.min(dt, .05);
    for (const one of this.list) {
      if (hand?.grip > .01 && one.deep < .6) {
        const ox = one.x + one.ox - hand.x, oy = one.y + one.oy - hand.y, hold = 1 - Math.exp(-time * 10 * hand.grip * Math.exp(-((Math.hypot(ox, oy) / (one.z * .8 + .03)) ** 2)));
        one.vx += (hand.vx * .8 - one.vx) * hold;
        one.vy += (hand.vy * .8 - one.vy) * hold;
        one.spin += Math.max(-1, Math.min(1, (oy * hand.vx - ox * hand.vy) / one.z ** 2 * .5)) * hold * .5;
      }
      one.vx += (-7 * one.ox - 4.5 * one.vx) * time;
      one.vy += (-7 * one.oy - 4.5 * one.vy) * time;
      one.spin += (-7 * one.turn - 4.5 * one.spin) * time;
      one.ox += one.vx * time;
      one.oy += one.vy * time;
      one.turn += one.spin * time;
    }
    this.poses = this.list.map(one => {
      const x = one.x + one.ox, y = one.y + one.oy, out = Math.max(0, -one.deep), under = Math.max(0, one.deep);     // sortie d'un peu trop, elle est plus près de nous
      const near = cone ? 1 + .5 * Math.max(-.5, cone.h) * Math.exp(-1.2 * (Math.hypot(x - cone.x, y - cone.y) / cone.r) ** 4) : 1, from = cone ?? { x: 0, y: 0 };
      return { x: from.x + (x - from.x) * near + sway * .035 * one.z * Math.sin(one.age * .7), y: from.y + (y - from.y) * near + sway * .05 * one.z * Math.sin(one.age * .9 + 2), z: near * one.z * (1 + .5 * out - .16 * under),
        angle: one.angle + one.turn + sway * .05 * Math.sin(one.age * .8 + 1) + .5 * under * Math.sign(one.angle), deep: one.deep, box: glyph(one.letter).box };
    });
    const before = this.poses.map(({ x, y }) => [x, y]);
    // Une basse les gonfle : quand il n'y a plus la place, elles gonflent moins.
    this.fit = ease(this.fit, 1, .35, dt);
    for (const pose of this.poses) pose.z *= this.fit;
    for (let tries = 0; !settle(this.poses, aspect, 10, this.walls) && tries < 10; tries++) {
      this.fit *= .98;
      for (const pose of this.poses) pose.z *= .98;
    }
    // Poussée, elle garde l'écart et un peu d'élan.
    this.poses.forEach(({ x, y }, i) => {
      const one = this.list[i], px = x - before[i][0], py = y - before[i][1];
      one.ox += px; one.oy += py;
      one.vx += Math.max(-.6, Math.min(.6, px / Math.max(.004, time))) * .15;
      one.vy += Math.max(-.6, Math.min(.6, py / Math.max(.004, time))) * .15;
    });
  }

  begin(word, slime) {
    this.key = null;
    const spots = lay(word.name, word.boxes).slice(0, MOST), colors = dip(spots.length, word.inks, word.cover, slime);
    this.list = spots.map(({ letter }, i) => ({ letter, ink: colors[i], deep: 1.12, speed: 0, goal: 1.12, coat: 1, seed: between(0, 40), z: 0, age: between(0, 9), pull: between(2.6, 4),
      big: between(.9, 1.12), angle: between(-.3, .3), dx: between(-.05, .05), dy: between(-1, 1), ox: 0, oy: 0, vx: 0, vy: 0, turn: 0, spin: 0 }));
    this.queue = scattered(this.list.length);
    this.rising = true;
    this.since = 0;
    this.pause = 1;
  }

  sink() {
    if (!this.rising) return;
    this.rising = false;
    this.queue = scattered(this.list.length);
    this.since = 0;
    this.pause = .3;
  }

  // Ce que les lettres donnent au dessin : place, demi-côté et angle ; couleur et profondeur ; case.
  rows(cells) {
    return this.list.map((one, i) => {
      const { x, y, z, angle } = this.poses[i];
      return { toy: [x, y, z, angle], ink: [...one.ink.map(n => n / 255), one.deep], sign: [cells.indexOf(one.letter), one.coat, this.rising ? 0 : 1, one.seed] };
    });
  }
}

// Toutes les cases côte à côte, pour une texture : { pixels, width, height }.
export function sheet(cells) {
  const width = CELL * cells.length, pixels = new Uint8Array(4 * width * CELL);
  cells.forEach((letter, n) => {
    const { pixels: own } = glyph(letter);
    for (let y = 0; y < CELL; y++) pixels.set(own.subarray(4 * y * CELL, 4 * (y + 1) * CELL), 4 * (y * width + n * CELL));
  });
  return { pixels, width, height: CELL };
}
