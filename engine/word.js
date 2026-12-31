import { settings, isLight } from './settings.js';
import { broken, grow } from './storm.js';

// Jeu de lumière « name » : de temps en temps, des éclairs tombent et écrivent le nom le plus court du morceau.
// L'écriture part des lettres touchées et gagne les voisines, puis tout s'éteint. Comme à la main, jamais deux fois pareil.
// Le flou et le grain viennent après, dans ambience.js.
const RISE = [1.9, 3.6];     // secondes pour s'écrire, éclairs compris : plus il y a de traits, plus c'est long
const PACE = .085;           // secondes entre deux traits
const STAY = [1.6, 2.8];     // pour rester
const FALL = 1.5;            // pour s'éteindre
const FIRST = [2, 4];        // avant la première fois, quand un morceau commence
const SPREAD = [.55, 1.6];   // entre deux fois : au hasard, autour de settings.ambience.every
const GAP = 2.6, SPACE = 5;  // entre deux lettres, entre deux mots
const LINE = 13.5;           // d'une ligne à l'autre
const STRIKE = .7;           // secondes que met un éclair à toucher sa lettre
const FLASH = .09;           // secondes pour que le flash d'un trait retombe des deux tiers
const AFTER = .45;           // secondes pour qu'un éclair perde les deux tiers de sa lumière
const HELD = .38;            // part de lumière que gardent, tant que le nom est là, ceux qui l'ont écrit
const SPARK = [.2, .55];     // secondes entre deux petits éclairs, une fois le nom écrit
const WARP = .38;            // déformation d'une lettre, en dixièmes de sa hauteur
const TILT = [-.13, .3];     // angle d'une lettre, en radians : plutôt vers la droite, chacune le sien
const SHARP = 8;             // dans une lettre arrondie, un segment plus long est un trait à part
const LONG = 26;             // lettres : au-delà, ce ne serait plus lisible

const between = (low, high) => low + (high - low) * Math.random();
const ease = t => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

const traced = path => path.split('|').map(stroke => stroke.split(' ').map(point => point.split(',').map(Number)));

// Les lettres, en traits à briser : x,y de 0 à 10 du haut vers le bas ; « | » lève la plume.
const ROUND = '3.4,0 .8,1.8 0,5 .8,8.2 3.4,10 6,8.2 6.8,5 6,1.8 3.4,0';
const LETTERS = Object.fromEntries(Object.entries({
  A: '0,10 3.5,0 7,10|1.4,6.6 5.7,6.2', B: '0,0 0,10|0,0 4.6,.8 5,3.4 0,4.8|0,4.8 5.8,6 5.5,8.9 0,10',
  C: '6,1.4 3.6,0 .8,2 0,5 .8,8.2 3.6,10 6,8.6', D: '0,0 0,10|0,0 4,1 6.2,5 4,9 0,10',
  E: '5.4,0 0,0 0,10 5.6,10|0,4.9 4.4,4.6', F: '5.4,0 0,0 0,10|0,4.9 4.4,4.6',
  G: '6,1.4 3.6,0 .8,2 0,5 .8,8.2 3.6,10 6.2,8.4 6.2,5.4 3.6,5.4', H: '0,0 0,10|6,0 6,10|0,5.2 6,4.8', I: '.6,0 .6,10',
  J: '4.6,0 4.6,7.6 3,10 1,9.6 0,7.8', K: '0,0 0,10|5.8,0 0,5.6|1.8,4 6,10', L: '0,0 0,10 5.2,10',
  M: '0,10 .6,0 4,6.4 7.4,0 8,10', N: '0,10 0,0 6.2,10 6.2,0', O: ROUND, P: '0,10 0,0 4.8,.8 5.5,3.2 4.6,5.2 0,5.9',
  Q: `${ROUND}|4,6.8 7.2,10.6`, R: '0,10 0,0 4.8,.8 5.5,3 4.6,4.9 0,5.5|2.6,5.3 6,10',
  S: '5.6,1.4 3.2,0 .6,1.4 .8,3.8 5,5.8 5.4,8.4 2.8,10 0,8.6', T: '0,0 6.4,0|3.2,0 3.2,10',
  U: '0,0 0,7 1.2,9.4 3.2,10 5.2,9.4 6.2,7 6.2,0', V: '0,0 3.4,10 6.8,0', W: '0,0 2,10 4.6,3.2 7.2,10 9.2,0',
  X: '0,0 6.2,10|6.2,0 0,10', Y: '0,0 3.2,4.8 6.4,0|3.2,4.8 3.2,10', Z: '0,0 6,0 0,10 6,10',
  0: ROUND, 1: '0,2 2.2,0 2.2,10', 2: '0,2 2.6,0 5.2,1.8 4.8,4.4 0,10 5.6,10', 3: '0,1 2.8,0 5,2 2.2,4.8 5.4,7.2 3,10 0,9',
  4: '4.4,10 4.4,0 0,6.8 6,6.8', 5: '5,0 .6,0 .3,4.4 3.4,4 5.4,6.8 3.2,10 0,9',
  6: '4.8,0 1.4,3 0,6.8 1.4,9.6 3.8,10 5.4,7.6 3.8,5.2 .6,6', 7: '0,0 5.6,0 1.8,10',
  8: '2.8,4.7 .4,2.6 2.8,0 5.2,2.6 2.8,4.7 0,7.4 2.8,10 5.6,7.4 2.8,4.7', 9: '5,4.2 2,5 .2,2.8 1.8,.2 4.2,.2 5.4,3 4.4,7 1.2,10',
}).map(([letter, path]) => [letter, traced(path)]));

