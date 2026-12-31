import { HEATS } from './heat.js';

// Valeurs par défaut, validées sur le prototype. `options.js` y applique les choix de l'utilisateur.
export const settings = {
  language: 'auto',     // celle de Windows ; sinon 'fr', 'en', 'it' ou 'es' (i18n.js)
  // La matière de tout : 'dark' (noir), 'light' (blanc), 'smoke' (verre noir), 'milk' (verre blanc), 'clear' (verre transparent)
  // ou 'galaxy' (verre gris, plein d'une fumée qui dérive).
  theme: 'dark',
  // Celle d'un élément à part ; 'same' : le thème. `rest` : l'île ou l'encoche au repos. `levels` et `menus` (sortie, micro,
  // mélangeur) ont aussi 'soft', translucides : c'est ce que leur donne un thème noir ou blanc. La barre a `apps.bar`.
  look: { rest: 'same', open: 'same', levels: 'same', menus: 'same' },
  shape: 'island',       // ou 'notch' : encoche collée au bord de l'écran
  // Au repos. La taille ne sert que si model = 'custom' : pixels, et arrondi en % de la hauteur.
  island: { model: 'iphone', width: 126, height: 36, radius: 50, lava: true },
  notch: { model: 'pro16', width: 326, height: 41, radius: 30, lava: false },
  reserve: false,        // les fenêtres agrandies s'arrêtent sous l'île
  taskbar: { hide: false },   // la barre des tâches de Windows glisse hors de l'écran, voir taskbar.rs
  backdrop: { enabled: true, blur: 7, veil: 25, grain: 1 },   // fond d'écran flouté à cette place, quand une application est agrandie
  cover: false,          // la couleur de base suit la pochette du son en cours ; sinon, ou en silence, les deux lignes suivantes
  rainbow: false,        // `true` : en arc-en-ciel, ou le nom d'un coloris thermique (heat.js) ; `color` ne sert plus alors
  drift: { on: true, seconds: 10 },   // l'arc-en-ciel coule, où qu'il soit ; durée d'un tour complet
  thermal: { cover: false },          // les coloris thermiques prennent les couleurs de la pochette, réinterprétées : heatsOf, dans tints.js
  color: '#2bff72',      // couleur de base ; halo et lave la suivent si `match`, ou tant qu'ils n'ont pas la leur
  bounce: 0.38,          // 0 = aucun rebond
  duration: 0.45,        // secondes
  orbit: { enabled: true, rest: 'never', open: true, match: true, rainbow: false, color: null, cover: true, alive: 'patch', effect: 'spin', force: 1, soft: true, spread: 1, grain: .2, tempo: true, seconds: 2.4, breath: 5, tail: 50 },
  lava: { motion: 'rise', // ou 'lamp' : elle redescend, comme dans une vraie lampe à lave
    cover: false, texture: 'smooth', match: true, rainbow: false, color: null, speed: 1.32, stretch: 0, jelly: 1.7, fusion: 'swallow', swallow: 2.2, shape: 1, count: 6 },
  menu: { order: 'home,tune,inbox,levels,clockwork,launcher,sound,tray' },   // les onglets de l'île ouverte (menu.js) ; le premier s'ouvre au clic
  reminder: { interval: 45, paused: false },   // appliqués par Rust
  // Ce qu'écoutent les effets : 'sound' (le PC), 'both' (et le micro) ou 'mic' (lui seul). `rest` : le micro reste ouvert sans musique,
  // pour la lave, le ferrofluide et le slime au repos. `force` : sensibilité à la voix.
  mic: { source: 'sound', rest: true, force: 1 },
  music: { enabled: true, title: false, sharp: true },   // sharp : pochettes YouTube et SoundCloud en grand, voir sharp.rs
  // Taches floues aux couleurs de la pochette. `enabled` : derrière le lecteur ouvert ; dans la pilule, c'est un visualiseur.
  // `light` : 'shadows' (ombres qui glissent) ou 'thunder' (en plus, des éclairs au tempo, de force `flash`),
  // ou 'name' (en plus des éclairs, ils écrivent le nom le plus court du morceau, toutes les `every` secondes environ).
  ambience: { enabled: true, texture: 'smooth', light: 'shadows', flash: 1, every: 12, tempo: true, dance: 1, strength: 1, grain: 1 },
  // Le lecteur en plein écran (stage.js). `scene` : son fond, 'same' (le style du lecteur), 'bubbles' ou 'ambience'. `blur` : de 0, net, à 1.
  // `cover` : 'square' (carrée, immobile), 'slime' (en boule au milieu) ou 'roam' (la boule se balade, poussée par les basses).
  // `glass` : derrière les bulles, 'plain' (rien), 'clear' (le bureau), 'smoke' (le bureau, assombri) ou 'same' (comme le thème).
  // `frost` : flou granuleux de ce bureau, de 0 à 1. `pane` : la vitre bombée sur tout l'écran, 'same' (comme dans l'île), 'on' ou 'off'.
  // `scene` peut aussi être 'goo', le slime collé sur l'écran (sticky.js) : ses réglages sont dans `visual`.
  // Le mini lecteur, ouvert d'un clic sur la pochette (la vue 'full'). `scene` : son fond, 'same' (le style du lecteur), 'ambience', 'bubbles', 'goo'
  // ou 'off'. `look` : sa matière, 'same' (l'île ouverte) ou une autre. `pane` : la vitre sur son slime, 'same', 'on' ou 'off'.
  // `cover` : 'auto', 'fill' (elle le remplit), 'tile' (posée, carrée), 'ball' (en boule, avec les bulles) ou 'roam' (la boule, poussée par les basses).
  // `size` : la part de sa plus grande taille ; `round` : ses coins, en % de son côté. `stay` : il attend la croix.
  mini: { scene: 'same', look: 'same', pane: 'same', cover: 'auto', size: 1, round: 7, halo: true, artist: true, time: true, buttons: true, stay: true },
  stage: { scene: 'same', blur: .5, cover: 'square', glass: 'same', pane: 'same', frost: .35 },
  // Dans la pilule pendant la musique : 'wave' (onde), 'bubbles' (lave sur les basses), 'ambience', 'goo' (le slime de sticky.js), 'neuron' (la poussière de dust.js) ou 'off'.
  // `dust` : la couleur des neurones, 'glow' (fluorescent), 'cover' ou 'base' ; `force` et `hush` comptent aussi pour eux.
  // Le slime, partout où il est, thème compris : sa couleur `goo` ('green', 'cover' ou 'base'), ses coulures `sag`, `fluid` : de pâteux, 0, à liquide, 1 (le mou seulement), ce que lui font les
  // basses, `kick`, de 0 à 2. `under` : la matière derrière le thème slime. `pane` : une vitre posée sur le slime, sous la pochette ; `sheet` : la même sur les bulles. `finish` : 'goo' (mou) ou 'gloss' (brillant), hors du thème.
  // `spell` : le nom du morceau en remonte, lettre par lettre, toutes les `again` secondes environ ; `inks`, leurs couleurs : 'cover', 'candy' ou 'base' (letters.js).
  visual: { mode: 'wave', motion: 'rise', // ou 'lamp', ou 'splash' : un tas au sol qui lance des gouttes à chaque basse
    pool: 45,            // hauteur de ce tas, en % de celle de l'île
    word: true, font: 'hand', every: 20,     // les bulles écrivent parfois le nom du morceau : secondes entre deux fois, en moyenne
    video: 'image',      // coloris des bulles autour de la cover, dans le mini lecteur et en plein écran ; 'same' : le même qu'ailleurs
    whole: true, rare: 25,   // coloris 'image' : la cover entière passe parfois en grosse bulle, secondes entre deux en moyenne
    open: true, cover: true, texture: 'grain', bars: 'smooth', match: true, rainbow: false, color: null, force: 1, tempo: true, hush: true, title: true, wave: true, goo: 'green', dust: 'glow', spell: true, inks: 'cover', again: 16, pane: true, sheet: false, fluid: .7, sag: 1, kick: 1, under: 'smoke', finish: 'goo',
    glass: 'clear' },    // onde sur l'ambiance : 'clear' (ton sur ton) ou 'glossy' (verre brillant teinté, thème à venir)
  // `style` : 'grain' (verre granuleux) ou 'flat' (givrées, comme les menus Sortie et Micro).
  levels: { show: true, seconds: 1.6, sync: true, style: 'grain', base: false, cover: false, texture: 'smooth', match: true, rainbow: false, color: null },   // barre de volume ; `sync` : une seule luminosité pour tous les écrans
  // Barres du mélangeur : 'pill' (pleines), 'flat' (givrées, comme les menus à côté) ou 'line' (fines, avec une pastille). La couleur est celle des fines.
  mixer: { style: 'pill', glow: true, cover: true, texture: 'smooth', match: true, rainbow: false, color: null },
  // `style` : 'mac' (tuiles sur un socle, comme le Dock), 'free' (logos sans tuile) ou 'named' (le nom dessous). `goo` : des bulles
  // collent aux logos, voir cling.js. `order` : 'stack' (la dernière utilisée à gauche) ou 'queue' (à droite, la plus ancienne
  // sort à gauche). `quit` : la croix au survol. `files` : la recherche trouve aussi les fichiers. Le reste est celui du Dock : nombre, px, loupe (1 : aucune), points et saut au lancement.
  apps: { style: 'mac', order: 'stack', quit: true, goo: true, files: true, count: 7, size: 46, zoom: 1.6, dots: true, hop: true,
    // `icons` : 'tile' (dans un carré) ou 'free' (la forme du logo). `bar` : 'dark' ou 'light' (du verre, voir glass.js), 'frost' (givrée)
    // ou 'none', ou 'milk', 'galaxy', 'black', 'white', 'same' (le thème). Le verre, partout où il y en a : arc-en-ciel, déformation, flou en px, part de sa couleur. `round` : arrondi de la barre, de 0 à 1.
    icons: 'tile', bar: 'dark', rainbow: 1, lens: 1, blur: 1, tint: .3, round: .6 },
  // La barre seule, à l'appui long sur l'île. `pins` : les applications qu'on y a mises, une par ligne ; null : celles de départ
  // (l'explorateur et le navigateur). `limit` : combien au plus, 0 tant que l'écran a de la place. `mood` : les bulles ou l'ambiance derrière.
  dock: { hold: true, mood: true, limit: 0, pins: null },
  // Les icônes cachées de la barre des tâches (tray.js). `icons` : 'same' (comme les applications) ou 'real' (l'image de Windows).
  tray: { show: true, icons: 'same', columns: 6 },
  share: { show: true },   // l'onglet Fichiers : dépôt et envoi avec LocalSend (share.js)
  clips: { show: true, open: true },   // les dernières copies, sous l'accueil (clips.js) ; `open` : dépliées
  timer: { minutes: 25, sound: true, duck: true, color: '#ff9f0a' },   // raccourci de l'onglet minuteur ; carillon à la fin
  ignoredAfter: 10,      // secondes avant de réduire un rappel ignoré
  pausedAfter: 10,       // musique en pause : secondes avant le retour de la lave
  peek: 4,               // secondes d'ouverture après un clic hors rappel
};

