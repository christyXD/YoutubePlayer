import { POINTS, SPOTS } from './pool.js';
import { BEADS, COLUMNS } from './goo.js';
import { RING } from './ball.js';

// Dessine les bulles de lave avec la carte graphique : le coût ne dépend plus de la taille de l'île.
export const MAX = 40;     // formes à la fois : les bulles, et les fils de celles du tas
const MELT = .75;         // à quel point les points du mot se fondent entre eux : ils se rejoignent par des congés, comme du slime
const EDGE = .09;          // épaisseur du bord du tas, en part de la hauteur de l'île : là où il se fond avec une goutte

// Icônes d'applications : la lave colle à leur contour, voir logos.js.
export const WIDE = 96, ACROSS = 1.5, FAR = .6;   // côté de l'image des distances ; ce qu'elle couvre, et la plus grande distance, en icônes
export const HOLES = 4;     // trous à la fois dans l'image devenue boule
const LOGOS = 12, OUTLINES = 24, COATS = 16;   // icônes à la fois, contours gardés, et bulles collées dessus

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`;

// Chaque bulle rayonne autour d'elle ; là où la somme dépasse 1, c'est de la lave. D'où les fusions.
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;             // pixels du canvas
uniform float scale;
uniform float fine;            // grains par pixel
uniform int count;
uniform vec4 place[${MAX}];    // x, y, rayon, étirement
uniform vec4 low[${MAX}];      // bosses par 2 et par 3
uniform vec4 high[${MAX}];     // bosses par 4 et par 5
uniform vec3 stops[4];         // couleurs de gauche à droite
uniform vec4 rim;              // couleur du bord, et sa force : 0 pour un aplat
uniform vec2 live;             // secondes, et tirage du grain
uniform vec3 heart[${MAX}];    // couleurs propres à chaque bulle : cœur et bord
uniform vec3 skin[${MAX}];
uniform float own;             // leur force, de 0 à 1
uniform vec3 pool;             // tas au sol : gauche, largeur, épaisseur de son bord ; 0 sans tas
uniform float top[${POINTS}];      // sa surface, en pixels depuis le haut
uniform vec3 poolHeart[${SPOTS}];   // ses couleurs, de gauche à droite
uniform vec3 poolSkin[${SPOTS}];
uniform highp sampler2D beads;   // mot en particules, voir goo.js : x, y, rayon, poids ; en dessous, lesquelles regarder par colonne, puis leurs couleurs
uniform vec3 word;               // son centre, et la taille d'une unité ; 0 sans mot
uniform vec2 span;               // sa gauche et sa largeur, en unités
uniform highp sampler2DArray outlines;
uniform int logos;
uniform vec4 logo[${LOGOS}];     // centre, taille, numéro de son contour
uniform int coats;
uniform vec4 coat[${COATS}];     // bulle collée, voir cling.js : son point d'accroche, sa largeur, son épaisseur
uniform vec4 coatHeart[${COATS}];   // ses couleurs, et son logo
uniform vec4 coatSkin[${COATS}];    // et un décalage : chacune ondule à sa façon
uniform sampler2D photo;         // miniature liquide : son image, et la précédente qu'elle remplace
uniform sampler2D before;
uniform float fresh;             // part de la nouvelle
uniform vec2 shift;              // décalage de l'image dans la boule, en pixels
uniform vec4 slab;               // son centre, et la moitié de la taille de l'image ; rien si nulle
uniform vec2 ring[${RING}];        // son contour : rayon de chaque point, et rayon au repos, voir ball.js
uniform float sliced;            // part des bulles faites de l'image fondue, au lieu de leur couleur
uniform vec4 cut[${MAX}];          // d'où vient chacune, en parts de l'image ; son angle ; et pour un bout arraché, le rayon de ce qu'il a emporté
uniform float join[${MAX}];         // part de chaque bulle que la boule a reprise : elle y prolonge son image
uniform vec3 hole[${HOLES}];       // ce qui manque à la boule : place en parts de l'image, et rayon
uniform vec2 real;               // moitié de la taille de l'image, pour ces bouts ; nulle sans image
uniform vec4 sheet;              // centre de l'île, et la moitié de la taille où l'image fondue s'étale
uniform float dim;               // assombrit l'image, sur le noir ou vers le blanc : le texte passe par-dessus
uniform vec3 ground;
uniform vec2 lights;             // sa luminosité, de la plus sombre à la plus claire permise
uniform vec3 ramp[8];            // coloris thermique, voir heat.js : du froid au chaud
uniform vec4 heat;               // taille d'une tache en pixels, 0 sans lui ; ses détails, son enroulement, et ce que les basses chauffent
uniform vec3 warm;               // chaleur du bord, du cœur, et des taches
uniform vec3 chart;              // paliers, courbes de niveau, tours de la rampe
uniform float veil;              // opacité des bulles seules : l'image, elle, reste pleine
out vec4 color;

vec2 turn(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.y * b.x + a.x * b.y); }

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33 + live.y);
  return fract((q.x + q.y) * q.z);
}

// Une tache de chaleur, sans raccord. La troisième coordonnée est le temps, et la bulle.
float toss(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float lump(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  vec2 o = vec2(0., 1.);
  vec4 near = vec4(toss(i), toss(i + o.yxx), toss(i + o.xyx), toss(i + o.yyx)), far = vec4(toss(i + o.xxy), toss(i + o.yxy), toss(i + o.xyy), toss(i + 1.)), n = mix(near, far, f.z);
  return mix(mix(n.x, n.y, f.x), mix(n.z, n.w, f.x), f.y);
}
float lumps(vec3 p) {
  if (heat.z > 0.) p.xy += heat.z * (vec2(lump(p + vec3(5.2, 1.3, 4.)), lump(p + vec3(9.7, 6.1, 8.))) - .5) * 2.;
  float sum = 0., all = 0., part = 1.;
  p = vec3(p.x * .8 - p.y * .6, p.x * .6 + p.y * .8, p.z);
  for (int i = 0; i < 4; i++) {
    sum += lump(p) * part;
    all += part;
    part *= heat.y;
    p = vec3(p.x * 1.62 - p.y * 1.18, p.x * 1.18 + p.y * 1.62, p.z * 1.3) + 7.3;
  }
  return sum / all;
}
// Une cire molle, chauffée par en dessous comme dans une lampe à lave.
// inside : profondeur dans la matière, 0 au bord. tilt : pente du dôme, de 0 au sommet à 1 au bord, vers l'extérieur.
vec3 thermal(vec2 free, vec2 still, float loose, float seed, float inside, vec2 tilt, float alpha) {
  float n = 0., turned = live.x * .09 + seed * 5.;
  vec2 rising = vec2(40., 40. + live.x * .16);      // la chaleur monte dans la bulle
  if (alpha > 0. && loose > .001) n += lumps(vec3(free * vec2(1., .8) / heat.x + rising, turned)) * loose;
  if (alpha > 0. && loose < .999) n += lumps(vec3(still * vec2(1., .8) / heat.x + rising, turned)) * (1. - loose);
  float dome = sqrt(max(1. - exp(-inside * 1.15), 0.));      // hauteur d'une boule à cet endroit
  float t = warm.x + warm.y * dome * dome + warm.z * (n - .5) * 2. * (.35 + .65 * dome) + .2 * tilt.y * dome + heat.w * dome;
  t = clamp(t, 0., 1.) * chart.z;
  float line = 0.;
  if (chart.x > 0.) {            // des paliers qui fondent l'un dans l'autre, comme des couches de cire
    float s = t * chart.x;
    t = min((floor(s) + smoothstep(.3, 1., fract(s))) / chart.x, chart.z);
  }
  if (chart.y > 0.) {
    float s = t * chart.y, w = max(fwidth(s), 1e-4);
    line = (1. - smoothstep(.3, 1.8, abs(fract(s) - .5) / w)) * smoothstep(.5, .15, w) * dome;
  }
  float at = (chart.z > 1. ? fract(t) : min(t, 1.)) * 7.;
  int i = min(int(at), 6);
  vec3 tone = mix(ramp[i], ramp[i + 1], smoothstep(0., 1., at - float(i)));
  tone = mix(tone, vec3(1.), line * .32);
  // Le volume : le bord s'enfonce dans l'ombre, le dessous reçoit la lumière de l'ampoule, le dessus un reflet large et doux.
  vec3 deepened = tone * tone * .55;
  tone = mix(deepened, tone, smoothstep(.1, .85, dome + .28 * tilt.y));
  tone += tone * .3 * smoothstep(.1, .9, tilt.y) * dome;
  return tone + .13 * smoothstep(.62, 0., length(tilt - vec2(-.3, -.42))) * dome;
}

vec3 look(vec2 uv) {
  vec3 now = texture(photo, uv).rgb;
  return fresh < 1. ? mix(texture(before, uv).rgb, now, fresh) : now;
}

// L'image fondue : ses teintes et ses lumières là où elles sont, mais plus rien à reconnaître, donc aucun reflet ni copie.
vec3 melted(vec2 uv) {
  float level = log2(float(textureSize(photo, 0).x) * .045), was = log2(float(textureSize(before, 0).x) * .045);
  vec3 sum = vec3(0.);
  for (int i = 0; i < 12; i++) {
    float turned = float(i) * 2.4, far = .1 * sqrt((float(i) + .5) / 12.);
    vec2 spot = uv + far * vec2(cos(turned), sin(turned));
    vec3 now = textureLod(photo, spot, max(level, 0.)).rgb;
    sum += fresh < 1. ? mix(textureLod(before, spot, max(was, 0.)).rgb, now, fresh) : now;
  }
  sum /= 12.;
  // Une cover très sombre se perdrait sur l'île noire : on remonte sa lumière, pas sa teinte.
  // Trop claire, elle cacherait le texte.
  float light = max(dot(sum, vec3(.3, .59, .11)), .01);
  return sum * (light > lights.y ? lights.y / light : clamp(lights.x / light, 1., 2.6));
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / scale;
  float field = 0., total = 0., sizes = 0., deep = 0.;
  vec3 hearts = vec3(0.), skins = vec3(0.);
  vec2 origin = vec2(0.);      // d'où vient la matière à cet endroit, en parts de l'image, et combien
  float drawn = 0., torn = 0., joined = 0., pooled = 0., loose = 0.;
  vec2 free = vec2(0.);        // place dans sa bulle : la chaleur bouge avec elle
  vec3 scraps = vec3(0.);
  float crisp = real.x > 0. ? max(log2(float(textureSize(photo, 0).x) / (2. * real.x * scale)), 0.) : 0.;
  for (int i = 0; i < count; i++) {
    vec4 b = place[i];
    vec2 d = (at - b.xy) * vec2(b.w, 1. / b.w);
    float d2 = dot(d, d) + .06;
    vec2 one = d / sqrt(d2), two = turn(one, one), three = turn(two, one);
    // Les bosses s'effacent vers le centre, sinon elles s'y rejoignent en arêtes. Le contour, lui, ne change pas.
    float bumps = dot(low[i], vec4(two, three)) + dot(high[i], vec4(turn(two, two), turn(three, two)));
    float round2 = b.z * b.z, r = b.z * (1. + bumps * smoothstep(.02, .5, d2 / round2));
    float force = r * r / d2;
    field += force;
    // Quand deux bulles se touchent, leurs couleurs se fondent ; ailleurs la plus proche l'emporte.
    // Ce poids n'a pas de pointe au centre, et suit la taille : une bulle avalée s'y dissout.
    float near = round2 / (d2 + 1.1 * round2), weight = round2 * near * near * near;
    total += weight;
    sizes += b.z * weight;
    hearts += heart[i] * weight;
    skins += skin[i] * weight;
    if (heat.x > 0.) { free += (at - b.xy) * weight; loose += weight; }
    if (sliced > 0.) { origin += (cut[i].xy + (at - b.xy) / sheet.zw * .8) * weight; drawn += weight; }
    if (real.x > 0.) joined += weight * join[i];
    if (real.x > 0. && cut[i].w > 0. && join[i] < 1.) {
      // Il ne montre que ce qu'il a emporté : au-delà, c'est de la matière fondue, jamais l'image voisine en double.
      float share = weight * (1. - join[i]) * (1. - smoothstep(.68, 1.2, length(at - b.xy) / cut[i].w));
      vec2 uv = cut[i].xy + turn(at - b.xy, vec2(cos(cut[i].z), sin(cut[i].z))) / real * .5;
      vec3 bit = textureLod(photo, uv, crisp).rgb;
      if (fresh < 1.) bit = mix(textureLod(before, uv, crisp).rgb, bit, fresh);
      scraps += bit * share;
      torn += share;
    }
  }
  if (pool.z > 0.) {
    float u = clamp((at.x - pool.x) / pool.y, 0., 1.), s = u * ${POINTS - 1}., f;
    int i = min(int(s), ${POINTS - 2});
    f = s - float(i);
    // Courbe qui passe par tous les points, sans angle.
    float a = top[max(i - 1, 0)], b = top[i], c = top[i + 1], d = top[min(i + 2, ${POINTS - 1})];
    float y = b + .5 * f * (c - a + f * (2. * a - 5. * b + 4. * c - d + f * (3. * (b - c) + d - a)));
    float slope = (c - b) * ${POINTS - 1}. / pool.y;
    float force = exp(clamp((at.y - y) / sqrt(1. + slope * slope) / pool.z, -20., 5.));
    field += force;
    // Au bord du tas, autant de poids qu'une bulle moyenne à son propre bord.
    float held = force / (1. + force / 5.), weight = 16. * held * held;
    total += weight;
    sizes += 20. * weight;
    pooled = weight;
    deep = min(force * .02, 1.);
    float place = u * ${SPOTS - 1}.;
    int k = min(int(place), ${SPOTS - 2});
    float part = smoothstep(0., 1., place - float(k));
    hearts += mix(poolHeart[k], poolHeart[k + 1], part) * weight;
    skins += mix(poolSkin[k], poolSkin[k + 1], part) * weight;
    if (sliced > 0.) { origin += vec2(u, (at.y - sheet.y) / sheet.w * .5 + .5) * weight; drawn += weight; }
  }
  for (int i = 0; i < logos; i++) {
    vec4 l = logo[i];
    vec2 p = (at - l.xy) / l.z, uv = p / ${ACROSS} + .5, held = clamp(uv, .01, .99);
    float away = (texture(outlines, vec3(held, l.w)).r * ${FAR} + length(uv - held) * ${ACROSS}) * l.z;
    if (away > 26.) continue;
    // Chaque bulle collée épaissit le contour autour de son point d'accroche ; ailleurs, le logo reste nu.
    float thick = -6., shares = 0.;
    vec3 warm = vec3(0.), cold = vec3(0.);
    for (int k = 0; k < coats; k++) {
      if (int(coatHeart[k].w) != i) continue;
      vec2 d = at - coat[k].xy;
      float turned = atan(d.y, d.x), s = coatSkin[k].w;
      float wide = coat[k].z * (1. + .16 * sin(turned * 2. + live.x * .9 + s) + .1 * sin(turned * 3. - live.x * .7 + s * 2.));
      float share = exp(-dot(d, d) / (2. * wide * wide));
      thick += (coat[k].w + 6.) * share;
      shares += share;
      warm += coatHeart[k].rgb * share;
      cold += coatSkin[k].rgb * share;
    }
    if (shares < .01) continue;
    float force = exp(min((min(thick, 13.) - away) / 2.4, 2.2));
    field += force;
    float grip = force / (1. + force / 5.), weight = 16. * grip * grip;
    total += weight;
    sizes += 20. * weight;
    hearts += warm / shares * weight;
    skins += cold / shares * weight;
  }
  float seep = 0., soaked = 0., beyond = 0., others = field;
  vec3 shot = vec3(0.), full = vec3(0.);
  if (slab.z > 0.) {
    vec2 p = at - slab.xy;
    float fit = clamp(min(slab.z, slab.w) / 86., .2, 1.);      // petite, ses bords fondent sur moins de place
    float far = length(p), s = fract(atan(p.y, p.x) / 6.2831853 + 1.) * ${RING}., f = fract(s);
    int i = int(s) % ${RING};
    vec2 a = ring[(i + ${RING - 1}) % ${RING}], b = ring[i], c = ring[(i + 1) % ${RING}], d = ring[(i + 2) % ${RING}];
    // Courbe qui passe par tous les points, sans angle ; puis sa pente, pour une vraie distance au bord.
    vec2 r = b + .5 * f * (c - a + f * (2. * a - 5. * b + 4. * c - d + f * (3. * (b - c) + d - a)));
    float slope = .5 * (c.x - a.x + f * (2. * (2. * a.x - 5. * b.x + 4. * c.x - d.x) + f * 3. * (3. * (b.x - c.x) + d.x - a.x))) * ${RING}. / 6.2831853 / r.x;
    float away = (far - r.x) / sqrt(1. + slope * slope);
    // L'image s'étire avec la matière : près du bord, elle suit les bosses ; au centre, elle ne bouge pas.
    float ratio = min(far / r.x, 1.), deepest = ratio * mix(r.x, r.y, smoothstep(.35, 1., ratio));
    // Hors de son contour, la matière qui l'a rejointe montre la suite de l'image, à la même échelle : rien ne s'étire.
    deepest += max(far - r.x, 0.);
    vec2 uv = (p / max(far, 1e-3) * deepest - shift) / slab.zw * .5 + .5;
    // Passé le bord de l'image, il n'y a plus rien à montrer : elle se fond dans la couleur de la bulle.
    vec2 spare = slab.zw * (1. - abs(uv * 2. - 1.));
    beyond = 1. - smoothstep(0., 30. * fit, min(spare.x, spare.y) + 6. * fit * sin(atan(p.y, p.x) * 5.));
    joined += pooled * (1. - smoothstep(6. * fit, 44. * fit, away));
    // Un bout parti laisse son trou, à l'endroit exact de l'image où il était.
    float whole = away, soft = 5. * fit;
    for (int i = 0; i < ${HOLES}; i++) {
      if (hole[i].z <= 0.) continue;
      float inside = hole[i].z - length((uv - hole[i].xy) * 2. * slab.zw), blend = max(soft - abs(away - inside), 0.) / soft;
      away = max(away, inside) + blend * blend * soft * .25;
    }
    seep = exp(clamp(-away / (6. * max(fit, .4)), -20., 5.));
    soaked = max(smoothstep(-2. * fit, 12. * fit, -away), smoothstep(.25, .75, seep / (seep + min(field, 1e4) + 1e-6))) * step(1e-3, seep);
    field += seep;
    shot = full = look(uv);
    float mine = joined / max(total, 1e-6);
    // Près du bord, et plus loin là où une bulle la touche, l'image fond dans la même matière qu'elles.
    float thaw = sliced * max(.75 * smoothstep(-13. * fit, fit, whole) * (1. - smoothstep(.1, .7, others * mine)), smoothstep(.15, .9, others * (1. - min(1., mine + torn / max(total, 1e-6)))) * smoothstep(-34. * fit, -4. * fit, whole));
    thaw = max(thaw, beyond * step(r.x, far));
    if (thaw > 0.) shot = mix(shot, melted(uv), thaw);
  }
  float inked = 0., settled = 0., crease = 0.;
  vec3 inkHeart = vec3(0.), inkSkin = vec3(0.);
  if (word.z > 0.) {
    vec2 p = (at - word.xy) / word.z;
    float u = (p.x - span.x) / span.y;
    if (u > 0. && u < 1.) {
      float mixed = 0.;
      vec2 range = texelFetch(beads, ivec2(int(u * ${COLUMNS}.), 1), 0).xy;
      for (int i = int(range.x); i < int(range.y); i++) {
        vec4 b = texelFetch(beads, ivec2(i, 0), 0);
        float away = length(p - b.xy);
        // Les couleurs voisines se fondent largement les unes dans les autres : aucune coupure d'un morceau à l'autre.
        float soft = exp(-away * away / (b.z * b.z * .55 + .05));
        if (soft > .002) {
          vec4 h = texelFetch(beads, ivec2(i, 2), 0);
          inkHeart += h.rgb * soft;
          settled += h.a * soft;
          inkSkin += texelFetch(beads, ivec2(i, 3), 0).rgb * soft;
          mixed += soft;
        }
        inked += b.w * 1.7 * exp(min((b.z - away) / ${MELT}, 7.)) * smoothstep(0., .25, b.z) * (1. - smoothstep(b.z + 2., b.z + 3.2, away));
      }
      field += inked;
      mixed = max(mixed, 1e-5);
      inkHeart /= mixed;
      inkSkin /= mixed;
      settled /= mixed;
    }
  }
  float skinned = ${MELT} * log(inked + 1e-5);      // distance au bord du mot, vers l'intérieur : lisse, sans pli
  // Bord lissé sur un pixel. Le logarithme évite l'explosion de la pente au centre des bulles.
  float edge = log(field + 1e-6);
  float alpha = clamp(edge / max(fwidth(edge), 1e-4) + .5, 0., 1.);
  float x = gl_FragCoord.x / size.x * 3.;
  int left = min(int(x), 2);
  vec3 body = mix(stops[left], stops[left + 1], x - float(left));
  // Une bulle qui touche une lettre s'y fond : leurs matières se mélangent, sans aucun trait entre les deux.
  float lettered = smoothstep(.1, .9, inked / max(field, 1e-6));
  hearts = mix(hearts / max(total, 1e-6), inkHeart, lettered);
  skins = mix(skins / max(total, 1e-6), inkSkin, lettered);
  sizes = mix(sizes / max(total, 1e-6), 20., lettered);
  body = mix(body, hearts, own);
  vec3 border = mix(rim.rgb, skins, rim.a > 0. ? own : 1.);
  float shaded = max(rim.a, own);
  float depth = max(edge, .95 * skinned);
  if (shaded > 0.) {
    // Le bord gagne plus ou moins loin selon l'endroit, et le grain brise le passage d'une couleur à l'autre.
    float noise = hash(floor(gl_FragCoord.xy * fine)) - .5;
    float drift = .4 * sin(at.x * .045 + live.x * .5) + .3 * sin(at.y * .06 - live.x * .37 + at.x * .02);
    float part = 1. - smoothstep(-.1, 1.75 + .9 * own + drift * (1. - lettered), depth + noise * 1.1);
    // Dans le mot, la couleur ne suit pas la forme des bulles : une aura circule d'une lettre à l'autre, sous un bord fin.
    if (lettered > 0. && settled > 0.) {
      vec2 q = (at - word.xy) / 21.;
      q += .7 * vec2(sin(q.y * 1.7 + live.x * .53), sin(q.x * 1.3 - live.x * .41));
      q += .45 * vec2(sin(q.y * 2.9 - live.x * .67), sin(q.x * 2.3 + live.x * .59));
      float aura = smoothstep(-.75, 1.05, sin(q.x * 1.5 + live.x * .37) * cos(q.y * 1.9 - live.x * .29) + noise * 1.5);
      crease = (1. - smoothstep(.1, 1.05, depth + noise * .6)) * lettered * settled;
      part = mix(part, max(aura * .85, .8 * crease), lettered * settled);
    }
    // Une goutte est trop petite pour avoir un bord : elle garde la couleur du cœur.
    part *= smoothstep(1.5, 5., sizes);
    // Des ombres lentes au fond du tas.
    if (deep > 0.) {
      vec2 q = at / pool.z;
      float fold = sin(q.x * .75 + live.x * .33 + 1.6 * sin(q.y * .55 - live.x * .27) + 1.1 * sin(q.x * .31 - live.x * .21));
      part = max(part, deep * .55 * smoothstep(-.2, 1., fold + noise * .7));
    }
    body = mix(body, border, part * shaded) * (1. + noise * .16 * shaded);
  }
  // À peine plus clair que les bulles, pour se lire sans briller.
  body = mix(body, min(body * 1.12 + .025, 1.), lettered * settled);
  body *= 1. - .3 * crease;
  if (heat.x > 0.) {
    vec2 slope = vec2(dFdx(depth), -dFdy(depth)) * scale;
    vec2 tilt = -slope / (length(slope) + .5 / max(sizes, 1.)) * exp(-max(depth, 0.) * .5);
    // Aucun bord coupé : la cire s'amincit et se fond dans le fond.
    alpha = mix(smoothstep(-.12, .62, edge), alpha, lettered);
    body = thermal(free / max(loose, 1e-6), at, loose / max(total, 1e-6) * (1. - lettered), hearts.r, max(depth, 0.), tilt, alpha);
    body *= 1. + (hash(floor(gl_FragCoord.xy * fine) + 3.) - .5) * .13;
  }
  // Le slime n'a pas de contour net : il se dissout en brume granuleuse.
  if (inked > 0. && settled > 0.) {
    float speck = hash(floor(gl_FragCoord.xy * fine) + 7.) - .5;
    float fog = smoothstep(-1.15, .5, max(skinned, edge * 1.2) + speck * .9);
    alpha = mix(alpha, fog * fog, settled * smoothstep(0., .35, lettered));
  }
  float bits = torn / max(total, 1e-6) * (1. - lettered);
  float regained = slab.z > 0. ? joined / max(total, 1e-6) * (1. - lettered) * (1. - beyond) : 0.;
  if (slab.z > 0. || sliced > 0. || torn > 0.) {
    // L'image, dans la boule comme dans les bulles : le même bord et le même grain, une seule matière.
    float speck = hash(floor(gl_FragCoord.xy * fine)) - .5;
    float skinny = 1. - smoothstep(-.1, 2.6, edge + speck * 1.1);
    float brim = .34 * skinny * step(1e-4, shaded), grainy = 1. + speck * .3 * shaded;
    shot = mix(shot, mix(border, shot * .6, sliced), brim) * grainy;
    // Les lettres et les logos gardent leurs propres teintes, prises elles aussi sur l'image.
    float taken = sliced * drawn / max(total, 1e-6) * (1. - lettered);
    if (taken > 0. && soaked < 1. && alpha > 0.) {
      vec3 slice = melted(origin / drawn);
      body = mix(body, mix(slice, slice * .6, brim) * grainy, taken);
    }
    // Là où sont le titre et les boutons, l'image se retient ; au-dessus, elle garde tout son éclat.
    if (bits > 0.) {
      vec3 scrap = scraps / torn;
      body = mix(body, mix(scrap, scrap * .6, brim) * grainy, bits);
    }
    if (regained > 0.) body = mix(body, mix(full, full * .6, brim) * grainy, regained);
    bits = max(bits, regained);
    if (dim > 0.) {
      float low = .52 * dim * smoothstep(-.02, .16, (at.y - sheet.y) / size.y * scale);
      shot = mix(shot, ground, low);
      body = mix(body, ground, low * bits);
    }
    body = mix(body, shot, soaked);
  }
  alpha *= mix(veil, 1., max(soaked, bits));
  color = vec4(min(body, 1.) * alpha, alpha);
}`;

