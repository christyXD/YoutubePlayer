// La position exacte dans le morceau. YouTube ne la donne que quelques fois par seconde : entre deux, elle est prolongée.
export class Clock {
  constructor() { this.told = this.at = null; this.fresh = performance.now(); this.moving = false; }
  // Renvoie les secondes, ou rien si la lecture n'avance pas (chargement, publicité, pause).
  read(told, rate = 1, now = performance.now()) {
    if (!Number.isFinite(told)) return null;
    if (told !== this.told) {
      const guess = this.at === null ? told : this.at + (now - this.fresh) / 1000 * rate;
      // Un petit écart est lissé, un grand est un saut.
      this.at = this.told === null || Math.abs(told - guess) > .35 ? told : guess + (told - guess) * .15;
      this.moving = this.told !== null && told > this.told;
      this.told = told;
      this.fresh = now;
    }
    return this.moving && now - this.fresh < 700 ? this.at + (now - this.fresh) / 1000 * rate : null;
  }
}
