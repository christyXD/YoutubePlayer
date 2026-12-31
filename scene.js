// Le lecteur plein écran de Dynamic Island (ui/stage.js), sans Tauri : mêmes effets, mêmes réglages. Les modules de engine/ sont ceux de l'app, tels quels.
import { settings, calm, covers, isLight, live, paper, setPale, setSheeted, setSurface, surfaceLook, surfaceSlime } from './engine/settings.js';
import { apply } from './engine/options.js';
import { Ambience } from './engine/ambience.js';
import { Dust } from './engine/dust.js';
import { Sticky, dyed } from './engine/sticky.js';
import { Lava } from './engine/lava.js';
import { Music, clock, write } from './engine/music.js';
import { Visual } from './engine/visual.js';
import { Veil } from './engine/veil.js';
import { Glass, galaxy } from './engine/glass.js';
import { nameOf } from './engine/word.js';
import { heatsOf, onPaper, tintsOf } from './engine/tints.js';

const TALL = 300;
const ZOOM = 2;                       // grossissement des bulles, comme dans l'île ouverte
const FINEST = 2.3e6, LEAST = 3e5;    // pixels peints : au plus, et au moins sur une télé lente
const COVER = { y: .454, high: .278, wide: 1.5 };
const REST = 4000;                    // ms sans bouger avant de cacher la souris et les boutons du coin

const $ = id => document.getElementById(id), root = document.documentElement;
export const hooks = { seek() {}, step() {}, busy: () => false };      // remplis par tv.js
export const music = new Music(position => hooks.seek(position));
export const visual = new Visual(document.createElement('canvas'));
const lava = new Lava($('lava')), veil = new Veil($('veil')), goo = new Sticky($('goo')), dust = new Dust($('dust'));
// Sans cover au milieu, les effets ont tout l'écran. Elle leur donne toujours ses couleurs.
export const bare = { on: true };
const posed = () => (bare.on ? null : music.image);
let sheet = null, muted = false, pixels = FINEST;
const speaking = null, ambience = new Ambience(document.createElement('canvas'));

const { stage } = settings;
// Les styles du lecteur sans fond à eux, l'onde et « aucun », prennent l'ambiance.
const sticky = () => (stage.scene === 'same' ? !!surfaceSlime() || settings.visual.mode === 'goo' : stage.scene === 'goo');
const neural = () => (stage.scene === 'same' ? !surfaceSlime() && settings.visual.mode === 'neuron' : stage.scene === 'neuron');
const bubbles = () => (stage.scene === 'same' ? !surfaceSlime() && settings.visual.mode === 'bubbles' : stage.scene === 'bubbles');
// Le verre derrière les bulles : sa teinte, ce qu'elle cache, et son flou. Rien pour un fond plein.
function glass() {
  if (!bubbles() && !sticky() && !neural()) return null;
  const { tint } = settings.apps, look = stage.glass === 'same' ? surfaceLook() : stage.glass, { frost } = stage;
  if (look === 'clear') return { color: [0, 0, 0], alpha: 0, frost };
  if (look === 'smoke') return { color: [.035, .035, .045], alpha: Math.min(.95, tint * 2.2), frost };
  if (look === 'milk') return { color: [1, 1, 1], alpha: Math.min(.95, tint * 2.2), frost };
  return null;
}
// L'écran d'avant l'ouverture. `lit` : sa lumière derrière le lecteur, de 0 à 1 ; le texte s'écrit en noir ou en blanc selon elle.
let lit = 0;
function setBehind(pixels, width) {
  const height = pixels.length / 4 / width;
  let sum = 0, count = 0;
  for (let y = Math.floor(height * .74); y < height * .92; y += 7) for (let x = Math.floor(width * .38); x < width * .62; x += 11, count++) {
    const i = 4 * (y * width + x);
    sum += .114 * pixels[i] + .587 * pixels[i + 1] + .299 * pixels[i + 2];
  }
  lit = sum / Math.max(1, count) / 255;
  veil.back(pixels, width);
  goo.back(pixels, width);      // les deux : on peut changer de fond sans fermer
}
// Derrière le verre, il n'y a pas de bureau ici : c'est la cover, en grand et très floue.
export function showBehind() {
  const { image } = music, canvas = $('behind'), [w, h] = [480, 270], small = Object.assign(document.createElement('canvas'), { width: 32, height: 18 });
  if (!image) return;
  const scale = Math.max(32 / image.width, 18 / image.height), context = small.getContext('2d');
  context.drawImage(image, 16 - image.width * scale / 2, 9 - image.height * scale / 2, image.width * scale, image.height * scale);
  Object.assign(canvas, { width: w, height: h });
  const large = canvas.getContext('2d', { willReadFrequently: true });
  large.imageSmoothingQuality = 'high';
  large.drawImage(small, 0, 0, w, h);
  const { data } = large.getImageData(0, 0, w, h);
  for (let i = 0; i < data.length; i += 4) [data[i], data[i + 2]] = [data[i + 2], data[i]];      // les effets l'attendent en bleu, vert, rouge
  setBehind(new Uint8Array(data.buffer), w);
}
const slime = () => stage.cover !== 'square' && !calm;

