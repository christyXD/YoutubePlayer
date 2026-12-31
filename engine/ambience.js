import { settings, calm, isLight, paper, EAR } from './settings.js';
import { Storm } from './storm.js';
import { Word } from './word.js';
import { neighbour, pick, spotsOf } from './tints.js';

// Fond de la pilule et du lecteur ouvert : de grandes taches floues aux couleurs de la pochette, coupées par des
// ombres qui glissent, sous un grain fin. Tout est calculé par la carte graphique.
const COUNT = 8;
const FLICKER = 1 / 24;      // secondes entre deux grains
const FADE = .6;             // secondes pour passer d'une pochette à l'autre
const HUSH = .92;            // jeu de lumière « éclairs » : le fond baisse un peu, ils ressortent
const SCATTER = 34;          // teinte « pochette floutée » : px sur lesquels le grain mélange deux taches
const TAPS = 6;              // tirages par pixel : plus il y en a, plus le mélange est lisse
const VIVID = 1.55;          // leur lumière par rapport à l'autre teinte ; assez pour les reconnaître, le texte reste lisible
const DRIFT = .1;            // et promenade de leurs couleurs sur la pochette, en part de celle-ci
const SPRING = .42;          // dépassement au rebond le plus fort des réglages, en part du trajet
const IDLE = 1.1;            // temps par seconde quand le tempo est inconnu ou ignoré
// Réaction au son. Chaque coup de basse lance les taches, chacune de son côté, et un ressort les ramène.
const LEAP = { x: 300, y: 130, pull: 8.5, damping: .42 };   // élan en px/s, puis vitesse et amorti du ressort
const BREATHE = .5;          // grossissement d'une tache quand sa bande de fréquences est au plus fort
const GLOW = .3;             // et lumière en plus
const BURST = 1.3;           // éparpillement du grain coloré sur les basses, en part de SCATTER
const SHADES = { light: 70, main: 56, dark: 46, base: 44, shadow: 38 };   // luminosité maximale : le texte reste lisible
const FULL = 190;            // valeur la plus forte d'une couleur éclaircie
const LEAST = .82;           // et minimale, en part de la maximale : pas de noir, même sur une pochette noire

// Peintes dans l'ordre, chacune par-dessus les précédentes. Position et trajet en parts de l'île,
// rayon en px, durée d'un tour en temps. `tone` : la couleur de la pochette ; sans elle, une ombre : la dominante, plus foncée.
const SHAPES = [
  { x: .82, y: .85, dx: .16, dy: .3, r: 150, beats: 32, tone: 0, shade: 'main' },
  { x: .15, y: .2, dx: .14, dy: .35, r: 130, beats: 24, tone: 1, shade: 'dark' },
  { x: .42, y: .95, dx: .2, dy: .25, r: 110, beats: 28, tone: 1, shade: 'main' },
  { x: .6, y: .35, dx: .26, dy: .4, r: 84, beats: 16 },
  { x: .92, y: .55, dx: .14, dy: .35, r: 74, beats: 16, tone: 0, shade: 'light' },
  { x: .28, y: .6, dx: .24, dy: .4, r: 66, beats: 20 },
  { x: .1, y: .9, dx: .16, dy: .3, r: 70, beats: 16, tone: 2, shade: 'light' },
  { x: .7, y: .9, dx: .2, dy: .4, r: 48, beats: 12 },
];

// Pochette blanche : ces taches prennent ses couleurs, les autres et le fond gardent son blanc.
const BLENDS = { 2: 1, 4: .8, 5: .6, 6: 1 };     // tache → part de couleur
const SOFT = [84, 160];      // luminosité de ces couleurs : assez claires pour un texte noir, assez foncées pour rester un marron

// Thème clair : part de couleur sur le fond, à la place des luminosités ci-dessus.
const PASTEL = { light: .62, main: .5, dark: .4, base: .26, shadow: .16 };

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;               // pixels du canvas
uniform float scale, time, grain, seed;
uniform float left, depth;       // bord gauche de l'île en px ; hauteur, 1 une fois ouverte
uniform vec4 place[${COUNT}];    // x, y, rayon, force
uniform vec3 tint[${COUNT}];
uniform vec3 base;               // partout où il n'y a pas de tache
uniform sampler2D storm;         // éclairs, en blanc sur noir
uniform float stormy;            // leur force, 0 s'il n'y en a pas
uniform float written;           // force du nom écrit en éclairs : lui garde un cœur net
uniform vec3 flash;
uniform float scatter;           // px sur lesquels les bords des taches se mélangent
out vec4 color;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33 + seed);
  return fract((q.x + q.y) * q.z);
}

