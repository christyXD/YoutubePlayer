import { LINES } from './words.js';

// La langue de l'interface. Le français sert de clé : une phrase sans traduction s'affiche telle quelle.
// Chaque page la connaît dès son chargement, par une copie du réglage. Un changement recharge les pages.
export const LANGUAGES = ['fr', 'en', 'it', 'es'];
const KEPT = 'language', asked = new URLSearchParams(location.search).get('lang');      // `?lang=en` : pour essayer dans un navigateur

const own = () => LANGUAGES.find(one => navigator.language.toLowerCase().startsWith(one)) ?? 'en';
const resolve = choice => (LANGUAGES.includes(choice) ? choice : own());
const kept = () => { try { return localStorage.getItem(KEPT); } catch { return null; } };

export const lang = resolve(asked ?? kept());
const at = LANGUAGES.indexOf(lang);
const words = new Map(LINES.trim().split('\n').map(line => line.split(' | ')).map(all => [all[0], all[at]]));
export const missing = new Set();

// `t('Dans {0} min', 5)`
export function t(text, ...values) {
  if (!words.has(text)) missing.add(text);
  const said = words.get(text) ?? text;
  return values.length ? said.replace(/\{(\d)\}/g, (_, i) => values[i]) : said;
}

// Le réglage vient d'arriver ou de changer. Rend vrai si la page se recharge.
export function follow(choice, before = () => {}) {
  if (asked || resolve(choice) === lang) return false;
  try { localStorage.setItem(KEPT, choice ?? 'auto'); } catch { return false; }
  if (resolve(kept()) === lang) return false;      // rien n'a été retenu : recharger tournerait en rond
  before();
  location.reload();
  return true;
}

// Les textes écrits dans les pages et dans les styles.
const root = document.documentElement;
root.lang = lang;
for (const name of ['aria-label', 'placeholder', 'title']) {
  for (const element of document.querySelectorAll(`[${name}]`)) element.setAttribute(name, t(element.getAttribute(name)));
}
const SAID = { next: 'Prochain verre', silent: 'Aucune appli', unplayed: 'Rien en lecture', untucked: 'Aucune icône cachée', add: "Cherche une app pour l'ajouter", none: 'Aucune app', nothing: 'Rien trouvé', open: 'Ouvrir' };
for (const key in SAID) root.style.setProperty(`--say-${key}`, JSON.stringify(t(SAID[key])));
