import { base, calm, covers, isLight, rgb, settings } from './settings.js';
import { gradient } from './rainbow.js';
import { PATCH, onPaper, pick, secondOf, styleOf, tintsOf } from './tints.js';

const ORDER = [5, 3, 1, 0, 2, 4, 6];   // bandes de gauche à droite : les basses au centre
const BAR = 2.5, GAP = 2.5, HEIGHT = 18, DENSITY = 4;
const GLASS = 3, PAD = 4;              // en verre : barres un peu plus larges, calées sur les pixels, et la place de leur ombre
const WIDTH = ORDER.length * (BAR + GAP) - GAP;
const near = (value, target, seconds, dt) => value + (target - value) * (1 - Math.exp(-dt / seconds));

// Silence dans le morceau, d'après la bande la plus forte. Les niveaux sont déjà rapportés à son volume.
const HUSH = .08, LOUD = .14;          // sous l'un, silence ; au-dessus de l'autre, le son revient
const HELD = .6;                       // secondes : la voix vient de se faire entendre
const PAUSE = .16;                     // secondes : un creux entre deux coups n'est pas un silence

const BRIGHTER = 1.45;                 // lumière des barres par rapport à la pochette floutée : elles sont fines

// Grain des barres : des points plus ou moins sombres.
function speckles() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const context = canvas.getContext('2d'), image = context.createImageData(64, 64);
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = 120 * Math.random() ** 1.6;
  context.putImageData(image, 0, 0);
  return canvas;
}

