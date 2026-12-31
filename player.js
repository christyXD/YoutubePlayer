// La playlist YouTube, dans le lecteur officiel. L'ordre est tiré au sort ici, en boucle : chaque morceau passe une fois par tour.
const SMOOTH = 1, SHARP = 9;          // bandes d'une miniature : irrégularité au plus, écart net au moins, sur 255
const ROUND = 'round';                // les morceaux déjà entendus dans ce tour
const LOAD = 30000;                   // ms avant de passer un morceau qui ne démarre pas

const shuffled = list => {
  const all = [...list];
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all;
};
const NOISE = /\s*[([](?:official|officiel|clip|music video|video|audio|lyrics?|paroles|visuali[sz]er|hd|hq|4k|remaster(?:ed)?)[^)\]]*[)\]]/gi;

// « Artiste - Titre (Official Video) » devient un titre et un artiste.
export function named({ title = '', author = '' }) {
  const clean = title.replace(NOISE, '').replace(/\s+[-–—|]\s*$/, '').trim() || title, cut = clean.match(/^(.+?)\s+[-–—|]\s+(.+)$/);
  const by = author.replace(/ - Topic$|VEVO$/i, '').trim();
  return cut ? { title: cut[2], artist: cut[1] } : { title: clean, artist: by };
}

export class Deck {
  // `ready(count)`, `track(id)` au changement de morceau, `fail(message)`, `rescue()` : la liste par un autre chemin.
  constructor(slot, list, { ready, track, fail, rescue = async () => [] }) {
    Object.assign(this, { list, ready, track, fail, rescue, ids: [], order: [], at: -1, broken: new Set(), heard: new Set(), ahead: null, retried: false, started: false, since: 0, stuck: 0 });
    window.onYouTubeIframeAPIReady = () => {
      this.tube = new YT.Player(slot, {
        width: '100%', height: '100%',
        playerVars: { controls: 0, disablekb: 1, playsinline: 1, rel: 0, iv_load_policy: 3, fs: 0, origin: location.origin },
        events: { onReady: () => this.load(), onStateChange: event => this.changed(event.data), onError: event => this.refused(event.data) },
      });
    };
    const script = Object.assign(document.createElement('script'), { src: 'https://www.youtube.com/iframe_api' });
    script.onerror = () => fail("YouTube ne répond pas. Vérifie la connexion puis recharge la page.");
    document.head.append(script);
    setInterval(() => this.watch(), 1000);
  }

  load() {
    this.tube.cuePlaylist({ listType: 'playlist', list: this.list });
    clearTimeout(this.late);
    // Le lecteur ne la donne pas toujours : on la demande au site, et on recommence tant qu'elle n'est pas là.
    this.late = setTimeout(async () => {
      this.fill(await this.rescue().catch(() => []));
      if (this.ids.length) return;
      this.fail("La playlist ne s'ouvre pas encore, nouvel essai…");
      this.load();
    }, 5000);
  }

  fill(ids) {
    if (this.ids.length || !ids.length) return;
    clearTimeout(this.late);
    this.ids = [...new Set(ids)];
    try { this.heard = new Set(JSON.parse(localStorage.getItem(ROUND))); } catch { /* premier tour */ }
    this.order = shuffled(this.ids.filter(id => !this.heard.has(id)));
    this.ready(this.ids.length);
  }

  changed(state) {
    if (!this.ids.length) return this.fill(this.tube.getPlaylist?.() ?? []);
    if (state === YT.PlayerState.PLAYING) { this.since = 0; this.rolling = true; if (this.started && this.id && !this.heard.has(this.id)) { this.heard.add(this.id); this.keep(); } }
    if (state === YT.PlayerState.ENDED && this.started) this.next();
  }

  // Retiré, privé, ou interdit hors de YouTube.
  refused() {
    if (!this.started || !this.id) return;
    this.broken.add(this.id);
    if (this.ids.every(id => this.broken.has(id))) return this.fail('Aucun morceau de la playlist ne peut être lu ici.');
    this.fail('Ce morceau est bloqué hors de YouTube, on passe au suivant.');
    this.next();
  }

