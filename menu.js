import { settings } from './engine/settings.js';
import { bare } from './scene.js';
import { known, sections } from './engine/options.js';

// Les réglages, par-dessus le lecteur, sur une seule liste : haut et bas changent de ligne, gauche et droite changent le choix,
// appliqué aussitôt. L'essentiel d'abord ; dessous, les options fines de l'app, mêmes noms, mêmes choix, mêmes conditions.
const KEPT = 'look';
const START = {          // l'allure du lecteur de l'app au moment de la copie
  theme: 'dark', color: '#77ff00', cover: false, rainbow: 'radar', 'stage.scene': 'neuron', 'visual.mode': 'neuron', 'stage.blur': 0, 'stage.frost': .35, 'stage.pane': 'off',
  'ambience.light': 'name', 'lava.jelly': 2.3, 'lava.shape': .7, 'lava.speed': 2.67, 'visual.again': 6, 'visual.dust': 'cover', 'visual.fluid': .15, 'visual.force': 2, 'visual.goo': 'cover',
  'visual.hush': false, 'visual.kick': 2, 'visual.match': false, 'visual.cover': true, 'visual.sag': 0, 'visual.spell': true, 'visual.texture': 'prism', 'visual.video': 'prism',
};

const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
const button = (className, text) => Object.assign(make('button', className, text), { type: 'button' });
const every = sections.flatMap(section => section.options), byId = id => every.find(option => option.id === id);
const valueAt = key => key.split('.').reduce((part, name) => part[name], settings);

const scene = () => settings.stage.scene, on = (...names) => () => names.includes(scene());
const glassy = () => ['smoke', 'milk', 'clear'].includes(settings.theme) && scene() !== 'ambience';
const dyedByBase = () => (scene() === 'goo' && [settings.visual.goo, settings.visual.spell && settings.visual.inks].includes('base')) || (scene() === 'neuron' && settings.visual.dust === 'base') || (scene() === 'bubbles' && settings.visual.match && !settings.visual.cover);
const soft = () => settings.visual.finish !== 'gloss';
const melted = () => !bare.on && settings.stage.cover !== 'square';
const thermal = texture => ['radar', 'prism', 'steps', 'infra', 'relief'].includes(texture);

