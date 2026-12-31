import { NEBULA, galaxy } from './glass.js';
import { Letters, MOST, sheet, TOYS } from './letters.js';
import { calm, EAR } from './settings.js';
import { PATCH, tintsOf } from './tints.js';

// Le slime collé sur l'écran, ou dans l'île : une nappe d'un seul tenant, qui s'étire sous la souris et coule par moments. On la voit de haut,
// comme posée sur une enceinte : au milieu, chaque basse la jette vers nous, puis elle retombe.
// Trois passes : la matière (où elle a été tirée, ce qu'il en reste), son relief, puis la lumière dessus et à travers.
// Les longueurs sont en part de la hauteur de l'écran, y vers le haut.
const GRID = 270;            // lignes de la matière simulée
const RELIEF = .62;          // finesse du relief par rapport à la toile
const HAND = .08;            // rayon de ce que la souris attrape
const SLIP = .26;            // retard au-delà duquel la matière lui échappe
const THIN = .12;            // ce qu'il reste toujours, même arraché dix fois au même endroit
const DRIPS = 5;             // coulures à la fois, au plus
const BEAT = 2.1, LOOSE = .42; // ce bond : oscillations par seconde, amortissement
const CLOSE = 1.9;           // combien la matière grossit en venant vers nous
const TAPS = 8;
const GREEN = '#22d13f';

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`;

const HEAD = `#version 300 es
precision highp float;
uniform vec2 size;             // pixels de la toile de cette passe
uniform float aspect;`;

// `matter` : déplacement (xy) et épaisseur (z). `motion` : vitesse (xy).
const FLOW = `${HEAD}
uniform sampler2D matter, motion;
uniform float dt, fluid;       // 1, il coule comme de l'eau épaisse ; 0, c'est de la pâte
uniform vec4 hand;             // d'où vient la souris, et où elle est
uniform vec3 pull;             // sa vitesse, et sa prise, de 0 à 1 : une souris arrêtée lâche la matière
uniform vec4 drips[${DRIPS}];  // place, vitesse, rayon
layout(location = 0) out vec4 nextMatter;
layout(location = 1) out vec4 nextMotion;
void main() {
  vec2 step1 = 1. / size, uv = gl_FragCoord.xy * step1, box = vec2(aspect, 1.), at = uv * box;
  vec2 from = uv - texture(motion, uv).xy * dt / box;
  vec3 m = texture(matter, from).xyz;
  vec2 v = texture(motion, from).xy;
  vec2 e = step1 * 2.;
  vec2 l = texture(motion, uv - vec2(e.x, 0.)).xy, r = texture(motion, uv + vec2(e.x, 0.)).xy;
  vec2 d = texture(motion, uv - vec2(0., e.y)).xy, u = texture(motion, uv + vec2(0., e.y)).xy;
  // Visqueux : chaque point entraîne ses voisins. Élastique au-delà d'un seuil : trop tirée, la matière revient d'un coup.
  v = mix(v, (l + r + d + u) * .25, .7);
  float far = length(m.xy);
  v -= m.xy / max(far, 1e-4) * max(0., far - .09) * 30. * dt;
  v -= m.xy * mix(6., 3.5, fluid) * dt;                                    // elle tire toujours un peu vers sa place : elle y revient lentement
  v *= exp(-dt * mix(9., 5.5, fluid));

  vec2 along = hand.zw - hand.xy;
  float part = clamp(dot(at - hand.xy, along) / max(dot(along, along), 1e-8), 0., 1.), gap = length(at - hand.xy - along * part) / ${HAND};
  float held = exp(-gap * gap) * pull.z;
  v = mix(v, pull.xy, held * .85 / (1. + far * far * 28.));                // déjà étirée, elle tient de plus en plus

  float bead = 0.;
  for (int i = 0; i < ${DRIPS}; i++) {
    if (drips[i].w <= 0.) continue;
    vec2 o = (at - drips[i].xy) / drips[i].w;
    o.y *= o.y > 0. ? .22 : 1.;             // une goutte laisse une traîne au-dessus d'elle
    float w = exp(-dot(o, o));
    v.y = mix(v.y, -drips[i].z, w * .5);
    vec2 h = (at - drips[i].xy) / drips[i].w;
    bead += exp(-dot(h, h) * 1.6) * min(1., drips[i].z * 14.);
  }

  float spread = (r.x - l.x) / (4. * step1.x * aspect) + (u.y - d.y) / (4. * step1.y);
  float thick = m.z * (1. - clamp(spread * dt, -.25, .25));
  thick -= held * length(pull.xy) * dt * 1.5 * max(0., thick - ${THIN});    // il en reste collé aux doigts
  thick += bead * dt * 1.6 * max(0., 2. - thick);
  vec3 ml = texture(matter, from - vec2(e.x, 0.)).xyz, mr = texture(matter, from + vec2(e.x, 0.)).xyz, md = texture(matter, from - vec2(0., e.y)).xyz, mu = texture(matter, from + vec2(0., e.y)).xyz;
  vec3 around = (ml + mr + md + mu) * .25;
  thick = mix(thick, around.z, min(.2, dt * 1.2));
  // Chiffonnée, elle fond : un pli trop serré se lisse, un long fil reste.
  float crease = length(around.xy - m.xy) / (e.y * .5);
  m.xy = mix(m.xy, around.xy, min(.6, dt * (1.2 + 26. * smoothstep(.12, .7, crease)) * (1. - .8 * held)));
  thick += (1. - thick) * dt / (thick > 1. ? 5. : mix(10., 16., fluid));                    // elle se referme, très lentement
  m.xy = (m.xy + v * dt) * exp(-dt / 30.);
  nextMatter = vec4(m.xy, clamp(thick, ${THIN}, 2.3), 0.);
  nextMotion = vec4(clamp(v, -4., 4.), 0., 0.);
}`;

const NOISE = `
vec2 toss(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i, s = f * f * f * (f * (f * 6. - 15.) + 10.);
  vec2 a = toss(i) * 2. - 1., b = toss(i + vec2(1, 0)) * 2. - 1., c = toss(i + vec2(0, 1)) * 2. - 1., d = toss(i + 1.) * 2. - 1.;
  return mix(mix(dot(a, f), dot(b, f - vec2(1, 0)), s.x), mix(dot(c, f - vec2(0, 1)), dot(d, f - 1.), s.x), s.y);
}`;

const SHAPE = `${HEAD}
uniform sampler2D matter;
uniform float time, churn, slide, tremble, fluid;
uniform vec4 cone;             // la masse qui bondit : centre, rayon, hauteur
uniform float stir;            // sa forme change à chaque basse
uniform vec4 frame;            // la cover carrée : centre et demi-côtés, ou rien
out vec4 relief;
${NOISE}
${TOYS}
float join(float a, float b, float k) { float h = clamp(.5 + .5 * (a - b) / k, 0., 1.); return mix(b, a, h) + k * h * (1. - h); }
// Un cordon le long de chaque ligne où le bruit s'annule : rond dessus, il se fond dans les creux.
float cord(float n, float wide) { float x = n / wide; return 1. / (1. + x * x * 1.6 + x * x * x * x * .5); }
float keep(float dense, float times, float wide) { return smoothstep(1.1, .35, dense * times / wide * .35); }
vec2 warp(vec2 p, float t) { return vec2(noise(p + vec2(t, 3.1)), noise(p + vec2(7.7, -t))); }

