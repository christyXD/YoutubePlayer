import { calm, settings, sizeOf, miniCover } from './settings.js';
import { cleaned, frame, stir } from './cover.js';
import { patchOf, tonesOf, whiteOf } from './visual.js';
import { t } from './i18n.js';

const $ = id => document.getElementById(id);
const mix = (from, to, t) => from + (to - from) * t;
export const clock = seconds => {
  const s = Math.floor(seconds), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  const two = n => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
};
// Écrit seulement ce qui change : draw() passe ici à chaque image.
// Moyenne d'un coin de la pochette, en haut : `side` vaut 0 à gauche, 1 à droite.
const spot = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
function cornerOf(image, side, part) {
  const w = image.width * part, h = image.height * part;
  spot.imageSmoothingQuality = 'high';
  spot.drawImage(image, side * (image.width - w), 0, w, h, 0, 0, 1, 1);
  return [...spot.getImageData(0, 0, 1, 1).data].slice(0, 3);
}
const SETTLE = 2000;       // ms laissées au lecteur pour rejoindre l'endroit choisi
const BALL = [122, 90, 66];   // la vidéo en boule : demi-largeur et demi-hauteur au plus, et demi-largeur au moins
const NEAR = 2;            // secondes d'écart acceptées : certains lecteurs arrondissent
export const write = (element, text) => { if (element.textContent !== text) element.textContent = text; };

const FRAMED = [270, 176];   // px : la cover sur le slime, dans le grand lecteur, au plus ; une vidéo passe sous les boutons du coin

export class Music {
  // `seek` reçoit la seconde choisie sur la barre.
  constructor(seek) {
    this.track = null;
    this.wanted = null;    // endroit choisi : { position, at }, montré sans attendre le lecteur
    this.held = false;     // la barre est tenue
    this.playing = false;
    this.tones = null;     // couleurs de la pochette
    this.tints = null;     // les mêmes et la pochette floutée, voir tints.js
    this.recent = null;    // celles de la dernière pochette vue, gardées après la musique
    this.banded = false;   // une vidéo : l'image ne remplit pas le grand lecteur, voir cover.js
    this.image = null;     // la pochette, sans ses bandes
    this.spilled = null;   // sa place dans l'île, voir spill()
    this.whole = 0;        // de la petite pochette, 0, au mini lecteur, 1
    this.grown = false;    // la pochette est en grand, ou en revient
    this.grab(seek);
  }

  // Clic ou glissement sur la barre. Le son ne saute qu'au relâchement.
  grab(seek) {
    const bar = $('seek');
    const choose = event => {
      const box = bar.getBoundingClientRect(), part = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
      this.wanted = { position: part * this.track.duration, at: Date.now() };
    };
    const hold = on => { this.held = on; bar.classList.toggle('held', on); };
    bar.addEventListener('pointerdown', event => {
      if (event.button || !this.track?.can_seek || !this.track.duration) return;
      bar.setPointerCapture(event.pointerId);
      hold(true);
      choose(event);
    });
    bar.addEventListener('pointermove', event => { if (this.held) choose(event); });
    bar.addEventListener('pointerup', event => {
      if (!this.held) return;
      choose(event);
      hold(false);
      seek(this.wanted.position);
    });
    // Geste interrompu : on revient où en est vraiment le morceau.
    bar.addEventListener('lostpointercapture', () => { if (this.held) { hold(false); this.wanted = null; } });
  }

  set(track) {
    this.playing = !!track?.playing;
    $('toggle').classList.toggle('playing', this.playing);
    $('toggle').setAttribute('aria-label', t(this.playing ? 'Pause' : 'Lire'));
    if (!track) return;                     // on garde le dernier titre affiché pendant la fermeture
    if (track.title !== this.track?.title) this.wanted = null;
    this.track = { ...track, updated_at: track.updated_at ?? Date.now() };
    write($('mini'), track.title);
    write($('title'), track.title);
    write($('artist'), track.artist);
    $('time').hidden = !track.duration;
    $('previous').disabled = !track.can_previous;
    $('next').disabled = !track.can_next;
    $('seek').classList.toggle('ready', Boolean(track.can_seek && track.duration));
  }

  // La nouvelle pochette apparaît par-dessus l'ancienne.
  setCover(source) {
    const box = $('cover'), old = [...box.querySelectorAll('.art')], turn = this.turn = (this.turn ?? 0) + 1;
    const clear = () => old.forEach(art => art.remove());
    if (!source) { this.tones = this.tints = this.image = null; this.banded = false; return clear(); }
    const raw = new Image();
    raw.src = source;
    return raw.decode().then(() => cleaned(raw)).then(image => {
      if (turn !== this.turn) return;              // une autre pochette est arrivée entre-temps
      const art = frame(image);
      box.append(art);
      this.image = image;
      this.banded = art.matches('.wide, .tall');
      this.tones = tonesOf(image);
      const [main, left = main, right = left] = this.tones;
      this.tints = this.recent = { tones: this.tones, stops: [left, main, main, right], patch: patchOf(image), white: whiteOf(image) };
      this.dress(image);
      if (calm) return clear();
      art.animate({ opacity: [0, 1] }, { duration: 250, easing: 'ease-out' }).finished.then(clear, clear);
    }).catch(console.error);
  }

