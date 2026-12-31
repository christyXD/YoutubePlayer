import { settings, rgb, mix, css, showTheme, base, vivid, isGlass, lookOf, slimeOf, themeLook, barTheme, miniScene, miniCover } from './settings.js';
import { pourSpreads, colorsNow } from './rainbow.js';
import { HEATS } from './heat.js';
import { t } from './i18n.js';

// Tout ce qui est réglable. Pour ajouter une option : une valeur par défaut dans `settings.js`,
// une ligne ici avec le même chemin. La fenêtre, l'enregistrement et la mise à jour suivent.
//   range  : min, max, step, unit        select : choices [[valeur, texte], …]
//   toggle : rien de plus                color  : rien de plus
//   pins   : des applications, une par ligne, choisies dans l'île
//   order  : names { nom: texte }, un ordre enregistré en texte, choisi dans l'île
// Sans `key`, mais avec `keys`, `value` et `write` : un choix enregistré dans plusieurs réglages `hidden`.
// `subtitle` : un sous-titre, pour regrouper les options qui suivent.
// `when` : l'option n'est montrée que si cette condition est vraie.
// `tiles` : un choix en images, `art/<tiles>-<valeur>.webp`, de vrais rendus de l'île.
const halo = () => settings.orbit.enabled;
const animated = () => halo() && settings.orbit.effect !== 'still';
const slime = () => halo() && settings.orbit.effect === 'slime';
const glow = () => halo() && !slime();
const frosted = () => settings.reserve && settings.backdrop.enabled;
const music = () => settings.music.enabled;
const mood = () => music() && settings.visual.mode === 'ambience';
const wave = () => music() && settings.visual.mode === 'wave';
const neurons = () => music() && (settings.visual.mode === 'neuron' || settings.mini.scene === 'neuron' || settings.stage.scene === 'neuron');
const voice = () => settings.mic.source !== 'sound';
const bubbles = () => music() && settings.visual.mode === 'bubbles';
// Le mini lecteur.
const miniOf = scene => () => music() && miniScene() === scene;
const facing = () => music() && miniScene() !== 'goo';     // sur le slime, la cover est toujours posée
const behind = () => music() && miniCover() !== 'fill';
const balls = [['ball', 'En boule, au milieu'], ['roam', 'En boule, poussée par les basses']];
const covering = [['auto', 'Automatique'], ['fill', 'Remplit le lecteur'], ['tile', 'Posée, carrée']];
const arched = () => [settings, settings.orbit, settings.lava, settings.visual, settings.levels, settings.mixer].some(part => part.rainbow);
const line = () => settings.mixer.style === 'line';
const shelf = () => settings.apps.style === 'mac';
const PARTS = ['rest', 'open', 'levels', 'menus'];
const glass = () => [themeLook(), ...[...PARTS, 'bar'].map(lookOf)].some(isGlass);
const flat = () => settings.stage.scene === 'ambience' || (settings.stage.scene === 'same' && !['bubbles', 'goo', 'neuron'].includes(settings.visual.mode) && !slimed());
const slimed = () => ['rest', 'open'].some(slimeOf);     // le thème
const goo = () => music() && (settings.stage.scene === 'goo' || (settings.stage.scene === 'same' && (settings.visual.mode === 'goo' || !!slimeOf('open'))));
const loose = () => music() && (settings.visual.mode === 'goo' || settings.stage.scene === 'goo');     // du slime sans le thème
const shiny = () => (slimeOf('open') ?? slimeOf('rest') ?? settings.visual.finish) === 'gloss';
const sparse = () => settings.stage.scene === 'neuron' || (settings.stage.scene === 'same' && settings.visual.mode === 'neuron' && !slimeOf('open'));
const spelling = () => music() && settings.visual.spell;
const finishes = [['goo', 'Slime'], ['gloss', 'Slime brillant']];
const dyes = [['green', 'Vert'], ['cover', 'Pochette du son en cours'], ['base', 'Couleur de base']];
const pane = () => (settings.stage.glass === 'same' ? themeLook() : settings.stage.glass);
const paned = () => music() && !flat() && ['smoke', 'milk', 'clear'].includes(pane());
const tinted = () => (paned() && pane() !== 'clear') || [...PARTS, 'bar'].map(lookOf).some(look => ['smoke', 'milk'].includes(look));

// La matière : un choix pour tout, puis un par élément, qui peut s'en écarter. Changer le thème les remet tous d'accord.
const looks = [['dark', 'Noir'], ['light', 'Blanc'], ['smoke', 'Verre noir'], ['galaxy', 'Verre gris'], ['milk', 'Verre blanc'], ['clear', 'Verre transparent']], themes = [...looks, ...finishes];
const partKeys = [...PARTS.map(part => `look.${part}`), 'apps.bar'];
const stored = part => (part === 'bar' ? settings.apps.bar : settings.look[part]);
const theme = {
  id: 'look.all', label: 'Matière', hint: 'De tout, cette fenêtre comprise. Un élément peut ensuite avoir la sienne, plus bas', type: 'select', tiles: 'look',
  keys: ['theme', ...partKeys], choices: [...themes, ['mixed', 'Mélangé']],
  value: () => (PARTS.every(part => stored(part) === 'same') && ['same', settings.theme === 'dark' && 'dark'].includes(settings.apps.bar) ? settings.theme : 'mixed'),   // au départ, la barre est en verre noir
  write: value => (value === 'mixed' ? {} : { theme: value, ...Object.fromEntries(PARTS.map(part => [`look.${part}`, null])), 'apps.bar': 'same' }),
};
// `soft` : translucides, ce que devient cet élément avec un thème plein.
function material(part, label, hint) {
  const key = `look.${part}`, soft = ['levels', 'menus'].includes(part) ? [['soft', 'Translucide']] : [];
  return [{ id: `${key}.pick`, label, hint, type: 'select', keys: [key], choices: soft.length ? [...soft, ...looks] : themes, value: () => (soft.length ? lookOf(part) : slimeOf(part) ?? lookOf(part)),
    write: value => ({ [key]: value === (!soft.length ? settings.theme : isGlass(themeLook()) ? themeLook() : 'soft') ? null : value }) },
  { key, type: 'select', hidden: true, choices: [['same', ''], ...soft, ...themes] }];
}
const BARS = { dark: 'black', light: 'white', smoke: 'dark', milk: 'milk', clear: 'light', galaxy: 'galaxy' };   // les noms enregistrés pour la barre
const barLook = { id: 'apps.bar.pick', label: "Barre d'applications", hint: 'La recherche la suit', type: 'select', keys: ['apps.bar'],
  choices: [...looks, ['frost', 'Givrée'], ['none', 'Aucune']], when: () => shelf() || settings.dock.hold,
  value: () => lookOf('bar') ?? settings.apps.bar, write: value => ({ 'apps.bar': value === barTheme() ? 'same' : BARS[value] ?? value }) };
