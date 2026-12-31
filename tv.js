import { bare, hooks, music, visual, onMedia, onOptions, show, showBehind, wake } from './scene.js';
import { Deck, named, picture, titles } from './player.js';
import { Clock } from './clock.js';
import { Ear } from './ear.js';
import { Menu } from './menu.js';

const LIST = new URLSearchParams(location.search).get('list') ?? 'PLCcjOTIExeaI';
const ADDED = 'added';
const RENEW = 60000;                 // ms entre deux lectures de la playlist
const $ = id => document.getElementById(id), root = document.documentElement;
const plain = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

let known = {}, added = [], hint = 0;
try { added = JSON.parse(localStorage.getItem(ADDED)) ?? []; } catch { /* première visite */ }

function note(text) {
  $('note').textContent = text;
  $('note').classList.add('on');
  clearTimeout(hint);
  hint = setTimeout(() => $('note').classList.remove('on'), 5000);
}

// Les titres
const infoOf = id => named(known[id] ?? deck.data ?? {});
function tell() {
  if (!deck.started) return;
  const { title, artist } = infoOf(deck.id);
  onMedia({ title: title || 'Chargement…', artist, playing: deck.playing, position: deck.position, updated_at: Date.now(), rate: 1, duration: deck.duration, can_previous: true, can_next: true, can_seek: deck.duration > 0 });
  if ('mediaSession' in navigator && title) document.title = `${title} · NY2027`;
}

let shownCover = null;
async function dress(id) {
  const source = await picture(id);
  if (!source) return;
  if (id !== deck.id) return URL.revokeObjectURL(source);
  await music.setCover(source);
  showBehind();
  if (shownCover) URL.revokeObjectURL(shownCover);
  shownCover = source;
}

const deck = new Deck('tube', LIST, {
  ready(count) {
    for (const one of added) { known[one.id] ??= one; deck.include(one.id); }
    $('count').textContent = `${count + added.length} morceaux, dans le désordre`;
    $('start').disabled = false;
    $('start').focus();
    renew();
    setInterval(renew, RENEW);
    titles(deck.ids, all => { known = { ...known, ...all }; tell(); if (menu.shown && menu.rolls && !results) fill(); });
  },
  track(id) { ear.tune(id); ear.load(id); tell(); dress(id); if (menu.shown && menu.rolls) fill(); },
  rescue: async () => (await latest()).map(one => one.id),
  fail: text => { if (deck.started) note(text); else $('count').textContent = text; },
});

// Les ajouts et les retraits faits dans YouTube arrivent ici sans toucher au morceau en cours.
async function latest() {
  const answer = await fetch(`api/list?list=${encodeURIComponent(LIST)}`);
  if (!answer.ok) return [];
  const songs = (await answer.json()).sort((a, b) => (b.since ?? '').localeCompare(a.since ?? ''));
  for (const one of songs) known[one.id] = one;
  return songs;
}
async function renew() {
  try {
    const songs = await latest(), before = deck.ids.length;
    if (songs.length) {
      const fresh = deck.renew(songs.map(one => one.id), added.map(one => one.id));
      if (fresh.length) note(fresh.length > 1 ? `${fresh.length} nouveaux sons. Juste après : ${infoOf(fresh[0]).title}` : `Juste après : ${infoOf(fresh[0]).title}`);
      if (!deck.started) $('count').textContent = `${deck.ids.length} morceaux, dans le désordre`;
      if ((fresh.length || deck.ids.length !== before) && menu.shown && menu.rolls && !results) fill();
    }
  } catch { /* au prochain tour */ }
  // Ses basses viennent peut-être d'arriver.
  if (deck.started && !ear.sheet) ear.load(deck.id, true); else ear.index = null;
}

const ear = new Ear(visual, () => { note("Le partage du son s'est arrêté : les effets sont de nouveau en automatique."); if (menu.shown && menu.fine) menu.redraw(); });
// `tv.lag` : une télé sort parfois le son après l'image.
const clock = new Clock();
ear.place = () => { const at = clock.read(deck.rolling ? deck.position : NaN); return at === null ? null : at - (menu.saved['tv.lag'] ?? 0); };
hooks.step = (dt, playing) => ear.step(dt, playing);
hooks.seek = position => { deck.seek(position); tell(); };
hooks.busy = () => menu.shown;
setInterval(tell, 500);

