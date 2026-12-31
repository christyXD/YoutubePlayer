import { calm, EAR } from './settings.js';
import { pick, tintsOf } from './tints.js';

// Des neurones de poussière : des milliers de grains qui tournent sur place, l'île pour récipient. Chaque basse les aspire d'un coup
// dans quelques ellipses croisées au milieu, tirées au sort à chaque fois : taille, angle. Certaines se lèvent et foncent vers l'écran. Puis elles se défont, et la poussière tourne de nouveau.
// Rien n'est simulé : la place d'un grain se calcule d'un coup, donc la carte graphique en bouge des centaines de milliers.
// Les longueurs sont en part de la hauteur montrée, y vers le haut.
const RANKS = [            // des vagues froissent le tout : leur longueur, leur poussée, leur vitesse en tours par seconde
  { many: 3, short: .7, long: 1.4, push: .03, speed: .11 },
  { many: 3, short: .2, long: .4, push: .006, speed: .14 }];
const COUNT = RANKS.reduce((sum, { many }) => sum + many, 0);
const FIGURES = 5;         // figures en même temps : la nouvelle, et celles qui finissent de se défaire
const BLOBS = 7;           // ellipses par figure, au plus
const SNAP = [11.5, 5.5];      // une basse aspire : les grains vifs, puis les lents ; sans jamais dépasser
const HOLD = 1.3;          // secondes que la figure met à se défaire
const LEAST = .34;         // secondes entre deux figures
const SIZE = .046;         // surface des ellipses, en part de l'île : plus petit, plus dense
const EYE = 1.05;          // distance de l'œil : plus petit, plus ce qui vient vers nous grossit
const ROOM = 1.32;         // le récipient déborde de l'île, pour en remplir les coins
const SPIN = { calm: .1, loud: .16, bass: .3 };   // tours de la poussière, en radians par seconde
const CROWD = .12;         // grains par pixel, avant repli
const MOST = 420000;
const BANDS = 7;