const trail = () => animated() && !['pulse', 'breath', 'slime'].includes(settings.orbit.effect);

// Les effets de tints.js, pour tout ce qui a une couleur.
const motions = [['rise', 'Monte et disparaît'], ['lamp', 'Monte et redescend']];
const textures = [['smooth', 'Couleur unie'], ['grain', 'Dégradé granuleux'], ['cover', 'Plusieurs teintes']];

const palette = ['ambience', "Palette de l'ambiance"];     // en plus, pour les bulles
const goos = [['grain', 'Dégradé granuleux'], ['image', 'Cover'], ['cover', 'Pochette floutée'], palette, ['smooth', 'Couleur unie']];
// Les coloris thermiques, dessinés dans heat.js : une famille à part dans le menu.
const thermals = [['radar', 'Radar'], ['prism', 'Prisme'], ['steps', 'Paliers'], ['infra', 'Infrarouge'], ['relief', 'Relief']].map(one => [...one, 'Thermique']);
goos.push(...thermals);
const hot = texture => thermals.some(([name]) => name === texture);     // ils ont leurs propres couleurs
// Un coloris thermique est choisi quelque part, comme teinte ou comme couleur.
const warm = () => [settings.lava.texture, settings.visual.texture, settings.visual.video].some(hot) || [settings, settings.orbit, settings.lava, settings.visual, settings.levels, settings.mixer].some(part => hot(part.rainbow));
const pictured = () => bubbles() && settings.visual.texture === 'image';     // elles viennent alors toujours de la pochette

// D'où vient une couleur : un seul menu à l'écran, enregistré en plusieurs réglages. La pochette passe avant
// les autres quand il y en a une ; `rest` : le choix d'avant reste alors visible, pour les moments sans musique.
// `part` : l'élément, ou `settings` pour la couleur de base, qui n'a pas de `match`.
function source(prefix, part, shown = () => true, rest = true) {
  const own = part() === settings, path = name => prefix + name;
  const kinds = [...(own ? [] : [['base', 'Couleur de base']]), ['rainbow', 'Arc-en-ciel'], ['own', 'Ma couleur'], ...thermals];
  const kind = () => (part().match ? 'base' : part().rainbow === true ? 'rainbow' : part().rainbow || 'own');
  const plain = value => ({ ...(own ? {} : { [path('match')]: value === 'base' }), [path('rainbow')]: value === 'rainbow' || (value in HEATS && value) });
  const under = own ? ['rainbow'] : ['match', 'rainbow'];
  return [
    { id: path('source'), type: 'select', label: own ? 'Couleur de base' : 'Couleur', keys: ['cover', ...under].map(path),
      hint: own ? 'Boutons, curseurs, et tout ce qui la suit plus bas' : undefined,
      choices: [['cover', 'Pochette du son en cours'], ...kinds], when: shown, value: () => (part().cover ? 'cover' : kind()),
      write: value => (value === 'cover' ? { [path('cover')]: true } : { [path('cover')]: false, ...plain(value) }) },
    { id: path('rest'), type: 'select', label: 'Quand rien ne joue', keys: under.map(path), choices: kinds,
      when: () => shown() && rest && part().cover, value: kind, write: plain },
    { key: path('color'), label: 'Ma couleur', type: 'color', when: () => shown() && kind() === 'own' && (rest || !part().cover) },
    ...['cover', ...under].map(name => ({ key: path(name), type: name === 'rainbow' ? 'spectrum' : 'toggle', hidden: true })),
  ];
}
const colors = (key, shown, rest) => source(`${key}.`, () => settings[key], shown, rest);

// L'île et l'encoche ont exactement les mêmes options, dans le même ordre.
function form(key, title, models) {
  const custom = () => settings[key].model === 'custom';
  return [
    { subtitle: title },
    { key: `${key}.model`, label: 'Taille', type: 'select', choices: [...models, ['custom', 'Personnalisée']] },
    { key: `${key}.width`, label: 'Largeur', type: 'range', min: 126, max: 540, step: 2, unit: 'px', when: custom },
    { key: `${key}.height`, label: 'Hauteur', type: 'range', min: 28, max: 60, step: 1, unit: 'px', when: custom },
    { key: `${key}.radius`, label: 'Arrondi', type: 'range', min: 0, max: 50, step: 1, unit: '%', when: custom },
  ];
}

