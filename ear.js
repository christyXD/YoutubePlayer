// Ce que « entendent » les effets. Une page n'a pas le droit d'écouter le lecteur YouTube : sur une télé, elle suit les vraies basses
// du morceau, relevées à l'avance (`beats/`, voir tools/learn.mjs), ou un rythme inventé s'il n'y est pas encore (`beat`). Sur un ordinateur, le navigateur peut donner le vrai son de l'onglet (`tab`) ; le micro marche partout.
const EDGES = [11, 110, 220, 440, 900, 2000, 4500, 12000];      // les bandes de l'app (audio.rs)
const FLOOR = .002, HOP = 1 / 60;

// Les attaques de basse, comme dans hits.rs.
class Hits {
  constructor() { Object.assign(this, { past: [], peak: FLOOR, usual: 0, armed: true, last: -1 }); }
  measure(bass, loudness, now) {
    const total = bass.reduce((sum, n) => sum + n, 0);
    this.peak = Math.max(this.peak * .997, total, loudness, FLOOR);
    const before = this.past.length === 3 ? this.past.shift() : null;
    const rise = before ? bass.reduce((sum, n, i) => sum + Math.max(0, n - before[i]), 0) / this.peak : 0;
    this.past.push(bass);
    const needed = Math.max(.16, this.usual * 1.5);
    this.usual += (rise - this.usual) * .02;
    if (rise < needed * .7) this.armed = true;
    if (!this.armed || rise < needed || now - this.last < .09) return 0;
    this.armed = false;
    this.last = now;
    return Math.min(1, total / this.peak);
  }
}

// Le tempo : l'écart qui se répète le mieux dans les dernières secondes.
class Tempo {
  constructor() { Object.assign(this, { flux: [], owed: 0, most: 0, spectrum: null, waited: 0, bpm: null }); }
  push(spectrum, dt) {
    if (this.spectrum) this.most = Math.max(this.most, spectrum.reduce((sum, n, i) => sum + Math.max(0, n - this.spectrum[i]), 0));
    this.spectrum = spectrum;
    for (this.owed += dt; this.owed >= HOP; this.owed -= HOP) { this.flux.push(this.most); this.most = 0; if (this.flux.length > 600) this.flux.shift(); }
    this.waited += dt;
    if (this.waited < 1 || this.flux.length < 360) return null;
    this.waited = 0;
    return this.find();
  }
  find() {
    const mean = this.flux.reduce((a, n) => a + n, 0) / this.flux.length, x = this.flux.map(n => Math.max(0, n - mean)), n = x.length;
    let best = 0, lag = 0;
    for (let l = 20; l <= 60; l += .25) {             // de 180 à 60 temps par minute
      let sum = 0;
      for (const [times, weight] of [[1, 1], [2, .7], [4, .5]]) {
        const far = Math.round(l * times);
        let part = 0;
        for (let i = far; i < n; i++) part += x[i] * x[i - far];
        sum += weight * part / (n - far);
      }
      sum *= Math.exp(-.5 * (Math.log2(3600 / l / 125) / .6) ** 2);
      if (sum > best) { best = sum; lag = l; }
    }
    if (!best) return null;
    let phase = 0, top = -1;
    for (let p = 0; p < lag; p++) { let sum = 0; for (let i = n - 1 - p; i > 0; i -= lag) sum += x[Math.round(i)]; if (sum > top) { top = sum; phase = p / lag; } }
    const bpm = 3600 / lag;
    this.bpm = this.bpm && Math.abs(this.bpm - bpm) < 6 ? this.bpm + (bpm - this.bpm) * .3 : bpm;
    return { bpm: this.bpm, phase };
  }
}

export class Ear {
  constructor(visual, lost) { Object.assign(this, { visual, lost, source: 'beat', sheet: null, seen: null, place: () => null, bpm: 126, turn: 0, count: -1, time: 0 }); }

  // Le relevé du morceau, s'il existe.
  async load(id, again = false) {
    if (again) this.index = null;
    this.sheet = null;
    this.wanted = id;
    try {
      this.index ??= fetch('beats/index.json').then(answer => (answer.ok ? answer.json() : [])).catch(() => []);
      if (!(await this.index).includes(id)) return;
      const sheet = await (await fetch(`beats/${id}.json`)).json();
      if (this.wanted === id) Object.assign(this, { sheet, seen: null });
    } catch { /* le rythme inventé reste */ }
  }

  // Un tempo par morceau, toujours le même pour le même.
  tune(id) {
    let sum = 0;
    for (const letter of id) sum = (sum * 31 + letter.charCodeAt(0)) >>> 0;
    this.bpm = 112 + sum % 24;
    this.turn = sum % 7;
    this.time = 0;
    this.count = -1;
    if (this.source !== 'beat') this.tempo = new Tempo();
    this.visual.follow(null);
  }

  async listen(source) {
    this.stop();
    if (source === 'beat') return;
    const { mediaDevices } = navigator, missing = new Error(source === 'tab' ? "Ce navigateur ne sait pas partager le son de l'onglet. Il faut Chrome, Edge ou Brave sur un ordinateur." : 'Ce navigateur ne donne pas accès au micro.');
    if (!mediaDevices || (source === 'tab' && !mediaDevices.getDisplayMedia)) throw missing;
    const raw = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    const stream = source === 'mic' ? await mediaDevices.getUserMedia({ audio: raw })
      : await mediaDevices.getDisplayMedia({ video: { frameRate: 1 }, audio: { ...raw, suppressLocalAudioPlayback: false }, preferCurrentTab: true, selfBrowserSurface: 'include', systemAudio: 'include' });
    const [sound] = stream.getAudioTracks();
    if (!sound) { stream.getTracks().forEach(track => track.stop()); throw new Error("Aucun son partagé. Recommence en choisissant cet onglet et en cochant le partage de l'audio."); }
    const context = new AudioContext();
    await context.resume();
    this.hook(context, context.createMediaStreamSource(new MediaStream([sound])));
    Object.assign(this, { stream, source });
    sound.onended = () => { this.stop(); this.lost(); };
  }