// D'autres façons d'écrire la même lettre, tirées au hasard à chaque fois.
const OTHERS = Object.fromEntries(Object.entries({
  A: ['0,10 3,0 3.8,0 7,10|1,6.2 6.2,7'], E: ['5.2,.8 1.4,0 .3,2.6 3.4,4.8 0,7.4 1.6,10 5.6,9', '5.6,.2 0,0 .3,10 5.4,9.6|.2,5.2 5,4.4'],
  G: ['6,1.2 3,0 .4,3 .6,7.6 3.2,10 6,8 6,5.6|3.8,5.6 7,5.6'], I: ['0,0 3.4,0|1.7,0 1.7,10|0,10 3.4,10'],
  K: ['0,0 0,10|5.6,.4 .2,5.2 6.2,10'], M: ['0,10 0,0 3.8,5.4 7.6,0 7.6,10'], N: ['0,10 .6,.4 5.6,9.6 6.4,0'],
  R: ['0,0 0,10|0,.2 4.8,.6 5.2,3.6 0,5.4|1.6,5 6.4,10'], S: ['5.8,.6 1,0 .6,4 5.4,5.4 5,9.6 0,10'], T: ['0,.6 6.8,0|3.6,.2 3,10'],
  W: ['0,0 1.6,10 4.4,1.4 6.8,10 9,0'], Y: ['0,0 3.4,5|6.4,0 1.8,10'], Z: ['0,0 6,.2 0,10 6.2,9.6|1.2,5.2 5,4.8'],
}).map(([letter, paths]) => [letter, paths.map(traced)]));
const CURVED = 'BCDGOPQRSUJ02356890';   // celles que la main arrondit

// En majuscules sans accents ni ponctuation ; rien si l'écriture n'est pas dans la police (japonais, cyrillique…).
export function plain(text) {
  const bare = text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()
    .replace(/\$/g, 'S').replace(/Ø/g, 'O').replace(/Æ/g, 'AE').replace(/Œ/g, 'OE').replace(/Ł/g, 'L').replace(/['’.]/g, '');
  const kept = bare.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return /^[A-Z0-9 ]+$/.test(kept) ? kept : '';
}

// Le plus court entre l'artiste, le titre et l'album. Un titre en plusieurs mots passe devant si ses mots ont en
// moyenne moins de lettres que ce nom : « SEEING TO IT » (3,3) bat « OSAMASON » (8), mais pas « XIX » (3).
export function nameOf(track) {
  if (!track) return '';
  const clean = names => names.map(name => name
    .replace(/\s*[([][^)\]]*[)\]]/g, '')                                // « (feat. …) », « [Deluxe] »
    .replace(/\s+(feat|ft)\.? .*$/i, '')
    .replace(/\s+[-–—]\s+(single|ep|topic)$/i, '').replace(/^(single|ep|topic)$/i, ''))
    .map(plain).filter(name => name && name.length <= LONG);
  // Apple Music met « artiste — album » dans l'artiste, YouTube « artiste - titre » dans le titre.
  const others = clean([...(track.artist ?? '').split(' — '), track.album ?? '']), titles = clean((track.title ?? '').split(/ [-–—] /));
  const shortest = [...others, ...titles].reduce((best, name) => (!best || name.length < best.length ? name : best), '');
  const title = titles.find(name => !others.includes(name)) ?? '', words = title.split(' '), letters = name => name.replaceAll(' ', '').length;
  return words.length > 1 && letters(title) / words.length < letters(shortest) ? title : shortest;
}