// `group` : le titre au-dessus de la page dans le menu, jusqu'au groupe suivant. `pose` : ce que l'île y montre dans l'aperçu,
// `lit` : avec son halo. `icon` : voir icons.js.
export const sections = [
  { group: 'Apparence', title: 'Thème', icon: 'drop', pose: 'music', options: [
    theme,
    { key: 'theme', type: 'select', hidden: true, choices: themes },
    { subtitle: 'Un par un' },
    ...material('rest', "Île ou encoche au repos"),
    ...material('open', 'Île ouverte'),
    ...material('levels', 'Volume, micro et luminosité'),
    ...material('menus', 'Sortie, micro et mélangeur'),
    barLook,
    { key: 'apps.bar', type: 'select', hidden: true, choices: ['same', 'dark', 'light', 'milk', 'galaxy', 'black', 'white', 'frost', 'none'].map(name => [name, '']) },
    { subtitle: 'Verre' },
    { key: 'apps.tint', label: 'Teinte du verre', hint: 'Du verre noir et du blanc. À 0, ils sont transparents', type: 'range', min: 0, max: .8, step: .05, when: tinted },
    { key: 'apps.rainbow', label: 'Arc-en-ciel', hint: 'À 0, les reflets restent blancs', type: 'range', min: 0, max: 2, step: .1, when: glass },
    { key: 'apps.lens', label: 'Déformation', hint: "Ce qui passe derrière se plie près du bord", type: 'range', min: 0, max: 2, step: .1, when: glass },
    { key: 'apps.blur', label: 'Flou du verre', hint: "Floute les bulles et l'ambiance derrière lui, pas le bureau", type: 'range', min: 0, max: 12, step: 1, unit: 'px', when: glass },
  ] },
  { title: 'Slime', icon: 'goo', pose: 'music', options: [
    { key: 'visual.goo', label: 'Couleur du slime', hint: "Il s'étire quand la souris passe. Plus tu insistes, plus on voit à travers", type: 'select', choices: dyes },
    { key: 'visual.spell', label: 'Le nom émerge du slime', hint: 'Pendant la musique, lettre par lettre et dans le désordre', type: 'toggle', when: music },
    { key: 'visual.inks', label: 'Couleur des lettres', hint: 'Chaque lettre a la sienne', type: 'select', choices: [['cover', 'Ambiance de la pochette'], ['candy', 'Plastique multicolore'], ['base', 'Couleur de base']], when: spelling },
    { key: 'visual.again', label: 'Environ toutes les', type: 'range', min: 6, max: 60, step: 2, unit: 's', when: spelling },
    { key: 'visual.pane', label: 'Verre sur le slime', hint: "Bords bombés et reflets arc-en-ciel. La pochette reste posée dessus", type: 'toggle' },
    { key: 'visual.under', label: 'Derrière le slime', hint: 'Ce que montrent ses creux, avec le thème Slime ou Slime brillant', type: 'select', choices: looks, when: slimed },
    { key: 'visual.finish', label: 'Aspect', hint: 'Dans le lecteur et en plein écran, sans le thème', type: 'select', choices: finishes, when: () => loose() && !slimeOf('open') },
    { key: 'visual.fluid', label: 'Liquidité', hint: 'À 0, une pâte épaisse. À 1, il coule sans cesse', type: 'range', min: 0, max: 1, step: .05, when: () => !shiny() },
    { key: 'visual.sag', label: 'Coulures', hint: 'À 0, il ne coule jamais', type: 'range', min: 0, max: 2, step: .1 },
    { key: 'visual.kick', label: 'Réaction aux basses', hint: 'Il te fonce dessus, puis retombe', type: 'range', min: 0, max: 2, step: .1 },
  ] },
  { title: 'Forme et taille', icon: 'pill', pose: 'rest', options: [
    { key: 'shape', label: 'Forme', type: 'select', tiles: 'shape', choices: [['island', 'Île'], ['notch', 'Encoche']] },
    ...form('island', 'Île', [['iphone', 'iPhone']]),
    ...form('notch', 'Encoche', [['pro16', 'MacBook Pro 16"'], ['pro14', 'MacBook Pro 14" / Air']]),
  ] },
  { title: 'Couleurs', icon: 'palette', pose: 'pill', lit: true, options: [
    ...source('', () => settings),
    { key: 'drift.on', label: 'Faire couler les couleurs', hint: "L'arc-en-ciel et les thermiques glissent et fondent, partout où ils sont choisis", type: 'toggle', when: arched },
    { key: 'drift.seconds', label: "Durée d'un tour", type: 'range', min: 3, max: 30, step: 1, unit: 's', when: () => arched() && settings.drift.on },
    { key: 'thermal.cover', label: 'Thermiques aux couleurs de la cover', hint: "Pendant la musique. Ses teintes, réinterprétées du froid au chaud. Sinon, leurs couleurs d'origine", type: 'toggle', when: warm },
    { subtitle: 'Halo' },
    ...colors('orbit', glow),
    { key: 'orbit.alive', label: 'Teinte du halo', hint: 'Sans pochette, des teintes de ta couleur', type: 'select', tiles: 'alive',
      choices: [['grain', 'Dégradé granuleux'], ['patch', 'Pochette floutée'], ['ambience', "Lumières de l'ambiance"], ['off', 'Couleur unie']],
      when: glow },
    { subtitle: 'Lave au repos' },
    ...colors('lava', () => !hot(settings.lava.texture), false),
    { key: 'lava.texture', label: 'Teinte des bulles', type: 'select', tiles: 'lava', choices: [...textures, palette, ...thermals] },
    { subtitle: 'Pendant la musique' },
    ...colors('visual', () => wave() || (bubbles() && !pictured() && !hot(settings.visual.texture)), false),
    { key: 'visual.texture', label: 'Teinte des bulles', type: 'select', tiles: 'goo', choices: goos, when: bubbles },
    { key: 'visual.bars', label: "Teinte de l'onde", type: 'select', choices: textures, when: wave },
    { subtitle: 'Volume, micro et luminosité' },
    { key: 'levels.base', label: 'Barres en couleur', hint: 'Sinon transparentes', type: 'toggle' },
    ...colors('levels', () => settings.levels.base),
    { key: 'levels.texture', label: 'Teinte des barres', type: 'select', choices: textures, when: () => settings.levels.base },
    { subtitle: 'Mélangeur de son' },
    ...colors('mixer', line),
    { key: 'mixer.texture', label: 'Teinte des barres', type: 'select', choices: textures, when: line },
    { subtitle: 'Minuteur' },
    { key: 'timer.color', label: 'Couleur', hint: "Sur l'ambiance ou les bulles, il prend celle du texte", type: 'color' },
  ] },
  { title: 'Onglets et mouvement', icon: 'tabs', pose: 'music', options: [
    { key: 'menu.order', label: 'Ordre des onglets', hint: "À glisser dans l'île ouverte. Le premier s'ouvre au clic", type: 'order',
      names: { home: 'Accueil', tune: 'Musique', inbox: 'Fichiers', levels: 'Volume', clockwork: 'Minuteur', launcher: 'Applications', sound: 'Son', tray: 'Icônes cachées' } },
    { key: 'bounce', label: 'Rebond', type: 'range', min: 0, max: .7, step: .01 },
    { key: 'duration', label: "Durée de l'animation", type: 'range', min: .2, max: 1.2, step: .05, unit: 's' },
    { key: 'peek', label: "Rester ouverte après un clic", type: 'range', min: 2, max: 20, step: 1, unit: 's' },
  ] },
  { title: 'Halo', icon: 'ring', pose: 'pill', lit: true, options: [
    { key: 'orbit.enabled', label: 'Halo au survol', type: 'toggle' },
    { key: 'orbit.rest', label: 'Halo au repos', hint: 'Visible sans passer la souris', type: 'select', when: halo,
      choices: [['never', 'Jamais'], ['music', 'Pendant la musique'], ['always', 'Toujours']] },
    { key: 'orbit.open', label: "Halo quand l'île est ouverte", hint: 'Visible sans passer la souris', type: 'toggle', when: halo },
    { subtitle: 'Animation' },
    { key: 'orbit.effect', label: 'Style', type: 'select', tiles: 'halo', when: halo, choices: [
      ['spin', 'Tour'], ['duo', 'Double tour'], ['swing', 'Balancier'], ['pulse', 'Pulsation'], ['breath', 'Respiration'],
      ['slime', 'Ferrofluide'], ['still', 'Aucune']] },
    { key: 'orbit.force', label: "Force de l'aimant", hint: "La souris attrape l'île et l'étire ; la musique fait rebondir ses deux bouts, ouverte aussi", type: 'range', min: .3, max: 2, step: .1, when: slime },
    { key: 'orbit.soft', label: 'Halo diffus', hint: 'Une lueur floue, sans trait net', type: 'toggle', when: glow },
    { key: 'orbit.spread', label: 'Étendue', hint: 'Portée du halo, ou taille des piques', type: 'range', min: .4, max: 3, step: .1, when: () => slime() || (halo() && settings.orbit.soft) },
    { key: 'orbit.grain', label: 'Grain du halo', type: 'range', min: 0, max: 1, step: .05, when: () => glow() && settings.orbit.soft },
    { key: 'orbit.tempo', label: 'Animation calée sur le BPM', hint: 'Pendant la musique', type: 'toggle', when: () => animated() && !slime() && music() },
    { key: 'orbit.seconds', label: "Durée d'un cycle", type: 'range', min: .8, max: 8, step: .1, unit: 's', when: () => animated() && !['breath', 'slime'].includes(settings.orbit.effect) },
    { key: 'orbit.breath', label: "Durée d'une respiration", type: 'range', min: 2, max: 12, step: .5, unit: 's', when: () => halo() && settings.orbit.effect === 'breath' },
    { key: 'orbit.tail', label: 'Longueur de la traînée', type: 'range', min: 10, max: 90, step: 1, unit: '%', when: trail },
  ] },
  { title: 'Lave au repos', icon: 'bubbles', pose: 'rest', options: [
    { key: 'island.lava', label: "Dans l'île", hint: 'Coupée, elle reste toute noire', type: 'toggle' },
    { key: 'notch.lava', label: "Dans l'encoche", hint: 'Coupée, elle reste toute noire', type: 'toggle' },
    { key: 'lava.motion', label: 'Mouvement', type: 'select', choices: motions },
    { key: 'lava.speed', label: 'Vitesse', type: 'range', min: .2, max: 4, step: .01 },
    { key: 'lava.count', label: 'Nombre de bulles', type: 'range', min: 1, max: 8, step: 1 },
    { key: 'lava.shape', label: 'Déformation', hint: 'À zéro, les bulles sont rondes', type: 'range', min: 0, max: 2, step: .1 },
    { key: 'lava.jelly', label: 'Effet gelée', type: 'range', min: 0, max: 3, step: .1 },
    { key: 'lava.fusion', label: 'Fusion des bulles', hint: 'Au repos et en musique', type: 'select', choices: [['swallow', 'Engloutit lentement'], ['snap', 'Se colle vite']] },
    { key: 'lava.swallow', label: "Durée de l'engloutissement", when: () => settings.lava.fusion === 'swallow', type: 'range', min: .6, max: 5, step: .2, unit: 's' },
  ] },
  { title: 'Place réservée', icon: 'screen', pose: 'rest', options: [
    { key: 'taskbar.hide', label: 'Cacher la barre des tâches', hint: "Celle de Windows. Elle revient quand la souris touche le bas de l'écran", type: 'toggle' },
    { key: 'reserve', label: 'Réserver la place', hint: "Les fenêtres agrandies s'arrêtent juste en dessous", type: 'toggle' },
    { key: 'backdrop.enabled', label: "Flouter le fond d'écran", hint: "Autour de l'île, quand une appli est agrandie", type: 'toggle', when: () => settings.reserve },
    { key: 'backdrop.blur', label: 'Flou du fond', type: 'range', min: 2, max: 30, step: 1, unit: 'px', when: frosted },
    { key: 'backdrop.veil', label: 'Assombrir', type: 'range', min: 0, max: 100, step: 5, unit: '%', when: frosted },
    { key: 'backdrop.grain', label: 'Grain', type: 'range', min: 0, max: 3, step: .1, when: frosted },
  ] },
  { group: 'Musique', title: 'Lecture', icon: 'note', pose: 'pill', options: [
    { key: 'music.enabled', label: 'Afficher la musique en cours', type: 'toggle' },
    { key: 'music.sharp', label: 'Pochettes YouTube et SoundCloud en HD', hint: 'Demandées au site qui joue le son. Il reçoit parfois le titre et l\'artiste pour le retrouver', type: 'toggle', when: music },
    { key: 'pausedAfter', label: 'En pause, rendre la place après', type: 'range', min: 2, max: 60, step: 1, unit: 's' },
  ] },
  { title: 'Réaction au micro', icon: 'mic', pose: 'rest', options: [
    { key: 'mic.source', label: 'Les effets écoutent', hint: "Rien n'est enregistré. Le micro d'un casque Bluetooth peut baisser la qualité du son", type: 'select',
      choices: [['sound', 'Le son du PC'], ['both', 'Le son du PC et le micro'], ['mic', 'Le micro seul']] },
    { key: 'mic.force', label: 'Sensibilité du micro', type: 'range', min: .3, max: 3, step: .1, when: voice },
    { key: 'mic.rest', label: 'Aussi sans musique', hint: 'La lave, le ferrofluide et le slime au repos. Le micro reste alors ouvert', type: 'toggle', when: voice },
  ] },
  { title: 'Style du lecteur', icon: 'wave', pose: 'music', options: [
    { key: 'visual.mode', label: 'Style', hint: 'Suit le vrai son du PC', type: 'select', tiles: 'mode', when: music, choices: [
      ['ambience', 'Ambiance de la pochette'], ['wave', 'Onde sonore'], ['bubbles', 'Bulles sur les basses'], ['neuron', 'Neurones'], ['goo', 'Slime collant'], ['off', 'Aucun']] },
    { key: 'visual.dust', label: 'Couleur des neurones', hint: 'Une poussière qui se tisse en filaments. Les basses la font éclater', type: 'select', when: neurons,
      choices: [['glow', 'Fluorescent'], ['cover', 'Pochette du son en cours'], ['base', 'Couleur de base']] },
    { key: 'visual.title', label: 'Afficher le titre', type: 'toggle', when: () => mood() && settings.ambience.light !== 'name' },
    { key: 'visual.wave', label: "Onde sonore par-dessus l'ambiance", type: 'toggle', when: mood },
    { key: 'music.title', label: 'Afficher aussi le titre', type: 'toggle', when: wave },
    { key: 'visual.sheet', label: 'Bulles sous verre', hint: 'Bords bombés et reflets arc-en-ciel. La pochette est posée dessus', type: 'toggle', when: bubbles },
    { key: 'visual.motion', label: 'Mouvement des bulles', type: 'select', choices: [...motions, ['splash', 'Tas qui éclabousse']], when: bubbles },
    { key: 'visual.pool', label: 'Hauteur du tas', type: 'range', min: 20, max: 60, step: 5, unit: '%', when: () => bubbles() && settings.visual.motion === 'splash' },
    { key: 'visual.open', label: 'Garder les bulles en grand', hint: 'Sinon le lecteur ouvert reste noir', type: 'toggle', when: bubbles },
    { key: 'visual.word', label: 'Les bulles écrivent le nom', hint: 'Il se compose sur une basse, gicle avec le son, puis les bulles l\'engloutissent', type: 'toggle', when: bubbles },
    { key: 'visual.font', label: 'Police du nom', type: 'select', choices: [['hand', 'Dessinée à la main'], ['graffiti', 'Graffiti']],
      when: () => bubbles() && settings.visual.word },
    { key: 'visual.every', label: 'Environ toutes les', type: 'range', min: 8, max: 60, step: 2, unit: 's', when: () => bubbles() && settings.visual.word },
    { key: 'visual.force', label: 'Réaction aux basses', type: 'range', min: .2, max: 2, step: .1,
      when: () => bubbles() || neurons() },
    { key: 'visual.tempo', label: 'Vitesse calée sur le BPM', hint: "Une bulle traverse l'île en 8 temps, en moyenne", type: 'toggle', when: bubbles },
    { key: 'visual.hush', label: 'Figer pendant les silences', hint: 'Aussi quand le son est coupé, pas en pause', type: 'toggle', when: () => bubbles() || neurons() },
    { key: 'visual.whole', label: 'Parfois, la cover entière', hint: 'Une grosse bulle, poussée par les basses', type: 'toggle', when: pictured },
    { key: 'visual.rare', label: 'Environ toutes les', type: 'range', min: 10, max: 90, step: 5, unit: 's', when: () => pictured() && settings.visual.whole },
  ] },
  { title: 'Mini lecteur', icon: 'mini', pose: 'full', options: [
    { key: 'mini.scene', label: 'Fond', hint: "S'ouvre d'un clic sur la pochette", type: 'select', when: music,
      choices: [['same', 'Comme le lecteur'], ['ambience', 'Ambiance de la pochette'], ['bubbles', 'Bulles sur les basses'], ['neuron', 'Neurones'], ['goo', 'Slime collant'], ['off', 'Aucun']] },
    { key: 'visual.video', label: 'Teinte des bulles', hint: 'Aussi en plein écran, autour de la cover en slime', type: 'select', choices: [['same', 'La même que dans le lecteur'], ...goos], when: miniOf('bubbles') },
    { key: 'mini.look', label: 'Matière', hint: 'En verre, on voit le bureau à travers', type: 'select', choices: [['same', "Comme l'île ouverte"], ...looks], when: behind },
    { key: 'mini.pane', label: 'Verre sur le slime', hint: 'Bords bombés et reflets arc-en-ciel. La pochette reste posée dessus', type: 'select', choices: [['same', 'Comme ailleurs'], ['on', 'Oui'], ['off', 'Non']], when: miniOf('goo') },
    { key: 'mini.halo', label: 'Halo autour', type: 'toggle', when: () => music() && halo() && settings.orbit.open },
    { subtitle: 'Cover' },
    { id: 'mini.cover.all', label: 'Cover', hint: "Une vidéo est posée sur des bandes quand elle remplit le lecteur", type: 'select', keys: ['mini.cover'], choices: covering, when: () => facing() && miniScene() !== 'bubbles',
      value: () => (['ball', 'roam'].includes(settings.mini.cover) ? 'auto' : settings.mini.cover), write: value => ({ 'mini.cover': value }) },
    { id: 'mini.cover.balls', label: 'Cover', hint: 'En boule, elle se mêle aux bulles et perd des gouttes', type: 'select', keys: ['mini.cover'], choices: [...covering, ...balls], when: miniOf('bubbles'),
      value: () => settings.mini.cover, write: value => ({ 'mini.cover': value }) },
    { key: 'mini.cover', type: 'select', hidden: true, choices: [...covering, ...balls] },
    { key: 'mini.size', label: 'Taille de la cover', type: 'range', min: .5, max: 1, step: .05, when: behind },
    { key: 'mini.round', label: 'Arrondi de la cover', hint: 'À 50, un disque', type: 'range', min: 0, max: 50, step: 1, unit: '%', when: () => music() && miniCover() === 'tile' },
    { subtitle: 'Contenu' },
    { key: 'mini.artist', label: "Nom de l'artiste", type: 'toggle', when: music },
    { key: 'mini.time', label: 'Barre de progression', type: 'toggle', when: music },
    { key: 'mini.buttons', label: 'Boutons de lecture', type: 'toggle', when: music },
    { subtitle: 'Fermeture' },
    { key: 'mini.stay', label: 'Rester ouvert', hint: "Jusqu'à la croix ou un clic ailleurs. Sinon il se ferme quand la souris le quitte", type: 'toggle', when: music },
  ] },
  { title: 'Plein écran', icon: 'expand', pose: 'full', options: [
    { key: 'stage.scene', label: 'Fond', hint: "S'ouvre avec les deux flèches du mini lecteur. Échap pour revenir", type: 'select', when: music,
      choices: [['same', 'Comme le lecteur'], ['bubbles', 'Bulles sur les basses'], ['ambience', 'Ambiance de la pochette'], ['neuron', 'Neurones'], ['goo', 'Slime collant']] },
    { key: 'stage.glass', label: 'Derrière les bulles, les neurones ou le slime', hint: "En verre, on voit l'écran à travers", type: 'select', when: () => music() && !flat(),
      choices: [['same', 'Comme le thème'], ['plain', 'Fond plein'], ['clear', 'Verre transparent'], ['smoke', 'Verre fumé']] },
    { key: 'stage.pane', label: 'Vitre par-dessus', hint: 'Bords bombés et reflets arc-en-ciel. La pochette reste posée dessus', type: 'select', choices: [['same', 'Comme ailleurs'], ['on', 'Oui'], ['off', 'Non']], when: music },
    { key: 'stage.frost', label: 'Flou granuleux du verre', hint: "Sur l'écran derrière lui. À 0, il reste net", type: 'range', min: 0, max: 1, step: .05, when: paned },
    { key: 'stage.blur', label: 'Flou granuleux des bulles', hint: "Ou de l'ambiance. À 0, tout reste net", type: 'range', min: 0, max: 1, step: .05, when: () => music() && !goo() && !sparse() },
    { key: 'stage.cover', label: 'Cover', type: 'select', when: music,
      choices: [['square', 'Carrée, immobile'], ['slime', 'En slime, au milieu'], ['roam', 'En slime, poussée par les basses']] },
  ] },
  { title: 'Ambiance de la pochette', icon: 'sun', pose: 'music', options: [
    { key: 'ambience.enabled', label: "Aussi quand l'île est ouverte", hint: 'Sinon elle devient noire en s\'ouvrant', type: 'toggle', when: mood },
    { key: 'ambience.texture', label: 'Teinte', type: 'select', tiles: 'mood', when: mood,
      choices: [['smooth', 'Couleurs principales'], ['cover', 'Pochette floutée']] },
    { key: 'ambience.light', label: 'Jeu de lumière', type: 'select', tiles: 'light', when: mood,
      choices: [['shadows', 'Ombres en mouvement'], ['thunder', 'Éclairs au BPM'], ['name', 'Éclairs et nom du morceau']] },
    { key: 'ambience.flash', label: 'Force des éclairs', type: 'range', min: .3, max: 1.5, step: .1,
      when: () => mood() && settings.ambience.light !== 'shadows' },
    { key: 'ambience.every', label: 'Le nom apparaît toutes les', hint: 'En moyenne, au hasard. Le plus court entre artiste, titre et album, ou un titre aux mots courts', type: 'range', min: 4, max: 60, step: 1, unit: 's',
      when: () => mood() && settings.ambience.light === 'name' },
    { key: 'ambience.tempo', label: 'Mouvement calé sur le BPM', type: 'toggle', when: mood },
    { key: 'ambience.dance', label: 'Réaction au son', hint: 'Les couleurs sautent sur les basses et se figent pendant les silences. 0 : aucune', type: 'range', min: 0, max: 2, step: .1, when: mood },
    { key: 'ambience.strength', label: 'Intensité', type: 'range', min: .3, max: 1.6, step: .1, when: mood },
    { key: 'ambience.grain', label: 'Grain', type: 'range', min: 0, max: 2.5, step: .1, when: mood },
  ] },
  { group: 'Système', title: 'Langue', icon: 'globe', pose: 'music', options: [
    { key: 'language', label: 'Langue', hint: 'En automatique, celle de Windows', type: 'select',      // la même liste que lang.rs
      choices: [['auto', 'Automatique'], ['fr', 'Français'], ['en', 'English'], ['it', 'Italiano'], ['es', 'Español']] },
  ] },
  { title: 'Volume, micro et luminosité', icon: 'sliders', pose: 'levels', options: [
    { key: 'levels.show', label: 'Montrer le volume quand il change', hint: "Dans l'île, sans rien ouvrir", type: 'toggle' },
    { key: 'levels.seconds', label: 'Rester affiché', type: 'range', min: .8, max: 5, step: .1, unit: 's', when: () => settings.levels.show },
    { key: 'levels.sync', label: 'Écrans synchronisés', hint: 'Une seule luminosité pour tous', type: 'toggle' },
    { key: 'levels.style', label: 'Style des barres', type: 'select', choices: [['grain', 'Verre granuleux'], ['flat', 'Givrées, comme Sortie et Micro']] },
  ] },
  { title: 'Mélangeur de son', icon: 'speaker', pose: 'sound', options: [
    { key: 'mixer.style', label: 'Style des barres', type: 'select', choices: [['pill', 'Pleines'], ['flat', 'Givrées, comme Sortie et Micro'], ['line', 'Fines avec pastille']] },
    { key: 'mixer.glow', label: 'Lueur granuleuse', hint: 'Floue, comme celle du halo', type: 'toggle', when: line },
  ] },
  { title: 'Applications', icon: 'grid', pose: 'apps', options: [
    { key: 'apps.style', label: 'Style', type: 'select', choices: [['mac', 'Dock du Mac'], ['free', 'Logos libres'], ['named', 'Avec les noms']] },
    { key: 'apps.order', label: 'Ordre des applications', hint: "Les dernières utilisées. Dans une file, la plus ancienne sort à gauche", type: 'select',
      choices: [['stack', 'Pile : la dernière à gauche'], ['queue', 'File : la dernière à droite']] },
    { key: 'apps.quit', label: 'Croix pour fermer', hint: 'Au survol d\'une application ouverte. Elle ferme toutes ses fenêtres', type: 'toggle' },
    { key: 'apps.size', label: 'Taille', type: 'range', min: 36, max: 54, step: 1, unit: 'px', when: shelf },
    { key: 'apps.zoom', label: 'Agrandissement', hint: 'Sous la souris. À 1, aucun', type: 'range', min: 1, max: 2, step: .1, when: shelf },
    { key: 'apps.count', label: "Nombre d'applications", hint: 'Les plus récentes', type: 'range', min: 5, max: 9, step: 1, when: shelf },
    { key: 'apps.dots', label: 'Point sous les applications ouvertes', type: 'toggle', when: shelf },
    { key: 'apps.hop', label: "Animer l'ouverture", hint: "L'icône saute quand on la lance", type: 'toggle', when: shelf },
    { key: 'apps.icons', label: 'Forme des icônes', type: 'select', choices: [['tile', 'Dans un carré'], ['free', 'Forme du logo']], when: shelf },
    { key: 'apps.files', label: 'Chercher aussi les fichiers', hint: "Ceux que Windows a indexés. Jamais le web", type: 'toggle' },
    { subtitle: 'Barre', when: shelf },
    { key: 'apps.round', label: 'Arrondi de la barre', type: 'range', min: 0, max: 1, step: .05, when: () => shelf() && settings.apps.bar !== 'none' },
    { key: 'apps.goo', label: 'Bulles qui collent aux logos', hint: 'Seulement avec le style bulles, ou la lave au repos', type: 'toggle', when: () => settings.apps.style !== 'named' },
  ] },
  { title: 'Barre seule', icon: 'dock', pose: 'apps', options: [
    { key: 'dock.hold', label: "Ouvrir d'un appui long", hint: "Sur l'île au repos : rien que tes applications et la recherche", type: 'toggle' },
    { key: 'dock.mood', label: 'Ambiance dans la barre', hint: 'Les bulles, la lave ou la pochette du moment, vues à travers le verre', type: 'toggle', when: () => settings.dock.hold },
    { key: 'dock.limit', label: "Nombre d'applications", hint: 'Sans limite, la barre s\'allonge jusqu\'aux bords de l\'écran', type: 'select', when: () => settings.dock.hold,
      choices: [[0, "Tant que ça rentre"], ...[3, 5, 7, 9, 12, 15, 20].map(n => [n, t('{0} au plus', n)])] },
    { key: 'dock.pins', label: 'Applications de la barre', hint: "Dans la barre : cherche une app et clique sur + pour l'ajouter, sur − pour la retirer, glisse-la pour la déplacer",
      type: 'pins', when: () => settings.dock.hold },
  ] },
  { title: 'Icônes cachées', icon: 'tuck', pose: 'tray', options: [
    { key: 'tray.show', label: "Dans l'île", hint: 'Celles derrière la petite flèche de la barre des tâches. Clic pour ouvrir, clic droit pour le reste', type: 'toggle' },
    { key: 'tray.icons', label: 'Icônes', hint: "Windows n'a souvent que de petites images, un peu floues en grand", type: 'select', when: () => settings.tray.show,
      choices: [['same', 'Nettes'], ['real', 'Celles de Windows']] },
    { key: 'tray.columns', label: 'Icônes par rangée', type: 'range', min: 4, max: 10, step: 1, when: () => settings.tray.show },
  ] },
  { title: 'Fichiers', icon: 'inbox', pose: 'drops', options: [
    { key: 'share.show', label: "Dans l'île", hint: "Dépose des fichiers sur l'île, puis envoie-les avec LocalSend à un appareil du même Wi-Fi", type: 'toggle' },
    { key: 'clips.open', type: 'toggle', hidden: true },
    { key: 'clips.show', label: "Presse-papiers sur l'accueil", hint: 'Tes 3 dernières copies, dès qu\'il y en a 2. Clic pour recopier, glisse pour envoyer. Les mots de passe signalés comme tels sont ignorés', type: 'toggle' },
  ] },
  { title: 'Minuteur', icon: 'clock', pose: 'timer', options: [
    { key: 'timer.minutes', label: 'Durée du raccourci', hint: 'Le bouton au milieu', type: 'range', min: 1, max: 120, step: 1, unit: 'min' },
    { key: 'timer.sound', label: 'Sonner à la fin', type: 'toggle' },
    { key: 'timer.duck', label: 'Baisser les autres sons', hint: "Pendant que l'alarme sonne", type: 'toggle', when: () => settings.timer.sound },
  ] },
  { title: 'Rappel de boire', icon: 'glass', pose: 'water', options: [
    { key: 'reminder.paused', label: 'Mettre en pause', type: 'toggle' },
    { key: 'reminder.interval', label: 'Me rappeler toutes les', type: 'select',
      choices: [20, 30, 45, 60, 90].map(n => [n, `${n} min`]) },   // les mêmes que INTERVALS dans main.rs
    { key: 'ignoredAfter', label: 'Réduire si ignoré après', type: 'range', min: 3, max: 60, step: 1, unit: 's' },
  ] },
];

