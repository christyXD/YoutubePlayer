import { NEBULA, galaxy } from './glass.js';

// Le fond du lecteur en plein écran : les bulles ou l'ambiance, passées dans notre flou. Chaque point moyenne quelques voisins
// tirés au hasard, plus ou moins loin : l'image fond en grain fin, qui vit, au lieu de baver.
const WIDEST = .17;          // le flou à 1, en part de la hauteur de l'écran
const TAPS = 14;
const FLICKER = 24;          // grains par seconde

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;             // pixels de la toile
uniform sampler2D scene;
uniform float unit;            // pixels par px de la scène
uniform float reach;           // rayon du flou, en pixels
uniform float grain, seed, dim;
uniform float spill;           // force des couleurs répandues derrière les bulles
uniform vec3 ground;
uniform sampler2D behind;      // l'écran derrière le verre, en bleu, vert, rouge
uniform vec4 pane;             // teinte du verre, et ce qu'elle cache ; tout si le fond est plein
uniform float open;            // 1 si le verre laisse voir le vrai écran, 0 s'il montre sa photo
uniform float frost;           // rayon du flou derrière le verre, en pixels
uniform vec4 focus;            // centre et demi-axes de ce qui reste net, en pixels ; nuls s'il n'y a rien
out vec4 color;
${NEBULA}
float dust(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33 + seed);
  return fract((q.x + q.y) * q.z);
}

