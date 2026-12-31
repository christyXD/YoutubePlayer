import { calm, settings } from './settings.js';

// Le tas de lave au sol : une surface qui ondule, se soulève à chaque basse et lance des boules.
// Les hauteurs sont en parts de celle de l'île, pour garder la même allure à toutes les tailles.
export const POINTS = 33;  // points de la surface, de gauche à droite
export const SPOTS = 6;    // endroits du tas qui ont leurs propres couleurs
const MOUND = .1;          // le tas est plus bas sur les côtés
const SPREAD = 30;         // vitesse des vagues, en points par seconde
const PULL = 55;           // retour au calme
const DRAG = 3;   
const random = (a, b) => a + Math.random() * (b - a);
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

export class Pool {
  constructor() {
    this.amount = 0;       // présence, de 0 à 1 : il monte du sol et y redescend
    this.ratio = 1;        // largeur de l'île sur sa hauteur, connue dès la première image
    this.time = 0;
    this.lifted = 0;       // matière partie en boules
    this.beat = 0;
    this.rise = new Float32Array(POINTS);
    this.speed = new Float32Array(POINTS);
    // Couleurs : lava.js les prend sur la pochette, comme pour une bulle.
    this.spots = Array.from({ length: SPOTS }, () => ({ phase: random(0, 9) }));
  }

  // `shown` : sa présence voulue, ou vrai pour la hauteur des réglages. `ratio` : largeur de l'île sur sa hauteur.
  step(dt, shown, ratio, beat, lifted) {
    this.ratio = ratio;
    this.amount += (Number(shown) - this.amount) * (calm ? 1 : 1 - Math.exp(-dt / .22));
    if (!shown && this.amount < .01) this.amount = 0;
    if (calm) return;
    this.time += dt;
    this.beat = beat;
    this.lifted += (lifted - this.lifted) * (1 - Math.exp(-dt / .08));
    const { rise, speed } = this;
    for (let i = 0; i < POINTS; i++) {
      const bend = rise[Math.max(0, i - 1)] + rise[Math.min(POINTS - 1, i + 1)] - 2 * rise[i];
      speed[i] += (SPREAD * SPREAD * bend - PULL * rise[i] - DRAG * speed[i]) * dt;
    }
    for (let i = 0; i < POINTS; i++) rise[i] = clamp(rise[i] + speed[i] * dt, -.16, .3);
  }

  // Pousse la surface autour de `u`, de 0 à gauche à 1 à droite ; `wide` en parts de la hauteur de l'île.
  // Ce qui monte ici descend ailleurs.
  push(u, force, wide) {
    const gap = this.ratio / (POINTS - 1), gains = Array.from({ length: POINTS }, (_, i) => {
      const away = (i / (POINTS - 1) - u) * this.ratio / Math.max(wide, gap);
      return force * Math.exp(-away * away);
    });
    const mean = gains.reduce((sum, n) => sum + n, 0) / POINTS;
    gains.forEach((n, i) => { this.speed[i] += n - mean; });
  }

  // Hauteur du tas à l'endroit `u`.
  height(u) {
    const at = clamp(u, 0, 1) * (POINTS - 1), i = Math.min(POINTS - 2, Math.floor(at));
    const rise = this.rise[i] + (this.rise[i + 1] - this.rise[i]) * (at - i);
    const x = u * this.ratio, t = this.time, side = 2 * u - 1;
    const alive = .055 * Math.sin(x * 2.3 + t * .9) + .035 * Math.sin(x * 4.1 - t * 1.3 + 2) + .015 * Math.sin(x * 7.3 + t * 1.7);
    const level = settings.visual.pool / 100 + MOUND * (1 / 3 - side * side);
    return Math.max(.04, level + alive * settings.lava.shape + rise + .04 * this.beat - this.lifted) * this.amount;
  }

  spot(u) { return this.spots[Math.round(clamp(u, 0, 1) * (SPOTS - 1))]; }
}