const LEAST = 384;         // la plus petite largeur où tiennent les huit onglets
const sizes = {          // largeur, hauteur, rayon, diamètre du rond d'eau ou côté de la pochette
  water: [280, 76, 38, 48],
  update: [310, 76, 38, 48],
  music: [LEAST, 186, 38, 48],
  full: [344, 344, 38, 48],   // le lecteur : la pochette prend toute l'île
  home: [LEAST, 186, 38, 64],
  levels: [LEAST, 186, 38, 48],
  sound: [480, 186, 38, 48],
  apps: [400, 186, 38, 48],
  timer: [440, 186, 38, 48],
  tray: [LEAST, 186, 38, 48],
  drops: [440, 186, 38, 48],
  volume: [300, 46, 23, 24],
};
const COMPACT = { idle: 0, waiting: 0, timing: 150, playing: 230 };   // largeur minimale
const COMPACT_DROP = 24;

// Une vue grandit pour montrer un menu déroulé, dans la limite de la fenêtre.
export const HOME = 186;   // hauteur de l'accueil, sans rien dessous
const GROWN = [HOME, 344];
export const grow = (name, height, width) => {
  sizes[name][1] = Math.min(GROWN[1], Math.max(GROWN[0], height));
  if (width) sizes[name][0] = Math.max(LEAST, width);
};