// La page Musique
let query = '', results = null, searching = false, list = null;
const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };

// `side` : le bouton à sa droite, s'il n'est pas celui de la recherche.
function song(id, side) {
  const row = make('div', 'line'), play = Object.assign(make('button', 'song'), { type: 'button' }), words = make('div'), { title, artist } = named(known[id] ?? {});
  play.dataset.id = `song ${id}`;
  if (id === deck.id) play.setAttribute('aria-current', true);
  words.append(make('b', '', title || 'Morceau sans titre'), make('span', '', artist));
  play.append(Object.assign(make('img'), { src: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, alt: '', loading: 'lazy' }), words);
  play.onclick = () => begin(() => deck.play(id));
  row.append(play);
  if (side) return row.append(side(id)), row;
  const mine = added.some(one => one.id === id);
  if (!mine && deck.ids.includes(id)) return row;
  const put = Object.assign(make('button', 'round', mine ? '−' : '+'), { type: 'button', title: mine ? 'Retirer de la liste' : 'Ajouter à la liste' });
  put.setAttribute('aria-label', put.title);
  put.dataset.id = `put ${id}`;
  put.onclick = () => {
    if (mine) { added = added.filter(one => one.id !== id); deck.exclude(id); note('Retiré de la liste'); }
    else { added.push({ id, title: known[id]?.title, author: known[id]?.author }); deck.include(id); note('Ajouté : il passe juste après'); }
    try { localStorage.setItem(ADDED, JSON.stringify(added)); } catch { /* navigation privée */ }
    fill();
  };
  row.append(put);
  return row;
}

// La file : le morceau en cours, puis tout ce qui vient, dans l'ordre.
const drop = id => {
  const out = Object.assign(make('button', 'round', '−'), { type: 'button', title: 'Retirer de la file' });
  out.setAttribute('aria-label', out.title);
  out.dataset.id = `drop ${id}`;
  out.onclick = () => {
    const row = out.parentNode, near = (row.nextElementSibling ?? row.previousElementSibling)?.querySelector('.round, .song')?.dataset.id;
    deck.skip(id);
    fill();
    list.querySelector(`[data-id="${CSS.escape(near ?? '')}"]`)?.focus({ preventScroll: true });
  };
  return out;
};
function line() {
  const { coming } = deck;
  list.replaceChildren(...(deck.id ? [make('h2', '', 'En cours'), song(deck.id, () => make('span'))] : []), make('h2', '', `Ensuite (${coming.length})`), ...coming.map(id => song(id, drop)));
  if (!coming.length) list.append(make('p', 'empty', 'La liste repart dans un nouvel ordre après ce morceau.'));
}

