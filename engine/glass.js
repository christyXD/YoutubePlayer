import { settings, paper, calm, isGlass, isLight } from './settings.js';

// Le verre du Dock. Il ne pose pas un voile sur l'image : il la relit, repliée vers son bord comme derrière une lentille.
// Chaque couleur de la lumière y tourne un peu plus que la précédente, d'où l'arc-en-ciel.
const PANES = 12;        // vitres à la fois, au plus
const SCALE = 2;         // pixels de la toile par px, sauf en plein écran

// Ce que chaque matière change au verre. `paper` : sa couleur. `alpha` : ce qu'elle cache du bureau. `dense` : la même chose sur l'île.
// `smog` : 1 si une fumée de galaxie y flotte. `gloss` : 0 pour une matière pleine, sans reflet ni déformation. `clear` : 1 si rien ne la teinte. `nested` : posée sur l'île.
function matter(look, nested) {
  const { tint } = settings.apps, solid = paper => ({ paper, color: paper, tint: 0, alpha: 1, dense: 1, gloss: 0, clear: 0, smog: 0 });
  if (look === 'dark') return solid(nested ? [.11, .11, .118] : [0, 0, 0]);
  if (look === 'light') return solid(nested ? [1, 1, 1] : [.961, .961, .969]);
  if (look === 'milk') return { paper: [1, 1, 1], color: [1, 1, 1], tint: tint * .9, alpha: Math.min(.95, tint * 2.75), dense: Math.min(.95, tint * 3.1), gloss: 1, clear: 0, smog: 0 };
  if (look === 'clear') return { paper: [0, 0, 0], color: [0, 0, 0], tint: 0, alpha: 0, dense: 0, gloss: 1, clear: 1, smog: 0 };
  // Posée sur l'île, la vitre en laisse voir la fumée.
  if (look === 'galaxy') return { paper: [.07, .07, .08], color: [.07, .07, .08], tint: 0, alpha: nested ? .5 : .93, dense: .9, gloss: 1, clear: 0, smog: 1 };
  return { paper: [0, 0, 0], color: [.035, .035, .045], tint, alpha: Math.min(.95, tint * 2.47), dense: Math.min(.95, tint * 2.47), gloss: 1, clear: 0, smog: 0 };
}
const NAMES = ['tint', 'alpha', 'dense', 'gloss', 'clear', 'smog'];
const FADE = .07;        // secondes, du fondu d'une matière à l'autre

// La fumée du verre gris : son temps, et la couleur de son aura, que main.js accorde au halo.
export const galaxy = { time: 0, aura: [1, 1, 1] };