  // Les mesures, sur n'importe quel son.
  hook(context, input) {
    const make = size => { const node = context.createAnalyser(); Object.assign(node, { fftSize: size, smoothingTimeConstant: 0, minDecibels: -120, maxDecibels: 0 }); input.connect(node); return { node, size, data: new Float32Array(size / 2) }; };
    Object.assign(this, { context, source: 'file', low: make(4096), high: make(2048), peaks: Array(7).fill(FLOOR), hits: new Hits(), tempo: new Tempo() });
  }

  stop() {
    this.stream?.getTracks().forEach(track => { track.onended = null; track.stop(); });
    this.context?.close();
    this.stream = this.context = null;
    this.source = 'beat';
    this.visual.follow(null);
  }

  step(dt, playing, now = performance.now() / 1000) {
    const { visual } = this;
    if (!playing) return visual.hear(visual.levels.map(() => 0));
    if (this.source === 'beat') return this.sheet ? this.replay(this.place()) : this.invent(dt);
    const amplitudes = ({ node, data }) => { node.getFloatFrequencyData(data); return Array.from(data, db => (db > -120 ? 4.76 * 10 ** (db / 20) : 0)); };
    const low = amplitudes(this.low), high = amplitudes(this.high), { sampleRate } = this.context;
    let loudness = 0, bass = [];
    const levels = this.peaks.map((peak, band) => {
      const [powers, size] = band ? [high, 2048] : [low, 4096], bin = hz => Math.max(1, Math.min(size / 2 - 1, Math.round(hz * size / sampleRate)));
      const part = powers.slice(bin(EDGES[band]), Math.max(bin(EDGES[band]) + 1, bin(EDGES[band + 1]) + !band)), strength = Math.hypot(...part);
      if (!band) bass = part;
      loudness += strength;
      this.peaks[band] = Math.max(peak * .998, strength, FLOOR);
      return strength < FLOOR ? 0 : strength / this.peaks[band];
    });
    visual.hear(levels);
    const hit = this.hits.measure(bass, loudness, now), beat = this.tempo.push(high.slice(0, 512), dt);
    if (hit) visual.strike(hit);
    if (beat) visual.follow(beat);
  }

  // `at` : la position dans le morceau, ou rien si elle n'avance pas (chargement, publicité).
  replay(at) {
    const { visual, sheet } = this, { hits, beats, levels, step } = sheet;
    if (at === null) { this.seen = null; return visual.hear(visual.levels.map(() => 0)); }
    const last = levels.length / 7 - 1, row = Math.max(0, Math.min(last, at / step - .5)), one = Math.floor(row), two = Math.min(last, one + 1), part = row - one;
    visual.hear(visual.levels.map((_, i) => ((1 - part) * parseInt(levels[one * 7 + i], 16) + part * parseInt(levels[two * 7 + i], 16)) / 15));
    if (this.seen !== null && at > this.seen && at - this.seen < .5) {
      let most = 0;
      for (const [when, force] of hits) if (when > this.seen && when <= at) most = Math.max(most, force);
      if (most) visual.strike(most);
    }
    // Un retour de quelques millièmes n'est pas un saut : le même coup ne tombe pas deux fois.
    if (this.seen === null || at > this.seen || this.seen - at > .3) this.seen = at;
    const beat = beats.findLast(([when]) => when <= at) ?? beats[0];
    if (beat) visual.follow({ bpm: beat[1], phase: (((beat[2] + (at - beat[0]) * beat[1] / 60) % 1) + 1) % 1 });
  }

  invent(dt) {
    const { visual } = this;
    this.time += dt;
    const beats = this.time * this.bpm / 60, step = Math.floor(beats * 4), bar = Math.floor(beats / 4), at = step % 16;
    // Quatre temps, et des coups décalés qui changent d'une mesure à l'autre.
    const extra = [[], [10], [7], [14], [6, 11], [3], [10, 14]][(bar + this.turn) % 7], calm = bar % 16 === 15 && at >= 8;
    if (step !== this.count) {
      this.count = step;
      if (!calm && (at % 4 === 0 || extra.includes(at))) { this.kick = this.time; visual.strike(at % 4 ? .7 : at ? .85 : 1); }
    }
    const kick = Math.exp(-(this.time - (this.kick ?? -9)) * 6.5), hat = Math.exp(-(beats * 2 % 1) * 3.2), snare = Math.exp(-((beats + 1) % 2) * 3), swell = .75 + .25 * Math.sin(this.time * .23 + this.turn);
    const wave = i => .5 + .5 * Math.sin(this.time * (1.1 + i * .77) + i * 1.9 + this.turn);
    visual.hear([kick, .25 + .55 * kick * wave(1), .3 + .4 * wave(2), .25 + .5 * wave(3) * swell, .2 + .45 * Math.max(snare, wave(4) * .7), .15 + .6 * Math.max(snare * .9, hat * .6), .12 + .6 * hat * swell]);
    visual.follow({ bpm: this.bpm, phase: beats % 1 });
  }
}