const wide = text => [...text].reduce((sum, letter) => sum + (letter === ' ' ? SPACE : Math.max(...LETTERS[letter].flat().map(([x]) => x)) + GAP), -GAP);

// Coupé en deux lignes là où elles sont les plus égales, si les lettres y gagnent en taille.
function lines(text, ratio) {
  const words = text.split(' '), size = rows => Math.min(ratio * 10 / Math.max(...rows.map(wide)), 10 / (10 + LINE * (rows.length - 1)));
  let best = [text];
  for (let i = 1; i < words.length; i++) {
    const rows = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    if (size(rows) > size(best) * 1.1) best = rows;
  }
  return best;
}

// Arrondit un trait : une courbe qui passe par tous ses points.
function curved(stroke) {
  return stroke.flatMap((b, i) => {
    if (!i) return [b];
    const a = stroke[i - 1], before = stroke[i - 2] ?? a, after = stroke[i + 1] ?? b;
    return [1 / 3, 2 / 3, 1].map(t => [0, 1].map(k => .5 * (2 * a[k] + (b[k] - before[k]) * t
      + (2 * before[k] - 5 * a[k] + 4 * b[k] - after[k]) * t * t + (3 * a[k] - before[k] - 3 * b[k] + after[k]) * t ** 3)));
  });
}

// Les traits d'une lettre, comme la main les pose : un par segment droit, un seul pour une courbe.
function split(letter, stroke) {
  const traits = [];
  let curve = [stroke[0]];
  const close = () => { if (curve.length > 1) traits.push(curve.length > 2 ? curved(curve) : curve); };
  for (let i = 1; i < stroke.length; i++) {
    const [a, b] = [stroke[i - 1], stroke[i]];
    if (CURVED.includes(letter) && Math.hypot(b[0] - a[0], b[1] - a[1]) < SHARP) { curve.push(b); continue; }
    close();
    traits.push([a, b]);
    curve = [b];
  }
  close();
  return traits;
}

// Une lettre refaite à la main : penchée à son propre angle, étirée et gondolée au hasard. Les traits qui se
// touchent se déforment ensemble, et s'arrêtent un peu trop tôt ou un peu trop tard.
function handwritten(letter, hand) {
  const shapes = [LETTERS[letter], ...(OTHERS[letter] ?? [])];
  hand[letter] ??= Math.floor(Math.random() * shapes.length);         // la même façon tout le long du mot, ou presque
  const shape = Math.random() < .8 ? shapes[hand[letter]] : shapes[Math.floor(Math.random() * shapes.length)];
  const [a, b, c, d] = Array.from({ length: 4 }, () => between(0, 7));
  const wide = hand.wide * between(.86, 1.12), tall = between(.86, 1.1), lift = between(-.6, .6);
  // Jamais presque le même angle que la lettre d'avant : c'est ce qui se voit.
  let tilt = between(...TILT);
  for (let i = 0; i < 6 && Math.abs(tilt - hand.tilt) < .1; i++) tilt = between(...TILT);
  hand.tilt = tilt;
  const cos = Math.cos(tilt), sin = Math.sin(tilt);
  const bent = ([x, y]) => {
    const u = (x - 3) * wide + WARP * (Math.sin(y * .55 + a) + .5 * Math.sin(x * .9 + b));
    const v = (y - 5) * tall + WARP * (Math.sin(x * .6 + c) + .5 * Math.sin(y * .8 + d));
    return [u * cos - v * sin, 5 + u * sin + v * cos + lift];
  };
  return shape.flatMap(stroke => split(letter, stroke)).map(trait => {
    const line = trait.map(bent), [end, last] = line.slice(-2), long = Math.hypot(last[0] - end[0], last[1] - end[1]) || 1, more = between(-.3, .8);
    line[line.length - 1] = [last[0] + (last[0] - end[0]) / long * more, last[1] + (last[1] - end[1]) / long * more];
    return line;
  });
}

const spots = glyph => glyph.traits.flatMap(({ points }) => points);

