import { calm, sizeOf } from './settings.js';

// L'image du morceau. Une pochette carrée remplit sa place. La miniature d'une vidéo, elle, est montrée entière dans le grand
// lecteur : ses propres couleurs, floutées et granuleuses, font les bandes qui la complètent en carré.
const SQUARE = .09;          // écart de proportions encore vu comme un carré
const BLACK = 20;            // un bord plus sombre que ça, sur toute sa longueur, est une bande noire
const WHITE = 235;           // une bande blanche, elle, est plus claire que ça, sauf parfois dans ses coins arrondis
const LEAST = .035;          // les bandes plus fines, en part de l'image, sont laissées
const LOOK = 240;            // côté de la copie où on les cherche
const TOP = .1;              // place d'une image large dans le lecteur : au-dessus du titre
const SMALL = 500;           // une image plus petite est agrandie avec soin, sinon ses pixels se voient
const GRAIN = 15;            // force du grain des bandes, de 0 à 255
const SPILL_BLUR = .035;     // flou de l'image qui déborde, en part du lecteur
const INSIDE = .3;           // elle commence à se dissoudre avant son bord, sur cette part de sa longueur
const REST = .22;            // et finit avant le bas du lecteur : les boutons restent sur le thème
const DRAWS = 6;             // tirages du grain
const FLICKER = 1000 / 24 - 4;   // ms entre deux, comme les autres grains ; un peu moins, pour ne pas rater une image
const DISSOLVE = .13;        // force du grain dans la dissolution

const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width: Math.round(width), height: Math.round(height) });

// Certains sites ajoutent déjà des bandes noires, et certaines vidéos en ont des blanches. Renvoie leur épaisseur, en part de
// l'image : [en haut et en bas, sur les côtés]. Une pochette carrée peut être blanche : on n'y cherche que les noires.
function bars(image) {
  const canvas = canvasOf(LOOK, LOOK), context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, LOOK, LOOK);
  const { data } = context.getImageData(0, 0, LOOK, LOOK);
  const dark = at => { for (let i = 0; i < LOOK; i++) { const p = 4 * at(i); if (Math.max(data[p], data[p + 1], data[p + 2]) > BLACK) return false; } return true; };
  const deep = line => { let n = 0; while (n < LOOK / 2 && dark(i => line(n, i))) n++; return n / LOOK; };
  const white = at => { let n = 0; for (let i = 0; i < LOOK; i++) { const p = 4 * at(i); n += Math.min(data[p], data[p + 1], data[p + 2]) > WHITE; } return n / LOOK; };
  // Elle s'arrête net : un fond blanc qui se prolonge dans l'image n'est pas une bande.
  const pale = line => { let n = 0; while (n < LOOK / 2 && white(i => line(n, i)) > .95) n++; return n < LOOK / 2 && white(i => line(n + 1, i)) < .6 ? n / LOOK : 0; };
  const video = image.naturalWidth > image.naturalHeight * (1 + SQUARE);
  const pair = (one, other) => {
    const light = video ? Math.min(pale(one), pale(other)) : 0;
    if (light >= LEAST && light < .3) return light + 2 / LOOK;
    const both = Math.min(deep(one), deep(other));
    return both < LEAST || both > .4 ? 0 : both + 1 / LOOK;      // presque tout est noir : c'est l'image qui est sombre
  };
  return [pair((n, i) => n * LOOK + i, (n, i) => (LOOK - 1 - n) * LOOK + i), pair((n, i) => i * LOOK + n, (n, i) => i * LOOK + LOOK - 1 - n)];
}

// L'image sans ses bandes, agrandie en douceur si elle est petite.
export async function cleaned(image) {
  const { naturalWidth: w, naturalHeight: h } = image, [high, wide] = bars(image);
  const cut = [w * wide, h * high, w * (1 - 2 * wide), h * (1 - 2 * high)].map(Math.round), larger = Math.max(1, Math.min(4, SMALL * devicePixelRatio / Math.max(cut[2], cut[3])));
  const size = { resizeWidth: Math.round(cut[2] * larger), resizeHeight: Math.round(cut[3] * larger), resizeQuality: 'high' };
  const picture = await createImageBitmap(image, ...cut, size), canvas = canvasOf(picture.width, picture.height);
  canvas.getContext('2d').drawImage(picture, 0, 0);
  picture.close();
  return canvas;
}