// Une nébuleuse grise. Des nuages emportés par d'autres nuages : ils s'étirent en volutes au lieu de glisser d'un bloc.
export const NEBULA = `
uniform float time;
uniform vec3 aura;
uniform float smog;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float slant(vec2 i, vec2 f) { float a = 6.2832 * hash(i); return dot(vec2(cos(a), sin(a)), f); }
// Des pentes plutôt que des valeurs : aucun carré ne se devine dans la fumée. Autour de 0.
float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(slant(i, f), slant(i + vec2(1., 0.), f - vec2(1., 0.)), u.x), mix(slant(i + vec2(0., 1.), f - vec2(0., 1.)), slant(i + 1., f - 1.), u.x), u.y);
}
float clouds(vec2 p) {
  float sum = 0., part = 1.;
  for (int i = 0; i < 5; i++) { sum += part * cloud(p); p = mat2(.8, .6, -.6, .8) * p * 1.95 + 11.7; part *= .46; }
  return sum;
}
vec3 nebula(vec2 p, float half1) {   // half1 : demi-hauteur de la vitre ; petite, la fumée s'y resserre
  vec2 q = vec2(p.x * .82 + p.y * .57, p.y * .82 - p.x * .57) / vec2(150., 78.) * mix(2.1, 1., smoothstep(16., 80., half1)) + 40.;   // étirée en biais, comme une voie lactée
  float t = time * .05;
  vec2 bent = vec2(clouds(q + vec2(t, -t * .6)), clouds(q + vec2(5.2 - t * .8, 1.3 + t * .5)));
  float body = clouds(q + 1.15 * bent + vec2(-t * .7, 0.)), wisp = clouds(q * 1.7 + 1.9 * bent + vec2(7., t));
  float veil = smoothstep(-.55, .75, body), thread = pow(max(1. - abs(wisp) * 1.7, 0.), 4.);
  vec3 smoke = mix(vec3(.058, .058, .066), vec3(.4, .4, .415), veil * (.3 + .7 * veil)) + thread * .12 * veil;
  // L'aura : la couleur ne se prend que par endroits, au bord d'un nuage.
  float glow = smoothstep(-.1, .7, bent.x) * smoothstep(.0, .5, veil) * smoothstep(1., .5, veil);
  smoke = mix(smoke, smoke * (.45 + aura), .22 + .3 * glow) + aura * glow * .06;
  // Poussière d'étoiles : rare, minuscule, dans le noir.
  vec2 cell = floor(p / 6.), spot = vec2(hash(cell + 3.1), hash(cell + 8.7)), away = p - (cell + .2 + .6 * spot) * 6.;
  float born = hash(cell + 17.3);
  smoke += step(.95, born) * exp(-dot(away, away) / .2) * (.32 + .26 * sin(time * (.5 + born) + 40. * spot.x)) * (1. - .7 * veil);
  // Un grain fin qui vit, comme celui du halo.
  return max(smoke + (hash(floor(p * 2.) + floor(mod(time, 60.) * 12.) * 7.3) - .5) * (.018 + .05 * veil), 0.);
}`;

// Le reflet : une bande qui suit le bord. Chaque couleur y tombe un peu plus loin, et un peu plus tard le long du tour.
export const SHINE = `
const int WAVES = 14;
float bump(float x) { return exp(-x * x); }
// Une couleur du spectre, du rouge (0) au violet (1).
vec3 wave(float w) { return vec3(bump((w - .12) / .2) + .35 * bump((w - 1.) / .12), bump((w - .47) / .2), bump((w - .84) / .2)); }
vec3 shine(vec3 hue, float side, vec2 around, float depth, float wide, float rainbow, vec2 light) {
  float a = side * .5 * rainbow, c = cos(a), s = sin(a), width = .7 + wide * .075, place = wide * .17;
  vec2 from = mat2(c, s, -s, c) * light;
  float near = max(dot(around, from), 0.), far = max(-dot(around, from), 0.);
  float lit = pow(near, 9.) + .5 * pow(far, 14.);
  return hue * lit * bump((depth - place * (.55 + lit) + side * wide * .3 * rainbow) / (width * (.35 + lit)));
}
// Le bord est bombé : plat au milieu, presque vertical au bout.
float slope(float rise) { return rise * rise * (.35 + .65 * rise) / sqrt(1.12 - rise * rise); }`;

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform float high;            // hauteur de la toile, en pixels
uniform float scale;           // pixels par px
uniform float brim;            // largeur du bord bombé, en px, au plus
uniform int count;
uniform vec4 pane[${PANES}];   // centre, demi-largeur, demi-hauteur, en px
uniform float bend[${PANES}];  // arrondi
uniform float haze[${PANES}];  // voile entre le bureau et la vitre, sous du texte
uniform vec3 mist;             // sa couleur
uniform sampler2D content;     // ce qu'il y a derrière
uniform vec4 sheet;            // sa place ; largeur 0 s'il n'y a rien
uniform float dim;
uniform vec3 paper;
uniform float lens;            // force de la déformation
uniform float rainbow;
uniform float blur;            // px
uniform vec3 stuff;            // la matière, voir matter()
uniform float tint;
uniform float alpha;
uniform float gloss;
uniform float clear;
uniform float fall;            // force de l'ombre portée
uniform vec2 ear;              // encoche : arrondis contre le bord de l'écran, et la hauteur de ce bord
uniform float through;         // de 0 à 1 : rien derrière la vitre que le bureau, elle le laisse passer
uniform vec2 light;            // d'où vient la lumière
out vec4 color;
${SHINE}
${NEBULA}

