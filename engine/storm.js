// Éclairs du jeu de lumière « thunder » : de petites fractales tirées au hasard, qui poussent du
// haut vers le bas en se ramifiant, puis s'éteignent. Le flou et le grain viennent après, dans ambience.js.
const MOST = 6;              // éclairs à la fois
const BREATH = .65;          // secondes au moins entre deux éclairs, même à BPM élevé
const RARE = 4;              // secondes au moins entre deux grands éclairs
const PHRASE = [1, .25, .75, .4, .9, .25, .75, .35];   // chance d'un éclair à chaque pas du motif
const PIECES = 170;          // segments par éclair, branches comprises
const STEP = 4;              // px : en dessous, un segment n'est plus coupé
const FADE = .32;            // secondes pour perdre les deux tiers de sa lumière, une fois déployé
const TIP = 26;              // px : la pointe qui avance brille plus que sa traînée

const between = (low, high) => low + (high - low) * Math.random();
const either = () => (Math.random() < .5 ? -1 : 1);

// Coupe un trait en deux au hasard, encore et encore : chaque moitié ressemble au tout.
// `low` et `high` : écart au trait droit, en part de sa longueur.
export function broken(ax, ay, bx, by, step = STEP, low = .1, high = .3) {
  let points = [[ax, ay], [bx, by]], length = Math.hypot(bx - ax, by - ay), bend = length * between(low, high);
  while (length > step) {
    points = points.flatMap(([x, y], i) => {
      if (!i) return [[x, y]];
      const [px, py] = points[i - 1], long = Math.hypot(x - px, y - py) || 1, off = between(-bend, bend), at = between(.35, .65);
      return [[px + (x - px) * at - (y - py) / long * off, py + (y - py) * at + (x - px) / long * off], [x, y]];
    });
    length /= 2;
    bend *= between(.42, .62);
  }
  return points;
}

// `from` : distance déjà parcourue depuis la racine, donc l'ordre d'apparition.
export function grow(pieces, ax, ay, bx, by, from, width, light, rank) {
  const points = broken(ax, ay, bx, by), way = Math.atan2(by - ay, bx - ax), whole = Math.hypot(bx - ax, by - ay);
  const forks = [.17, .13, .08, 0][rank] * between(.4, 1.6);      // certains presque nus, d'autres touffus
  let done = from;
  for (let i = 1; i < points.length && pieces.length < PIECES; i++) {
    const [px, py] = points[i - 1], [x, y] = points[i], part = i / points.length;
    pieces.push({ px, py, x, y, from: done, width: width * (1 - .6 * part), light: light * (1 - .45 * part) });
    done += Math.hypot(x - px, y - py);
    if (Math.random() > forks) continue;
    const turn = way + either() * between(.25, 1.1), reach = whole * (1 - part * .6) * between(.2, .65);
    grow(pieces, x, y, x + Math.cos(turn) * reach, y + Math.sin(turn) * reach, done, width * between(.45, .75), light * between(.45, .8), rank + 1);
  }
}

// Ce qu'il reste de lumière à un éclair.
const life = bolt => Math.exp(-Math.max(0, bolt.age - bolt.span) / FADE);