// Le mot entier, refait à chaque appel, en traits brisés et ramifiés.
function forge(rows) {
  const glyphs = [], hand = { tilt: 1, wide: between(.92, 1.08) };
  rows.forEach((row, line) => {
    const middle = -wide(row) / 2, wave = between(0, 6);
    let x = middle;
    for (const letter of row) {
      if (letter === ' ') { x += SPACE * between(.85, 1.15); continue; }
      const drawn = handwritten(letter, hand), xs = drawn.flat().map(([px]) => px), low = Math.min(...xs);
      const y = line * LINE + .5 * Math.sin(x * .12 + wave), traits = [];     // la ligne n'est pas droite non plus
      for (const trait of drawn) {
        const at = ([px, py]) => [x + px - low, y + py], points = [at(trait[0])], twigs = [];
        for (let i = 1; i < trait.length; i++) points.push(...broken(...at(trait[i - 1]), ...at(trait[i]), 1, .04, .1).slice(1));
        for (const [px, py] of points) {
          // Des ramilles partent du trait, vers l'extérieur de la lettre.
          if (Math.random() > .12) continue;
          const out = Math.atan2(py - y - 5, px - x - 3) + between(-.9, .9), reach = between(1.2, 3.6);
          twigs.push(broken(px, py, px + Math.cos(out) * reach, py + Math.sin(out) * reach, .7, .1, .3));
        }
        traits.push({ points, twigs });
      }
      glyphs.push({ traits, line });
      x += Math.max(...xs) - low + GAP * between(.7, 1.25);
    }
  });
  const all = glyphs.flatMap(glyph => spots(glyph)), bounds = k => [Math.min(...all.map(point => point[k])), Math.max(...all.map(point => point[k]))];
  const [left, right] = bounds(0), [top, bottom] = bounds(1);
  return { glyphs, left, top, wide: right - left, high: bottom - top, rows: rows.length };
}

export class Word {
  constructor() {
    this.name = '';
    this.shape = null;     // le mot en cours, ou rien
    this.wait = between(...FIRST);
    this.light = 0;        // de 0 à 1
    this.bolts = [];       // les éclairs qui l'écrivent, puis ceux qui s'en échappent
  }

  // Avance d'un pas. `name` : ce qu'il faut écrire ; `area` : [x, y, largeur, hauteur] où l'écrire, en px.
  step(dt, name, area, playing) {
    this.area = area;
    if (name !== this.name) {              // autre morceau : le mot s'éteint, le suivant arrive bientôt
      this.name = name;
      this.wait = between(...FIRST);
      this.dim();
    }
    if (!this.shape) {
      this.light = 0;
      if (!playing || !name || (this.wait -= dt) > 0) return;
      this.shape = forge(lines(name, area[2] / area[3]));
      this.age = 0;
      this.strike();
      this.end = this.rise + between(...STAY);
      return;
    }
    // L'île s'est réduite : deux lignes n'y tiennent plus.
    if (this.shape.rows > 1 && area[3] < 40) this.dim(.25);
    this.age += dt;
    this.bolts = this.bolts.filter(bolt => (bolt.age += dt) < bolt.span + 4 * AFTER || bolt.held);
    if (this.age > this.rise && this.age < this.end && (this.spark -= dt) < 0) this.escape();
    const left = 1 - (this.age - this.end) / FALL;
    // Un frémissement lent, comme un éclair qui dure.
    const alive = .9 + .07 * Math.sin(this.age * 5.3) + .05 * Math.sin(this.age * 11.7 + 1);
    this.light = ease(this.age / .5) * ease(left) * alive;
    if (left > 0) return;
    this.shape = null;
    this.bolts = [];
    this.wait = settings.ambience.every * between(...SPREAD);
  }

  // Où tombe un point du mot, en px dans l'île.
  fit() {
    const { left, top, wide: w, high } = this.shape, [x, y, width, height] = this.area, size = Math.min(width / w, height / high);
    return { size, x: x + (width - w * size) / 2 - left * size, y: y + (height - high * size) / 2 - top * size };
  }

  // Des éclairs tombent du haut sur quelques lettres ; les autres s'écrivent de proche en proche, un trait à la fois.
  strike() {
    const { glyphs } = this.shape, { size, x, y } = this.fit(), flat = this.area[3] < 40;
    const count = Math.min(glyphs.length, flat ? 2 : 3), hit = [];
    // Une lettre par tranche du mot : jamais tous au même endroit.
    for (let i = 0; i < count; i++) hit.push(Math.floor((i + Math.random()) * glyphs.length / count));
    const order = glyphs.flatMap(({ traits }, i) => {
      const away = Math.min(...hit.map(n => Math.abs(n - i))) + between(0, .5);
      return traits.map((trait, n) => ({ trait, rank: away * 3 + n }));
    }).sort((a, b) => a.rank - b.rank);
    this.rise = Math.min(RISE[1], Math.max(RISE[0], STRIKE + order.length * PACE + .3));
    order.forEach(({ trait }, i) => { trait.at = STRIKE + (this.rise - STRIKE - .3) * (i + between(-.3, .3)) / order.length; });
    this.bolts = [];
    for (const i of hit) {
      const [px, py] = glyphs[i].traits[0].points[0], tx = x + px * size, ty = y + py * size, aside = between(-1, 1) * (flat ? 46 : 60);
      this.launch(tx + aside, -3, tx, ty, STRIKE, between(1.5, 2.2), 1, 0, true);
    }
    // Un arc relie chaque lettre à la suivante quand l'écriture y passe.
    glyphs.forEach((glyph, i) => {
      const next = glyphs[i + 1];
      if (!next || next.line !== glyph.line || Math.random() < .35) return;
      const [a, b] = [glyph, next].map(spots).map(points => points[Math.floor(Math.random() * points.length)]);
      this.launch(x + a[0] * size, y + a[1] * size, x + b[0] * size, y + b[1] * size, .12, .8, .6, Math.max(glyph.traits[0].at, next.traits[0].at));
    });
    this.spark = between(...SPARK);
  }