  watch() {
    // Bloqué à quelques secondes de la fin : inutile d'attendre en silence.
    const at = this.position, stuck = this.started && this.rolling && !this.paused && this.duration > 0 && at > this.duration - 8 && at === this.before;
    this.before = at;
    this.stuck = stuck ? this.stuck + 1 : 0;
    if (this.stuck >= 3) { this.stuck = 0; return this.next(); }
    if (!this.since || this.paused || document.hidden) return;
    const waited = Date.now() - this.since;
    if (waited > LOAD) this.next();
    else if (waited > 6000) this.tube.playVideo();
  }

  get id() { return this.order[this.at]; }
  get playing() { return this.started && [1, 3].includes(this.tube?.getPlayerState?.()) && !this.paused; }
  get position() { return this.tube?.getCurrentTime?.() ?? 0; }
  get duration() { return (this.rolling && this.tube?.getDuration?.()) || 0; }
  get data() { return this.rolling ? this.tube?.getVideoData?.() : null; }

  start() { this.started = true; this.next(); }

  open() {
    this.rolling = this.paused = false;
    this.since = Date.now();
    this.tube.loadVideoById(this.id);
    this.track(this.id);
  }

  next() {
    for (let i = this.ids.length + this.order.length; i >= 0 && this.ids.length; i--) {
      if (++this.at >= this.order.length) this.turn();
      if (this.id && !this.broken.has(this.id)) return this.open();
    }
  }

  // Au bout de l'ordre : d'abord ceux qui n'ont pas pu jouer, une fois ; puis un nouveau tour, tout le monde rejoue.
  turn() {
    const left = this.ids.filter(id => !this.heard.has(id) && !this.broken.has(id));
    if (left.length && !this.retried) {
      this.retried = true;
      this.order.push(...shuffled(left));
      return;
    }
    const last = this.order[this.order.length - 1];
    this.heard.clear();
    this.broken.clear();
    this.retried = false;
    this.ahead = null;
    this.order = shuffled(this.ids);
    if (this.order.length > 1 && this.order[0] === last) this.order.push(this.order.shift());
    this.at = 0;
    this.keep();
  }

  // Le tour en cours survit à un rechargement de la page.
  keep() { try { localStorage.setItem(ROUND, JSON.stringify([...this.heard])); } catch { /* navigation privée */ } }

  previous() {
    if (this.position > 4) return this.seek(0);
    let at = this.at - 1;
    while (at >= 0 && this.broken.has(this.order[at])) at--;
    if (at < 0) return this.seek(0);
    this.at = at;
    this.open();
  }

  // Choisi à la main : joué tout de suite, puis le hasard reprend où il en était.
  play(id) {
    this.started = true;
    const later = this.order.indexOf(id, this.at + 1);
    if (later >= 0) this.order.splice(later, 1);
    this.order.splice(++this.at, 0, id);
    this.broken.delete(id);
    this.open();
  }

  // Un son ajouté ici passe juste après, puis fait partie de la liste.
  include(id) {
    if (this.ids.includes(id)) return;
    this.ids.push(id);
    if (this.started) this.lead(id); else if (!this.heard.has(id)) this.slip(id);
  }

  // Au hasard dans la suite, après le prochain.
  slip(id) {
    const from = Math.min(this.at + 2, this.order.length);
    this.order.splice(from + Math.floor(Math.random() * (this.order.length - from + 1)), 0, id);
  }

  // Une seule place juste après : le dernier ajouté la prend, celui qui y attendait retourne au hasard dans la suite.
  // Vingt sons ajoutés d'un coup ne passent donc pas tous à la file.
  lead(id) {
    const waiting = this.order[this.at + 1];
    if (waiting && waiting === this.ahead) this.order.splice(this.at + 1, 1);
    this.order.splice(this.at + 1, 0, id);
    if (waiting && waiting === this.ahead) this.slip(waiting);
    this.ahead = id;
  }