float edge(vec2 p, vec2 size, float r) {
  vec2 q = abs(p) - size + r;
  float d = min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r;
  if (ear.x < .5) return d;
  // Le creux qui relie l'encoche au bord de l'écran.
  vec2 out1 = vec2(abs(p.x) - size.x - ear.x, p.y - ear.y - ear.x);
  return out1.x < 0. && out1.y < 0. && out1.x > -ear.x - 2. ? min(d, ear.x - length(out1)) : d;
}

vec3 behind(vec2 at) {
  if (sheet.z <= 0.) return paper;
  vec2 uv = (at - sheet.xy) / sheet.zw;
  float lod = log2(max(1., blur * scale));
  vec4 seen = textureLod(content, uv, lod);
  if (blur > .3) {
    vec2 step1 = blur * .7 / sheet.zw;
    seen = seen * .28 + .18 * (textureLod(content, uv + step1 * vec2(1., .4), lod) + textureLod(content, uv + step1 * vec2(-.4, 1.), lod)
      + textureLod(content, uv - step1 * vec2(1., .4), lod) + textureLod(content, uv - step1 * vec2(-.4, 1.), lod));
  }
  return paper * (1. - seen.a * dim) + seen.rgb * dim;
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, high - gl_FragCoord.y) / scale;
  color = vec4(0.);
  for (int i = 0; i < count; i++) {
    vec2 p = at - pane[i].xy, size = pane[i].zw;
    float r = min(bend[i], size.y), d = edge(p, size, r);
    if (d > 14.) continue;
    // L'ombre portée, dehors.
    float shade = fall * (.3 - .16 * paper.g) * exp(-max(edge(p - vec2(0., 2.5), size, r), 0.) / 3.6) * smoothstep(14., 6., d), inside = clamp(.5 - d * scale, 0., 1.);
    if (inside <= 0.) { color = max(color, vec4(0., 0., 0., shade)); continue; }
    vec2 e = vec2(.6, 0.);
    vec2 out2 = vec2(edge(p + e.xy, size, r) - edge(p - e.xy, size, r), edge(p + e.yx, size, r) - edge(p - e.yx, size, r));
    out2 /= max(length(out2), .001);
    float wide = min(size.y * .8, brim), depth = max(-d, 0.), rise = clamp(1. - depth / wide, 0., 1.);
    float pulled = lens * wide * .85 * slope(rise);

    // Où l'on est autour de la vitre, vu de la lumière.
    vec2 around = p / size;
    around /= max(length(around), .001);
    float small = smoothstep(10., 26., size.y);   // discret sur une petite vitre : on y lit
    vec3 seen = vec3(0.), flare = vec3(0.), total = vec3(0.);
    // Au milieu, plat : une seule lecture suffit.
    if (rise * gloss <= 0.) { seen = behind(at); total = vec3(1.); }
    else for (int k = 0; k < WAVES; k++) {
      float w = (float(k) + .5) / float(WAVES), side = w - .5;
      vec3 hue = wave(w);
      total += hue;
      seen += hue * behind(at - out2 * pulled * (1. + rainbow * .75 * side));
      flare += shine(hue, side, around, depth, wide, rainbow, light);
    }
    seen /= total;
    flare *= gloss / total;

    float full = sheet.z > 0. ? textureLod(content, (at - out2 * pulled - sheet.xy) / sheet.zw, 1.).a * dim : 0.;
    vec3 glass = mix(seen, stuff, tint);
    // Les bulles flottent dans la fumée, qui passe un peu devant elles.
    if (smog > 0.) glass = mix(glass, nebula(p - out2 * pulled, size.y), smog * (1. - .8 * full));
    // L'épaisseur : plus dense près du bord, avec un peu de jour qui remonte du bas.
    float day = dot(paper, vec3(.333));
    glass *= 1. - gloss * mix(.34, .1, max(clear, day)) * rise * rise;
    glass += gloss * .05 * smoothstep(.2, 1., p.y / size.y) * (1. - rise * .5);
    glass += gloss * .035 * smoothstep(.3, -1., p.y / size.y);
    glass += flare * mix(.9, .8, clear) * mix(.4, 1., small);
    // Le liseré, plus vif face à la lumière et à l'opposé.
    float facing = dot(out2, light), rim = bump((depth - .55) / .6);
    glass += gloss * rim * (.13 + .5 * pow(max(facing, 0.), 2.) + .24 * pow(max(-facing, 0.), 2.));
    // Sur du clair, les reflets blancs se perdent : le bord se dessine en sombre.
    glass -= gloss * day * .13 * bump((depth - .2) / .6);
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
    glass = clamp(glass + grain / 160., 0., 1.);
    // Sans l'île derrière elle, la vitre est translucide, sauf où passent les bulles et sur son bord.
    // Celle qui n'a pas de teinte est transparente : seuls ses reflets se posent sur le bureau.
    color = vec4(glass * inside, inside);
    if (through > 0.) {
      float body = mix(1., mix(alpha, 1., clamp(max(full, rise * rise * gloss) + flare.g, 0., 1.)), through);
      float own = max(full, .2 * rise * rise), lit = max(glass.r, max(glass.g, glass.b)), bare = mix(1., clamp(max(own, lit), 0., 1.), through);
      color = mix(vec4(glass * body, body), vec4(glass, bare), clear) * inside;
    }
    // Rien de ce qui est derrière ne doit se mêler au texte ; les reflets, eux, restent par-dessus.
    if (haze[i] > 0.) {
      color.rgb = mix(color.rgb, mist * color.a, haze[i] * .35 * (1. - rise));
      color += vec4(mist, 1.) * haze[i] * (inside - color.a);
    }
    color.a += shade * (1. - inside);
  }
}`;

export class Glass {
  // `scale` : pixels par px ; `brim` : largeur du bord bombé, en px.
  constructor(canvas) {
    this.canvas = canvas;
    this.scale = SCALE;
    this.brim = 19;
    this.aim = this.lean = 0;      // la lumière suit la souris, de -1 à 1
    this.last = '';
    this.gl = canvas.getContext('webgl2', { antialias: false, depth: false });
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
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error('Verre :', gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (const [name, value] of [['MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) {
      gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], gl[value]);
    }
    this.last = '';
    this.uniforms = Object.fromEntries(['high', 'scale', 'brim', 'count', 'pane', 'bend', 'haze', 'mist', 'sheet', 'dim', 'paper', 'lens', 'rainbow', 'blur', 'stuff', 'tint', 'alpha', 'gloss', 'clear', 'fall', 'ear', 'light', 'through', 'time', 'aura', 'smog']
      .map(name => [name, gl.getUniformLocation(program, name)]));
  }

  // Passe à une matière, en fondu.
  wear(look, nested, dt = 0) {
    const goal = matter(look, nested), old = this.stuff, part = old && dt && !calm ? 1 - Math.exp(-dt / FADE) : 1;
    if (part === 1) { this.stuff = goal; return; }
    const near = (from, to) => (Math.abs(to - from) < .004 ? to : from + (to - from) * part);
    this.stuff = { paper: old.paper.map((n, i) => near(n, goal.paper[i])), color: old.color.map((n, i) => near(n, goal.color[i])),
      ...Object.fromEntries(NAMES.map(name => [name, near(old[name], goal[name])])) };
  }

  // Encore du verre, ou en train de le devenir ou de ne plus l'être.
  shows(look) { return isGlass(look) || (this.stuff?.gloss ?? 0) > .02; }

  // `panes` : { x, y, width, height, radius, haze } depuis le coin de la toile. `behind` : { canvas, x, y, dim }, la toile
  // affichée derrière et sa place, ou rien. `alone` : de 0 à 1, les vitres sont posées sur le bureau. `size` : celle de la toile, en px.
  // `look` : la matière. `island` : c'est l'île elle-même, pas une vitre posée dessus. `ear` : son arrondi d'encoche et le bord de l'écran.
  draw(dt, size, panes, behind, { look, sharp = false, alone = 0, island = false, nested = !island, ear = [0, 0] }) {
    this.wear(look, nested, dt);
    if (!this.uniforms) return;
    panes = panes.slice(0, PANES);
    const { gl, uniforms, canvas, stuff } = this, { rainbow, lens, blur } = settings.apps;
    this.lean += (this.aim - this.lean) * (calm ? 1 : 1 - Math.exp(-dt / .18));
    if (Math.abs(this.aim - this.lean) < .002) this.lean = this.aim;
    const source = behind?.canvas.width ? behind.canvas : null;
    // Rien ne bouge derrière ni dessus : l'image d'avant reste bonne.
    const key = JSON.stringify([size, panes, this.lean, paper(), isLight(), stuff, rainbow, lens, blur, alone, ear, stuff.smog && [galaxy.time, galaxy.aura]]);
    if (!source && key === this.last) return;
    this.last = source ? '' : key;
    const w = Math.round(size[0] * this.scale), h = Math.round(size[1] * this.scale);
    if (canvas.width !== w || canvas.height !== h) {
      Object.assign(canvas, { width: w, height: h });
      Object.assign(canvas.style, { width: `${size[0]}px`, height: `${size[1]}px` });
    }
    const angle = -2.25 + this.lean * .75;
    gl.viewport(0, 0, w, h);
    gl.uniform1f(uniforms.high, h);
    gl.uniform1f(uniforms.scale, this.scale);
    gl.uniform1f(uniforms.brim, this.brim);
    gl.uniform1i(uniforms.count, panes.length);
    gl.uniform4fv(uniforms.pane, panes.flatMap(({ x, y, width, height }) => [x + width / 2, y + height / 2, width / 2, height / 2]));
    gl.uniform1fv(uniforms.bend, panes.map(({ radius }) => radius));
    gl.uniform1fv(uniforms.haze, panes.map(({ haze = 0 }) => haze * alone));
    // Du côté opposé au texte.
    gl.uniform3f(uniforms.mist, ...((look === 'clear' ? isLight() : look === 'milk') ? [.97, .97, .98] : [.05, .05, .06]));
    // Sur l'île, sa couleur se mêle à celle de la vitre ; sans elle, plus de fond.
    gl.uniform3f(uniforms.paper, ...paper().map((n, i) => stuff.paper[i] * (alone + (1 - alone) * stuff.dense) + n / 255 * (1 - alone) * (1 - stuff.dense)));
    gl.uniform3f(uniforms.stuff, ...stuff.color);
    gl.uniform1f(uniforms.time, galaxy.time);
    gl.uniform3f(uniforms.aura, ...galaxy.aura);
    for (const name of ['tint', 'alpha', 'gloss', 'clear', 'smog']) gl.uniform1f(uniforms[name], stuff[name]);
    gl.uniform1f(uniforms.fall, island ? .6 * stuff.gloss : .35 + .65 * stuff.gloss);
    gl.uniform2f(uniforms.ear, ...ear);
    gl.uniform1f(uniforms.lens, lens * stuff.gloss);
    gl.uniform1f(uniforms.rainbow, rainbow);
    gl.uniform1f(uniforms.blur, sharp ? 0 : blur * stuff.gloss);
    gl.uniform2f(uniforms.light, Math.cos(angle), Math.sin(angle));
    gl.uniform1f(uniforms.through, alone);
    gl.uniform1f(uniforms.dim, behind?.dim ?? 1);
    if (source) {
      gl.uniform4f(uniforms.sheet, behind.x, behind.y, behind.width ?? parseFloat(source.style.width), behind.height ?? parseFloat(source.style.height));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
    } else gl.uniform4f(uniforms.sheet, 0, 0, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
