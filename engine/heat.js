// Les coloris thermiques des bulles : une carte de chaleur, froide au bord et chaude au cœur, qui bouge avec elles (blobs.js).
//   ramp  : huit couleurs, du froid au chaud
//   cell  : taille d'une tache, en part d'une bulle ; `rough` : ses détails, de 0 (lisse) à 1
//   base  : chaleur du bord ; `core` : ce que le cœur ajoute ; `spread` : ce que les taches changent
//   bands : nombre de paliers fondus, 0 pour un dégradé ; `lines` : nombre de courbes de niveau
//   tone  : la rampe en une seule couleur, pour ce qui ne peut pas être en dégradé
//   turns : tours de la rampe, qui se referme alors sur elle-même ; `warp` : à quel point les taches s'enroulent
const heat = (ramp, look) => ({ ramp: ramp.split(' ').map(hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16))),
  cell: 1, rough: .4, base: .1, core: .5, spread: .5, bands: 0, lines: 0, turns: 1, warp: 0, ...look });

export const HEATS = {
  radar: heat('0a6cff 1cb4ff 25f0e0 57ff5a e8ff00 ffc400 ff7a00 ff1200', { tone: '#57ff5a', cell: .95, rough: .42, base: .04, core: .56, spread: .8 }),
  prism: heat('1230ff a01eff ff2fae ff6a1e ffd400 b8ff3a 1ee8ff 1230ff', { tone: '#ff2fae', cell: 1.5, rough: .16, base: .08, core: .3, spread: .5, turns: 1.5, warp: .7 }),
  steps: heat('16f0c8 1fa2ff 5a52ff a62bff ff1f8f ff5a3c ff9a1a ffe000', { tone: '#ff5a3c', cell: 1.5, rough: .14, base: .04, core: .7, spread: .6, bands: 7 }),
  infra: heat('0a16d8 0060ff 00d890 3cff1e e8f000 ff7a00 e01000 000000', { tone: '#ff7a00', cell: 1.5, rough: .1, base: 0, core: .8, spread: .42 }),
  relief: heat('5a1a8c 1c2a8c 1f7fb0 8fd18a ffd23c ff9a14 f2451c b0102a', { tone: '#ffd23c', cell: 1.6, rough: .1, base: .06, core: .7, spread: .6, lines: 9, warp: .25 }),
};