// Plus le niveau est haut, plus l'image est réduite, donc floue. Le décalage au hasard fond les
// gros pixels en grain.
float blurred(vec2 uv, vec2 shake, float level) { return textureLod(storm, uv + shake * exp2(level) / size, level).r; }

void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / scale - vec2(left, 0.);
  // L'espace ondule : les taches ne sont jamais tout à fait rondes.
  vec2 bent = at + 16. * depth * vec2(sin(at.y * .027 + time * .21) + .5 * sin(at.y * .051 - time * .13),
                              sin(at.x * .019 - time * .17) + .5 * sin(at.x * .037 + time * .11));
  // Un seul tirage par pixel mettrait côte à côte des couleurs opposées : un gros bruit. La moyenne de plusieurs, un par
  // secteur autour du point, fond les taches ; il n'en reste qu'un grain fin.
  vec3 light = vec3(0.);
  int taps = scatter > .5 ? ${TAPS} : 1;
  float spin = hash(gl_FragCoord.xy + 5.3), reach = hash(gl_FragCoord.xy + 29.9);
  for (int k = 0; k < taps; k++) {
    float turn = 6.2831853 * (float(k) + spin) / float(taps), far = sqrt(fract(reach + float(k) * .618));
    vec2 from = bent + (taps > 1 ? .56 * scatter * depth * far * vec2(cos(turn), sin(turn)) : vec2(0.));
    vec3 one = base;
    for (int i = 0; i < ${COUNT}; i++) {
      // Dans la pilule, les taches s'aplatissent sans rétrécir en largeur : pas de trous entre elles.
      vec2 d = (from - place[i].xy) * vec2(.72 * depth, 1.);
      float part = place[i].w * exp(-pow(length(d) / place[i].z, 2.6));
      one = mix(one, tint[i], part);
    }
    light += one / float(taps);
  }
  float thunder = 0.;
  if (stormy > 0.) {
    vec2 uv = gl_FragCoord.xy / size, shake = vec2(hash(gl_FragCoord.xy + 13.1), hash(gl_FragCoord.xy + 47.3)) - .5;
    float zoom = log2(scale);
    thunder = stormy * (.5 * blurred(uv, shake, zoom + .8) + .7 * blurred(uv, shake, zoom + 2.) + 1.1 * blurred(uv, shake, zoom + 3.4) + 1.1 * blurred(uv, shake, zoom + 5.));
    thunder += written * (1.5 * blurred(uv, shake, max(0., zoom - .4)) + .5 * blurred(uv, shake, zoom + 1.4));
  }
  light = mix(light, flash, 1. - exp(-1.2 * thunder));
  float noise = hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 71.7) - 1.;
  float bright = dot(light, vec3(.3, .59, .11));
  bright = min(bright, .35 + .15 * bright);   // en clair, le grain resterait trop fort
  light += noise * (grain * (.018 + .11 * bright + .1 * min(1., thunder)) + .002);
  color = vec4(light, 1.);
}`;

const luminance = ([r, g, b]) => .299 * r + .587 * g + .114 * b;

// Une nuance de la couleur : plus saturée que sur la pilule, puis ramenée sous une luminosité.
// Trop sombre, elle est éclaircie jusqu'à la luminosité minimale. `vivid` : lumière en plus.
function shaded(tone, shade, vivid = 1) {
  const low = Math.min(...tone), high = Math.max(...tone), pure = (n) => (high === low ? n : (n - low) * high / (high - low));
  const mixed = tone.map(n => n + (pure(n) - n) * (shade === 'light' ? .2 : .45));
  const most = SHADES[shade] * vivid * settings.ambience.strength / Math.max(1, luminance(mixed));
  // Un bleu pur paraît sombre même au plus fort : éclairci sans limite, il deviendrait fluo.
  const lift = Math.max(1, Math.min(most * LEAST, FULL / Math.max(1, ...mixed)));
  return mixed.map(n => n * Math.min(most, lift));
}

function blended(tone, white, part) {
  const light = Math.max(1, luminance(tone)), level = Math.min(SOFT[1], Math.max(SOFT[0], light)) / light;
  return white.map((n, c) => n + (Math.min(255, tone[c] * level) - n) * Math.min(1, part * settings.ambience.strength));
}

// La couleur de la pochette floutée sous la tache `i` ; elle change lentement avec `time`.
function seenAt(look, i, time) {
  const [u, v] = spotsOf(look, COUNT)[i % COUNT], t = time * .3 + i * 2.1;
  return pick((look.white ?? look).patch, u + DRIFT * Math.sin(t), v + DRIFT * Math.cos(t * .8));
}

// La palette de l'ambiance « pochette floutée », pour les bulles : `hearts`, une couleur par tache, et `skins`, celle
// d'une autre tache, plus foncée, pour le bord. `most` : luminosité maximale d'un blanc.
const UNDER = .8;            // bord d'une bulle sur une pochette blanche, en part de la lumière de sa couleur
export function paletteOf(look, time, most = 255) {
  const { white } = look, all = Array.from({ length: COUNT }, (_, i) => seenAt(look, i, time));
  if (!white) return {
    hearts: all.map((color, i) => shaded(color, SHAPES[i].shade === 'light' ? 'light' : 'main', VIVID)),
    skins: all.map((_, i) => shaded(all[(i + 1) % COUNT], 'dark', VIVID)),
  };
  const calmed = color => color.map(n => n * Math.min(1, most / luminance(color)));
  return {     // sur le fond clair, une bulle blanche ne se verrait pas
    hearts: all.map((color, i) => calmed(blended(color, white.ground, Math.max(BLENDS[i] ?? 0, isLight() ? .6 : 0)))),
    skins: all.map((_, i) => calmed(blended(all[(i + 1) % COUNT], white.ground, BLENDS[i] || isLight() ? 1 : .4)).map(n => n * UNDER)),
  };
}

export class Ambience {
  constructor(canvas) {
    this.canvas = canvas;
    this.beats = 40 * Math.random();   // temps écoulés
    this.time = 0;
    this.swell = 0;
    this.flow = 1;                     // 1 en mouvement, 0 figé pendant un silence
    this.leaps = SHAPES.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
    this.storm = new Storm();
    this.word = new Word();
    this.hush = 1;
    this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    if (!this.gl) return;
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.uniforms = null; });
    canvas.addEventListener('webglcontextrestored', () => this.build());
    this.build();
  }

  build() {
    const { gl } = this, program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.error('Ambiance :', gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    this.uniforms = Object.fromEntries(['size', 'scale', 'left', 'depth', 'time', 'grain', 'seed', 'place', 'tint', 'base', 'stormy', 'written', 'flash', 'scatter']
      .map(name => [name, gl.getUniformLocation(program, name)]));
  }

  // Fait avancer les taches et leurs couleurs. `width` et `height` : taille du moment de l'île ouverte
  // ou réduite, dont `full` est la hauteur ouverte.
  // `look` : teintes de la pochette, voir tints.js.
  // `beat` : { bpm, phase, bass }, ou rien pour dériver à vitesse fixe.
  // `sound` : { levels, hit, still, force }, le son entendu, ou rien pour ne pas y réagir.
  move(dt, full, width, height, look, playing, beat, sound) {
    const depth = Math.min(1, .3 + .7 * height / full), { tones } = look;
    Object.assign(this, { width, height, depth, tones });
    if (!calm) {
      // Au tempo : les taches s'élancent sur chaque temps et se retiennent entre deux.
      const pace = beat ? beat.bpm / 60 * (1 + .75 * Math.cos(2 * Math.PI * beat.phase)) : IDLE;
      this.pace = (this.pace ?? pace) + ((playing ? pace : .15) - (this.pace ?? pace)) * (1 - Math.exp(-dt / .06));
      this.flow += ((sound?.still ? 0 : 1) - this.flow) * (1 - Math.exp(-dt / .18));
      this.beats += dt * this.pace * this.flow;
      this.time += dt * this.flow;
      this.leap(dt, sound);
      this.swell += ((beat?.bass ?? 0) - this.swell) * (1 - Math.exp(-dt / .07));
    }
    const all = [tones[0], tones[1] ?? neighbour(tones[0]), tones[2] ?? tones[0]];
    // Pochette floutée : chaque tache a sa couleur, loin de celle des autres, et elle change lentement.
    const { white } = look, own = settings.ambience.texture === 'cover', seen = i => seenAt(look, i, this.time);
    const wanted = [...SHAPES, { shade: 'base' }].map(({ tone = 0, shade = 'shadow' }, i) => white ? blended(seen(i), white.ground, (BLENDS[i] ?? 0) * (.25 + .75 * depth)) : own ? shaded(seen(i), shade, VIVID) : shaded(all[tone], shade));
    const levels = !calm && sound?.levels, loud = i => (levels ? levels[i % levels.length] * sound.force : 0);
    this.bolt = white ? blended(pick(white.patch, .5, .5), white.ground, 1) : null;
    this.scatter = (own ? SCATTER : 0) + SCATTER * BURST * loud(0);
    const part = calm || !this.tints ? 1 : 1 - Math.exp(-dt / (FADE / 3));
    this.tints = wanted.map((color, i) => color.map((n, c) => {
      const from = this.tints?.[i][c] ?? n;
      return from + (n - from) * part;
    }));
    // En clair : les mêmes teintes, posées en pastel sur le fond.
    const ground = paper(), shades = [...SHAPES, { shade: 'base' }];
    const lit = (color, i) => (SHAPES[i]?.tone === undefined ? color : color.map(n => n * (1 + GLOW * loud(i))));
    this.shown = white || !isLight() ? this.tints.map(lit) : this.tints.map((color, i) => {
      const amount = Math.min(.85, PASTEL[shades[i].shade ?? 'shadow'] * settings.ambience.strength), high = Math.max(...color, 1);
      return color.map((n, c) => ground[c] + (n / high * 235 - ground[c]) * amount);
    });
    this.places = SHAPES.flatMap(({ x, y, dx, dy, r, beats, shade }, i) => {
      const turn = this.beats / beats * 2 * Math.PI + i * 2.4;
      return [
        width * (x + dx * Math.sin(turn) + dx * .35 * Math.sin(turn * 2 + i)) + this.leaps[i].x / depth,
        height * (y + dy * Math.cos(turn) + dy * .3 * Math.sin(turn * 3 + i * 1.7)) + this.leaps[i].y * depth,
        r * depth * (Math.min(1, width / 564) * .5 + .5) * (1 + (shade ? .16 : -.1) * this.swell + (shade ? BREATHE : -BREATHE / 2) * loud(i)),
        shade ? .92 : .75,
      ];
    });
  }

  // Un coup de basse lance chaque tache dans une direction au hasard.
  leap(dt, sound) {
    const { x, y, pull, damping } = LEAP, force = sound?.hit ? sound.hit * sound.force : 0;
    for (const spot of this.leaps) {
      if (force) {
        const angle = 2 * Math.PI * Math.random(), power = force * (.6 + .8 * Math.random());
        spot.vx += x * power * Math.cos(angle);
        spot.vy += y * power * Math.sin(angle);
      }
      spot.vx -= (pull ** 2 * spot.x + 2 * damping * pull * spot.vx) * dt;
      spot.vy -= (pull ** 2 * spot.y + 2 * damping * pull * spot.vy) * dt;
      spot.x += spot.vx * dt;
      spot.y += spot.vy * dt;
    }
  }

  // Lumière le long de l'île pour le halo : `count` points de gauche à droite, { color, light }.
  // Le même mélange que dans le dessin, près du bord bas.
  along(count) {
    const { width, height, depth, places, tints } = this, y = height * .75, pale = this.tones[0].map(n => n + (255 - n) * .55);
    return Array.from({ length: count }, (_, i) => {
      const x = width * i / (count - 1);
      let color = tints[COUNT];
      for (let n = 0; n < COUNT; n++) {
        const [px, py, r, force] = places.slice(n * 4, n * 4 + 4);
        const part = force * Math.exp(-((Math.hypot((x - px) * .72 * depth, y - py) / r) ** 2.6));
        color = color.map((c, k) => c + (tints[n][k] - c) * part);
      }
      const bolt = Math.min(1, this.storm.near(x) + .3 * this.word.light), high = Math.max(...color, 1);
      return {
        color: color.map((c, k) => c / high * 255 * (1 - bolt) + pale[k] * bolt),
        light: Math.min(1, luminance(color) / SHADES.light / settings.ambience.strength + bolt),
      };
    });
  }

  // `open` et `small` : tailles de l'île ouverte et réduite, [largeur, hauteur]. `width` et `height` : sa
  // taille du moment, que les taches suivent pendant l'ouverture. À appeler après move().
  // `song` : { bpm, phase, drive }, ou rien si le tempo est inconnu.
  // `name` : nom à écrire en éclairs, et `area` sa place dans l'île : [x, y, largeur, hauteur].
  draw(dt, open, small, playing, song, name, area) {
    if (!this.uniforms) return;
    const { gl, uniforms, canvas, width, height, depth, tones } = this, scale = this.density ?? devicePixelRatio, over = this.over ?? [0, 0];
    // En s'ouvrant l'île rebondit au-delà de sa taille : la toile garde de quoi la couvrir.
    // `exact` : en plein écran, elle a juste la taille demandée.
    const room = this.exact ? open : [0, 1].map(i => Math.ceil(open[i] + SPRING * (open[i] - small[i])) + 2 * EAR + 8);
    const w = Math.round(room[0] * scale), h = Math.round(room[1] * scale);
    const left = this.left = (room[0] - width) / 2;
    if (canvas.width !== w || canvas.height !== h) {
      Object.assign(canvas, { width: w, height: h });
      Object.assign(canvas.style, { width: `${room[0]}px`, height: `${room[1]}px` });
    }
    const { light, flash } = settings.ambience, writes = !calm && light === 'name', thunder = !calm && light !== 'shadows';
    this.hush += ((thunder ? HUSH : 1) - this.hush) * (1 - Math.exp(-dt / .2));
    this.word.step(dt, writes ? name : '', area, playing);
    if (thunder && playing) this.storm.follow(width, height, song ?? { phase: this.time * IDLE, bpm: IDLE * 60, drive: .7 }, { shy: !!this.word.shape, steady: writes });
    const hush = isLight() ? 1 : this.hush;
    const stormy = this.storm.draw(dt, w, h, left, scale, this.word);
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uniforms.size, w, h);
    gl.uniform1f(uniforms.scale, scale);
    gl.uniform1f(uniforms.left, left);
    gl.uniform1f(uniforms.depth, depth);
    gl.uniform1f(uniforms.time, this.time);
    gl.uniform1f(uniforms.grain, settings.ambience.grain);
    gl.uniform1f(uniforms.seed, Math.floor(this.time / FLICKER) % 97 * .37);
    gl.uniform1f(uniforms.scatter, this.scatter);
    gl.uniform4fv(uniforms.place, this.places);
    gl.uniform3fv(uniforms.tint, this.shown.slice(0, COUNT).flat().map(n => n / 255 * hush));
    gl.uniform3fv(uniforms.base, this.shown[COUNT].map(n => n / 255 * hush));
    gl.uniform1f(uniforms.stormy, stormy ? flash * (1 + 1.2 * this.storm.flare) : 0);
    gl.uniform1f(uniforms.written, this.word.light ? 1 : 0);
    if (stormy) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, this.storm.canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    // Un éclair est clair sur le sombre, et de la couleur pure de la pochette sur le clair.
    gl.uniform3fv(uniforms.flash, this.bolt?.map(n => n * .8 / 255) ?? tones[0].map(n => (isLight() ? n * .85 : n + (255 - n) * .55) / 255));
    // Rien à peindre hors de l'île : la pilule coûte cinq fois moins que le lecteur ouvert.
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.floor((left - EAR - over[0] / 2) * scale), Math.floor(h - (height + over[1]) * scale), Math.ceil((width + 2 * EAR + over[0]) * scale) + 1, Math.ceil((height + over[1]) * scale) + 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Les coins de l'encoche dépassent de l'île : une copie du dessin, juste après draw(), à gauche puis à droite.
  // `ear` : leur taille du moment. Un pixel de plus passe sous l'île, sans couture.
  corners(canvases, ear) {
    if (!this.uniforms || ear <= 0) return;
    const scale = devicePixelRatio, side = Math.round((EAR + 1) * scale);
    [this.left - ear, this.left + this.width - 1].forEach((x, i) => {
      const canvas = canvases[i];
      if (canvas.width !== side) canvas.width = canvas.height = side;
      canvas.getContext('2d').drawImage(this.canvas, Math.round(x * scale), 0, side, side, 0, 0, side, side);
    });
  }
}