// Le Dock de l'onglet Apps. Ni l'île ni le socle ne bougent sous la souris : seules les icônes grossissent, par-dessus le bord
// du socle. Il a d'avance la largeur qu'elles prennent alors, et l'île la hauteur.
export const DOCK_PAD = 8;   // px entre les icônes et le bord du socle
export const SWELL = 1.44;   // ce que la loupe ajoute au plus à la rangée, en parts du grossissement d'une icône
export function dock() {
  const { count, zoom } = settings.apps, step = 1.16;
  const size = Math.min(settings.apps.size, (600 - 32 - 2 * DOCK_PAD) / (count * step + SWELL * (zoom - 1)));   // toujours dans la fenêtre
  return { size, step: size * step, zoom, width: Math.max(400, Math.ceil(size * (count * step + SWELL * (zoom - 1)) + 2 * DOCK_PAD + 32)),
    height: Math.max(186, Math.round(size * zoom + 130)) };
}
// La barre seule : l'île devient la barre, à la même place, et la recherche s'en détache. C'est leur cadre, invisible.
// Contre le haut de l'écran, une icône ne peut monter que de RISE px : le reste de la loupe descend.
export const RISE = 14;
// Elle s'allonge tant que l'écran a de la place. Au-delà de NARROW, la fenêtre doit s'élargir : `needsRoom` le dit à Rust.
const NARROW = 600, BAR_PAD = 24, STEP = 1.16;
const wide = count => settings.apps.size * (count * STEP + SWELL * (settings.apps.zoom - 1)) + 2 * BAR_PAD;
export const needsRoom = count => wide(count) > NARROW;
export const mostPins = () => {
  const fit = Math.max(1, Math.floor((screen.width - 40 - wide(0)) / (settings.apps.size * STEP)));
  return settings.dock.limit ? Math.min(settings.dock.limit, fit) : fit;
};
let alone = false, held = 2;
export const isAlone = () => alone;
export function setAlone(on, count = held) { alone = on; held = count; }
export const appStyle = () => (alone ? 'mac' : settings.apps.style);
export function bar() {
  const { size, zoom } = settings.apps, step = STEP, room = SWELL * (zoom - 1);
  const drop = settings.shape === 'notch' ? 10 : 0;   // elle se décolle du bord de l'écran
  const grown = size * (zoom - 1), gap = Math.max(0, Math.round(grown - Math.min(RISE, grown / 2) - 20));
  return { size, step: size * step, zoom, width: Math.max(300, Math.ceil(size * (held * step + room) + 2 * BAR_PAD)), height: Math.round(size + 71 + gap + drop), gap, drop, tall: size + DOCK_PAD + 13 };
}
// La recherche : la hauteur de sa liste, 0 sans elle. Dans la barre seule, ce sont les fichiers, sous le champ.
export const LIST = 400;     // px, largeur de cette liste-là
let seek = 0;
export const setSeek = height => { seek = height; };
function dockSize() {
  if (seek && !alone) return [Math.max(480, settings.apps.style === 'mac' ? dock().width : 0), seek, 38, 48];
  if (alone) return [Math.max(bar().width, seek && LIST + 20), bar().height + seek, 38, 48];
  const { width, height } = settings.apps.style === 'mac' ? dock() : { width: 440, height: 206 };
  return [width, height, 38, 48];
}
export const dockHeight = () => dockSize()[1];