// Le grain, sur la couleur et sur la transparence, bouge comme celui des autres effets : quelques tirages, chacun préparé à
// son premier passage, qu'on montre au hasard. `stir` en montre un autre.
function grained(context) {
  const { canvas } = context, { width, height } = canvas, { data: clean } = context.getImageData(0, 0, width, height), draws = [];
  const noise = () => Math.random() + Math.random() - 1;
  const draw = () => {
    const data = new Uint8ClampedArray(clean);
    for (let i = 0; i < data.length; i += 4) {
      const speck = noise() * GRAIN, a = data[i + 3] / 255;
      if (!a) continue;
      for (let c = 0; c < 3; c++) data[i + c] += speck;
      if (a < 1) data[i + 3] += 255 * noise() * DISSOLVE * 4 * a * (1 - a);
    }
    return new ImageData(data, width, height);
  };
  let shown = -1;
  canvas.stir = () => {
    shown = (shown + 1 + Math.floor(Math.random() * (DRAWS - 1))) % DRAWS;
    context.putImageData(draws[shown] ??= draw(), 0, 0);
  };
  canvas.stir();
  return canvas;
}

// Les bandes : la même image, très floutée.
function haze(picture) {
  const side = Math.round(sizeOf('full')[0] * devicePixelRatio), tiny = canvasOf(12, 12), canvas = canvasOf(side, side);
  const small = tiny.getContext('2d'), context = canvas.getContext('2d');
  small.imageSmoothingQuality = 'high';
  small.drawImage(picture, 0, 0, 12, 12);
  context.filter = `blur(${side / 14}px) saturate(1.25)`;
  context.imageSmoothingQuality = 'high';
  context.drawImage(tiny, -side * .12, -side * .12, side * 1.24, side * 1.24);      // au-delà du bord, sinon le flou y devient transparent
  canvas.className = 'bands';
  return grained(context);
}

// Avec les bulles ou l'ambiance autour, pas de bandes : l'image déborde. Elle se prolonge en miroir, floutée, puis se dissout
// grain par grain dans ce qu'il y a derrière. `start` et `length` : sa place dans le carré, `across` si elle est haute.
function bleed(picture, start, length, across) {
  const side = Math.round(sizeOf('full')[0] * devicePixelRatio), from = start * side, long = length * side, to = from + long;
  const around = Math.round(side * .15), whole = side + 2 * around, flat = canvasOf(whole, whole), canvas = canvasOf(side, side);
  const draft = flat.getContext('2d'), context = canvas.getContext('2d');
  if (across) draft.transform(0, 1, 1, 0, 0, 0);           // les axes échangés : le reste ne connaît que l'image large
  for (const step of [-1, 0, 1]) {
    draft.save();
    draft.translate(0, around + from + step * long + (step ? long : 0));
    if (step) draft.scale(1, -1);
    if (across) { draft.transform(0, 1, 1, 0, 0, 0); draft.drawImage(picture, 0, 0, long, whole); } else draft.drawImage(picture, 0, 0, whole, long);
    draft.restore();
  }
  context.filter = `blur(${side * SPILL_BLUR}px) saturate(1.15)`;
  context.drawImage(flat, -around, -around);
  const image = context.getImageData(0, 0, side, side), { data } = image, inner = long * INSIDE;
  const ease = t => t * t * t * (t * (6 * t - 15) + 10);
  const fade = Array.from({ length: side }, (_, at) => {
    const before = (at + from * .15) / (from * 1.15 + inner), after = (side - at) / (side - to + inner);
    return ease(Math.min(1, Math.max(0, before))) * ease(Math.min(1, Math.max(0, (after - REST) / (1 - REST))));
  });
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) data[4 * (y * side + x) + 3] = 255 * fade[across ? x : y];
  context.putImageData(image, 0, 0);
  canvas.className = 'bleed';
  return grained(context);
}

// À chaque image du grand lecteur. Seul le calque visible s'anime.
let stirred = 0;
export function stir(box, themed) {
  if (calm || performance.now() - stirred < FLICKER) return;
  stirred = performance.now();
  for (const layer of box.querySelectorAll(themed ? '.bleed' : '.bands')) layer.stir();
}

// Où se pose une image large, de 0 en haut du carré à 1 en bas.
const topOf = shape => Math.min(.5, TOP / (1 - 1 / shape));

// Ce qu'on pose dans #cover. En petit, l'image remplit toujours le carré ; elle s'ouvre en entier en même temps que l'île.
export function frame(picture) {
  const art = Object.assign(document.createElement('div'), { className: 'art' }), shape = picture.width / picture.height;
  picture.className = 'picture';
  const set = values => { for (const [name, value] of Object.entries(values)) art.style.setProperty(`--${name}`, value); };
  set({ w0: Math.max(1, shape), h0: Math.max(1, 1 / shape), w1: Math.max(1, shape), h1: Math.max(1, 1 / shape), y1: .5 });
  if (Math.abs(Math.log(shape)) > SQUARE) {
    const w = Math.min(1, shape), h = Math.min(1, 1 / shape);
    set({ w1: w, h1: h, y1: h < 1 ? topOf(shape) : .5 });
    art.classList.add(shape > 1 ? 'wide' : 'tall');
    const across = shape < 1, length = across ? w : h, start = (1 - length) * (across ? .5 : topOf(shape));
    art.append(haze(picture), bleed(picture, start, length, across));
  }
  art.append(picture);
  return art;
}