  // La playlist a changé : le morceau en cours et l'ordre déjà tiré ne bougent pas.
  // `list` : le dernier ajouté d'abord. `kept` : ceux ajoutés depuis ce site. Renvoie les nouveaux.
  renew(list, kept = []) {
    const now = new Set([...list, ...kept]), fresh = [...now].filter(id => !this.ids.includes(id));
    if (!list.length) return [];
    for (const id of this.ids.filter(id => !now.has(id))) this.exclude(id);
    this.ids.push(...fresh);
    // Déjà passé dans ce tour : il attendra le suivant.
    const [newest, ...others] = fresh.filter(id => id !== this.id && !this.heard.has(id) && !this.order.includes(id, this.at + 1));
    for (const id of others) this.slip(id);
    if (newest) this.lead(newest);
    return fresh;
  }

  // Les morceaux à venir ; `skip` en retire un pour ce tour seulement.
  get coming() { return this.order.slice(this.at + 1).filter(id => !this.broken.has(id)); }
  skip(id) { this.heard.add(id); this.keep(); this.order = this.order.filter((one, i) => one !== id || i <= this.at); }

  exclude(id) {
    this.ids = this.ids.filter(one => one !== id);
    this.order = this.order.filter((one, i) => one !== id || i <= this.at);
  }

  toggle() {
    this.paused = !this.paused && this.playing;
    if (this.paused) { this.since = 0; this.tube.pauseVideo(); } else this.tube.playVideo();
  }

  seek(seconds) { this.tube.seekTo(seconds, true); }
}

// Les titres, par l'adresse publique de YouTube prévue pour ça. Gardés pour la prochaine fois.
const KEPT = 'titles';
export async function titles(ids, told) {
  let known = {};
  try { known = JSON.parse(localStorage.getItem(KEPT)) ?? {}; } catch { /* première visite */ }
  told(known);
  const missing = ids.filter(id => !known[id]);
  const work = async () => {
    for (let id; (id = missing.shift());) {
      try {
        const answer = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
        if (!answer.ok) continue;
        const { title, author_name: author } = await answer.json();
        known[id] = { title, author };
        told(known);
      } catch { /* sans titre, le morceau reste jouable */ }
    }
  };
  await Promise.all(Array.from({ length: 6 }, work));
  try { localStorage.setItem(KEPT, JSON.stringify(known)); } catch { /* navigation privée */ }
}

// Une pochette carrée publiée en vidéo a deux bandes sur les côtés, noires, unies ou floues, parfois avec le logo Vevo en bas :
// lisses, et coupées net à la limite du carré. On ne garde alors que lui.
async function squared(blob) {
  const image = await createImageBitmap(blob), { width: w, height: h } = image, side = Math.floor((w - h) / 2);
  if (w / h < 1.7) return blob;
  const small = Object.assign(document.createElement('canvas'), { width: 160, height: 90 }), context = small.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, 160, 90);
  const { data } = context.getImageData(0, 0, 160, 90);
  const gap = (x, z) => { let sum = 0; for (let y = 2; y < 72; y++) sum += Math.max(...[0, 1, 2].map(c => Math.abs(data[4 * (y * 160 + x) + c] - data[4 * (y * 160 + z) + c]))); return sum / 70; };
  const rough = from => { let sum = 0; for (let x = from; x < from + 31; x++) sum += gap(x, x + 1); return sum / 31; };
  if (Math.max(rough(1), rough(127)) > SMOOTH || Math.min(gap(32, 37), gap(127, 122)) < SHARP) return blob;
  const cut = Object.assign(document.createElement('canvas'), { width: h - 4, height: h - 4 });
  cut.getContext('2d').drawImage(image, side + 2, 2, h - 4, h - 4, 0, 0, h - 4, h - 4);
  return new Promise(done => cut.toBlob(made => done(made ?? blob), 'image/jpeg', .95));
}

// La miniature la plus fine qui existe, en mémoire : ses couleurs peignent le décor.
export async function picture(id) {
  for (const size of ['maxresdefault', 'sddefault', 'hqdefault']) {
    try {
      const answer = await fetch(`https://i.ytimg.com/vi/${id}/${size}.jpg`);
      if (answer.ok) return URL.createObjectURL(await squared(await answer.blob()));
    } catch { /* la suivante */ }
  }
  return null;
}