export function onMedia(track) {
  music.set(track);
  root.classList.toggle('paused', !music.playing);
}

export function onOptions(saved) {
  apply(saved);
  setSurface('open');
}

let still = 0;
export function wake() {
  root.classList.remove('idle');
  clearTimeout(still);
  still = setTimeout(() => (music.held || hooks.busy() ? wake() : root.classList.add('idle')), REST);
}
// Le navigateur envoie aussi des mouvements sans que la souris bouge, quand la page change sous elle.
let spot = '';
document.addEventListener('mousemove', event => { const now = `${event.screenX} ${event.screenY}`; if (now !== spot) { spot = now; wake(); } });
document.addEventListener('pointermove', event => goo.touch(event.clientX, event.clientY));
root.addEventListener('pointerleave', () => goo.release());

// Le nom du morceau, pris dans le slime : de chaque côté de la cover, ou au milieu sans elle. `half` : sa demi-largeur.
function spelled(half) {
  const { visual: look } = settings, [w, h] = [innerWidth, innerHeight], rim = ((stage.pane === 'same' ? look.pane : stage.pane === 'on') ? .085 : .045) * h, side = w / 2 - half - .045 * h - rim, y = .13 * h, high = .64 * h;
  if (!look.spell) return null;
  const boxes = half && side > .2 * h ? [[rim, y, side, high], [w / 2 + half + .045 * h, y, side, high]] : half ? [[.06 * w, .02 * h, .88 * w, .14 * h]] : [[.08 * w, y, .84 * w, high]];
  return { name: nameOf(music.track), boxes, every: look.again, inks: look.inks, cover: music.tints, playing: music.playing };
}

// La boule que devient la cover : même centre et même place que la cover carrée.
function ball(width) {
  const { image } = music;
  if (!image) return null;
  const shape = image.width / image.height, b = Math.min(COVER.high * TALL, COVER.high * TALL * COVER.wide / shape), a = b * shape, fit = 1.14;
  return { picture: image, whole: 1, a, b, n: 3, x: width / 2, y: COVER.y * TALL, width: a * fit, height: b * fit, veil: 1, roam: stage.cover === 'roam', from: [.5, .42] };
}

// La vitre de tout l'écran, sur ce qui vient d'être peint.
function cap(dt, canvas, density) {
  sheet ??= new Glass($('pane'));
  Object.assign(sheet, { scale: density, brim: Math.max(19, innerHeight * .05) });
  sheet.draw(dt, [innerWidth, innerHeight], [{ x: 0, y: 0, width: innerWidth, height: innerHeight, radius: innerHeight * .028 }],
    { canvas, x: 0, y: 0, width: innerWidth, height: innerHeight, dim: 1 }, { look: 'clear', sharp: true, alone: 1, island: true });
}

