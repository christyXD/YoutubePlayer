import { colorsNow, isRainbow, turned } from './rainbow.js';
import { HEATS } from './heat.js';
import { colorOf, isLight, live, rgb, smooth } from './settings.js';

// Les teintes d'un élément coloré : lave, bulles, halo, onde, barres. Elles viennent d'une pochette (music.js)
// ou d'une couleur des réglages (tintsOf), toujours sous la même forme :
//   tones : la couleur principale, puis les suivantes s'il y en a
//   stops : quatre couleurs de gauche à droite, pour un aplat
//   patch : une image floue de PATCH × PATCH couleurs, pour les effets à plusieurs teintes
export const PATCH = 16;
const TURN = 34;             // degrés entre une couleur et ses voisines
const PLACES = [[.24, .26], [.76, .3], [.7, .78], [.22, .72]], SPREADING = .2;   // taches de l'image floue, et leur étendue

// Couleur de l'image floue au point (u, v), de 0 à 1.
export function pick(patch, u, v) {
  const place = n => Math.min(PATCH - 1.001, Math.max(0, n * PATCH - .5));
  const x = place(u), y = place(v), i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j;
  const at = (col, row, c) => patch[3 * (row * PATCH + col) + c];
  return [0, 1, 2].map(c => (at(i, j, c) * (1 - s) + at(i + 1, j, c) * s) * (1 - t)
    + (at(i, j + 1, c) * (1 - s) + at(i + 1, j + 1, c) * s) * t);
}

// La même couleur, un peu plus loin sur le cercle des teintes. Un gris reste gris.
function turn([r, g, b], degrees) {
  const a = degrees * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), side = (1 - cos) / 3, lean = Math.sqrt(1 / 3) * sin;
  const row = (x, y, z) => Math.min(255, Math.max(0, x * (cos + side) + y * (side - lean) + z * (side + lean)));
  return [row(r, g, b), row(g, b, r), row(b, r, g)];
}

// Part de chaque couleur à chaque point de l'image floue.
const PARTS = Array.from({ length: PATCH * PATCH }, (_, n) => {
  const x = n % PATCH, y = Math.floor(n / PATCH);
  const near = PLACES.map(([u, v]) => Math.exp(-(((x + .5) / PATCH - u) ** 2 + ((y + .5) / PATCH - v) ** 2) / (2 * SPREADING ** 2)));
  const total = near.reduce((sum, n) => sum + n);
  return near.map(n => n / total);
});
const patchFrom = colors => PARTS.flatMap(near => [0, 1, 2].map(c => colors.reduce((sum, color, i) => sum + color[c] * near[i], 0)));

// L'arc-en-ciel qui coule garde les mêmes objets, repeints sur place : chaque effet le suit sans croire à un nouveau son.
function repaint(tints, colors) {
  const patch = patchFrom(colors);
  tints.tones.forEach((tone, i) => tone.splice(0, 3, ...colors[i]));   // `stops` est la même liste
  for (let i = 0; i < patch.length; i++) tints.patch[i] = patch[i];
}

// Gardées : la même couleur donne toujours le même objet, on reconnaît ainsi un changement.
const known = new Map();
export function tintsOf(part) {
  const rainbow = isRainbow(part), at = turned(), key = rainbow ? `rainbow ${rainbow} ${live.heats?.id ?? ''}` : colorOf(part);
  if (!known.has(key)) {
    if (known.size > 40) known.clear();
    const colors = colorsNow(rainbow), main = rgb(colorOf(part));
    known.set(key, rainbow
      ? { rainbow, at, tones: colors, stops: colors, patch: patchFrom(colors) }
      : { tones: [main], stops: Array(4).fill(main), patch: patchFrom([main, turn(main, TURN), main.map(n => n * .5), turn(main, -TURN)]) });
  }
  const tints = known.get(key);
  if (rainbow && tints.at !== at) {
    tints.at = at;
    repaint(tints, colorsNow(rainbow));
  }
  return tints;
}