const scenes = {
  label: 'Ambiance', tiles: true,
  choices: [['neuron', 'Neurones', 'mode-neuron'], ['goo', 'Slime', 'mode-goo'], ['gloss', 'Slime brillant', 'look-gloss'], ['bubbles', 'Bulles', 'mode-bubbles'], ['ambience', 'Pochette', 'mode-ambience']],
  value: () => (scene() === 'goo' && !soft() ? 'gloss' : scene()),
  write: value => { const wanted = value === 'gloss' ? 'goo' : value; return { 'stage.scene': wanted, 'visual.mode': wanted, ...(wanted === 'goo' && { 'visual.finish': value === 'gloss' ? 'gloss' : 'goo' }) }; },
};
// Une couleur en un geste, quelle que soit l'ambiance. Les réglages d'où elle vient sont plus bas.
const TONES = [['#ffc65c', 'Or'], ['#ff3b30', 'Rouge'], ['#ff4fd8', 'Rose'], ['#9459db', 'Violet'], ['#3186ff', 'Bleu'], ['#00d5ff', 'Cyan'], ['#77ff00', 'Vert'], ['#ffffff', 'Blanc']];
const source = () => (scene() === 'neuron' ? 'visual.dust' : 'visual.goo'), own = () => (scene() === 'neuron' ? ['glow', 'Fluorescent'] : ['green', 'Slime vert']);
const color = {
  label: 'Couleur', choices: () => (scene() === 'bubbles' ? list(known.get('visual.texture')) : scene() === 'ambience' ? list(known.get('ambience.texture')) : [['cover', 'Pochette'], own(), ['rainbow', 'Arc-en-ciel'], ...TONES]),
  value: () => {
    if (scene() === 'bubbles') return settings.visual.texture;
    if (scene() === 'ambience') return settings.ambience.texture;
    const kind = valueAt(source());
    return kind !== 'base' ? kind : settings.cover ? 'cover' : settings.rainbow === true ? 'rainbow' : settings.rainbow ? null : settings.color;
  },
  write: value => {
    if (scene() === 'bubbles') return { 'visual.texture': value };
    if (scene() === 'ambience') return { 'ambience.texture': value };
    if (value === 'cover' || value === own()[0]) return { [source()]: value };
    return { [source()]: 'base', cover: false, rainbow: value === 'rainbow', ...(value !== 'rainbow' && { color: value }) };
  },
};
const list = option => option.choices.map(([value, text]) => [value, text]);
const MAIN = [
  scenes, color,
  { label: 'Fond', choices: [['dark', 'Noir'], ['light', 'Blanc'], ['galaxy', 'Verre gris'], ['smoke', 'Verre noir'], ['milk', 'Verre blanc'], ['clear', 'Verre transparent']], value: () => settings.theme, write: value => ({ theme: value }) },
  { label: 'Vitre devant', choices: [['off', 'Sans'], ['on', 'Avec']], value: () => settings.stage.pane, write: value => ({ 'stage.pane': value }) },
  { label: 'Cover au milieu', choices: [['none', 'Sans'], ['square', 'Carrée'], ['slime', 'En slime'], ['roam', 'En slime, qui bouge']], value: () => (bare.on ? 'none' : settings.stage.cover),
    write: value => (value === 'none' ? { 'tv.bare': true } : { 'tv.bare': false, 'stage.cover': value }) },
];
const bubbly = more => () => scene() === 'bubbles' && more(), mood = more => () => scene() === 'ambience' && more(), slimy = more => () => scene() === 'goo' && more();
const plainly = () => settings.visual.texture !== 'image' && !thermal(settings.visual.texture);
const FINE = [
  ['visual.force', on('neuron', 'bubbles')], ['visual.hush', on('neuron', 'bubbles')],
  ['visual.motion', on('bubbles')], ['visual.pool', bubbly(() => settings.visual.motion === 'splash')], ['visual.tempo', on('bubbles')],
  ['visual.whole', bubbly(() => settings.visual.texture === 'image')], ['visual.rare', bubbly(() => settings.visual.texture === 'image' && settings.visual.whole)],
  ['lava.fusion', on('bubbles')], ['lava.swallow', bubbly(() => settings.lava.fusion === 'swallow')], ['lava.speed', bubbly(() => !settings.visual.tempo)], ['lava.count', on('bubbles')], ['lava.shape', on('bubbles')], ['lava.jelly', on('bubbles')],
  ['#visual.source', bubbly(plainly)], ['visual.color', bubbly(() => plainly() && !settings.visual.cover && !settings.visual.match && !settings.visual.rainbow)],
  ['visual.kick', on('goo')], ['visual.fluid', slimy(soft)], ['visual.sag', on('goo')], ['visual.spell', on('goo')], ['visual.inks', slimy(() => settings.visual.spell)], ['visual.again', slimy(() => settings.visual.spell)],
  ['ambience.light', on('ambience')], ['ambience.flash', mood(() => settings.ambience.light !== 'shadows')], ['ambience.every', mood(() => settings.ambience.light === 'name')],
  ['ambience.dance', on('ambience')], ['ambience.strength', on('ambience')], ['ambience.tempo', on('ambience')], ['ambience.grain', on('ambience')],
  ['stage.blur', on('bubbles', 'ambience')],
  ['visual.video', () => melted() && scene() !== 'goo'],
  ['#source', dyedByBase], ['color', () => dyedByBase() && !settings.cover && !settings.rainbow],
  ['drift.on', () => scene() === 'bubbles' || dyedByBase()], ['drift.seconds', () => (scene() === 'bubbles' || dyedByBase()) && settings.drift.on],
  ['thermal.cover', () => (scene() === 'bubbles' && (thermal(settings.visual.texture) || thermal(settings.visual.rainbow))) || (dyedByBase() && thermal(settings.rainbow)) || (melted() && thermal(settings.visual.video))],
  ['apps.rainbow', () => settings.stage.pane === 'on'], ['apps.lens', () => settings.stage.pane === 'on'], ['stage.frost', glassy], ['apps.tint', () => glassy() && settings.theme !== 'clear'],
];