void main() {
  vec2 at = gl_FragCoord.xy, ratio = vec2(textureSize(scene, 0)) / size;
  float far = reach;
  // Autour de la cover en slime, la matière reste nette, puis se perd dans le flou comme au loin sur une photo.
  if (focus.z > 0.) far *= smoothstep(1.02, 2.1, length((at - focus.xy) / focus.zw));
  vec4 seen;
  if (far < .6) seen = textureLod(scene, at / size, 0.);
  else {
    seen = vec4(0.);
    float spin = dust(at + 5.3), more = dust(at + 29.9), level = max(0., log2(far * ratio.y * .42));
    for (int i = 0; i < ${TAPS}; i++) {
      float turn = 6.2831853 * (float(i) * .618034 + spin), away = far * sqrt((float(i) + more) / ${TAPS}.);
      seen += textureLod(scene, (at + away * vec2(cos(turn), sin(turn))) / size, level) / ${TAPS}.;
    }
  }
  vec3 back = ground;
  float solid = 1.;
  if (pane.a < 1.) {
    back = pane.rgb * pane.a;
    if (open > .5) solid = pane.a;
    else {
      vec3 far1 = vec3(0.);
      float spin = dust(at + 17.7), more = dust(at + 41.3), level = max(0., log2(frost * float(textureSize(behind, 0).y) / size.y * .42));
      if (frost < .6) far1 = textureLod(behind, at / size, 0.).bgr;
      else for (int i = 0; i < ${TAPS}; i++) {
        float turn = 6.2831853 * (float(i) * .618034 + spin), away = frost * sqrt((float(i) + more) / ${TAPS}.);
        far1 += textureLod(behind, (at + away * vec2(cos(turn), sin(turn))) / size, level).bgr / ${TAPS}.;
      }
      back += far1 * (1. - pane.a);
    }
  }
  if (smog > 0.) back = nebula(vec2(at.x - size.x * .5, size.y * .5 - at.y) / unit, size.y * .5 / unit);
  if (spill > 0.) {
    // Flouées, les bulles éclairent ce qu'il y a derrière elles : le fond prend leurs couleurs au lieu de rester noir.
    vec4 wide = vec4(0.);
    float spin = dust(at + 11.9), more = dust(at + 53.1), level = max(0., log2(size.y * ratio.y * .2));
    for (int i = 0; i < ${TAPS}; i++) {
      float turn = 6.2831853 * (float(i) * .618034 + spin), away = size.y * .6 * sqrt((float(i) + more) / ${TAPS}.);
      wide += textureLod(scene, (at + away * vec2(cos(turn), sin(turn))) / size, level) / ${TAPS}.;
    }
    back = mix(back, wide.rgb / max(wide.a, .02), spill * smoothstep(0., .16, wide.a));
  }
  vec3 light = back * (1. - seen.a * dim) + seen.rgb * dim;
  float bright = dot(light, vec3(.3, .59, .11));
  bright = min(bright, .35 + .15 * bright);
  float noise = dust(at) + dust(at + 71.7) - 1.;
  light += noise * (grain * (.006 + .1 * bright) + .003);
  solid = 1. - (1. - solid) * (1. - seen.a * dim);
  color = vec4(clamp(light, 0., solid), solid);
}`;

export class Veil {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: false, depth: false });
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.uniforms = null; });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); if (this.screen) this.back(this.screen.pixels, this.screen.width); });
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
      if (!gl.isContextLost()) console.error('Fond du lecteur :', gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    for (const unit of [1, 0]) {         // l'écran derrière le verre, puis la scène
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const side of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_WRAP_${side}`], gl.CLAMP_TO_EDGE);
    }
    gl.uniform1i(gl.getUniformLocation(program, 'behind'), 1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.uniforms = Object.fromEntries(['size', 'unit', 'reach', 'grain', 'seed', 'dim', 'spill', 'ground', 'focus', 'smog', 'time', 'aura', 'pane', 'open', 'frost']
      .map(name => [name, gl.getUniformLocation(program, name)]));
  }

  // L'écran derrière le verre : `pixels` en bleu, vert, rouge et un octet perdu, première ligne en haut.
  back(pixels, width) {
    this.screen = { pixels, width };
    const { gl, uniforms } = this, height = pixels.length / 4 / width;
    if (!uniforms) return;
    gl.activeTexture(gl.TEXTURE1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.activeTexture(gl.TEXTURE0);
  }

  // `glass` : { color, alpha, frost }, ou rien pour un fond plein. `source` : la toile à flouter, qui couvre tout l'écran, juste après son dessin. `blur` : de 0 à 1.
  // `density` : pixels par px CSS. `unit` : px CSS par px de la scène. `focus` : [x, y, a, b] en px CSS, ou rien.
  draw(source, { blur, density, unit, grain, dim, spill, ground, focus, smog, time, glass }) {
    if (!this.uniforms || !source?.width) return;
    const { gl, uniforms, canvas } = this, w = Math.round(innerWidth * density), h = Math.round(innerHeight * density);
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    gl.viewport(0, 0, w, h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (blur) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, blur ? 1000 : 0);
    gl.uniform2f(uniforms.size, w, h);
    gl.uniform1f(uniforms.unit, unit * density);
    gl.uniform1f(uniforms.reach, blur ** 1.5 * WIDEST * h);
    gl.uniform1f(uniforms.grain, grain);
    gl.uniform1f(uniforms.seed, Math.floor(time * FLICKER) % 97 * .37);
    gl.uniform1f(uniforms.dim, dim);
    gl.uniform1f(uniforms.spill, spill);
    gl.uniform3f(uniforms.ground, ...ground);
    gl.uniform4f(uniforms.focus, ...(focus ? [focus[0] * density, h - focus[1] * density, focus[2] * density, focus[3] * density] : [0, 0, 0, 0]));
    gl.uniform4f(uniforms.pane, ...(glass ? [...glass.color, Math.min(.99, glass.alpha)] : [0, 0, 0, 1]));
    gl.uniform1f(uniforms.open, glass && this.screen && glass.frost ? 0 : 1);
    gl.uniform1f(uniforms.frost, glass ? glass.frost ** 1.5 * WIDEST * h : 0);
    gl.uniform1f(uniforms.smog, smog ? 1 : 0);
    gl.uniform1f(uniforms.time, galaxy.time);
    gl.uniform3f(uniforms.aura, ...galaxy.aura);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