// Hauteur de la masse à cet endroit : pleine au milieu, des flancs raides, un contour qui n'est jamais un rond.
float surge(vec2 at) {
  vec2 o = (at - cone.xy) / cone.z;
  o += warp(o * 1.1 + 5., stir * .5) * .42 + warp(o * 2.6, stir * .3) * .12;
  float d = length(o);
  return cone.w * exp(-d * d * d * d * 1.2) * (1. + .45 * noise(o * 1.7 + stir * .4));
}

void main() {
  vec2 uv = gl_FragCoord.xy / size, box = vec2(aspect, 1.), at = uv * box;
  vec3 m = texture(matter, uv).xyz;
  vec2 p = at - m.xy;
  // Elle vient vers nous avec ses plis : ils grossissent et s'écartent du milieu, serrés sur les flancs.
  float lift = cone.w == 0. ? 0. : surge(at);
  p = cone.xy + (at - cone.xy) / (1. + ${CLOSE} * lift) - m.xy;
  vec2 e = vec2(1.5 / ${GRID}., 0.);
  // Combien la matière est étirée ici, et dans quel sens.
  vec2 gx = (texture(matter, uv + e / box).xy - texture(matter, uv - e / box).xy) / (2. * e.x), gy = (texture(matter, uv + e.yx / box).xy - texture(matter, uv - e.yx / box).xy) / (2. * e.x);
  float taut = smoothstep(.25, 2.2, length(gx) + length(gy));

  vec2 q = p * vec2(2.5, 3.5);
  q.y += slide;                               // il glisse sans cesse vers le bas
  float plump = 1. + fluid * .55;
  q += warp(q * .55, churn * .05) * 1.3;
  q += warp(q * 1.05 + 11., churn * .04) * .42 * (1. - .45 * fluid);
  // Un détail plus fin que la trame s'efface au lieu de se casser en escalier.
  float dense = max(length(dFdx(q)), length(dFdy(q)));
  float big = cord(noise(q + 2.3), .13 * plump), mid = cord(noise(q * 1.45 + vec2(19.1, 4.)), .1 * plump), thin = cord(noise(q * 2.7 + vec2(3., 41.)), .06);
  float swell = .5 + .8 * noise(q * .6 + 31.);
  float h = join(join(big, mid * .74 * keep(dense, 1.45, .1), .24), thin * .34 * (1. - .8 * fluid) * keep(dense, 2.7, .1), .2 + .14 * fluid) + .3 * swell;
  // Tirée, elle se défait en fils.
  float threads = cord(noise(q * 5.5 + 7.), .1) * keep(dense, 5.5, .1) + .6 * cord(noise(q * 11. + 3.), .12) * keep(dense, 11., .12);
  h += taut * .2 * (1. - .4 * fluid) * (threads - .4);
  h *= 1. + tremble * noise(p * 5. + time * 3.) * .7;

  float thick = m.z;
  float body = thick * (.17 + .83 * max(0., h)) + .4 * max(0., thick - 1.05);
  // Là où il n'en reste presque plus, les fils tiennent encore.
  body += taut * threads * .3 * smoothstep(1., .35, thick);
  if (frame.z > 0.) {                      // la matière remonte contre la cover
    vec2 o = abs(at - frame.xy) - frame.zw;
    float out1 = length(max(o, 0.)) + min(max(o.x, o.y), 0.);
    body = join(body, .8 * exp(-pow(max(0., out1 + .008) / (.026 + .03 * max(0., noise(at * 7.) + .2)), 2.)) * clamp(.5 + 1.6 * noise(p * 5. + 3.), 0., 1.), .25);
  }
  // Une grosse masse : ses creux se comblent, ses plis se gonflent. Elle garde sa matière, sans rien de posé dessus.
  float full = max(0., lift);
  body = body * (1. + .25 * full) + .42 * min(1., full);
  thick = mix(thick, max(thick, 1.25), min(1., full));
  // Une lettre soulève la peau, la perce, et la matière remonte contre elle.
  if (many > 0) {
    Toy toy = toyAt(at, vec2(0.), 2.5 / size.y);
    body = max(0., body + .95 * toy.dome);                                  // la peau se tend sur elle
    // Aucune marche sous la lettre : cette trame est plus grosse que son bord, qui se verrait en pointillés.
    body += .34 * toy.skirt * clamp(.75 + 1.2 * noise(p * 9.), 0., 1.) + .34 * toy.lip;
  }
  float shade = cone.w <= 0. ? 0. : clamp((surge(at + vec2(-.035, .07) * min(1., cone.w)) - lift) * 1.5, 0., .95);
  relief = vec4(max(0., body), thick, lift, shade);
}`;

const LIGHT = `${HEAD}
uniform sampler2D relief, matter, patch1, behind;
uniform vec3 main1;            // sa couleur
uniform float variety;         // part des autres teintes
uniform vec4 pane;             // teinte du verre, et ce qu'elle cache ; tout si le fond est plein
uniform float open, frost, soft;
uniform vec3 ground;
uniform float unit, seed, pale;
uniform vec4 text;             // la zone des commandes : centre et demi-axes
uniform vec2 lull;             // combien la lumière s'y éteint, et 1 si c'est vers le blanc, sous un texte noir
uniform vec4 cone;
uniform float thin;            // 1 : posé sur la vitre de l'île, qui montre elle-même ce qu'il y a derrière
out vec4 color;
${NEBULA}
${NOISE}
${TOYS}
float dust(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33 + seed); return fract((q.x + q.y) * q.z); }
// Un studio : une grande boîte à lumière en haut, une plus fine à droite, un liseré en bas.
float box1(vec2 r, vec2 c, vec2 s, float soft) { vec2 d = abs(r - c) - s; return smoothstep(soft, 0., length(max(d, 0.)) + min(max(d.x, d.y), 0.)); }
float studio(vec2 r) { return box1(r, vec2(-.24, .66), vec2(.34, .1), .12) + .75 * box1(r, vec2(.72, .3), vec2(.05, .26), .1) + .22 * box1(r, vec2(.1, -.82), vec2(.5, .04), .14); }