  // Les couleurs du lecteur : le voile derrière le texte, les coins de l'encoche et la croix, lisible sur toute pochette.
  dress(image) {
    const { patch } = this.tints, bottom = patch.slice(patch.length * .7), n = bottom.length / 3;
    const veil = [0, 1, 2].map(c => bottom.reduce((sum, v, i) => sum + (i % 3 === c ? v : 0), 0) / n * .32);
    const [r, g, b] = cornerOf(image, 1, .14), css = color => `rgb(${color.map(Math.round)})`;
    for (const [name, value] of Object.entries({
      veil: css(veil), left: css(cornerOf(image, 0, .04)), right: css(cornerOf(image, 1, .04)),
      cross: r * .3 + g * .59 + b * .11 > 150 ? '#1D1D1F' : '#fff',
    })) $('island').style.setProperty(`--${name}`, value);
  }

  // La boule que devient l'image d'une vidéo au milieu des bulles (ball.js) : elle part de la petite pochette et finit au-dessus
  // du titre. `a`, `b` : demi-axes ; `n` : 2 pour une ellipse, plus pour un carré ; `width`, `height` : moitié de l'image.
  spill(size, width, whole) {
    const picture = ['ball', 'roam'].includes(miniCover()) && whole > 0 && $('cover').querySelector('.art:last-of-type .picture');
    this.spilled = null;
    if (!picture) return;
    const shape = picture.width / picture.height, small = size / 2, [most, tall, least] = BALL.map(n => n * settings.mini.size);
    const wide = Math.min(most, Math.max(least, tall * shape)), high = Math.min(tall, wide / shape);
    const a = mix(small, wide, whole), b = mix(small, high, whole), fit = Math.max(a / shape, b) * mix(1, 1.22, whole);
    this.spilled = { picture, whole, a, b, n: mix(9, 3, whole), x: mix(20 + small, width / 2, whole), y: mix(41 + small, 16 + BALL[1] - tall + high, whole), width: fit * shape, height: fit };
  }

  position() {
    const { position, updated_at, rate, duration } = this.track;
    const since = time => (this.playing ? Math.max(0, Date.now() - time) / 1000 * rate : 0);
    const real = Math.min(duration, position + since(updated_at));
    if (!this.wanted) return real;
    if (this.held) return Math.min(duration, this.wanted.position);
    // Le temps que le lecteur suive ; s'il refuse, la barre revient à sa vraie place.
    const chosen = Math.min(duration, this.wanted.position + since(this.wanted.at));
    if (Math.abs(real - chosen) > NEAR && Date.now() - this.wanted.at < SETTLE) return chosen;
    this.wanted = null;
    return real;
  }

  // `size` suit le ressort : 24 px compacte, 48 px ouverte. Dans le lecteur, elle grandit avec
  // l'île (`shape`) jusqu'à la remplir.
  // `framed` : sur le slime, elle reste entière et immobile au-dessus du titre, posée dedans.
  draw(size, compactHeight, [width, height, radius], full, themed, framed) {
    const small = sizeOf('music')[1], t = (size - 24) / 24;
    if (full) this.grown = true;
    const whole = this.grown ? Math.min(1, Math.max(0, (height - small) / (sizeOf('full')[1] - small))) : 0;
    if (!full && !whole) this.grown = false;
    let goal = [0, 0, width, height, radius];
    if (framed) {
      const shape = this.image ? this.image.width / this.image.height : 1, { size: part, round } = settings.mini, [most, tall] = FRAMED.map(n => n * part);
      const high = Math.min(tall, most / shape), wide = high * shape;
      goal = [(width - wide) / 2, 20 + (FRAMED[1] + tall) / 2 - high, wide, high, Math.min(high, wide) * round / 100];
    }
    const box = this.box = [mix(mix(6, 20, t), goal[0], whole), mix(mix((compactHeight - 24) / 2, 41, t), goal[1], whole), mix(size, goal[2], whole), mix(size, goal[3], whole)];
    Object.assign($('cover').style, {
      left: `${box[0]}px`, top: `${box[1]}px`, width: `${box[2]}px`, height: `${box[3]}px`,
      borderRadius: `${whole > .97 && !framed ? 0 : mix(size / 4, goal[4], whole)}px`,
    });
    this.whole = whole;
    $('cover').style.setProperty('--whole', framed ? 0 : whole);
    if (whole && this.banded) stir($('cover'), themed);
    this.spill(size, width, whole);
    if (!this.track?.duration) return;
    const now = this.position();
    write($('elapsed'), clock(now));
    write($('total'), full ? `-${clock(this.track.duration - now)}` : clock(this.track.duration));
    $('progress').style.transform = `scaleX(${now / this.track.duration})`;
  }
}