const VERTEX = `#version 300 es
precision highp float;
uniform vec2 aspect;           // largeur montrée, et 1
uniform vec4 wave[${COUNT}];   // direction et nombre d'onde (xy), phase, poussée
uniform vec4 spot[${FIGURES * BLOBS}];   // une ellipse : son milieu, ses deux demi-axes
uniform vec4 lean[${FIGURES * BLOBS}];   // son angle (cosinus, sinus), la part de grains jusqu'à elle, son sens de rotation
uniform vec4 rise[${FIGURES * BLOBS}];   // son axe vers l'écran (cosinus, sinus), 1 si elle s'enroule en hélice, son avancée le long de l'axe
uniform vec4 bend[${FIGURES * BLOBS}];   // sa souplesse : l'arc que fait son axe, l'onde qui le parcourt, où elle en est, et ce qu'elle a de courbe vers l'écran
uniform vec2 hold[${FIGURES}];           // ce que la figure retient : les grains vifs, et les lents
uniform vec2 focus;            // le milieu de la figure
uniform float middle, orbit, size, clock, mean, level[${BANDS}];
out vec2 load;
out float wide;

uvec3 mixed(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}

void main() {
  uint id = uint(gl_VertexID);
  vec3 b = vec3(mixed(uvec3(id, 53u, 17u))) / 4294967295.;
  // Un grain vit quelques secondes, puis renaît ailleurs : le grain de l'image ne se fige jamais.
  float life = clock * (.22 + .2 * b.z) + 9. * b.x, born = floor(life);
  life -= born;
  vec3 a = vec3(mixed(uvec3(id, uint(born), 91u))) / 4294967295.;
  // La poussière tourne dans son récipient, le cœur plus vite que les bords ; chaque grain fait aussi sa propre boucle.
  float far = sqrt(a.x), angle = 6.2831853 * a.y, own = 6.2831853 * b.x + clock * (.5 + .9 * b.y);
  float around = angle + orbit * (1.5 - .8 * far);
  vec2 free = far * ${ROOM.toFixed(2)} * .5 * aspect * vec2(cos(around), sin(around)) + (.015 + .045 * b.z * b.z) * vec2(cos(own), sin(own));
  // Son rôle : la matière des ellipses, les fils entre elles, la poussière blanche du milieu, ou l'air.
  float role = a.z, pick = fract(a.x * 61.), bright = fract(a.z * 127.);
  bool body = role < .36, link = role >= .36 && role < .41, line = role >= .41 && role < .52;
  vec2 at = free;
  float total = 0., most = 0., depth = 0.;
  vec2 goal = vec2(0.);
  if (!line) for (int f = 0; f < ${FIGURES}; f++) {
    float held = mix(hold[f].x, hold[f].y, b.z);
    if (held < .001) continue;
    int one = f * ${BLOBS}, last = one + ${BLOBS - 1};
    while (one < last && lean[one].z < pick) one++;
    vec4 blob = spot[one], tilt = lean[one];
    vec2 target;
    if (link) {
      // Un fil part vers l'ellipse voisine : presque rien en son milieu.
      vec4 next = spot[one < last && spot[one + 1].z > 0. ? one + 1 : f * ${BLOBS}];
      float t = .5 * a.x * a.x * (b.y < .5 ? 1. : 1.4);
      vec2 way = next.xy - blob.xy;
      target = blob.xy + way * t + vec2(-way.y, way.x) * .35 * t * (1. - t) * tilt.w + (free - blob.xy) * .012;
    } else {
      // Une ellipse est un fuseau dans l'espace : les grains tournent autour de son axe. Quelques-uns flottent au large.
      vec4 lift = rise[one];
      float loose = pow(b.y, 6.), reach = pow(far, 1.4) * (1. + 1.4 * loose), l = reach * cos(angle), r = reach * abs(sin(angle)) * (1. - .4 * min(1., l * l)) * (1. + 1.6 * loose);
      float turn = 6.2831853 * fract(a.z * 331.) + tilt.w * orbit * 6.;
      if (lift.z > .5 && fract(a.z * 211.) < .5) {
        // Deux brins fins s'enroulent autour d'elle.
        l = 2.3 * fract(a.x * 977.) - 1.15;
        r = 2.6 * (1. - .75 * min(1., l * l)) * (.94 + .12 * b.y);
        turn = 3.14159265 * floor(2. * fract(a.z * 331.)) + 5.5 * l + tilt.w * orbit * 6. + .25 * (b.y - .5);
      }
      vec2 across = r * blob.w * vec2(cos(turn), sin(turn));
      float along = l * blob.z + lift.w;
      // L'axe, puis ce qui sort du plan de l'écran.
      // L'axe n'est jamais droit : il s'arque, et une onde le parcourt, plus ample vers les bouts, comme une algue.
      vec4 flex = bend[one];
      float u = along / blob.z, tip = u * u / (1. + .35 * u * u), wag = .3 + .7 * min(1., abs(u));
      float arc = blob.z * (flex.x * (tip - .25) + flex.y * wag * sin(2.7 * u - flex.z));
      float deep = blob.z * flex.w * (tip - .25 + .5 * sin(2.1 * u - .8 * flex.z));
      vec2 laid = vec2(along * lift.x - (across.y + deep) * lift.y, across.x + arc);
      float z = along * lift.y + (across.y + deep) * lift.x;
      target = blob.xy + vec2(tilt.x * laid.x - tilt.y * laid.y, tilt.y * laid.x + tilt.x * laid.y);
      if (body) depth += held * z;
      // L'air n'est qu'attiré.
      if (!body) held *= .42 * exp(-1.6 * dot(free - blob.xy, free - blob.xy));
    }
    goal += held * target;
    total += held;
  }
  if (total > 0.) {
    goal /= total;
    depth /= total;
    most = min(1., total);
    // Le trajet s'enroule : la poussière est aspirée en tourbillon, pas en ligne droite.
    vec2 way = goal - free;
    at = free + way * most + vec2(-way.y, way.x) * .55 * most * (1. - most);
  }
  // La perspective : ce qui approche grossit et s'écarte du milieu.
  float near = ${EYE} / (${EYE} - clamp(depth * most, -.6, .68));
  at = focus + (at - focus) * near;
  vec2 push = vec2(0.);
  for (int i = 0; i < ${COUNT}; i++) push += wave[i].w * normalize(wave[i].xy) * sin(dot(wave[i].xy, at + push) + wave[i].z);
  at += push;
  // La poussière du milieu ondule comme une onde sonore au ralenti.
  if (line) {
    float side = clamp(abs(at.x) / aspect.x * 2., 0., .999) * ${BANDS - 1}., part = fract(side);
    int i = int(side);
    float loud = mix(level[i], level[min(i + 1, ${BANDS - 1})], part * part * (3. - 2. * part));
    float up = (b.y + b.x + b.z) / 1.5 - 1.;
    at.y = middle + up * (.12 + .34 * loud) + .05 * sin(free.x * 2.1 + clock * .5) + .02 * sin(own);
  }
  gl_Position = vec4(at * 2. / aspect, 0., 1.);
  // Un grain plus petit qu'un pixel sauterait de l'un à l'autre : il est peint en tache douce, à sa place exacte.
  wide = size * (.85 + 1.4 * pow(b.z, 14.)) * clamp(near, .75, 2.6);
  gl_PointSize = wide + 2.;
  // Il s'allume et s'éteint en douceur, et scintille à son propre rythme.
  float alive = min(1., 5. * life * (1. - life));
  float twinkle = .45 + 1.1 * pow(.5 + .5 * sin(clock * (2.5 + 5. * b.y) + 40. * b.x), 2.);
  load = alive * vec2((.1 + 1.2 * pow(bright, 4.) + (line ? 1.1 : body ? 0. : .22)) * twinkle, 1.25 / mean) / clamp(near, 1., 2.2);
}`;