export const TOP = 12;   // distance entre le haut de l'écran et l'île
export const EAR = 8;    // encoche : arrondis inversés contre le bord de l'écran
const NOTCH_OPEN_RADIUS = 30;
const MODELS = {
  iphone: () => [126, 36, 50],
  // Proportions de l'écran d'un MacBook.
  pro16: (width, height) => [width * .127, height * .0286, 30],
  pro14: (width, height) => [width * .12, height * .029, 30],
};

// Taille au repos de la forme choisie : [largeur, hauteur, rayon].
// Bornée pour garder la place du contenu et tenir dans la fenêtre (WINDOW dans main.rs).
export function restSize(screenWidth = screen.width, screenHeight = screen.height) {
  const own = settings[settings.shape];
  const [width, height, radius] = MODELS[own.model]?.(screenWidth, screenHeight) ?? [own.width, own.height, own.radius];
  const w = Math.min(540, Math.max(126, 2 * Math.round(width / 2)));   // paire : centrée au pixel près
  const h = Math.min(60, Math.max(28, Math.round(height)));
  return [w, h, h * radius / 100];
}

// Taille visée par le ressort ; la dernière valeur va de 0 (île) à 1 (encoche).
export function sizeOf(name) {
  const [w, h, r] = restSize(), notch = settings.shape === 'notch' ? 1 : 0;
  if (name in COMPACT) return [Math.max(w, COMPACT[name]), h, r, COMPACT_DROP, notch];
  const [width, tall, radius, drop] = name === 'apps' && (appStyle() !== 'named' || seek) ? dockSize() : sizes[name];
  const { artist, time, buttons } = settings.mini, height = tall - (name === 'full' ? 19 * !artist + 25 * !time + 44 * !buttons : 0);   // comme dans style.css
  // Ouverte, elle reste toujours plus large qu'au repos.
  return [Math.max(width, w + 24), height, notch ? NOTCH_OPEN_RADIUS : radius, drop, notch];
}