float tall(vec2 uv) { return textureLod(relief, uv, soft * 1.6).x; }
void main() {
  vec2 uv = gl_FragCoord.xy / size, box = vec2(aspect, 1.), at = uv * box, e = vec2((1.25 + 1.75 * soft) / float(textureSize(relief, 0).y), 0.);
  vec4 here = textureLod(relief, uv, 0.);
  float c = here.x, ex = e.x;
  vec2 dx = e / box, dy = e.yx / box;
  // Pente douce : la moyenne de deux mesures croisées, sans quoi les reflets montrent la trame.
  float a1 = tall(uv + dx + dy), a2 = tall(uv + dx - dy), a3 = tall(uv - dx + dy), a4 = tall(uv - dx - dy);
  vec2 slope = vec2(a1 + a2 - a3 - a4, a1 + a3 - a2 - a4) / (4. * ex);
  c = (a1 + a2 + a3 + a4 + 2. * c) / 6.;
  // La pente de la masse qui bondit, bien plus large que celle des plis.
  vec2 far = vec2(.02, 0.), rise = vec2(textureLod(relief, uv + far / box, 2.5).z - textureLod(relief, uv - far / box, 2.5).z, textureLod(relief, uv + far.yx / box, 2.5).z - textureLod(relief, uv - far.yx / box, 2.5).z) / (2. * far.x);
  rise *= .3 / (1. + .16 * length(rise));
  vec3 n = normalize(vec3(-slope * mix(.064, .044, soft) - rise, 1.));
  float near = textureLod(relief, uv, 3.5).x, wide = textureLod(relief, uv, 5.5).x;
  float hollow = clamp(1. + (c - near) * .75 + (c - wide) * .45, mix(.3, .66, soft), mix(1.35, 1.2, soft));

  vec2 p = at - textureLod(matter, uv, 0.).xy;
  vec3 tone = texture(patch1, vec2(p.x / aspect, 1. - p.y) * .8 + .1 + n.xy * .06).rgb;
  tone = mix(main1, tone, variety);
  vec3 glow = mix(tone, vec3(1.), .16) * vec3(1.06, 1.06, .9);

  vec3 back = ground;
  float solid = 1.;
  vec2 bent = uv + n.xy * (.02 + .035 * min(1.4, c)) / box;
  if (pane.a < 1.) {
    back = pane.rgb * pane.a;
    if (open > .5) solid = pane.a;
    else {
      vec3 seen = vec3(0.);
      float spin = dust(gl_FragCoord.xy + 17.7), more = dust(gl_FragCoord.xy + 41.3), lod = max(0., log2(frost * float(textureSize(behind, 0).y) * .45));
      for (int i = 0; i < ${TAPS}; i++) {
        float turn = 6.2831853 * (float(i) * .618034 + spin), away = frost * sqrt((float(i) + more) / ${TAPS}.);
        seen += textureLod(behind, bent + away * vec2(cos(turn), sin(turn)) / box, lod).bgr / ${TAPS}.;
      }
      back += seen * (1. - pane.a);
    }
  }
  if (smog > 0.) back = nebula(vec2(at.x - aspect * .5, .5 - at.y) / unit, .5 / unit);

  // Plus il y a de matière, moins on voit derrière ; jamais tout à fait, jamais plus du tout.
  float depth = .04 + .3 * min(1., here.y) + c * 1.55, hide = 1. - exp(-depth * (pane.a < 1. ? 1.15 : 1.5));
  hide = mix(hide, max(hide, .85), smoothstep(.1, .8, here.z));
  hide *= 1. - .2 * soft;                                            // de la gelée : la lumière la traverse
  vec3 through = pow(max(tone, .02), vec3(.3 + depth * .55));       // la lumière qui traverse prend sa couleur
  float sun = clamp(dot(n, normalize(vec3(-.35, .75, .62))), 0., 1.);
  vec3 body = tone * mix(vec3(.24), vec3(1.05), pow(sun, 1.5) * .85 * hollow) * (.6 + .5 * smoothstep(.1, 1.1, c)) * hollow;
  body += glow * smoothstep(.55, 1.5, c) * .2 * sun;                 // les crêtes laissent passer la lumière
  // Mou : sa couleur vient de dedans, plus vive là où il est mince, et presque rien ne brille dessus.
  vec3 jelly = mix(tone * .62, glow * .95, smoothstep(.15, 1.3, c) * .55 + .3 * sun * sun) * (.62 + .45 * hollow);
  body = mix(body, jelly, soft * .85);
  body = mix(body, tone * .5 + body * .75, pale);
  body *= 1. + .16 * clamp(here.z, 0., 1.);                                          // plus près de nous, plus près de la lumière

  // Des paillettes prises dedans, un peu en dessous de la surface.
  vec2 g = (p + n.xy * .012) * vec2(34., 52.), cell = floor(g), rnd = toss(cell);
  vec2 o = g - cell - .25 - .5 * toss(cell + 9.);
  float lean = (rnd.y - .5) * 2.4;
  o = mat2(cos(lean), -sin(lean), sin(lean), cos(lean)) * o;
  float fleck = step(.8, rnd.x) * smoothstep(1., .2, length(o / vec2(.17, .045))) * smoothstep(.9, .3, c) * smoothstep(.1, .3, here.y);

  vec2 r = 2. * n.z * n.xy;                                          // où regarde le reflet
  float rim = pow(1. - n.z, 2.), calmer = 1. - .8 * exp(-dot((at - text.xy) / text.zw, (at - text.xy) / text.zw));
  float shine = studio(r) * (.35 + .65 * smoothstep(.12, .6, c)) * smoothstep(.2, .9, hollow) * calmer;
  float gleam = pow(sun, 60.) * .5 * calmer;
  shine *= 1. - .8 * soft;
  shine *= 1. - .55 * smoothstep(0., .5, here.z);                    // en bondissant, elle ne brille pas davantage
  gleam = mix(gleam, pow(sun, 16.) * .1 * calmer, soft);

  vec3 light = back * through * (1. - hide) + body * hide;
  // Une lettre prise dedans : le slime au-dessus la teinte et la cache, de moins en moins quand elle remonte.
  float held = 0.;
  if (many > 0) {
    Toy toy = toyAt(at, n.xy, 1. / size.y);
    light *= 1. - .55 * toy.skirt * toy.skirt * (1. - toy.coat);         // son ombre
    float day = clamp(dot(toy.side, normalize(vec3(-.35, .75, .62))), 0., 1.), film = toy.deep * 3.6 + toy.coat * 4.2;
    // Du plastique teinté dans la masse : une face mate et unie, l'arête qui accroche la lumière, la tranche dans l'ombre vers son pied.
    vec3 plastic = toy.ink * (.4 + .78 * day) * (1. - .38 * toy.foot) + toy.ink * toy.ink * .1;
    plastic *= 1. + .1 * (1. - toy.wall) * clamp(toy.spot.y - .5 * toy.spot.x, -1., 1.);
    vec2 look = 2. * toy.side.z * toy.side.xy;
    float sheen = .5 * studio(look) * mix(1., .35, toy.wall) + .1 * (1. - toy.wall) * smoothstep(.5, 0., abs(toy.spot.y - .6 * toy.spot.x - .55));
    plastic = mix(plastic, vec3(1.), clamp(sheen, 0., .6) * (1. - .3 * soft));
    held = toy.cover * exp(-film * .85) * smoothstep(1., .8, toy.deep);
    light = mix(light, plastic * mix(vec3(1.), through * 1.15, clamp(film * .55, 0., 1.)), held);
  }
  light += glow * rim * .5 * hollow * (1. - held) + (glow + .6) * fleck * .5 * calmer * (1. - .75 * soft) * (1. - held);
  light *= 1. - .55 * here.w;                                        // l'ombre de ce qui est en l'air
  float white = clamp((shine * .9 + gleam) * (1. - held), 0., 1.);
  light = light + glow * white * .45;
  light = mix(light, vec3(1.), pow(white, 1.8) * .92);          // un reflet faible reste vert, seul le plein est blanc
  light = mix(light, vec3(lull.y), lull.x * (1. - calmer) * (1. - .55 * held));
  solid = 1. - (1. - solid) * (1. - hide);
  solid = max(solid, clamp(shine + fleck * .5 * (1. - soft), 0., 1.));
  solid = max(solid, max(here.w * .4, held));
  light += (dust(gl_FragCoord.xy) - .5) * .014;
  light = clamp(light, 0., 1.);
  color = vec4(thin > 0. ? min(light, vec3(solid)) : light * solid, solid);
}`;

const near = (value, target, seconds, dt) => value + (target - value) * (1 - Math.exp(-dt / seconds));
const between = (a, b) => a + (b - a) * Math.random();

// Ses couleurs et la part des teintes voisines. `dye` : 'green', 'cover' ou 'base'.
export function dyed(dye, cover) {
  const tints = dye === 'cover' && cover ? cover : tintsOf(dye === 'base' ? { match: true } : { color: GREEN });
  return { tints, variety: dye === 'cover' || tints.rainbow ? .85 : .3 };
}

export class Sticky {
  constructor(canvas) {
    this.canvas = canvas;
    this.time = Math.random() * 100;
    this.room = [innerWidth, innerHeight];   // px CSS de la toile
    this.drips = [];
    this.cone = null;           // la masse qui bondit : { x, y, r, h, speed }, hauteur et vitesse
    this.stir = this.time;      // ses remous
    this.shove = 0;
    this.churn = this.time;     // ses remous et sa glissade, plus rapides quand il est liquide
    this.slide = 0;
    this.next = 1.6;            // secondes avant la prochaine coulure
    this.hand = null;           // { x, y, from }, en part de la hauteur
    this.grip = 0;              // sa prise
    this.push = null;           // ce qu'elle fait aux lettres
    this.letters = new Letters();  // le nom du morceau, pris dedans
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.ready = false; });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); if (this.screen) this.back(this.screen.pixels, this.screen.width); });
  }

  // Rien n'est préparé tant que le slime n'est pas choisi.
  build() {
    const gl = this.gl ??= this.canvas.getContext('webgl2', { antialias: false, depth: false });
    this.started = true;
    if (!gl?.getExtension('EXT_color_buffer_float')) return console.error('Slime : carte graphique trop ancienne');
    // Assez fin pour qu'un grand reflet reste lisse ; à défaut, il a un peu de grain.
    this.format = gl.getExtension('OES_texture_float_linear') ? gl.RGBA32F : gl.RGBA16F;
    const program = fragment => {
      const made = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(made, shader);
      }
      gl.linkProgram(made);
      if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
        if (!gl.isContextLost()) console.error('Slime :', gl.getProgramInfoLog(made), ...gl.getAttachedShaders(made).map(one => gl.getShaderInfoLog(one)));
        return null;
      }
      const at = {};
      for (let i = 0; i < gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS); i++) {
        const name = gl.getActiveUniform(made, i).name.replace('[0]', '');
        at[name] = gl.getUniformLocation(made, name);
      }
      return { made, at };
    };
    [this.flow, this.shape, this.light] = [FLOW, SHAPE, LIGHT].map(program);
    if (!this.flow || !this.shape || !this.light) return;
    const texture = filter => {
      const made = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, made);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      for (const side of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_WRAP_${side}`], gl.CLAMP_TO_EDGE);
      return made;
    };
    gl.activeTexture(gl.TEXTURE0);
    this.pools = [0, 1].map(() => ({ matter: texture(gl.LINEAR), motion: texture(gl.LINEAR), frame: gl.createFramebuffer() }));
    this.relief = { image: texture(gl.LINEAR_MIPMAP_LINEAR), frame: gl.createFramebuffer() };
    this.patch = texture(gl.LINEAR);
    this.glyphs = texture(gl.LINEAR_MIPMAP_LINEAR);
    this.cells = '';
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.behind = texture(gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.size = this.colors = null;
    this.ready = true;
  }

  // Une autre taille d'écran repart d'une nappe neuve.
  resize(w, h) {
    const { gl, canvas } = this, key = `${w} ${h}`;
    if (this.size === key) return;
    this.size = key;
    Object.assign(canvas, { width: w, height: h });
    const wide = Math.round(GRID * w / h), start = new Float32Array(wide * GRID * 4).map((_, i) => (i % 4 === 2 ? 1 : 0));
    this.grid = [wide, GRID];
    for (const pool of this.pools) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, pool.frame);
      [[pool.matter, start], [pool.motion, null]].forEach(([image, data], i) => {
        gl.bindTexture(gl.TEXTURE_2D, image);
        gl.texImage2D(gl.TEXTURE_2D, 0, this.format, wide, GRID, 0, gl.RGBA, gl.FLOAT, data);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, image, 0);
      });
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }
    this.fine = [w, h].map(n => Math.round(n * RELIEF));
    gl.bindTexture(gl.TEXTURE_2D, this.relief.image);
    gl.texImage2D(gl.TEXTURE_2D, 0, this.format, ...this.fine, 0, gl.RGBA, gl.FLOAT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.relief.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.relief.image, 0);
  }

  // L'écran derrière le verre, comme dans veil.js.
  back(pixels, width) {
    this.screen = { pixels, width };
    if (!this.ready) return;
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.behind);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, pixels.length / 4 / width, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  // La souris passe dessus, sans cliquer, en px CSS depuis le coin de la toile. release() : elle est partie.
  release() { this.hand = null; }
  touch(x, y) {
    const now = { x: x / this.room[1], y: 1 - y / this.room[1] };
    if (this.hand) Object.assign(this.hand, now);
    else this.hand = { ...now, from: now };
  }

  // Les basses jettent la masse vers nous, comme la membrane d'une enceinte : un ressort lourd, poussé à chaque coup.
  // Elle déborde largement d'une grande cover.
  pump(dt, power, hit, playing, aspect, seen, frame, tall) {
    const wraps = frame && frame[3] / tall > .22 * seen[1], half = wraps ? Math.max(frame[2], frame[3]) / tall : 0;
    const goal = wraps ? { x: frame[0] / tall, y: 1 - frame[1] / tall, r: half * 2.15 } : { x: aspect / 2, y: 1 - seen[1] / 2, r: seen[1] * (seen[1] < .2 ? 1.5 : .66) };
    const cone = this.cone ??= { ...goal, h: 0, speed: 0 };
    for (const key of ['x', 'y', 'r']) cone[key] = near(cone[key], goal[key], .12, dt);
    if (hit) { cone.speed = Math.max(0, cone.speed) + 23 * hit; this.shove += 1.1 * hit; }
    const rest = Math.min(.2, power * .12), pull = 6.283 * BEAT;
    for (let left = dt; left > 0; left -= 1 / 120) {
      const step = Math.min(left, 1 / 120);
      cone.speed += ((rest - cone.h) * pull * pull - 2 * LOOSE * pull * cone.speed) * step;
      cone.h += cone.speed * step;
    }
    if (cone.h > 1.35) { cone.h = 1.35; cone.speed = Math.min(0, cone.speed); }
    const moved = this.shove * (1 - Math.exp(-dt / .12));
    this.shove -= moved;
    this.stir += moved + dt * (playing ? .35 : .12);
  }

  // Une coulure : elle gonfle sur place, se décroche, accélère, puis s'épuise.
  pour(dt, much, aspect, seen) {
    this.next -= dt * much;
    if (this.next <= 0 && this.drips.length < DRIPS) {
      this.next = between(1.6, 5.5);
      this.drips.push({ x: (aspect - seen[0]) / 2 + between(.04, seen[0] - .04), y: 1 - seen[1] * between(-.02, .45), r: between(.012, .024), speed: 0, top: between(.1, .24), age: 0, life: between(3.5, 7), sway: between(0, 6) });
    }
    for (const drip of this.drips) {
      drip.age += dt;
      const part = drip.age / drip.life, going = Math.min(1, Math.max(0, drip.age - .7) / 1.4) * Math.max(0, 1 - part ** 3);
      drip.speed = near(drip.speed, drip.top * going * (.75 + .25 * Math.sin(drip.age * 2.3 + drip.sway)), .25, dt);
      drip.y -= drip.speed * dt;
      drip.x += Math.sin(drip.age * 1.1 + drip.sway) * .006 * drip.speed / drip.top * dt;
    }
    this.drips = this.drips.filter(drip => drip.age < drip.life && drip.y > -.06);
  }

  // `tints` : ses couleurs, voir tints.js. `variety` : part des teintes voisines. `glass`, `ground`, `smog` : ce qu'il y a derrière, comme dans veil.js.
  // `sag` : combien il coule. `kick` : force des basses. `frame` : la cover carrée, en px CSS, ou rien.
  // `fluid` : de 0, pâteux, à 1, liquide. `gloss` : brillant, sinon mou et mat. Dans l'île : `room`, la taille de la toile ; `seen`, celle de l'île ; `text`, où on lit ; `lull` et `thin`, voir LIGHT.
  // `word` : le nom à faire remonter, voir letters.js.
  draw(dt, { density, unit, tints, variety, glass, ground, smog, light, sag, kick, bass, hit, playing, frame, room = [innerWidth, innerHeight], seen = room, text, lull = [.5, 0], thin, gloss, fluid = .7, word = null }) {
    if (!this.started) { this.build(); if (this.screen) this.back(this.screen.pixels, this.screen.width); }
    if (!this.ready) return;
    this.room = room;
    const { gl } = this, [w, h] = room.map(n => Math.round(n * density)), aspect = w / h, tall = room[1], shown = seen.map(n => n / tall);
    this.resize(w, h);
    const step = Math.max(.001, dt);
    if (!calm) {
      const pace = dt * (playing ? 1 : .5), loose = gloss ? 0 : fluid;     // le brillant garde ses remous d'origine
      this.time += pace;
      this.churn += pace * (1 + .9 * loose);
      this.slide += pace * .07 * loose;
      this.pour(dt, sag * (gloss ? 1 : .5 + .5 * fluid), aspect, shown);
    }
    this.pump(dt, calm ? 0 : Math.min(1, bass) * kick, calm ? 0 : hit * kick, playing, aspect, shown, frame, tall);

    this.letters.step(dt, word, calm ? 0 : hit, tall, tints.tones[0], aspect, this.cone, this.push);
    const cells = this.letters.cells, toys = this.letters.shown ? this.letters.rows(cells) : [];
    if (toys.length && this.cells !== cells.join()) {
      this.cells = cells.join();
      const { pixels, width, height } = sheet(cells);
      gl.bindTexture(gl.TEXTURE_2D, this.glyphs);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      gl.generateMipmap(gl.TEXTURE_2D);
    }

    const use = ({ made, at }, frameTo, [wide, high], images) => {
      gl.useProgram(made);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frameTo);
      gl.viewport(0, 0, wide, high);
      gl.uniform2f(at.size, wide, high);
      gl.uniform1f(at.aspect, aspect);
      Object.entries(images).forEach(([name, image], i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, image);
        gl.uniform1i(at[name], i);
      });
      gl.activeTexture(gl.TEXTURE0);
      return at;
    };
    const list = (all, count, size, row) => { const flat = new Float32Array(count * size); all.forEach((one, i) => flat.set(row(one), i * size)); return flat; };

    const spell = at => {
      gl.uniform1i(at.many, toys.length);
      if (!toys.length) return;
      gl.uniform1f(at.cells, cells.length);
      gl.uniform4fv(at.toys, list(toys, MOST, 4, one => one.toy));
      gl.uniform4fv(at.inks, list(toys, MOST, 4, one => one.ink));
      gl.uniform4fv(at.signs, list(toys, MOST, 4, one => one.sign));
    };

    // La matière.
    const [from, to] = this.pools, { hand } = this;
    let at = use(this.flow, to.frame, this.grid, { matter: from.matter, motion: from.motion });
    gl.uniform1f(at.dt, step);
    gl.uniform1f(at.fluid, gloss ? 1 : fluid);
    if (hand) {
      // La prise suit la souris de loin, comme au bout d'un élastique : plus on tire vite, plus elle traîne. Trop loin, elle glisse.
      const { from } = hand, far = Math.hypot(hand.x - from.x, hand.y - from.y), slip = far > SLIP ? 1 - SLIP / far : 0;
      from.x += (hand.x - from.x) * slip;
      from.y += (hand.y - from.y) * slip;
      const rate = (3.2 + 2.6 * (gloss ? 1 : fluid)) / (1 + Math.min(far, SLIP) / .1), speed = [(hand.x - from.x) * rate, (hand.y - from.y) * rate];
      gl.uniform4f(at.hand, from.x, from.y, from.x + speed[0] * step, from.y + speed[1] * step);
      const want = Math.min(1, Math.hypot(...speed) / .16) * (slip ? .6 : 1);
      this.grip = near(this.grip, want, want > this.grip ? .04 : .16, step);
      gl.uniform3f(at.pull, speed[0], speed[1], this.grip);
      this.push = { x: hand.x, y: hand.y, vx: speed[0], vy: speed[1], grip: this.grip };
      hand.from = { x: from.x + speed[0] * step, y: from.y + speed[1] * step };
    } else { this.grip = 0; this.push = null; gl.uniform4f(at.hand, -9, -9, -9, -9); gl.uniform3f(at.pull, 0, 0, 0); }
    gl.uniform4fv(at.drips, list(this.drips, DRIPS, 4, one => [one.x, one.y, one.speed, one.r]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.pools = [to, from];

    // Son relief.
    at = use(this.shape, this.relief.frame, this.fine, { matter: to.matter, glyphs: this.glyphs });
    spell(at);
    gl.uniform1f(at.time, this.time);
    gl.uniform1f(at.churn, this.churn);
    gl.uniform1f(at.slide, this.slide);
    gl.uniform1f(at.fluid, gloss ? 0 : fluid);
    const { x, y, r, h: raised } = this.cone;
    gl.uniform4f(at.cone, x, y, r, raised);
    gl.uniform1f(at.stir, this.stir);
    gl.uniform1f(at.tremble, calm ? 0 : Math.min(1, bass * kick) * .22);
    gl.uniform4f(at.frame, ...(frame ? [frame[0] / tall, 1 - frame[1] / tall, frame[2] / tall, frame[3] / tall] : [0, 0, 0, 0]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, this.relief.image);
    gl.generateMipmap(gl.TEXTURE_2D);

    // La lumière.
    this.paint(dt, tints);
    at = use(this.light, null, [w, h], { relief: this.relief.image, matter: to.matter, patch1: this.patch, behind: this.behind, glyphs: this.glyphs });
    spell(at);
    gl.uniform4f(at.cone, x, y, r, raised);
    gl.uniform3f(at.main1, ...this.colors.main.map(n => n / 255));
    gl.uniform1f(at.variety, variety);
    gl.uniform1f(at.soft, gloss ? 0 : 1);
    gl.uniform4f(at.pane, ...(glass ? [...glass.color, Math.min(.99, glass.alpha)] : [0, 0, 0, 1]));
    gl.uniform1f(at.open, glass && this.screen && glass.frost ? 0 : 1);
    gl.uniform1f(at.frost, glass ? Math.max(.0015, glass.frost ** 1.5 * .17) : 0);
    gl.uniform3f(at.ground, ...ground);
    gl.uniform1f(at.unit, unit / tall);
    gl.uniform1f(at.seed, Math.floor(this.time * 24) % 97 * .37);
    gl.uniform1f(at.pale, light ? 1 : 0);
    gl.uniform4f(at.text, ...(text ? [text[0] / tall, 1 - text[1] / tall, text[2] / tall, text[3] / tall] : [aspect / 2, .16, .34, .13]));
    gl.uniform2f(at.lull, ...lull);
    gl.uniform1f(at.thin, thin ? 1 : 0);
    gl.uniform1f(at.smog, smog ? 1 : 0);
    gl.uniform1f(at.time, galaxy.time);
    gl.uniform3f(at.aura, ...galaxy.aura);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Les arrondis de l'encoche dépassent de l'île : une copie, juste après draw(), à gauche puis à droite. Voir ambience.js.
  corners(canvases, ear, width) {
    if (!this.ready || ear <= 0) return;
    const scale = this.canvas.width / this.room[0], side = Math.round((EAR + 1) * scale), left = (this.room[0] - width) / 2;
    [left - ear, left + width - 1].forEach((x, i) => {
      const canvas = canvases[i];
      if (canvas.width !== side) canvas.width = canvas.height = side;
      canvas.getContext('2d').drawImage(this.canvas, Math.round(x * scale), 0, side, side, 0, 0, side, side);
    });
  }

  // Un nouveau son change ses couleurs en fondu.
  paint(dt, { tones: [main], patch }) {
    const { gl } = this, old = this.colors;
    if (old && old.goal === patch && old.settled && old.main.every((n, i) => n === main[i])) return;
    const part = old ? 1 - Math.exp(-dt / .5) : 1, blend = (a, b) => a.map((n, i) => (Math.abs(b[i] - n) < .4 ? b[i] : n + (b[i] - n) * part));
    const map = old ? blend(old.patch, patch) : [...patch], tone = old ? blend(old.main, main) : [...main];
    this.colors = { goal: patch, patch: map, main: tone, settled: map.every((n, i) => n === patch[i]) };
    const pixels = new Uint8Array(PATCH * PATCH * 4);
    for (let i = 0; i < PATCH * PATCH; i++) pixels.set([map[3 * i], map[3 * i + 1], map[3 * i + 2], 255], 4 * i);
    gl.bindTexture(gl.TEXTURE_2D, this.patch);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, PATCH, PATCH, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  }
}