// Sans deuxième couleur sur la pochette, une voisine de la première : plus froide, ou plus rouge si elle est chaude.
// Un gris n'a pas de voisine : il reste gris.
export const neighbour = ([r, g, b]) => {
  const high = Math.max(r, g, b, 1), hue = Math.min(1, (high - Math.min(r, g, b)) / high / .5);
  if (r === high) return [r, g * (1 - .45 * hue), b * (1 - .2 * hue)];   // jaune vers orange, orange vers rouge
  return [r * (1 - .5 * hue), g + (b * .1 - g * .2) * hue, b];
};

// `count` points de l'image floue aux couleurs les plus différentes possible, la plus vive d'abord.
export function spotsOf(tints, count) {
  if (tints.spots?.length === count) return tints.spots;
  const cells = [];
  for (let y = 1; y < PATCH - 1; y++) for (let x = 1; x < PATCH - 1; x++) {
    const spot = [(x + .5) / PATCH, (y + .5) / PATCH], color = pick(tints.patch, ...spot);
    cells.push({ spot, color, far: Math.max(...color) - Math.min(...color) });
  }
  const chosen = [];
  while (chosen.length < count) {
    const next = cells.reduce((best, cell) => (cell.far > best.far ? cell : best));
    for (const cell of cells) {
      const gap = Math.hypot(...cell.color.map((n, c) => n - next.color[c]));
      cell.far = chosen.length ? Math.min(cell.far, gap) : gap;
    }
    chosen.push(next.spot);
  }
  return tints.spots = chosen;
}

// Les coloris thermiques d'après une pochette, sans la recopier : ses couleurs vont de la plus froide à la plus chaude,
// chacune glisse un peu vers le bleu ou vers l'orangé, davantage si la pochette n'a qu'une teinte, et gardent les zones sombres et claires de la rampe d'origine, avec un reste de ses couleurs.
const LEANS = [20, 58], COLD = 225, HOT = 28, REMAINS = .16;     // degrés, pour une pochette variée ou d'une seule teinte ; part de la couleur d'origine
const hueOf = ([r, g, b]) => (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI + 360) % 360;
const between = (from, to) => ((to - from) % 360 + 540) % 360 - 180;      // le plus court chemin
const toward = (color, hue, most) => { const way = between(hueOf(color), hue); return turn(color, Math.sign(way) * Math.min(Math.abs(way), most)); };
const glow = ([r, g, b]) => .299 * r + .587 * g + .114 * b;
// La couleur ramenée à cette lumière. Trop vive pour y arriver, elle va vers le blanc.
const lit = (color, light) => {
  const now = Math.max(1, glow(color)), scaled = color.map(n => n * light / now), over = Math.max(...scaled);
  if (over <= 255) return scaled;
  const held = scaled.map(n => n * 255 / over), white = Math.min(1, Math.max(0, (light - glow(held)) / Math.max(1, 255 - glow(held))));
  return held.map(n => n + (255 - n) * white * .35);
};
const vivify = color => {
  const low = Math.min(...color), high = Math.max(...color), hue = (high - low) / Math.max(1, high);
  if (high === low) return color;
  const pure = color.map(n => (n - low) * high / (high - low)), part = .6 * smooth(.08, .3, hue);     // un gris reste gris
  return color.map((n, c) => n + (pure[c] - n) * part);
};
const heats = new WeakMap();
let made = 0;
export function heatsOf(tints) {
  if (heats.has(tints)) return heats.get(tints);
  const seen = spotsOf(tints, 5).map(spot => vivify(pick(tints.patch, ...spot)));
  seen.sort((a, b) => (a[0] - a[2]) / Math.max(...a, 1) - (b[0] - b[2]) / Math.max(...b, 1));
  const wide = Math.max(...seen.flatMap(a => seen.map(b => Math.abs(between(hueOf(a), hueOf(b)))))), most = LEANS[1] + (LEANS[0] - LEANS[1]) * smooth(30, 110, wide);
  const own = { id: ++made };
  for (const [name, { ramp }] of Object.entries(HEATS)) {
    const round = String(ramp[0]) === String(ramp.at(-1)), last = ramp.length - 1;
    const colors = ramp.map((color, i) => {
      const at = round ? 1 - Math.abs(2 * i / last - 1) : i / last, place = at * (seen.length - 1), j = Math.min(seen.length - 2, Math.floor(place));
      const hue = toward(vivify(seen[j].map((n, c) => n + (seen[j + 1][c] - n) * (place - j))), at < .5 ? COLD : HOT, most * Math.abs(2 * at - 1));
      const light = glow(color) < 12 ? glow(color) : Math.max(glow(color), 132 * smooth(.5, .8, at));     // un orangé sombre serait marron
      return lit(hue.map((n, c) => n + (color[c] - n) * REMAINS), light);
    });
    if (round) colors[last] = [...colors[0]];
    const tone = lit(colors.reduce((best, color) => (Math.max(...color) - Math.min(...color) > Math.max(...best) - Math.min(...best) ? color : best)), 150);
    own[name] = { ramp: colors, tone: `#${tone.map(n => Math.round(n).toString(16).padStart(2, '0')).join('')}` };
  }
  heats.set(tints, own);
  return own;
}