const GRAIN = `#version 300 es
precision highp float;
in vec2 load;
in float wide;
out vec2 color;
void main() {
  float far = length(gl_PointCoord - .5) * (wide + 2.);
  float shape = smoothstep(wide * .5 + .7, wide * .5 - .7, far);
  color = load * shape;
}`;

const FLAT = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`;

const LIGHT = `#version 300 es
precision highp float;
uniform sampler2D dust;        // éclat des grains, et leur densité : 1 en moyenne
uniform vec2 room, corner;     // pixels de la nappe ; son coin bas gauche dans la toile
uniform float zoom, seed, glow, pane;
uniform vec3 pale, low, high, ground;
uniform vec4 text;             // là où l'on lit : milieu et moitié, en pixels de la nappe
uniform vec2 band;             // la poussière blanche : son milieu et sa demi-hauteur, en pixels de la nappe
uniform float lull;            // et ce que la lumière y perd
out vec4 color;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33 + seed);
  return fract((q.x + q.y) * q.z);
}
void main() {
  vec2 px = gl_FragCoord.xy - corner, uv = px / room;
  vec2 shake = vec2(hash(gl_FragCoord.xy + 13.1), hash(gl_FragCoord.xy + 47.3)) - .5;
  // Plus le niveau est haut, plus c'est flou ; le décalage au hasard fond les gros pixels en grain.
  #define blurred(level) textureLod(dust, uv + .7 * shake * exp2(level) / room, level).g
  float near = .55 * blurred(1.2 + zoom) + .45 * blurred(2.4 + zoom), far = blurred(4.6 + zoom), haze = blurred(6. + zoom);
  float spark = 1. - exp(-2.9 * texelFetch(dust, ivec2(px), 0).r);
  float thick = smoothstep(2.2, 5.6, near), web = smoothstep(1., 3.4, near);
  float white = exp(-pow((px.y - band.x) / band.y, 2.));
  vec3 dim = mix(mix(low, high, .6) * .8, pale, white), ink = mix(mix(dim, low, web), high, smoothstep(3., 8., near));
  float seen = max(spark * (.62 + .38 * web) + .2 * web * web, thick), mist = glow * .06 * max(0., far - .9) + .03 * haze;
  ink = mix(ink, mix(low, high, .35), mist / (mist + seen + 1e-4) * (1. - thick));       // la brume est de la couleur des filaments
  seen += mist;
  seen = clamp(seen * (1. + .18 * (glow - 1.)), 0., 1.);
  seen *= 1. - lull * exp(-pow(length((px - text.xy) / text.zw), 4.));
  seen *= 1. - .1 * hash(gl_FragCoord.xy + 71.7) * (1. - pane * .5);
  color = vec4(mix(ground * (1. - pane), ink, seen), 1.);
  if (pane > .5) color = vec4(ink * seen, seen);
}`;

const random = (a, b) => a + (b - a) * Math.random();
const near = (value, target, seconds, dt) => value + (target - value) * (1 - Math.exp(-dt / seconds));
const brightest = (tone, top = 255) => tone.map(n => n * top / Math.max(...tone, 1));
const vivid = tone => { const low = Math.min(...tone), high = Math.max(...tone); return high - low < 26 ? tone : tone.map(n => (n - low * .8) * high / (high - low * .8)); };
const light = ([r, g, b]) => .3 * r + .59 * g + .11 * b;

// Les couleurs du fil et du noyau. `dye` : 'glow' (fluorescent), 'cover' ou 'base'.
export function glowOf(dye, cover) {
  if (dye === 'glow') return { low: [92, 255, 24], high: [240, 255, 34] };
  const { tones } = dye === 'cover' && cover ? cover : tintsOf({ match: true });
  // Le noyau : la couleur de la pochette la plus différente de la principale, parmi les plus franches.
  const a = brightest(vivid(tones[0])), frank = tone => 1 - Math.min(...tone) / 255, far = tone => frank(tone) * Math.hypot(...a.map((n, i) => n - tone[i]));
  const others = [...tones, ...dye === 'cover' && cover ? [.15, .5, .85].flatMap(x => [.15, .5, .85].map(y => pick(cover.patch, x, y))) : []];
  const b = others.filter(tone => Math.max(...tone) > 60).map(tone => brightest(vivid(tone))).reduce((best, tone) => (far(tone) > far(best) ? tone : best), a);
  const same = Math.hypot(...a.map((n, i) => n - b[i])) < 60, [low, high] = light(a) < light(b) ? [a, b] : [b, a];
  return { low, high: same ? high.map(n => n + (255 - n) * .5) : high.map(n => n + (255 - n) * .18) };
}

export class Dust {
  constructor(canvas) {
    this.canvas = canvas;
    this.room = [1, 1];
    this.clock = random(0, 99);
    this.figures = Array.from({ length: FIGURES }, () => ({ blobs: [], pull: 0, age: 0, holds: SNAP.map(() => ({ at: 0, speed: 0 })) }));
    this.age = 9;              // secondes depuis la dernière figure
    this.energy = this.surge = this.orbit = 0;
    this.stage = { aspect: 2, core: null };
    this.flow = 1;
    this.levels = Array(BANDS).fill(0);
    this.waves = RANKS.flatMap(({ many, short, long, push, speed }) => {
      const base = random(0, Math.PI);
      return Array.from({ length: many }, (_, i) => {
        // Des directions bien écartées : de vrais noyaux à plusieurs branches, pas des rideaux parallèles.
        const angle = base + Math.PI * (i + random(-.25, .25)) / many, k = 2 * Math.PI / random(short, long);
        return { x: k * Math.cos(angle), y: k * Math.sin(angle), fold: push * random(.8, 1.2), phase: random(0, 2 * Math.PI), turn: speed * random(.5, 1.5) * (Math.random() < .5 ? -1 : 1) };
      });
    });
    this.gl = canvas.getContext('webgl2', { antialias: false, depth: false });
    if (!this.gl) return;
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.ready = false; });
    canvas.addEventListener('webglcontextrestored', () => this.build());
    this.build();
  }

  build() {
    const { gl } = this;
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return;
    const make = (vertex, fragment, names) => {
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        if (!gl.isContextLost()) console.error('Neurones :', gl.getProgramInfoLog(program));
        return null;
      }
      return { program, at: Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, name)])) };
    };
    this.grains = make(VERTEX, GRAIN, ['aspect', 'wave', 'spot', 'lean', 'rise', 'bend', 'hold', 'focus', 'middle', 'orbit', 'size', 'clock', 'mean', 'level']);
    this.light = make(FLAT, LIGHT, ['room', 'corner', 'zoom', 'seed', 'glow', 'pane', 'pale', 'low', 'high', 'ground', 'text', 'band', 'lull']);
    this.sheet = gl.createTexture();
    this.frame = gl.createFramebuffer();
    this.held = '';
    this.ready = !!this.grains && !!this.light;
  }

  // Une basse : une figure toute neuve, dans la place la plus effacée. Les autres lâchent leurs grains.
  boom(power, soft = false) {
    const { aspect, core } = this.stage, spots = [];
    for (const figure of this.figures) figure.pull = 0;
    const figure = this.figures.reduce((a, b) => (b.holds[1].at < a.holds[1].at ? b : a));
    const many = core ? Math.round(random(4, 6)) : Math.round(random(4, 6));
    const base = random(0, 2 * Math.PI), spread = .17 * Math.min(2.8, aspect), flat = aspect > 3.5 ? .55 : 1;     // dans la pilule, elles se couchent : debout, elle les couperait
    for (let i = 0; i < many; i++) {
      const around = base + 2 * Math.PI * (i + random(-.3, .3)) / many, dir = [Math.cos(around), Math.sin(around)];
      if (core) {
        // Une pochette couvre le milieu : elles jaillissent de derrière, tout autour.
        const edge = 1.22 / Math.max(Math.abs(dir[0]) / core[0], Math.abs(dir[1]) / core[1]);
        spots.push({ x: dir[0] * edge, y: dir[1] * edge, weight: random(.3, 1), long: random(5, 10), angle: around + random(-.8, .8), turn: random(-.1, .1), lift: i % 2 ? random(.7, 1.15) : random(-.25, .4) });
      } else {
        // Un gros noyau au centre, et d'autres qui le traversent.
        const out = i ? random(.6, 1) : 0, lead = base + Math.PI * (i + random(-.28, .28)) / many;
        spots.push({ x: dir[0] * spread * out, y: dir[1] * .16 * out, weight: i ? random(.3, .7) : .5, long: i ? random(8, 15) : random(6, 9), angle: Math.atan(Math.tan(lead)) * flat + (i % 2 ? Math.PI : 0), turn: random(-.1, .1), lift: i % 2 ? random(.75, 1.2) : i ? random(.1, .5) : random(-.3, .3) });
      }
    }
    // De gauche à droite, pour que les fils relient des voisines.
    spots.sort((a, b) => a.x - b.x);
    // Chacune a sa souplesse, tirée au sort : dans un sens ou dans l'autre, plus ou moins vite.
    const side = () => (Math.random() < .5 ? -1 : 1);
    for (const one of spots) Object.assign(one, { arc: side() * random(.3, .62), sway: random(.13, .24), pace: side() * random(2, 3.4), seed: random(0, 2 * Math.PI), deep: side() * random(.15, .4) });
    const sum = spots.reduce((all, one) => all + one.weight, 0);
    let part = 0;
    for (const one of spots) one.part = part += one.weight /= sum;
    Object.assign(figure, { blobs: spots, pull: power, age: 0, soft });
    figure.holds.forEach(hold => Object.assign(hold, { at: 0, speed: 0 }));
    this.age = 0;
  }

  // `sound` : { levels, bass, hit, bpm, still, force }, ou rien au repos.
  move(dt, sound, playing) {
    if (calm) return;
    const force = sound?.force ?? 0, pace = sound?.bpm ? Math.min(1.35, Math.max(.75, sound.bpm / 120)) : 1;
    this.flow = near(this.flow, sound?.still ? 0 : playing ? 1 : .6, .8, dt);
    const step = dt * this.flow, levels = sound?.levels ?? [];
    this.clock += step;
    this.age += step;
    if (sound?.hit && force) {
      if (this.age > LEAST) this.boom(Math.min(1, (.72 + .28 * sound.hit) * Math.min(1.15, Math.sqrt(force))));
    } else if (this.age > (playing ? 3.2 : 6)) this.boom(playing ? .7 : .5, true);        // sans basse, elle change quand même, en douceur
    for (const figure of this.figures) {
      figure.age += step;
      // La figure tient, puis se défait. Des pentes sans rebond : elle claque, mais ne dépasse jamais.
      if (figure.age > .22 || !figure.pull) figure.pull = near(figure.pull, 0, figure.soft ? 3 : HOLD, step);
      figure.holds.forEach((hold, i) => {
        const rate = figure.soft ? 1.6 : SNAP[i] * (hold.at > figure.pull ? .7 : 1);
        for (let part = 0; part < 2; part++) {
          hold.speed += (rate * rate * (figure.pull - hold.at) - 2 * rate * hold.speed) * step / 2;
          hold.at = Math.max(0, hold.at + hold.speed * step / 2);
        }
      });
    }
    this.energy = near(this.energy, playing && levels.length ? Math.min(1, force * 1.6 * levels.reduce((sum, n) => sum + n, 0) / levels.length) : 0, .9, dt);
    this.surge = near(this.surge, Math.min(1, (sound?.bass ?? 0) * force), .2, dt);
    this.orbit += step * (SPIN.calm + pace * (SPIN.loud * this.energy + SPIN.bass * this.surge));
    for (const wave of this.waves) wave.phase += step * 2 * Math.PI * wave.turn * (1 + this.energy);
    this.levels = this.levels.map((level, i) => near(level, (sound?.levels?.[i] ?? 0) * force, .3, dt));
    this.glow = near(this.glow ?? 1, 1 + Math.min(1.2, (sound?.bass ?? 0) * force), .2, dt);
  }

  // `room` : px CSS de la toile ; `seen` : ce que l'île en montre, en haut au milieu. `size` : px d'un grain. `ground` : le fond, ou rien en verre.
  // `text` : ce qu'on lit par-dessus, [milieu x, y, demi-largeur, demi-hauteur] en px depuis le haut ; `lull` : combien la lumière y baisse.
  // `focus` : où les ellipses se forment, en parts de ce qu'on voit depuis son milieu ; `core` : [demi-largeur, demi-hauteur] de la pochette posée là, en part de la hauteur.
  draw({ density, room, seen, dye, cover, ground, light: day, ear = 0, text = [0, 0, 1, 1], lull = 0, focus = [0, 0], core = null }) {
    if (!this.ready) return;
    const { gl, canvas, grains, light: lamp } = this, [w, h] = room.map(n => Math.round(n * density));
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    Object.assign(this, { room, seen });
    const wide = Math.min(w, Math.ceil((seen[0] + 2 * ear) * density)), tall = Math.min(h, Math.ceil(seen[1] * density));
    // La nappe garde de la marge : l'île change de taille à chaque image quand elle s'ouvre.
    const [sw, sh] = [wide, tall].map(n => Math.ceil(n / 128) * 128);
    gl.bindTexture(gl.TEXTURE_2D, this.sheet);
    if (this.held !== `${sw} ${sh}`) {
      this.held = `${sw} ${sh}`;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, sw, sh, 0, gl.RG, gl.HALF_FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sheet, 0);
    }
    const aspect = wide / tall, area = Math.PI / 4 * ROOM * ROOM * aspect * tall * tall;
    this.stage = { aspect, core };
    const dot = Math.max(1, density * Math.min(1.2, .56 + tall / density / 1500)), many = Math.round(Math.min(MOST, area * CROWD / (dot * dot)));
    let at = grains.at;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, sw, sh);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.viewport(0, 0, wide, tall);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(grains.program);
    gl.uniform2f(at.aspect, aspect, 1);
    gl.uniform4fv(at.wave, this.waves.flatMap(one => [one.x, one.y, one.phase % (2 * Math.PI), one.fold]));
    const spots = [], leans = [], rises = [], bends = [];
    for (const { blobs, age, soft } of this.figures) for (let i = 0; i < BLOBS; i++) {
      const one = blobs[i];
      if (!one) { spots.push(0, 0, 0, 0); leans.push(1, 0, 1, 1); rises.push(1, 0, 0, 0); bends.push(0, 0, 0, 0); continue; }
      // Autant de place que de grains : une petite ellipse brille autant qu'une grande.
      // Elle s'ouvre, se lève vers l'écran et avance le long de son axe, puis revient.
      const time = age / (soft ? 1.4 : .24), beat = time * Math.exp(1 - time), near = .86 + .28 * beat, lift = one.lift * (.35 + .65 * (1 - (1 + 2 * time) * Math.exp(-2 * time)));
      const wide = near * Math.min(.8, Math.sqrt(SIZE * aspect * one.weight * one.long)), angle = one.angle + one.turn * age;
      spots.push(focus[0] * aspect + one.x * near, focus[1] + one.y * near, wide, Math.max(.016, wide / one.long));
      leans.push(Math.cos(angle), Math.sin(angle), one.part, Math.sign(one.turn));
      rises.push(Math.cos(lift), Math.sin(lift), one.lift > .6 ? 1 : 0, wide * (one.lift > .6 ? .25 + .5 * beat : 0));
      // Elle fouette en s'ouvrant, puis continue de se courber et de se redresser, sans jamais s'arrêter.
      const grown = 1 - Math.exp(-3.5 * age), turned = one.seed + one.pace * age;
      bends.push(one.arc * (.35 + .65 * grown) * Math.cos(.62 * turned) + one.arc * .35, one.sway * (1 + .7 * beat), turned, one.deep * Math.sin(.5 * turned));
    }
    gl.uniform4fv(at.spot, spots);
    gl.uniform4fv(at.lean, leans);
    gl.uniform4fv(at.rise, rises);
    gl.uniform4fv(at.bend, bends);
    gl.uniform2f(at.focus, focus[0] * aspect, focus[1]);
    gl.uniform2fv(at.hold, this.figures.flatMap(({ holds }) => holds.map(hold => hold.at)));
    gl.uniform1f(at.middle, focus[1]);
    gl.uniform1f(at.orbit, this.orbit);
    gl.uniform1f(at.size, dot);
    gl.uniform1f(at.clock, this.clock);
    gl.uniform1f(at.mean, many * Math.PI / 4 * (dot + .5) ** 2 / area);
    gl.uniform1fv(at.level, this.levels);
    gl.drawArrays(gl.POINTS, 0, many);
    gl.disable(gl.BLEND);
    gl.generateMipmap(gl.TEXTURE_2D);

    at = lamp.at;
    const { low, high } = glowOf(dye, cover), left = Math.round((w - wide) / 2);
    const paint = color => color.map(n => n / 255), dark = color => { const k = Math.min(1, 120 / Math.max(1, light(color))); return color.map(n => n * k); };
    this.tones = [low, high].map((tone, i) => (day ? dark(tone) : tone).map((n, c) => near(this.tones?.[i][c] ?? n, n, .3, 1 / 60)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(left, h - tall, wide, tall);
    gl.useProgram(lamp.program);
    gl.uniform2f(at.room, sw, sh);
    gl.uniform2f(at.corner, left, h - tall);
    gl.uniform1f(at.zoom, Math.max(0, Math.log2(dot)));
    gl.uniform1f(at.seed, Math.floor(this.clock * 24) % 97 * .37);
    gl.uniform2f(at.band, (.5 + focus[1]) * tall, .2 * tall);
    gl.uniform1f(at.glow, this.glow ?? 1);
    gl.uniform4f(at.text, wide / 2 + text[0] * density, tall - text[1] * density, text[2] * density, text[3] * density);
    gl.uniform1f(at.lull, lull);
    gl.uniform1f(at.pane, ground ? 0 : 1);
    gl.uniform3fv(at.pale, day ? [.3, .3, .33] : [.86, .88, .84]);
    gl.uniform3fv(at.low, paint(this.tones[0]));
    gl.uniform3fv(at.high, paint(this.tones[1]));
    gl.uniform3fv(at.ground, paint(ground ?? [0, 0, 0]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }

  // Les coins de l'encoche : une copie du dessin, juste après draw(), à gauche puis à droite.
  corners(canvases, ear, width) {
    if (!this.ready || ear <= 0) return;
    const scale = this.canvas.width / this.room[0], side = Math.round((EAR + 1) * scale), left = (this.room[0] - width) / 2;
    [left - ear, left + width - 1].forEach((x, i) => {
      const canvas = canvases[i];
      if (canvas.width !== side) canvas.width = canvas.height = side;
      canvas.getContext('2d').drawImage(this.canvas, Math.round(x * scale), 0, side, side, 0, 0, side, side);
    });
  }
}
