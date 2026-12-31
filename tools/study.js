// L'analyse d'un son, partagée par la page du relevé et par le relevé automatique.
import { Ear } from '../ear.js';

const STEP = .1;                      // secondes par ligne de niveaux
export const make = () => ({ levels: Array(7).fill(0), hear(levels) { this.levels = levels; }, strike(force) { this.hit = force; }, follow(beat) { this.beat = beat; } });

// Une mesure : le coup, le tempo et les niveaux, rangés par dixième de seconde.
export class Sheet {
  constructor() { Object.assign(this, { hits: [], beats: [], rows: [], sum: null, count: 0, slot: 0 }); }
  add(at, { hit, beat, levels }) {
    if (hit) this.hits.push([+at.toFixed(2), +hit.toFixed(2)]);
    if (beat) this.beats.push([+at.toFixed(2), +beat.bpm.toFixed(2), +beat.phase.toFixed(3)]);
    const next = Math.floor(at / STEP);
    if (next !== this.slot) { if (this.sum) this.rows[this.slot] = this.sum.map(n => +(n / this.count).toFixed(3)); Object.assign(this, { slot: next, sum: null, count: 0 }); }
    this.sum = levels.map((n, i) => n + (this.sum?.[i] ?? 0));
    this.count++;
  }
  pack(more) { return { hits: this.hits, beats: this.beats, rows: this.rows, step: STEP, ...more }; }
}

// Un fichier : le même calcul, sans attendre la fin du morceau.
export async function study(file) {
  const probe = new OfflineAudioContext(1, 1, 48000), sound = await probe.decodeAudioData(await file.arrayBuffer());
  const context = new OfflineAudioContext(1, sound.length, sound.sampleRate), input = context.createBufferSource(), out = make(), alone = new Ear(out, () => {}), sheet = new Sheet();
  input.buffer = sound;
  alone.hook(context, input);
  alone.tune('');
  const every = .016;
  let last = 0;
  const plan = at => { if (at < sound.duration - .05) context.suspend(at).then(() => { const now = context.currentTime; out.hit = 0; out.beat = null; alone.step(now - last, true, now); last = now; sheet.add(now, out); plan(now + every); context.resume(); }); };
  plan(every);
  input.start();
  await context.startRendering();
  return sheet.pack({ why: 'fini', seconds: sound.duration, rate: 1, file: true });
}