// Une télé peut être lente : la toile est peinte moins fine jusqu'à ce que le mouvement soit fluide.
let slow = 0, seen = 0;
function relieve(took) {
  if (document.hidden || took > 400) return;
  slow += took;
  if (++seen < 45) return;
  const mean = slow / seen;
  slow = seen = 0;
  if (mean > 27 && performance.now() > 6000) pixels = Math.max(LEAST, pixels * .7);
}

let last = performance.now(), before = last, refresh = 16, skipped = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // Une image sur N : au moins 60 par seconde, à cadence régulière quel que soit l'écran.
  refresh += (Math.min(50, Math.max(1, now - before)) - refresh) * .05;
  before = now;
  if (++skipped < Math.max(1, Math.floor(1000 / 58 / refresh))) return;
  skipped = 0;
  relieve(now - last);
  const dt = Math.min(.04, Math.max(0, (now - last) / 1000));
  last = now;

  const unit = innerHeight / TALL, width = innerWidth / unit, floating = bubbles(), dusty = neural(), gooey = sticky() || dusty, melted = slime() && !!posed();
  const density = Math.min(devicePixelRatio, Math.sqrt(pixels / (innerWidth * innerHeight)));
  const mood = !floating && !gooey, { classList } = root;
  setSheeted(floating && settings.visual.sheet);
  setPale(mood && !!music.tints?.white);
  classList.toggle('slime', melted);
  classList.toggle('busy', floating || melted || gooey);
  classList.toggle('over', !floating && melted);
  classList.toggle('gooey', gooey);
  classList.toggle('dusty', dusty);
  const { pane: wanted } = stage, capped = wanted === 'same' ? (dusty ? false : gooey ? settings.visual.pane : floating && settings.visual.sheet) : wanted === 'on';
  classList.toggle('paned', capped);
  const pane = glass();
  classList.toggle('glassy', !!pane);
  classList.toggle('bright', !!pane && lit * (1 - pane.alpha) + pane.color[0] * pane.alpha > .6);
  $('scene').style.transform = `scale(${unit})`;
  classList.toggle('bare', bare.on);
  if (music.image) $('cover').style.setProperty('--shape', music.image.width / music.image.height);

  hooks.step(calm ? 0 : dt, music.playing && !calm);
  visual.step(dt);
  live.heats = settings.thermal.cover && music.tints ? heatsOf(music.tints) : null;
  const quiet = music.playing && visual.hushed(muted), look = settings.visual, tints = music.tints ?? tintsOf({ match: true });
  const main = tints.tones[0], most = Math.max(1, ...main), follow = calm ? 1 : 1 - Math.exp(-dt / .6);
  if (!calm) galaxy.time += dt * (1 + (music.playing || speaking ? 2.5 * Math.min(1, visual.bass) : 0));
  galaxy.aura = galaxy.aura.map((n, i) => n + (main[i] / most - n) * follow);

  if (floating || melted) {
    const { force } = look, aside = melted && look.video !== 'same' ? look.video : look.texture;
    lava.density = unit * density;
    lava.screen.fine = 1 / Math.max(1, density);          // le grain garde la taille d'un pixel de l'écran, pas de la scène
    lava.plenty = 1.5;
    lava.empty = !floating;                               // sur l'ambiance, la cover fond seule
    lava.beat = visual.bass * force;
    lava.listening = music.playing;
    lava.pace = look.tempo ? visual.pace : null;
    lava.still = look.hush && quiet;
    if (visual.hit) lava.hit(force, visual.hit);
    lava.splash = floating && look.motion === 'splash';
    lava.lamp = lava.splash || (floating && look.motion === 'lamp');
    lava.resize(width, TALL, ZOOM, [width, TALL]);
    lava.color(dt, aside, onPaper(((covers(look) || aside === 'image') && music.tints) || tintsOf(look)));
    const made = aside === 'image' && music.image ? 1 : 0;
    lava.matter = music.image && (made || melted)
      ? { picture: music.image, sliced: made, ground: isLight() ? [.96, .96, .97] : [0, 0, 0], dim: 0, lights: isLight() ? [0, .55] : [.2, 1] } : null;
    lava.guests = made && !melted && look.whole ? look.rare : 0;
    lava.photo = melted ? ball(width) : null;
    lava.draw(dt, width, TALL);
  }
  if (mood) {
    const beat = settings.ambience.tempo && visual.bpm ? { bpm: visual.bpm, phase: visual.phase, bass: visual.bass } : null, { dance } = settings.ambience;
    const sound = dance ? { levels: visual.levels, hit: visual.hit, still: quiet, force: dance } : null;
    ambience.density = unit * density * .75;
    ambience.exact = true;
    ambience.move(dt, TALL, width, TALL, tints, music.playing, beat, sound);
    ambience.draw(dt, [width, TALL], [width, TALL], music.playing, visual.bpm ? visual : null, nameOf(music.track), [width * .06, TALL * .05, width * .88, TALL * .9]);
  }
  if (dusty) {
    dust.move(dt, music.playing || speaking ? { levels: visual.levels, bass: visual.bass, hit: visual.hit, bpm: visual.bpm, phase: visual.phase, still: look.hush && quiet, force: look.force } : null, music.playing);
    dust.draw({ density, room: [innerWidth, innerHeight], seen: [innerWidth, innerHeight], dye: look.dust, cover: music.tints, ground: pane ? null : paper(), light: isLight() && !pane, text: [0, innerHeight * .83, innerHeight * .29, innerHeight * .11], lull: .7, 
      core: posed() ? [Math.min(.278 * music.image.width / music.image.height, .31 * innerWidth / innerHeight), .278] : null, focus: [0, posed() ? .5 - COVER.y : 0] });
    if (capped) cap(dt, dust.canvas, density);
    return progress();
  }
  if (gooey) {
    const shape = music.image ? music.image.width / music.image.height : 1, half = Math.min(.278 * innerHeight, .31 * innerWidth / shape);
    goo.draw(dt, {
      density, unit, ...dyed(look.goo, music.tints), gloss: (surfaceSlime() ?? look.finish) === 'gloss', glass: pane, ground: paper().map(n => n / 255), smog: surfaceLook() === 'galaxy' && !pane,
      light: isLight() && !pane, sag: look.sag, kick: look.kick, fluid: look.fluid, bass: visual.bass, hit: visual.hit, playing: music.playing,
      word: spelled(posed() ? half * shape : 0),
      frame: posed() && !melted ? [innerWidth / 2, COVER.y * innerHeight, half * shape, half] : null,
    });
    if (capped) cap(dt, goo.canvas, density);
    return progress();
  }
  const sharp = floating && melted && (lava.host || lava.photo), held = sharp && [sharp.x, sharp.y, sharp.a, sharp.b].map(n => n * unit);
  veil.draw(mood ? ambience.canvas : lava.canvas, {
    blur: stage.blur, density, unit, focus: held || null, time: now / 1000 % 1000, smog: surfaceLook() === 'galaxy' && floating && !pane, glass: pane,
    grain: mood ? settings.ambience.grain * stage.blur : stage.blur, dim: floating && !melted ? (isLight() ? .8 : .92) : 1, spill: floating && !pane ? .6 * Math.min(1, stage.blur * 2) : 0, ground: paper().map(n => n / 255),
  });
  if (capped) cap(dt, veil.canvas, density);

  progress();
}

function progress() {
  if (!music.track?.duration) return;
  const at = music.position(), { duration } = music.track;
  write($('elapsed'), clock(at));
  write($('total'), `-${clock(duration - at)}`);
  $('progress').style.transform = `scaleX(${at / duration})`;
}

export const show = () => requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.add('shown'); wake(); }));
requestAnimationFrame(frame);