// Tout est écrit en français ci-dessus, puis traduit ici, une seule fois.
for (const section of sections) {
  for (const name of ['group', 'title']) if (section[name]) section[name] = t(section[name]);
  for (const option of section.options) {
    for (const name of ['subtitle', 'label', 'hint']) if (option[name]) option[name] = t(option[name]);
    if (option.choices) option.choices = option.choices.map(([value, text, family]) => [value, text && t(text), family && t(family)]);
    if (option.names) for (const name in option.names) option.names[name] = t(option.names[name]);
  }
}

const all = sections.flatMap(section => section.options).filter(option => option.key);
const parent = key => key.split('.').slice(0, -1).reduce((object, name) => object[name], settings);
const last = key => key.split('.').at(-1);

export const known = new Map(all.map(option => [option.key, option]));
for (const option of all) option.default = parent(option.key)[last(option.key)];

const valid = {
  range: (value, { min, max }) => Number.isFinite(value) && value >= min && value <= max,
  select: (value, { choices }) => choices.some(([choice]) => choice === value),
  toggle: value => typeof value === 'boolean',
  spectrum: value => typeof value === 'boolean' || Object.hasOwn(HEATS, value),     // un dégradé : voir rainbow.js
  color: value => /^#[0-9a-f]{6}$/i.test(value),
  pins: value => typeof value === 'string' && value.length <= 8000,
  // Un ordre d'avant un nouvel onglet reste bon : menu.js place celui qui manque.
  order: (value, { names }) => typeof value === 'string' && value.split(',').every((name, i, all) => Object.hasOwn(names, name) && all.indexOf(name) === i),
};