export class Storm {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    this.bolts = [];
    this.flare = 0;        // éclat d'un grand éclair, de 1 à 0
    this.since = 2;        // secondes depuis le dernier grand éclair
    this.recent = [];      // dernières places, en part de la largeur
  }

  // Suit le morceau. `phase` : temps écoulés, comptés sans revenir à 0. `drive` : son énergie du
  // moment, de 0 à 1. `shy` : un nom est affiché, les éclairs continuent un par un, sans les grands.
  // `steady` : jamais de vide, dès que le dernier s'éteint un autre part au temps suivant.
  follow(width, height, { phase, bpm, drive }, { shy = false, steady = false } = {}) {
    // Un pas du motif dure un temps, ou plusieurs si le morceau est rapide : jamais moins de BREATH.
    let beats = 1;
    while (beats * 60 / bpm < BREATH) beats *= 2;
    const step = Math.floor(phase / beats);
    if (beats !== this.beats) { this.beats = beats; this.step = step; }
    const passed = step - this.step;
    if (!passed || passed === -1) return;                    // l'horloge recule parfois un peu en se recalant
    this.step = step;
    if (passed !== 1) return;                                // autre morceau, ou retour après une absence
    const at = ((step % PHRASE.length) + PHRASE.length) % PHRASE.length;
    // Le même motif revient plusieurs fois, sinon on n'entend pas de rythme.
    if (!at && !(this.repeats-- > 0)) {
      this.phrase = PHRASE.map(chance => Math.random() < chance);
      this.repeats = Math.floor(between(1, 4));
    }
    const pulse = beats * 60 / bpm;
    this.since += pulse;
    // Autant qui poussent à la fois que l'île peut en contenir sans se serrer.
    const room = this.bolts.filter(bolt => bolt.age < bolt.span * .9).length < (shy ? 1 : Math.min(3, Math.max(1, Math.round(width / 220))));
    if (this.bolts.some(bolt => bolt.strong && bolt.age < bolt.span)) return;
    // Un grand éclair, seul, sur un appui du motif et quand le morceau pousse.
    if (!shy && at % 4 === 0 && drive > .6 && this.since > RARE && Math.random() < .6) {
      this.since = 0;
      this.launch(width, height, pulse, true);
    } else if (steady && this.bolts.every(bolt => life(bolt) < .25)) this.launch(width, height, pulse * between(.8, 1.1), false);
    else if (this.phrase?.[at] && room && this.since > 1 && (drive > .5 || at % 4 === 0)) this.launch(width, height, pulse * between(.8, 1.1), false);
  }

  // Le plus loin possible des derniers éclairs, parmi quelques places tirées au hasard.
  place(width) {
    const away = x => Math.min(1, ...this.recent.map((old, i) => Math.abs(old - x) * (1 + .35 * i)));
    const spot = Array.from({ length: 14 }, () => between(.08, .92)).reduce((best, x) => (away(x) > away(best) ? x : best));
    this.recent = [spot, ...this.recent].slice(0, 3);
    return spot * width;
  }

  // `span` : secondes pour se déployer, branches comprises. Un grand éclair flashe à la fin, donc sur
  // le temps suivant.
  launch(width, height, span, strong) {
    if (this.bolts.length >= MOST) return;
    // Dans la pilule, trop basse pour qu'il s'y déploie, l'éclair file en biais. Centré sur sa place.
    const flat = height < 80, down = height * (strong ? between(.95, 1.2) : flat ? between(.7, 1.2) : between(.3, 1.05));
    const aside = either() * (flat ? between(.08, .22) * width : between(0, .55) * Math.max(down, 60));
    const x = this.place(width) - aside / 2;
    const pieces = [];
    grow(pieces, x, -3, x + aside, down, 0, strong ? between(2, 2.8) : between(1.1, 1.8), strong ? 1 : between(.65, 1), 0);
    const reach = Math.max(...pieces.map(piece => piece.from));
    this.bolts.push({ x: x + aside / 2, pieces, reach, span, strong, age: 0 });
  }

  // Lumière des éclairs autour de `x`, pour le halo.
  near(x) {
    return this.bolts.reduce((sum, bolt) => {
      const grown = Math.min(1, bolt.age / bolt.span), force = bolt.strong ? .35 + .65 * this.flare : .4;
      return sum + force * grown * life(bolt) * Math.exp(-(((x - bolt.x) / 60) ** 2));
    }, 0);
  }

  // Dessine les éclairs, et le nom du morceau (word.js), en blanc sur noir. Rend faux quand il n'y a rien.
  draw(dt, width, height, left, scale, word) {
    this.flare *= Math.exp(-dt / .22);
    for (const bolt of this.bolts) {
      if (bolt.strong && bolt.age < bolt.span && bolt.age + dt >= bolt.span) this.flare = 1;
      bolt.age += dt;
    }
    this.bolts = this.bolts.filter(bolt => life(bolt) > .02);
    const { canvas, ctx } = this;
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    if (!this.bolts.length && !word.light) return false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
    ctx.setTransform(scale, 0, 0, scale, left * scale, 0);
    ctx.strokeStyle = '#fff';
    ctx.lineCap = 'round';
    for (const bolt of this.bolts) {
      // La pointe part vite et ralentit un peu en arrivant.
      const part = Math.min(1, bolt.age / bolt.span), head = bolt.age < bolt.span ? bolt.reach * part * (1.35 - .35 * part) : Infinity;
      const lit = life(bolt) * (bolt.strong && bolt.age < bolt.span ? .7 : 1);
      for (const { px, py, x, y, from, width, light } of bolt.pieces) {
        if (from >= head) continue;
        ctx.globalAlpha = Math.min(1, light * lit * (.62 + .6 * Math.max(0, 1 - (head - from) / TIP)));
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
    word.draw(ctx);
    return true;
  }
}