export class Menu {
  // `change(saved)` à chaque réglage ; `songs(page)` remplit la recherche, `extra(page)` la fin des réglages fins.
  constructor(change, songs, extra) {
    Object.assign(this, { change, songs, extra, panel: document.getElementById('panel'), page: document.getElementById('page'), saved: { ...START }, view: 'look', fine: false });
    try { Object.assign(this.saved, JSON.parse(localStorage.getItem(KEPT))); } catch { /* première visite */ }
    document.getElementById('close').onclick = () => this.close();
    addEventListener('popstate', () => { if (this.shown) this.hide(); });
  }

  get shown() { return !this.panel.hidden; }
  get stops() { return [...this.page.querySelectorAll('[tabindex="0"], button:not([tabindex]), input:not([tabindex])')]; }

  // Une étape dans l'historique : la touche retour de la télécommande ferme le menu, pas la page.
  open(view = 'look') {
    if (!this.shown) history.pushState({ menu: true }, '');
    this.panel.hidden = false;
    document.documentElement.classList.add('tuning');
    Object.assign(this, { view, fine: false });
    this.draw();
    this.page.scrollTop = 0;
    (this.page.querySelector('[aria-current=true]') ?? this.stops[0])?.focus();
  }

  close() {
    if (!this.shown) return;
    this.hide();
    if (history.state?.menu) history.back();
  }

  hide() { this.panel.hidden = true; document.documentElement.classList.remove('tuning'); document.activeElement?.blur(); }

  set(values) {
    Object.assign(this.saved, values);
    try { localStorage.setItem(KEPT, JSON.stringify(this.saved)); } catch { /* navigation privée */ }
    this.change(this.saved);
  }

  get rolls() { return this.view !== 'look'; }