export class Blobs {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: false, depth: false });
    // La carte graphique peut lâcher la page : veille, mise à jour du pilote.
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
      if (!gl.isContextLost()) console.error('Lave :', gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    this.uniforms = Object.fromEntries(['size', 'scale', 'fine', 'count', 'place', 'low', 'high', 'stops', 'rim', 'live', 'heart', 'skin', 'own', 'pool', 'top', 'poolHeart', 'poolSkin', 'word', 'span', 'outlines', 'logos', 'logo', 'coats', 'coat', 'coatHeart', 'coatSkin', 'photo', 'before', 'fresh', 'slab', 'shift', 'ring', 'sliced', 'cut', 'join', 'hole', 'real', 'sheet', 'dim', 'ground', 'lights', 'veil', 'ramp', 'heat', 'warm', 'chart']
      .map(name => [name, gl.getUniformLocation(program, name)]));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const side of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${side}_FILTER`], gl.NEAREST);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, BEADS, 4);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
    for (const side of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl[`TEXTURE_${side}_FILTER`], gl.LINEAR);
    for (const way of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl[`TEXTURE_WRAP_${way}`], gl.CLAMP_TO_EDGE);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R8, WIDE, WIDE, OUTLINES);
    this.photos = [2, 3].map(unit => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      for (const way of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_WRAP_${way}`], gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      return { unit, picture: null };
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(this.uniforms.outlines, 1);
    this.layers = new Map();   // contour → sa place dans la carte graphique, le plus ancien d'abord
  }

  // Place d'un contour ; le plus ancien laisse la sienne.
  layer(outline) {
    const { gl, layers } = this;
    let at = layers.get(outline);
    if (at === undefined) {
      at = layers.size;
      if (at >= OUTLINES) { const [oldest, place] = layers.entries().next().value; layers.delete(oldest); at = place; }
      gl.activeTexture(gl.TEXTURE1);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, at, WIDE, WIDE, 1, gl.RED, gl.UNSIGNED_BYTE, outline);
      gl.activeTexture(gl.TEXTURE0);
    } else layers.delete(outline);
    layers.set(outline, at);
    return at;
  }

  // Donne l'image de la miniature à la carte graphique. La précédente reste, le temps du fondu.
  develop(picture) {
    const { gl } = this;
    if (this.photos[0].picture === picture) return;
    if (this.photos[0].picture) this.photos.reverse();
    const [photo] = this.photos;
    photo.picture = picture;
    gl.activeTexture(gl.TEXTURE0 + photo.unit);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
  }

  // `shapes` : [x, y, rayon, étirement, …8 bosses] par bulle. `stops` : quatre couleurs [r, g, b].
  // `width` et `height` : partie visible, au centre ; le reste n'est pas peint.
  // `rim` : couleur du bord en dégradé granuleux, ou rien. `time` : secondes.
  // `own` : force des couleurs propres à chaque bulle, ajoutées à la fin de sa forme : cœur puis bord.
  // `pool` : tas de lave au sol de la partie visible, voir pool.js.
  // `word` : { data, left, wide, x, y, size }, voir goo.js.
  // `logos` : { x, y, size, outline }. `coats` : { x, y, wide, thick, logo, phase, heart, skin }, les bulles collées dessus.
  // `slab` : { x, y, width, height, ring, holes, veil }, l'image devenue une boule. Largeur et hauteur : la moitié.
  // `matter` : { picture, fresh, sliced, sheet, lights }, cette image. `sliced` : part des bulles qui en sont faites ; leur
  // morceau suit alors leurs couleurs dans `shapes`.
  // `heat` : { kind, cell, glow }, un coloris de heat.js, la taille d'une tache en px et ce que les basses y ajoutent.
  draw(shapes, stops, scale, width, height, rim, time, own = 0, pool = null, word = null, logos = [], coats = [], slab = null, matter = null, heat = null) {
    if (!this.uniforms) return;
    const { gl, uniforms, canvas } = this, shown = shapes.slice(0, MAX);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.size, canvas.width, canvas.height);
    gl.uniform1f(uniforms.scale, scale);
    gl.uniform1f(uniforms.fine, this.fine ?? 1.5 / scale);
    gl.uniform1i(uniforms.count, shown.length);
    gl.uniform3fv(uniforms.stops, stops.flat().map(n => n / 255));
    gl.uniform4f(uniforms.rim, ...(rim ?? [0, 0, 0]).map(n => n / 255), rim ? 1 : 0);
    gl.uniform2f(uniforms.live, time, Math.floor(time * 24) % 97 * .37);
    gl.uniform1f(uniforms.own, own);
    if (shown.length) {
      gl.uniform4fv(uniforms.place, shown.flatMap(shape => shape.slice(0, 4)));
      gl.uniform4fv(uniforms.low, shown.flatMap(shape => shape.slice(4, 8)));
      gl.uniform4fv(uniforms.high, shown.flatMap(shape => shape.slice(8, 12)));
      if (own) {
        gl.uniform3fv(uniforms.heart, shown.flatMap(shape => shape.slice(12, 15).map(n => n / 255)));
        gl.uniform3fv(uniforms.skin, shown.flatMap(shape => shape.slice(15, 18).map(n => n / 255)));
      }
    }
    if (pool?.amount) {
      const left = (canvas.width / scale - width) / 2, ground = (canvas.height / scale + height) / 2;
      gl.uniform3f(uniforms.pool, left, width, height * EDGE);
      gl.uniform1fv(uniforms.top, Array.from({ length: POINTS }, (_, i) => ground - height * pool.height(i / (POINTS - 1))));
      if (own) for (const [name, part] of [['poolHeart', 'heart'], ['poolSkin', 'skin']]) {
        gl.uniform3fv(uniforms[name], pool.spots.flatMap(spot => (spot[part] ?? [0, 0, 0]).map(n => n / 255)));
      }
    } else gl.uniform3f(uniforms.pool, 0, 1, 0);
    if (word) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BEADS, 4, gl.RGBA, gl.FLOAT, word.data);
      gl.uniform3f(uniforms.word, word.x, word.y, word.size);
      gl.uniform2f(uniforms.span, word.left, word.wide);
    } else gl.uniform3f(uniforms.word, 0, 0, 0);
    const stuck = logos.slice(0, LOGOS), layers = stuck.map(one => this.layer(one.outline));
    gl.uniform1i(uniforms.logos, stuck.length);
    if (stuck.length) {
      const paint = color => (color ?? [0, 0, 0]).map(n => n / 255), worn = coats.slice(0, COATS);
      gl.uniform4fv(uniforms.logo, stuck.flatMap((one, i) => [one.x, one.y, one.size, layers[i]]));
      gl.uniform1i(uniforms.coats, worn.length);
      gl.uniform4fv(uniforms.coat, worn.flatMap(one => [one.x, one.y, one.wide, one.thick]));
      gl.uniform4fv(uniforms.coatHeart, worn.flatMap(one => [...paint(one.heart), one.logo]));
      gl.uniform4fv(uniforms.coatSkin, worn.flatMap(one => [...paint(one.skin), one.phase]));
    }
    if (heat) {
      const { kind } = heat;
      gl.uniform3fv(uniforms.ramp, kind.ramp.flat().map(n => n / 255));
      gl.uniform4f(uniforms.heat, heat.cell * kind.cell, kind.rough, kind.warp, heat.glow);
      gl.uniform3f(uniforms.warm, kind.base, kind.core, kind.spread);
      gl.uniform3f(uniforms.chart, kind.bands, kind.lines, kind.turns);
    } else gl.uniform4f(uniforms.heat, 0, 0, 0, 0);
    gl.uniform1f(uniforms.veil, slab?.veil ?? 1);
    gl.uniform1f(uniforms.sliced, matter?.sliced ?? 0);
    gl.uniform2f(uniforms.real, ...(matter?.real ?? [0, 0]));
    if (matter) {
      this.develop(matter.picture);
      const [photo, old] = this.photos;
      gl.uniform1i(uniforms.photo, photo.unit);
      gl.uniform1i(uniforms.before, (old.picture ? old : photo).unit);
      gl.uniform1f(uniforms.fresh, matter.fresh);
      gl.uniform4f(uniforms.sheet, canvas.width / scale / 2, canvas.height / scale / 2, ...matter.sheet);
      gl.uniform1f(uniforms.dim, matter.dim ?? 0);
      gl.uniform3f(uniforms.ground, ...(matter.ground ?? [0, 0, 0]));
      gl.uniform2f(uniforms.lights, ...matter.lights);
      if (shown.length) gl.uniform4fv(uniforms.cut, shown.flatMap(shape => shape[18]?.slice(0, 4) ?? [.5, .5, 0, 0]));
      if (shown.length) gl.uniform1fv(uniforms.join, shown.map(shape => shape[18]?.[4] ?? 0));
    } else {
      gl.uniform1i(uniforms.photo, 2);      // jamais la même unité qu'une texture d'un autre genre
      gl.uniform1i(uniforms.before, 3);
    }
    gl.uniform4f(uniforms.slab, ...(slab ? [slab.x, slab.y, slab.width, slab.height] : [0, 0, 0, 0]));
    if (slab) {
      gl.uniform2f(uniforms.shift, ...(slab.shift ?? [0, 0]));
      gl.uniform2fv(uniforms.ring, slab.ring);
      gl.uniform3fv(uniforms.hole, Array.from({ length: HOLES }, (_, i) => slab.holes?.[i] ?? [0, 0, 0]).flat());
    }
    const [wider, taller] = this.over ?? [0, 0];      // ce dont l'île déborde, en ferrofluide
    const w = Math.min(canvas.width, Math.ceil((width + wider) * scale) + 2), h = Math.min(canvas.height, Math.ceil((height + taller) * scale) + 2);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.floor((canvas.width - w) / 2), Math.floor((canvas.height - h) / 2), w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
