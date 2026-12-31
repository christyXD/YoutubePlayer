// La miniature d'une vidéo, au milieu des bulles : une grosse boule molle. Son contour est un anneau de points, chacun tenu par
// un ressort et tiré par ses voisins, comme une goutte. Les basses et les bulles la secouent, jamais deux fois au même endroit.
export const RING = 48;

const HOLD = 34;           // rappel vers sa forme : plus haut, plus ferme
const SKIN = 230;          // tension de la surface : lisse les bosses étroites
const LOSS = 1.9;          // amortissement : plus bas, elle tremble plus longtemps
const MOST = 26;           // px, la plus grosse bosse
const POKES = [.35, 1.5];  // secondes entre deux poussées venues de l'intérieur
const POKE = 46;           // leur force
const PULL = 210;          // force d'une bulle qui touche : la surface vient vers elle
const SHOCK = 60;          // coup donné par une bulle qui arrive
const ROAM = 2;            // px, sa dérive autour de sa place
const WILD = [[.85, 27, .3], [1.9, 15, .42], [3.6, 5, .6]];   // le hasard de sa forme : finesse, px, vitesse ; du grand au petit
const LEAN = .16;          // penche d'un côté ou de l'autre, en radians
const TRIM = .94;          // un peu plus petite que sa place, pour que ses bosses y tiennent
const TURN = 2 * Math.PI / RING;