function fill() {
  if (!list?.isConnected) return;
  if (menu.view === 'queue') {
    const held = document.activeElement?.dataset.id;
    line();
    return held && list.querySelector(`[data-id="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
  }
  const held = document.activeElement?.dataset.id, words = plain(query).split(/\s+/).filter(Boolean);
  const said = id => plain(`${known[id]?.title ?? ''} ${known[id]?.author ?? ''}`), found = deck.ids.filter(id => words.every(word => said(id).includes(word)));
  list.replaceChildren(make('h2', '', query ? `Dans la liste (${found.length})` : `La liste (${found.length})`), ...found.map(id => song(id)));
  if (query) {
    list.append(make('h2', '', 'Sur YouTube'));
    if (searching) list.append(make('p', 'empty', 'Recherche…'));
    else if (typeof results === 'string') list.append(make('p', 'empty', results));
    else if (results) list.append(...results.filter(id => !found.includes(id)).map(id => song(id)));
    else list.append(make('p', 'empty', 'Appuie sur Entrée pour chercher.'));
  }
  if (held) list.querySelector(`[data-id="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
}

// Un lien YouTube collé marche sans clé ; des mots passent par api/search.js.
async function search() {
  const asked = query.trim(), id = asked.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/)?.[1];
  if (!asked) return;
  searching = true;
  fill();
  let answer;
  try {
    if (id) { await titles([id], all => { known = { ...known, ...all }; }); answer = known[id] ? [id] : 'Ce lien ne mène à aucune vidéo lisible.'; }
    else {
      const reply = await fetch(`api/search?q=${encodeURIComponent(asked)}`);
      if (reply.status === 501 || reply.status === 404) answer = "La clé YouTube n'est pas encore installée. En attendant, colle ici le lien d'une vidéo.";
      else if (!reply.ok) answer = 'YouTube refuse la recherche. La limite gratuite du jour est peut-être atteinte : colle le lien de la vidéo.';
      else {
        const all = await reply.json();
        for (const { id: one, title, author } of all) known[one] ??= { title, author };
        answer = all.length ? all.map(one => one.id) : 'Rien trouvé.';
      }
    }
  } catch { answer = 'Pas de connexion.'; }
  if (asked !== query.trim()) return;
  searching = false;
  results = answer;
  fill();
}

const SOURCES = [['beat', 'Automatique'], ['tab', "Le vrai son de l'onglet"], ['mic', 'Le micro']];
function songs(page, view) {
  list = make('div', 'row');
  if (view === 'queue') { page.append(list); return fill(); }
  const ask = Object.assign(make('input'), { id: 'ask', type: 'search', placeholder: 'Titre, artiste ou lien YouTube', value: query, autocomplete: 'off', enterKeyHint: 'search' });
  ask.dataset.id = 'ask';
  ask.oninput = () => { query = ask.value; results = null; searching = false; fill(); };
  const first = make('div', 'row'), form = make('form');
  form.onsubmit = event => { event.preventDefault(); search(); };
  form.append(ask);
  first.append(form);
  page.append(first, list);
  fill();
}

// Au bout des réglages fins.
function extra(page) {
  page.append(menu.row({ label: 'Lecteur YouTube dans le coin', hint: 'À montrer si une pub attend un clic sur « Ignorer »', choices: [[false, 'Caché'], [true, 'Visible']], value: () => root.classList.contains('tube'), write: value => ({ 'tv.tube': value }) }));
  const second = make('div', 'row'), chips = make('div', 'chips');
  second.append(make('h2', '', 'Les effets suivent'), make('small', '', "Automatique : les vraies basses du morceau, relevées à l'avance. Un son pas encore relevé a un rythme simulé"));
  for (const [source, text] of SOURCES) {
    const chip = Object.assign(make('button', 'chip', text), { type: 'button' });
    chip.dataset.id = `ear ${source}`;
    chip.setAttribute('aria-pressed', ear.source === source);
    chip.onclick = async () => {
      try { await ear.listen(source); } catch (error) { note(error.name === 'NotAllowedError' ? 'Partage refusé : les effets restent en automatique.' : error.message); }
      menu.redraw();
    };
    chips.append(chip);
  }
  second.append(chips);
  page.append(second, menu.row({ label: 'Retard du son', hint: 'Si les effets tombent avant les basses, monte-le', range: true, min: -.3, max: .5, step: .05, unit: 's', value: () => menu.saved['tv.lag'] ?? 0, write: value => ({ 'tv.lag': value }) }));
}

// `tv.bare` et `tv.tube` n'existent que sur ce site.
// Caché, le lecteur YouTube ne reçoit ni la souris ni la télécommande : sinon la télé ouvre ses propres commandes de vidéo.
const settle = saved => { $('screen').inert = !saved['tv.tube']; bare.on = saved['tv.bare'] ?? true; root.classList.toggle('tube', !!saved['tv.tube']); onOptions(saved); };
const menu = new Menu(settle, songs, extra);

function begin(act = () => deck.start()) {
  $('door').classList.add('gone');
  $('start').disabled = true;       // sinon OK le presserait encore
  document.activeElement?.closest?.('#door')?.blur();
  root.classList.add('rolling');
  act();
  tell();
  navigator.wakeLock?.request('screen').catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && deck.started) navigator.wakeLock?.request('screen').catch(() => {}); });