// Une valeur absente ou devenue invalide laisse l'option par défaut.
export const read = (saved, option) =>
  valid[option.type](saved[option.key], option) ? saved[option.key] : option.default;

// Ce qui fait l'allure de l'île, et rien d'autre : un modèle ne touche ni aux rappels, ni aux applications, ni aux sons.
const STYLE = /^(theme|shape|cover|rainbow|color|bounce|duration)$|^(look|island|notch|drift|thermal|orbit|lava|visual|mini|stage|ambience|mixer)\.|^levels\.(style|base|cover|texture|match|rainbow|color)$|^apps\.(style|icons|bar|rainbow|lens|blur|tint|round|goo)$|^(music\.title|timer\.color)$/;
export const styled = all.filter(option => STYLE.test(option.key));

// Toutes les options et leur valeur, pour un export complet et lisible.
export const pack = (saved, options = all) => Object.fromEntries(options.map(option => [option.key, read(saved, option)]));

// L'inverse : une valeur par option, `null` pour celle par défaut. Une option absente du fichier
// revient au défaut ; une valeur impossible aussi, et elle est comptée dans `refused`.
export function unpack(options, wanted = all) {
  const values = {};
  let refused = 0;
  for (const option of wanted) {
    const value = Object.hasOwn(options, option.key) ? options[option.key] : null;
    const usable = value === null || value === option.default || valid[option.type](value, option);
    if (!usable) refused++;
    values[option.key] = usable && value !== option.default ? value : null;
  }
  return { values, refused };
}

// Applique les choix enregistrés aux réglages et aux couleurs de la page.
export function apply(saved) {
  for (const option of all) parent(option.key)[last(option.key)] = read(saved, option);
  showTheme();
  paint();
}

export function paint() {
  const { style, classList } = document.documentElement;
  for (const name of ['artist', 'time', 'buttons']) classList.toggle(`no-${name}`, !settings.mini[name]);
  classList.toggle('vivid', vivid());
  const main = rgb(base()), [r, g, b] = main;
  style.setProperty('--green', base());
  pourSpreads(style);
  const stops = document.querySelectorAll('#spread stop'), four = colorsNow(settings.rainbow);
  stops.forEach((stop, i) => stop.setAttribute('stop-color', css(four[i])));
  style.setProperty('--fill', vivid() ? 'var(--spread)' : base());
  style.setProperty('--dark', mix(main, 14, .84));
  style.setProperty('--on-green', .299 * r + .587 * g + .114 * b > 110 ? mix(main, 0, .84) : '#fff');
}
