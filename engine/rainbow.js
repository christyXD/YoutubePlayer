import { HEATS } from './heat.js';
import { calm, css, live, rgb, settings, vivid } from './settings.js';

// Les quatre couleurs de Gemini.
const RED = '#f94543', BLUE = '#3186ff', GREEN = '#08b962', YELLOW = '#fabc12';

const SPREAD = [GREEN, YELLOW, RED, BLUE];   // de gauche à droite

// Le dégradé d'un élément : faux, vrai pour l'arc-en-ciel, ou le nom d'un coloris thermique (heat.js). Partout ici, `kind`.
export const isRainbow = part => (part.match ? vivid() : part.rainbow);

// En mouvement, les couleurs coulent en boucle et fondent l'une dans l'autre. Une seule horloge pour toute l'app.
// Entre rouge et bleu, un mélange simple serait gris : on passe par un violet.
const LOOP = [GREEN, '#a5cc1f', YELLOW, '#ff8a2b', RED, '#b45fe0', BLUE, '#14a9b8'].map(rgb);

// Ce qu'il faut pour peindre un dégradé : quatre couleurs fixes, toute la rampe, la boucle qui coule, et ce qu'on en voit à la fois.
const gemini = { four: SPREAD.map(rgb), ramp: SPREAD.map(rgb), loop: LOOP, reach: .75 };
const made = new WeakMap();
function paletteFrom({ ramp }) {
  if (made.has(ramp)) return made.get(ramp);
  const round = String(ramp[0]) === String(ramp.at(-1)), colors = ramp.filter(color => Math.max(...color) > 20);     // le noir éteindrait un bouton
  if (round) colors.pop();
  const loop = round ? colors : [...colors, ...colors.slice(1, -1).reverse()];     // aller-retour : aucune coupure
  const own = { four: [0, 1, 2, 3].map(i => colors[Math.round(i / 3 * (colors.length - 1))]), ramp: colors, loop, reach: (colors.length - 1) / loop.length };
  made.set(ramp, own);
  return own;
}
// Pendant la musique, un thermique peut prendre les couleurs de la pochette.
export const paletteOf = kind => (HEATS[kind] ? paletteFrom((live.heats ?? HEATS)[kind]) : gemini);
const SAMPLES = 12;          // couleurs d'un dégradé : assez pour qu'on n'y voie aucun angle
let turn = 0;                // tours faits depuis le début
export const flowing = () => settings.drift.on && !calm;
export function flow(dt) { if (flowing()) turn += dt / settings.drift.seconds; }
export const turned = () => (flowing() ? turn : null);

// Couleur à `at` : 0 le vert, 1/4 le jaune, 1/2 le rouge, 3/4 le bleu, puis ça recommence.
function hueAt(at, { loop }) {
  const place = (at - Math.floor(at)) * loop.length, i = Math.floor(place), t = place - i, part = t * t * (3 - 2 * t);
  const from = loop[i % loop.length], to = loop[(i + 1) % loop.length];
  return from.map((n, c) => n + (to[c] - n) * part);
}

// Les quatre couleurs du moment. Chacune a son rythme : elles ne passent jamais toutes ensemble à la suivante.
export function colorsNow(kind) {
  const own = paletteOf(kind);
  return own.four.map((color, i) => (flowing() ? hueAt(i / 3 * own.reach - turn + .06 * Math.sin(turn * 4.4 + i * 1.9), own) : [...color]));
}

// Un dégradé de gauche à droite : [[place, couleur], …].
function steps(kind, still = !flowing()) {
  const own = paletteOf(kind);
  return still ? own.ramp.map((color, i) => [i / (own.ramp.length - 1), css(color)])
    : Array.from({ length: SAMPLES + 1 }, (_, i) => [i / SAMPLES, css(hueAt(i / SAMPLES * own.reach - turn, own))]);
}
export const spread = (kind, still) => `linear-gradient(90deg, ${steps(kind, still).map(([at, color]) => `${color} ${(at * 100).toFixed(1)}%`).join()})`;

// En CSS : `--spread` pour la couleur de base, et un par dégradé choisi quelque part.
const nameOf = kind => `--spread-${HEATS[kind] ? kind : 'gemini'}`;
export const spreadOf = kind => `var(${nameOf(kind)})`;
export function pourSpreads(style) {
  style.setProperty('--spread', spread(settings.rainbow));
  const parts = [settings, ...['orbit', 'lava', 'visual', 'levels', 'mixer'].map(name => settings[name])];
  for (const kind of new Set(parts.map(part => part.rainbow).filter(Boolean))) style.setProperty(nameOf(kind), spread(kind));
}

export function gradient(context, width, kind) {
  const paint = context.createLinearGradient(0, 0, width, 0);
  for (const [at, color] of steps(kind)) paint.addColorStop(at, color);
  return paint;
}

// L'image du halo. `around` : chaque couleur a son côté, comme sur le logo. Sinon, deux boucles de gauche à droite,
// que le halo fait glisser.
export function rainbow(width, height, around, kind) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const context = canvas.getContext('2d');
  const paint = around
    ? context.createConicGradient(-Math.PI / 2, width / 2, height / 2)   // part du haut, sens horaire
    : context.createLinearGradient(0, 0, width, 0);
  const loop = HEATS[kind] && paletteOf(kind).loop.map(css);
  const colors = loop ? [...loop, ...(around ? [] : loop), loop[0]] : around ? [RED, BLUE, GREEN, YELLOW, RED] : [...SPREAD, ...SPREAD, GREEN];
  colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
  context.fillStyle = paint;
  context.fillRect(0, 0, width, height);
  return canvas;
}