const actions = { toggle: () => deck.toggle(), next: () => deck.next(), previous: () => deck.previous() };
function act(name) { if (deck.started) { actions[name](); tell(); } }
for (const name of Object.keys(actions)) $(name).onclick = () => { act(name); $(name).blur(); };
$('start').onclick = () => begin();
$('tune').onclick = () => (menu.shown ? menu.close() : menu.open());
$('queue').onclick = () => menu.open('queue');
$('find').onclick = () => menu.open('songs');
$('wide').onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()).catch(() => note('Le plein écran est refusé ici.')); $('wide').blur(); };
$('island').addEventListener('click', event => { if (menu.shown && !event.target.closest('button, #player')) menu.close(); });

const BACK = [10009, 461];      // la touche retour des télés Samsung et LG
const MEDIA = { MediaPlayPause: 'toggle', MediaPlay: 'toggle', MediaPause: 'toggle', MediaTrackNext: 'next', MediaFastForward: 'next', MediaTrackPrevious: 'previous', MediaRewind: 'previous' };

window.addEventListener('blur', () => setTimeout(() => {
  if (document.activeElement?.tagName !== 'IFRAME' || root.classList.contains('tube')) return;
  document.activeElement.blur();
  window.focus();
}));

// Sur une télé, les flèches déplacent souvent un pointeur : elles sont alors à lui, et la page n'y touche pas.
// On le reconnaît à ce que la souris bouge juste après la flèche.
const FOLLOW = 220, HELD = 4000;       // ms : entre la flèche et le pointeur ; après son dernier mouvement
let pointer = false, moved = -HELD, pressed = -HELD, place = '', later = 0;
const pointing = () => pointer && performance.now() - moved < HELD;
document.addEventListener('mousemove', event => {
  const now = `${event.screenX} ${event.screenY}`;
  if (now === place) return;
  place = now;
  moved = performance.now();
  if (moved - pressed < FOLLOW) { pointer = true; clearTimeout(later); later = 0; }
}, true);
document.addEventListener('pointerdown', () => { if (pointer) { moved = performance.now(); clearTimeout(later); later = 0; } }, true);
// Le temps de voir si le pointeur a bougé.
function soon(act) { later ||= setTimeout(() => { later = 0; pointer = false; act(); }, FOLLOW); }

document.addEventListener('keydown', event => {
  const { key } = event, typing = document.activeElement?.id === 'ask';
  wake();
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const arrow = key.startsWith('Arrow') && !typing;
  if (arrow) pressed = performance.now();
  if ((arrow || key === 'Enter') && !typing && pointing()) return;
  if (MEDIA[key]) { event.preventDefault(); return act(MEDIA[key]); }
  if (!deck.started && !menu.shown) return;
  if (menu.shown) {
    if (key === 'Escape' || key === 'GoBack' || key === 'BrowserBack' || BACK.includes(event.keyCode) || (key === 'Backspace' && !typing)) { event.preventDefault(); return menu.close(); }
    if (key === 'Enter' && document.activeElement?.nudge) { const row = document.activeElement; if (pointer) return soon(() => row.nudge(1)); event.preventDefault(); return document.activeElement.nudge(1); }      // OK : le choix suivant
    if (!key.startsWith('Arrow') || (typing && !/Up|Down/.test(key))) return;
    if (pointer) return soon(() => menu.move(key));
    event.preventDefault();
    return menu.move(key);
  }
  if (key === 'ArrowUp' || key === 'ArrowDown') return soon(() => menu.open());
  if (key === 'm') { event.preventDefault(); return menu.open(); }
  if (key === '/') { event.preventDefault(); return menu.open('songs'); }
  if (event.repeat) return;
  const wanted = { ' ': 'toggle', Enter: 'toggle', ArrowLeft: 'previous', ArrowRight: 'next' }[key];
  if (wanted && (arrow || (pointer && key === 'Enter'))) return soon(() => act(wanted));
  if (wanted && !(key === 'Enter' && document.activeElement?.closest?.('button'))) { event.preventDefault(); act(wanted); }
});

settle(menu.saved);
onMedia({ title: '', artist: '', playing: false, position: 0, updated_at: Date.now(), rate: 1, duration: 0 });
show();
Object.assign(window, { tv: { deck, ear, menu, visual, note } });      // pour la console