// Hauteur d'écran prise par l'île au repos, marge comprise.
export const reservedHeight = () => {
  if (!settings.reserve) return 0;
  return restSize()[1] + (settings.shape === 'notch' ? 0 : 2 * TOP);
};

export const hasLava = () => settings[settings.shape].lava;

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// La couleur de base en un seul ton : celle du son en cours (main.js la donne) si elle le suit ;
// en dégradé, une seule de ses couleurs, pour ce qui ne peut pas être en dégradé.
// `heats` : les coloris thermiques repeints d'après la pochette, { nom: { ramp, tone } }, ou rien.
export const live = { color: null, heats: null };
export const vivid = () => !live.color && settings.rainbow;
export const base = () => live.color ?? (settings.rainbow ? (live.heats ?? HEATS)[settings.rainbow]?.tone ?? '#3186ff' : settings.color);
// Cet élément suit-il la pochette, de lui-même ou par la couleur de base ?
export const covers = part => part.cover || (part.match && settings.cover);
export const colorOf = part => (part.match || !part.color ? base() : part.color);

export const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// Fond de l'île, celui de style.css.
// Une pochette blanche éclaircit l'île le temps de son ambiance, même en thème sombre.
let pale = false;
const BARS = { dark: 'smoke', light: 'clear', milk: 'milk', galaxy: 'galaxy', black: 'dark', white: 'light' };
export const isGlass = look => ['smoke', 'milk', 'clear', 'galaxy'].includes(look);
// La matière d'un élément : 'rest', 'open', 'levels', 'menus' ou 'bar'. La barre peut n'en avoir aucune.
// Un slime est posé sur une autre matière, `visual.under` : c'est elle que tout le reste voit.
export const isSlime = look => ['goo', 'gloss'].includes(look);
const under = look => (isSlime(look) ? settings.visual.under : look);
export const themeLook = () => under(settings.theme);
// La barre « comme le thème ». Un slime sur du noir ou du blanc la laisserait plate : elle reste en verre, transparent devant lui.
export const barTheme = () => (isSlime(settings.theme) && settings.visual.pane && !isGlass(themeLook()) ? (settings.dock.mood && slimeOf('open') ? 'clear' : 'smoke') : themeLook());
export function lookOf(part) {
  if (part === 'mini') return settings.mini.look === 'same' ? lookOf('open') : settings.mini.look;
  const own = part === 'bar' ? settings.apps.bar : settings.look[part];
  if (part === 'bar') return own === 'same' ? barTheme() : BARS[own];
  if (own !== 'same') return under(own);
  return ['levels', 'menus'].includes(part) && !isGlass(themeLook()) ? 'soft' : themeLook();
}
// Le slime de 'rest' ou 'open', 'goo' ou 'gloss' ; rien s'il n'y en a pas.
export function slimeOf(part) {
  if (part === 'mini') return ['same', 'goo'].includes(settings.mini.scene) ? slimeOf('open') : null;
  const own = settings.look[part] === 'same' ? settings.theme : settings.look[part];
  return isSlime(own) ? own : null;
}
// Le fond du mini lecteur, une fois « comme le lecteur » résolu : un mode de `visual`.
export function miniScene() {
  const { mini, visual, ambience } = settings;
  if (mini.scene !== 'same') return mini.scene;
  if (slimeOf('open')) return 'goo';
  return (visual.mode === 'bubbles' && !visual.open) || (visual.mode === 'ambience' && !ambience.enabled) ? 'off' : visual.mode;
}
// Et sa cover : 'fill', 'tile', 'ball' ou 'roam'. Une vidéo ne le remplit jamais tout à fait, voir cover.js.
export function miniCover() {
  const scene = miniScene(), { cover, look } = settings.mini, balls = scene === 'bubbles';
  if (scene === 'goo') return 'tile';
  if (cover === 'auto' && scene === 'neuron') return 'tile';     // sinon elle les cacherait
  if (cover === 'auto') return balls ? (settings.visual.sheet && look === 'same' ? 'tile' : 'roam') : 'fill';
  return ['ball', 'roam'].includes(cover) && !balls ? 'fill' : cover;
}
// Ce que l'île montre : 'rest', 'open' ou 'mini'. Rien dans la fenêtre de réglages, qui suit le thème.
let surface = null;
export function setSurface(part) { surface = part; showTheme(); }
// Avec les bulles sous verre, une île noire ou blanche devient une vitre le temps du morceau.
let sheeted = false;
export function setSheeted(on) {
  if (on === sheeted) return;
  sheeted = on;
  showTheme();
}
export function surfaceLook() {
  const look = surface ? lookOf(surface) : themeLook();
  return sheeted && !isGlass(look) ? (look === 'light' ? 'milk' : 'clear') : look;
}
export const surfaceSlime = () => slimeOf(surface ?? 'open');
export const isLight = () => pale || ['light', 'milk'].includes(surfaceLook());
export const showTheme = () => Object.assign(document.documentElement.dataset, { theme: isLight() ? 'light' : 'dark', look: surfaceLook() });
export function setPale(on) {
  if (on === pale) return;
  pale = on;
  showTheme();
}
export const paper = () => (isLight() ? [245, 245, 247] : [0, 0, 0]);

export const css = parts => `rgb(${parts.map(Math.round)})`;
export const mix = (color, target, part) => css(color.map(n => n + (target - n) * part));

export const smooth = (from, to, n) => {
  const t = Math.min(1, Math.max(0, (n - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