  // Un petit éclair s'échappe d'une lettre, vers l'extérieur.
  escape() {
    const { glyphs } = this.shape, { size, x, y } = this.fit(), [, top, , height] = this.area, flat = height < 40;
    const points = spots(glyphs[Math.floor(Math.random() * glyphs.length)]), [px, py] = points[Math.floor(Math.random() * points.length)];
    const fx = x + px * size, fy = y + py * size, down = fy > top + height / 2 ? 1 : -1;
    this.launch(fx, fy, fx + between(-1, 1) * (flat ? 34 : 44), fy + down * between(.4, 1) * (flat ? 14 : 50), .3, between(.8, 1.3), .8);
    this.spark = between(...SPARK);
  }

  // `wait` : secondes avant de partir. `held` : il reste accroché au nom, et se ramifie davantage.
  launch(ax, ay, bx, by, span, width, light, wait = 0, held = false) {
    const pieces = [];
    grow(pieces, ax, ay, bx, by, 0, width, light, held ? 0 : 1);
    this.bolts.push({ pieces, span, held, age: -wait, reach: Math.max(...pieces.map(piece => piece.from)), high: this.area[3] });
  }

  // Éteint le mot plus tôt, à partir de sa lumière du moment.
  dim(seconds = FALL) {
    if (this.shape) this.end = Math.min(this.end, this.age - FALL + seconds);
  }

  // Le fond n'est plus dessiné : rien ne doit rester allumé.
  stop() {
    if (this.shape) this.wait = between(...FIRST);
    this.shape = null;
    this.bolts = [];
    this.light = 0;
  }

  // En blanc sur le noir de la toile des éclairs.
  draw(ctx) {
    if (!this.shape || !this.light) return;
    const { glyphs } = this.shape, { size, x, y } = this.fit(), height = this.area[3];
    ctx.save();
    ctx.lineJoin = 'round';
    // Ouverte en clair, des traits foncés passent derrière un texte foncé : plus légers.
    const force = this.light * (isLight() && height > 60 ? .5 : 1);
    // Trop petites, les ramilles brouilleraient les lettres.
    const bushy = .5 * Math.min(1, Math.max(0, (size - 1.4) / 1.6));
    const thick = Math.max(1.1, Math.min(2.6, size * .42)) / size;
    // Les éclairs d'abord, en px : ils s'éteignent une fois arrivés, les lettres restent.
    for (const { pieces, span, age, reach, high, held } of this.bolts) {
      if (age < 0 || Math.abs(high - height) > 6) continue;           // l'île a changé de taille : ils ne visent plus rien
      const head = age < span ? reach * age / span : Infinity, rest = held ? HELD : 0;
      const lit = Math.min(1, force * 1.2) * (rest + (1 - rest) * Math.exp(-Math.max(0, age - span) / AFTER));
      for (const { px, py, x: tx, y: ty, from, width, light } of pieces) {
        if (from >= head) continue;
        ctx.globalAlpha = Math.min(1, light * lit);
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
    }
    ctx.translate(x, y);
    ctx.scale(size, size);
    for (const { points, twigs, at } of glyphs.flatMap(glyph => glyph.traits)) {
      const age = this.age - at;
      if (age < 0) continue;
      // Chaque trait arrive entier, d'un flash, avec une réplique plus faible comme un vrai éclair.
      const flash = Math.exp(-age / FLASH) + .6 * Math.exp(-(((age - .19) / .05) ** 2));
      for (const [paths, width, light] of [[twigs, .45, bushy], [[points], 1, .85]]) {
        ctx.beginPath();
        for (const path of paths) path.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.lineWidth = thick * width * (1 + 1.1 * flash);
        ctx.globalAlpha = Math.min(1, force * light * (1 + flash));
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