export const secondOf = ({ tones }) => tones[1] ?? neighbour(tones[0]);

// Sur le fond clair, une couleur pâle disparaît : on la fonce, sans changer sa teinte.
const DEEPEST = 158;
const deeper = color => {
  const light = .299 * color[0] + .587 * color[1] + .114 * color[2];
  return light > DEEPEST ? color.map(n => n * DEEPEST / light) : color;
};
const deepened = new WeakMap();
export function onPaper(tints) {
  if (!isLight()) return tints;
  if (!deepened.has(tints)) {
    const { tones, stops, patch } = tints, map = [];
    for (let i = 0; i < patch.length; i += 3) map.push(...deeper(patch.slice(i, i + 3)));
    const deep = { ...tints, tones: tones.map(color => [...deeper(color)]), patch: map, spots: null };
    deepened.set(tints, { ...deep, stops: tints.rainbow ? deep.tones : stops.map(deeper) });
  }
  const deep = deepened.get(tints);
  if (tints.rainbow && deep.at !== tints.at) {
    deep.at = tints.at;
    repaint(deep, tints.tones.map(deeper));
  }
  return deep;
}

// L'arc-en-ciel a quatre couleurs : en dégradé granuleux, il se peint comme une image floue.
export const styleOf = (texture, tints) => (tints.rainbow && texture === 'grain' ? 'cover' : texture);

// Fond d'une barre, en image fixe : le grain n'y bouge pas.
const WIDE = 340, HIGH = 46;
export function barOf(tints, texture) {
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH });
  const context = canvas.getContext('2d'), image = context.createImageData(WIDE, HIGH), style = styleOf(texture, tints);
  const [main] = tints.tones, second = secondOf(tints);
  for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) {
    const u = x / WIDE, noise = Math.random() - .5;
    let from = main, to = second, part = smooth(.1, 1, u + noise * .5), grain = .16;
    if (style === 'cover') {
      const v = .5 + .3 * Math.sin(u * 7) + .25 * (y / HIGH - .5);
      from = pick(tints.patch, .08 + .84 * u, v);
      to = pick(tints.patch, .08 + .84 * u + .16, 1 - v);
      part = smooth(.2, .8, y / HIGH + noise);
    } else if (style === 'smooth') {
      const at = Math.min(2.999, u * 3), i = Math.floor(at);
      [from, to, part, grain] = tints.rainbow ? [tints.stops[i], tints.stops[i + 1], at - i, 0] : [main, main, 0, 0];
    }
    const n = 4 * (y * WIDE + x);
    for (let c = 0; c < 3; c++) image.data[n + c] = (from[c] + (to[c] - from[c]) * part) * (1 + noise * grain);
    image.data[n + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return `url(${canvas.toDataURL()})`;
}

// Le même grain, seul : une tuile claire et foncée, à poser sur un dégradé.
let tile = null;
export function grit() {
  if (tile) return tile;
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const context = canvas.getContext('2d'), image = context.createImageData(128, 128);
  for (let i = 0; i < image.data.length; i += 4) {
    const noise = Math.random() - .5;
    image.data.fill(noise > 0 ? 255 : 0, i, i + 3);
    image.data[i + 3] = Math.abs(noise) * 44;
  }
  context.putImageData(image, 0, 0);
  return tile = `url(${canvas.toDataURL()})`;
}