  // Redessinée après un choix, avec la même ligne sous la main.
  redraw(held = document.activeElement?.dataset.id) {
    const { scrollTop } = this.page;
    this.draw();
    this.page.scrollTop = scrollTop;
    if (held) this.page.querySelector(`[data-id="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
  }

  draw() {
    const { page } = this, press = (text, act) => { const one = button('press', text); one.dataset.id = text; one.onclick = act; page.append(one); };
    page.replaceChildren();
    document.getElementById('help').textContent = this.view === 'songs' ? 'OK : jouer. À droite : ajouter' : this.view === 'queue' ? 'OK : jouer. À droite : retirer' : 'Haut, bas : ligne. Gauche, droite : choix';
    if (this.rolls) return this.songs(page, this.view);
    for (const entry of MAIN) this.add(entry);
    press("File d'attente", () => this.open('queue'));
    press('Chercher un son', () => this.open('songs'));
    if (!this.fine) return press('Réglages fins', () => { this.fine = true; this.draw(); const first = this.stops[MAIN.length + 2]; first.focus({ preventScroll: true }); first.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    for (const entry of FINE) this.add(entry);
    this.extra(page);
    press('Revenir aux réglages de départ', () => { this.saved = {}; this.set(START); this.open(); });
  }

  add(entry) {
    if (!Array.isArray(entry)) return this.page.append(this.row({ ...entry, choices: typeof entry.choices === 'function' ? entry.choices() : entry.choices }));
    const [key, when] = entry;
    if (when && !when()) return;
    const option = key[0] === '#' ? byId(key.slice(1)) : known.get(key), { type, label, hint, min, max, step, unit = '' } = option;
    this.page.append(this.row({
      label, hint: key === 'stage.blur' ? 'À 0, tout reste net' : ['stage.cover', 'visual.video'].includes(key) ? null : hint, min, max, step, unit, range: type === 'range',
      choices: type === 'toggle' ? [[false, 'Non'], [true, 'Oui']] : type === 'color' ? TONES : option.choices?.map(([value, text]) => [value, text]),
      value: option.value ?? (() => valueAt(key)), write: option.write ?? (value => ({ [key]: value })),
    }));
  }

  // Une ligne : elle seule prend le focus. `nudge(-1 | 1)` : gauche ou droite.
  row({ label, hint, choices, tiles, range, min, max, step, unit, value, write }) {
    const row = make('div', 'row');
    Object.assign(row, { tabIndex: 0 });
    row.dataset.id = label;
    row.setAttribute('aria-label', label);
    row.append(make('h2', '', label));
    if (hint) row.append(make('small', '', hint));
    if (range) { this.slider(row, { min, max, step, unit, value, write }); return row; }
    const box = make('div', tiles ? 'tiles' : 'chips'), now = String(value()).toLowerCase(), put = wanted => { this.set(write(wanted)); this.redraw(label); };
    for (const [wanted, text, art] of choices) {
      const one = button(tiles ? 'tile' : 'chip', tiles ? null : text);
      one.tabIndex = -1;
      if (tiles) one.append(Object.assign(make('img'), { src: `engine/art/${art}.webp`, alt: '' }), make('span', '', text));
      if (/^#/.test(wanted)) one.prepend(Object.assign(make('i', 'drop'), { style: `background:${wanted}` }));
      one.setAttribute('aria-pressed', String(wanted).toLowerCase() === now);
      one.onclick = () => put(wanted);
      box.append(one);
    }
    row.nudge = way => {
      const at = choices.findIndex(([one]) => String(one).toLowerCase() === now), next = at < 0 ? 0 : (at + way + choices.length) % choices.length;
      put(choices[next][0]);
    };
    row.append(box);
    return row;
  }

  slider(row, { min, max, step, unit, value, write }) {
    const level = make('div', 'level'), gauge = make('div', 'gauge'), fill = make('i'), said = make('output');
    gauge.append(fill);
    level.append(gauge, said);
    row.append(level);
    for (const [name, one] of [['role', 'slider'], ['aria-valuemin', min], ['aria-valuemax', max]]) row.setAttribute(name, one);
    const show = () => {
      const now = value();
      fill.style.width = `${100 * (now - min) / (max - min)}%`;
      said.textContent = max <= 1 && !unit ? `${Math.round(100 * now)} %` : `${String(+now.toFixed(2)).replace('.', ',')}${unit ? ` ${unit}` : ''}`;
      row.setAttribute('aria-valuenow', now);
    };
    const put = wanted => { const snapped = min + Math.round((wanted - min) / step) * step; this.set(write(+Math.min(max, Math.max(min, snapped)).toFixed(4))); show(); };
    // Une dizaine d'appuis d'un bout à l'autre.
    row.nudge = way => put(value() + way * Math.max(1, Math.round((max - min) / 10 / step)) * step);
    const follow = event => { const { left, width } = gauge.getBoundingClientRect(); put(min + (event.clientX - left) / width * (max - min)); };
    level.onpointerdown = event => { level.setPointerCapture(event.pointerId); follow(event); };
    level.onpointermove = event => { if (level.hasPointerCapture(event.pointerId)) follow(event); };
    show();
  }

  move(key) {
    const from = document.activeElement, all = this.stops, at = all.indexOf(from), go = one => { one?.focus({ preventScroll: true }); one?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    if (at < 0) return go(all[0]);
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const way = key === 'ArrowLeft' ? -1 : 1;
      if (from.nudge) return from.nudge(way);
      const beside = from.parentNode.matches('.line, .chips') && (way > 0 ? from.nextElementSibling : from.previousElementSibling);
      return beside && go(beside);
    }
    // Les boutons d'une même ligne ne comptent que pour un.
    const way = key === 'ArrowUp' ? -1 : 1, line = one => one.closest('.line, .chips') ?? one;
    let next = at + way;
    while (all[next] && line(all[next]) === line(from)) next += way;
    if (all[next]) go(line(all[next]) === all[next] ? all[next] : line(all[next]).querySelector('button'));
  }
}