const random = (from, to) => from + Math.random() * (to - from);
const apart = (a, b) => Math.abs(((a - b) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);

// Un hasard lisse dans l'espace, de -1 à 1 : deux endroits voisins se ressemblent, et rien ne se répète jamais.
const dice = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return (n - Math.floor(n)) * 2 - 1; };
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
function chance(x, y, z) {
  const [i, j, k] = [x, y, z].map(Math.floor), [u, v, w] = [ease(x - i), ease(y - j), ease(z - k)];
  let sum = 0;
  for (let n = 0; n < 8; n++) {
    const a = n & 1, b = n >> 1 & 1, c = n >> 2;
    sum += dice(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  }
  return sum;
}

export class Ball {
  constructor() {
    this.out = new Float32Array(RING);       // écart de chaque point à sa place, en px
    this.speed = new Float32Array(RING);
    this.at = [0, 0];
    this.move = [0, 0];
    this.wait = 0;
    this.near = new Set();                   // les bulles qui la touchent
    this.time = random(0, 100);
    this.hurry = 0;                          // sous un coup, sa forme change d'un bond, puis se calme
    this.seed = random(0, 500);              // chaque boule a la sienne
    for (let i = 0; i < 4; i++) this.poke(random(0, 7), random(.3, .7), random(-70, 110));
  }

  // Sa forme au repos n'en est pas une : ni symétrie, ni vagues régulières. En px, pour un angle.
  wild(angle) {
    const { seed, time } = this;
    // Les bosses elles-mêmes se tordent et se tassent d'un côté : aucune n'a la largeur de sa voisine.
    const bent = angle + .7 * chance(seed + 1.1 * Math.cos(angle), 1.1 * Math.sin(angle), 40 + time * .23);
    return WILD.reduce((sum, [fine, high, pace], i) => sum + high * chance(seed + 60 * i + fine * Math.cos(bent), fine * Math.sin(bent), time * pace), 0);
  }

  // Pousse la surface vers l'extérieur autour d'un angle.
  poke(angle, wide, force) {
    for (let i = 0; i < RING; i++) this.speed[i] += force * Math.exp(-((apart(i * TURN, angle) / wide) ** 2));
  }

  // Une basse : la boule encaisse, puis jaillit en deux ou trois endroits.
  // `heavy` : elle se déforme autant, mais sursaute à peine.
  hit(power, heavy = false) {
    this.hurry = Math.min(6, this.hurry + random(2, 5) * power);
    for (let n = 2 + Math.round(random(0, 2)); n--;) this.poke(random(0, 7), random(.22, .55), random(70, 150) * power);
    this.poke(random(0, 7), random(.6, 1), -80 * power);
    const way = random(0, 7);
    const jolt = heavy ? 7 : 34;
    this.move[0] += jolt * power * Math.cos(way);
    this.move[1] += jolt * power * Math.sin(way);
  }

  // `rest` : { x, y, a, b, n }, son centre, ses demi-axes et sa rondeur (2 : ellipse ; plus : vers le rectangle).
  // `fit` : ampleur de ses déformations, plus faible pour une petite boule.
  // `bubbles` : { b, x, y, r }, dans le même repère. Rend le contour : rayon et rayon au repos de chaque point.
  step(dt, rest, bubbles) {
    const { out, speed } = this;
    this.time += dt * (1 + this.hurry);
    this.hurry *= Math.exp(-dt / .3);
    const free = rest.whole, lean = LEAN * free * chance(this.seed, 7, this.time * .21) * 1.6;
    // Du carré de la pochette à une simple ellipse, qui penche : plus aucun coin à reconnaître.
    const n = rest.n + (2.1 - rest.n) * free, trim = 1 + (TRIM - 1) * free;
    const base = Array.from({ length: RING }, (_, i) => trim * (Math.abs(Math.cos(i * TURN - lean) / rest.a) ** n + Math.abs(Math.sin(i * TURN - lean) / rest.b) ** n) ** (-1 / n));
    if ((this.wait -= dt) < 0 && dt) {
      this.wait = random(...POKES);
      this.poke(random(0, 7), random(.25, .8), random(-.6, 1) * POKE);
    }
    const touching = new Set(), force = new Float32Array(RING);
    for (const { b, x, y, r } of bubbles) {
      const dx = x - rest.x - this.at[0], dy = y - rest.y - this.at[1], far = Math.hypot(dx, dy) || 1, angle = Math.atan2(dy, dx);
      const spot = ((Math.round(angle / TURN) % RING) + RING) % RING, gap = far - base[spot] - out[spot];
      if (r < 3 || Math.abs(gap) > r + 12) continue;
      touching.add(b);
      const wide = .5 * (r + 14) / base[spot] + .05, close = 1 - Math.abs(gap) / (r + 12), size = Math.min(1.3, r / 16);
      if (!this.near.has(b) && gap > 0) {
        this.poke(angle, wide * 1.6, -SHOCK * size);
        this.move[0] -= 12 * size * dx / far;
        this.move[1] -= 12 * size * dy / far;
      }
      for (let i = 0; i < RING; i++) force[i] += PULL * size * close * Math.exp(-((apart(i * TURN, angle) / wide) ** 2));
    }
    if (dt) this.near = touching;
    for (let turn = 0; turn < 2; turn++) {
      const h = dt / 2, before = out.slice();
      let mean = 0;
      for (let i = 0; i < RING; i++) {
        const bend = before[(i + 1) % RING] + before[(i + RING - 1) % RING] - 2 * before[i];
        speed[i] = (speed[i] + (force[i] - HOLD * before[i] + SKIN * bend) * h) * Math.exp(-LOSS * h);
        out[i] += speed[i] * h;
        mean += out[i] / RING;
      }
      // La matière ne se crée pas : ce qui sort d'un côté rentre de l'autre.
      for (let i = 0; i < RING; i++) out[i] = Math.max(-MOST * .7, Math.min(MOST, out[i] - mean * .8));
    }
    const t = this.time, aim = [ROAM * (Math.sin(t * .41) + .5 * Math.sin(t * .93 + 2)), ROAM * .7 * (Math.sin(t * .53 + 1) + .5 * Math.sin(t * .77))];
    for (const c of [0, 1]) {
      this.move[c] = (this.move[c] + (aim[c] - this.at[c]) * 30 * dt) * Math.exp(-2.4 * dt);
      this.at[c] += this.move[c] * dt;
    }
    const size = free * (rest.fit ?? 1);     // petite, elle est encore la pochette : elle se libère en grandissant
    return {
      x: rest.x + this.at[0] * size, y: rest.y + this.at[1] * size,
      ring: base.flatMap((r, i) => [Math.max(4, r + size * (out[i] + this.wild(i * TURN))), r]),
    };
  }
}

const BRAKE = 1.9;             // lourde, elle glisse encore un peu après un coup, puis s'arrête
const SPRING = .26;            // secondes que met un coup à la lancer
const KICK = .3;               // vitesse que lui donne un coup de force 1, en cadres par seconde
const FASTEST = .42;           // jamais plus vite, même si les coups s'enchaînent
const BOUNCE = .35;            // ce qu'il reste de son élan après un bord

// Sa vie dans le cadre : rien ne la déplace que les coups du son, chacun dans une direction au hasard. `at` : sa place, de 0 à 1.
export class Roam {
  constructor(at = [.5, .5]) {
    this.at = [...at];
    this.speed = [0, 0];
    this.push = [0, 0];
    this.turn = 0;             // sa course s'incurve
  }

  // Un coup, de force 0 à 1 et plus. Rend sa direction : plutôt là où il y a de la place.
  hit(power) {
    let way = 0, most = -1;
    for (let i = 0; i < 4; i++) {
      const angle = random(0, 2 * Math.PI), d = [Math.cos(angle), Math.sin(angle)];
      const room = Math.min(.5, ...[0, 1].map(k => (d[k] > 0 ? 1 - this.at[k] : this.at[k]) / Math.max(.05, Math.abs(d[k])))) + random(0, .35);
      if (room > most) { most = room; way = angle; }
    }
    const force = power * random(.45, 1.15);
    this.push = [this.push[0] + Math.cos(way) * force, this.push[1] + Math.sin(way) * force];
    this.turn = random(-1.3, 1.3);
    return way;
  }

  // Rend l'angle du bord touché, s'il y en a un.
  step(dt) {
    const k = 1 - Math.exp(-dt / SPRING), cos = Math.cos(this.turn * dt), sin = Math.sin(this.turn * dt);
    let wall = null;
    for (const c of [0, 1]) { this.speed[c] += this.push[c] * k * KICK; this.push[c] *= 1 - k; }
    const [x, y] = this.speed, most = Math.min(1, FASTEST / Math.max(1e-6, Math.hypot(x, y)));
    this.speed = [x * cos - y * sin, x * sin + y * cos].map(n => n * most * Math.exp(-BRAKE * dt));
    for (const c of [0, 1]) {
      const to = this.at[c] + this.speed[c] * dt;
      this.at[c] = Math.min(1, Math.max(0, to));
      if (to === this.at[c]) continue;
      if (Math.abs(this.speed[c]) > .08) wall = c ? Math.sign(this.speed[c]) * Math.PI / 2 : this.speed[c] > 0 ? 0 : Math.PI;
      this.speed[c] *= -BOUNCE;
    }
    return wall;
  }
}