// Suit les niveaux envoyés par Rust (audio.rs), ceux du PC et ceux du micro (voice.rs), et dessine l'onde.
export class Visual {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    canvas.width = Math.ceil((WIDTH + 2 * PAD) * DENSITY);
    canvas.height = (HEIGHT + 2 * PAD) * DENSITY;
    Object.assign(canvas.style, { width: `${WIDTH + 2 * PAD}px`, height: `${HEIGHT + 2 * PAD}px` });
    this.glass = 0;        // 0 à plat, 1 en verre
    this.heard = ORDER.map(() => 0);
    this.voice = this.heard;   // le micro, à part : le plus fort des deux l'emporte
    this.spoke = 99;       // secondes depuis la dernière voix
    this.levels = ORDER.map(() => (calm ? .4 : 0));
    this.energy = 0;       // niveau moyen de la dernière seconde
    this.loudest = .1;     // et son maximum récent
    this.hit = 0;          // force du coup de basse, sur une seule image, au moment où il commence
    this.struck = 0;       // le même, en attendant l'image suivante
    this.quiet = null;     // secondes depuis le dernier son, ou rien tant qu'on n'a pas entendu le morceau
    this.bpm = null;
    this.walk = 0;         // secondes, pour les teintes qui bougent
    this.pairs = [];       // les deux couleurs de chaque barre
    this.phase = 0;        // 0 sur le temps, 1 au suivant
  }

  hear(levels) {
    this.heard = levels;
    if (Math.max(...levels) > LOUD) this.quiet = 0;
  }

  // Le micro, selon sa sensibilité.
  speak(levels) {
    this.voice = levels.map(level => Math.min(1, level * settings.mic.force));
    if (Math.max(...this.voice) > LOUD) this.spoke = 0;
  }

  // Le morceau se tait un instant.
  get silent() { return this.quiet > PAUSE; }

  // Plus rien à entendre : tout se fige. Pas quand seul le micro compte, il se tait entre deux phrases. `muted` : le son du PC est coupé.
  hushed(muted) { return settings.mic.source !== 'mic' && (this.silent || !!muted) && this.spoke > HELD; }

  // Un coup de basse commence (hits.rs).
  strike(force) { this.struck = Math.max(this.struck, force); }

  // Une mesure par seconde (tempo.rs) ; entre deux, l'horloge avance seule dans step().
  follow(beat) {
    if (!beat) { this.bpm = this.quiet = null; return; }
    const late = beat.phase - this.phase;
    this.phase += (late - Math.round(late)) * (this.bpm ? .5 : 1);
    this.bpm = beat.bpm;
  }

  // Temps écoulés par seconde, avec une légère poussée sur chaque temps. En moyenne : le tempo exact.
  get pace() { return this.bpm && this.bpm / 60 * (1 + .35 * Math.cos(2 * Math.PI * this.phase)); }

  // Énergie du passage par rapport au reste du morceau, de 0 à 1.
  get drive() { return this.energy / this.loudest; }

  get bass() { return this.levels[0]; }

  // Monte d'un coup, redescend en douceur.
  step(dt) {
    if (calm) return;
    if (this.quiet !== null && (this.quiet || Math.max(...this.heard) < HUSH)) this.quiet += dt;
    this.spoke += dt;
    const heard = this.heard.map((level, i) => Math.max(level, this.voice[i]));
    if (this.bpm) this.phase += dt * this.bpm / 60;
    this.levels = this.levels.map((level, i) => near(level, heard[i], heard[i] > level ? .018 : .13, dt));
    this.energy = near(this.energy, heard.reduce((sum, level) => sum + level, 0) / heard.length, .7, dt);
    this.loudest = Math.max(.1, this.energy, this.loudest * Math.exp(-dt / 40));
    this.hit = this.struck;
    this.struck = 0;
  }

  // `t` : 0 dans la pilule, 1 dans la vue ouverte. `tints` : teintes de la pochette, voir tints.js.
  // `glass` : sur l'ambiance de la pochette, les barres sont en verre, voir settings.visual.glass.
  draw(dt, t, compactHeight, tints, glass) {
    const { ctx, canvas } = this, look = settings.visual;
    const middle = compactHeight / 2 + (65 - compactHeight / 2) * t;
    canvas.style.right = `${14 + 12 * t - PAD}px`;
    canvas.style.top = `${middle - HEIGHT / 2 - PAD}px`;
    canvas.style.transform = `scale(${1 + .2 * t})`;

    ctx.setTransform(DENSITY, 0, 0, DENSITY, PAD * DENSITY, PAD * DENSITY);
    ctx.clearRect(-PAD, -PAD, WIDTH + 2 * PAD, HEIGHT + 2 * PAD);
    this.glass = calm ? +glass : near(this.glass, +glass, .12, dt);
    const thick = BAR + (GLASS - BAR) * this.glass;
    const bars = ORDER.map((band, i) => {
      const height = thick + (HEIGHT - thick) * Math.min(1, this.levels[band]) ** 1.3;
      return [i * (BAR + GAP) + BAR - thick, (HEIGHT - height) / 2, thick, height];
    });
    if (this.glass > .01) {
      // Sur l'ambiance, l'onde part de la version la plus claire : elle doit s'en détacher un peu.
      const flat = tints?.tones[0] ?? rgb(base()), tone = flat.map(n => n * 255 / Math.max(...flat, 1));
      this.tint = this.tint?.map((n, c) => near(n, tone[c], .2, dt)) ?? tone;
      // En clair, le relief se fait vers le foncé.
      const mix = (white, alpha) => `rgba(${this.tint.map(n => Math.round(isLight() ? n * (.5 - .3 * white) : n + (255 - n) * Math.max(white, this.veiled ? .72 : 0)))}, ${alpha})`;
      if (look.glass === 'glossy') this.drawGlossy(bars, mix);
      else this.drawClear(bars, mix);
    }
    if (this.glass > .99) return;
    ctx.globalAlpha = 1 - this.glass;
    ctx.beginPath();
    for (const bar of bars) ctx.roundRect(...bar, thick / 2);
    const own = onPaper(covers(look) && tints ? tints : tintsOf(look.cover ? { match: true } : look)), style = styleOf(look.bars, own);
    if (style !== 'smooth') this.drawShaded(dt, bars, own, style);
    else if (own.rainbow) {
      ctx.fillStyle = gradient(ctx, WIDTH, own.rainbow);
      ctx.fill();
    } else {
      this.color = this.color?.map((n, i) => near(n, own.tones[0][i], .2, dt)) ?? own.tones[0];
      ctx.fillStyle = `rgb(${this.color.map(Math.round)})`;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Une couleur au cœur de chaque barre, une autre à ses deux bouts, et le grain des bulles. En 'cover', chaque barre
  // a les siennes, qui se promènent sur l'image floue.
  drawShaded(dt, bars, tints, style) {
    const { ctx } = this;
    if (!calm) this.walk += dt;
    const bright = color => { const k = Math.min(BRIGHTER, 250 / Math.max(...color, 1)); return color.map(n => n * k); };
    bars.forEach(([x, y, w, h], i) => {
      const spot = ahead => {
        const a = i * .95 + this.walk * .4 + ahead, far = .27 + .1 * Math.sin(this.walk * .5 + i * 2);
        return bright(pick(tints.patch, .5 + far * Math.cos(a), .5 + far * Math.sin(a)));
      };
      const target = style === 'cover' ? [spot(0), spot(1.6)] : [tints.tones[0], secondOf(tints)];
      const pair = this.pairs[i] = target.map((color, side) => color.map((n, c) => near(this.pairs[i]?.[side][c] ?? n, n, .25, dt)));
      const [heart, skin] = pair.map(color => `rgb(${color.map(Math.round)})`), light = ctx.createLinearGradient(0, y, 0, y + h);
      [[0, skin], [.3, heart], [.7, heart], [1, skin]].forEach(([at, color]) => light.addColorStop(at, color));
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, w / 2);
      ctx.fillStyle = light;
      ctx.fill();
    });
    this.grain ??= ctx.createPattern(speckles(), 'repeat');
    const step = calm ? 0 : Math.floor(this.walk * 24);
    this.grain.setTransform(new DOMMatrix().translate(step * 7.5 % 32, step * 12.5 % 32).scale(.5));
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = this.grain;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalCompositeOperation = 'source-over';
  }

  // Ton sur ton : une nuance à peine plus claire de l'ambiance, sans ombre ni contour. La lumière
  // baisse doucement vers le bas, c'est le seul relief.
  drawClear(bars, mix) {
    const { ctx } = this, light = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    const [r, g, b] = this.tint, part = Math.min(1, 115 / (.299 * r + .587 * g + .114 * b));   // une pochette claire ne ressort pas plus qu'une autre
    light.addColorStop(0, mix(.12, .46 * part));
    light.addColorStop(1, mix(0, .28 * part));
    ctx.globalAlpha = this.glass;
    ctx.beginPath();
    for (const bar of bars) ctx.roundRect(...bar, bar[2] / 2);
    ctx.fillStyle = light;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Thème « glossy », gardé pour plus tard. Une ombre portée, un corps translucide qui laisse voir l'ambiance, un bord clair
  // en haut qui s'éteint vers le bas, et un reflet : c'est ce qui donne le relief.
  drawGlossy(bars, mix) {
    const { ctx } = this;
    ctx.globalAlpha = this.glass;
    for (const [x, y, w, h] of bars) {
      const shape = inset => { ctx.beginPath(); ctx.roundRect(x + inset, y + inset, w - 2 * inset, h - 2 * inset, w / 2 - inset); };
      const across = (...stops) => {
        const gradient = ctx.createLinearGradient(x, 0, x + w, 0);
        stops.forEach(([at, color]) => gradient.addColorStop(at, color));
        return gradient;
      };
      ctx.save();
      Object.assign(ctx, { shadowColor: 'rgba(0, 0, 0, .55)', shadowBlur: 2.2 * DENSITY, shadowOffsetY: 1 * DENSITY });
      shape(0);
      ctx.fillStyle = across([0, mix(.5, .85)], [.5, mix(.18, .72)], [1, mix(0, .45)]);
      ctx.fill();
      ctx.restore();
      const rim = ctx.createLinearGradient(0, y, 0, y + h);
      rim.addColorStop(0, 'rgba(255, 255, 255, .9)');
      rim.addColorStop(.35, mix(.4, .2));
      rim.addColorStop(1, mix(.5, .3));
      shape(.2);
      ctx.strokeStyle = rim;
      ctx.lineWidth = .4;
      ctx.stroke();
      // Reflet : une fine goutte de lumière sur la moitié haute.
      const shine = ctx.createLinearGradient(0, y, 0, y + h * .62);
      shine.addColorStop(0, 'rgba(255, 255, 255, .85)');
      shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.beginPath();
      ctx.roundRect(x + w * .22, y + w * .25, w * .3, Math.max(w * .3, h * .62 - w * .25), w * .15);
      ctx.fillStyle = shine;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

const size = 32;     // une pochette réduite suffit pour ses couleurs
function pixels(image) {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, size, size);
  return ctx.getImageData(0, 0, size, size).data;
}

// La pochette très floutée : `PATCH` × `PATCH` couleurs. Ses zones colorées débordent sur le noir et le gris,
// et tout reste mi-foncé, jamais délavé.
// `plain` : pour une pochette blanche, les vraies couleurs de ce qui n'est pas blanc, ni saturées ni éclaircies.
const BLUR = 2.1, VIVID = 1.3, DIM = 104, BRIGHT = 196;   // flou en px de la pochette réduite, saturation, luminosité
export function patchOf(image, plain = false) {
  const data = pixels(image), map = [];
  for (let y = 0; y < PATCH; y++) for (let x = 0; x < PATCH; x++) {
    const sum = [0, 0, 0], cx = (x + .5) * size / PATCH - .5, cy = (y + .5) * size / PATCH - .5;
    let total = 0;
    for (let i = 0; i < size * size; i++) {
      const color = [data[4 * i], data[4 * i + 1], data[4 * i + 2]];
      const vivid = (Math.max(...color) - Math.min(...color)) / 255;
      const own = !plain ? .004 + vivid ** 2 : Math.min(...color) < WHITE ? .02 + vivid : 1e-6;
      const weight = own * Math.exp(-((i % size - cx) ** 2 + (Math.floor(i / size) - cy) ** 2) / (2 * BLUR ** 2));
      total += weight;
      color.forEach((n, c) => { sum[c] += n * weight; });
    }
    const flat = sum.map(n => n / total);
    if (plain) { map.push(...flat); continue; }
    const grey = (flat[0] + flat[1] + flat[2]) / 3;
    const color = flat.map(n => Math.max(0, grey + (n - grey) * VIVID)), top = Math.max(...color, 1);
    const level = DIM + (BRIGHT - DIM) * Math.min(1, top / 255);
    map.push(...color.map(n => n * level / top));
  }
  return map;
}

// Pour une pochette surtout blanche, ou crème : son blanc, et ses autres couleurs floutées. Rien pour les autres.
const WHITE = 185, MOSTLY = .45;     // valeur minimale d'un pixel clair, et leur part dans la pochette
export function whiteOf(image) {
  const px = pixels(image), sum = [0, 0, 0];
  let count = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (Math.min(px[i], px[i + 1], px[i + 2]) < WHITE) continue;
    count++;
    for (let c = 0; c < 3; c++) sum[c] += px[i + c];
  }
  return count < MOSTLY * size * size ? null : { ground: sum.map(n => n / count), patch: patchOf(image, true) };
}

// Couleurs de la pochette, la dominante d'abord : une à trois, en [r, g, b].
export function tonesOf(image) {
  const px = pixels(image);
  const slots = Array.from({ length: 12 }, () => ({ weight: 0, colors: [] }));   // une par tranche de teinte
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b] = px.subarray(i, i + 3), high = Math.max(r, g, b), range = high - Math.min(r, g, b);
    if (range < 24) continue;                       // gris : pas de teinte
    const hue = high === r ? (g - b) / range + 6 : high === g ? (b - r) / range + 2 : (r - g) / range + 4;
    const slot = slots[Math.floor(hue * 2) % 12];
    slot.weight += range;
    slot.colors.push([r, g, b]);
  }
  slots.sort((a, b) => b.weight - a.weight);
  if (slots[0].weight < size * size) return [[225, 225, 225]];   // pochette en noir et blanc
  return slots.slice(0, 3).filter(slot => slot.weight > slots[0].weight * .15).map(slot => middle(slot.colors));
}

const lightness = ([r, g, b]) => .299 * r + .587 * g + .114 * b;

// La version moyennement foncée d'une teinte : ni ses reflets délavés, ni ses ombres. On la prend parmi
// ses pixels les plus colorés, puis on la garde assez claire pour rester lisible sur le noir.
function middle(colors) {
  const range = color => Math.max(...color) - Math.min(...color);
  const vivid = colors.sort((a, b) => range(b) - range(a)).slice(0, Math.ceil(colors.length * .6)).sort((a, b) => lightness(a) - lightness(b));
  const part = vivid.slice(Math.floor(vivid.length * .3), Math.ceil(vivid.length * .6));
  const mean = [0, 1, 2].map(c => part.reduce((sum, color) => sum + color[c], 0) / part.length);
  // Un peu plus saturée : la moyenne de plusieurs pixels ternit toujours.
  const low = Math.min(...mean) * .6, high = Math.max(...mean), pure = mean.map(n => (n - low) * high / (high - low));
  const level = Math.min(215, Math.max(190, high)) / high, color = pure.map(n => n * level);
  const white = Math.max(0, (62 - lightness(color)) / (255 - lightness(color)));   // les bleus restent sombres
  return color.map(n => n + (255 - n) * white);
}
