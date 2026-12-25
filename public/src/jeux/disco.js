import { auHasard, distance } from '../noyau/maths.js';
import { reglages } from '../reglages.js';
import { AMBRE, CREME, anneau, forme, ovale, trait, voiler } from '../dessin/outils.js';
import { club } from '../dessin/decor.js';
import { gant } from '../dessin/pantin.js';

// Le rythme de la borne, ou le tempo du morceau choisi dans le debug
const rythme = () => (reglages.morceau ? reglages.tempo : 112);
const ANNONCE = 1.15;   // secondes entre l'apparition d'une cible et son temps
const FENETRE = 0.24;   // secondes d'avance ou de retard acceptées
const RAYON = 0.34;     // en torses
// Places autour des épaules, en torses
const PLACES = { mainG: [[-0.86, -0.72], [-1.08, 0.02], [-0.8, 0.74]], mainD: [[0.86, -0.72], [1.08, 0.02], [0.8, 0.74]] };
const COULEURS = { mainG: '#ff5fa2', mainD: '#4fd1ff' };

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.mesure = 60 / rythme(); // secondes entre deux battements
    this.cibles = [];
    this.battement = 3; // laisse une mesure pour entrer dans le rythme
    this.series = new Map(partie.joueurs.map(j => [j, 0]));
  }

  // Combien de battements entre deux cibles : on accélère au fil de la partie
  get cadence() { return this.partie.progression < 0.3 ? 2 : 1; }

  avancer() {
    const { partie } = this;
    while (this.battement * this.mesure < partie.temps + ANNONCE && this.battement * this.mesure < partie.duree - 1) {
      const mains = Math.random() < 0.22 ? ['mainG', 'mainD'] : [auHasard(['mainG', 'mainD'])]; // parfois les deux
      for (const main of mains) {
        const place = auHasard(PLACES[main]);
        for (const j of partie.joueurs) this.cibles.push({ j, main, place, quand: this.battement * this.mesure, etat: 'attend' });
      }
      this.battement += this.cadence;
    }
    for (const q of this.cibles) if (q.etat === 'attend') this.#juger(q);
    this.cibles = this.cibles.filter(q => partie.temps - q.quand < 0.6);
  }

  #position({ j, place }) {
    const { x, y } = j.epaules;
    return { x: x + place[0] * j.torse, y: y + place[1] * j.torse };
  }

  #juger(q) {
    const { partie } = this, { j } = q, ecart = partie.temps - q.quand;
    if (!j.corps || ecart < -FENETRE) return;
    const o = this.#position(q), dedans = distance(j.corps[q.main], o) < RAYON * j.torse;
    if (dedans) {
      const pile = Math.abs(ecart) < 0.11 || ecart < 0, serie = this.series.get(j) + 1;
      // Une main arrivée en avance attend le temps : elle vaut autant qu'une main pile à l'heure
      if (ecart < -0.02) return;
      q.etat = 'touchee';
      this.series.set(j, serie);
      partie.gagner(j, pile ? 2 : 1, { x: o.x, y: o.y - 50, mot: serie % 8 === 0 ? `${serie} de suite !` : pile ? 'Parfait' : 'Bien', son: 'rebond' });
      partie.eclats.jeter(o.x, o.y, [COULEURS[q.main], '#fff'], { nombre: 10, force: 420 });
      if (serie % 8 === 0) partie.photo(j);
    } else if (ecart > FENETRE) {
      q.etat = 'ratee';
      this.series.set(j, 0);
    }
  }

  dessiner(c) {
    const { partie } = this, { L, H, temps } = partie, pulse = 1 - (temps / this.mesure) % 1;
    ['#ff5fa2', '#ffd23f', '#4fd1ff'].forEach((couleur, i) => { // projecteurs, plus forts sur le temps
      const x = L * (0.5 + (i - 1) * 0.42), bout = L / 2 + Math.sin(temps * 0.8 + i * 2.1) * L * 0.42;
      c.globalAlpha = 0.09 + pulse * 0.1;
      forme(c, couleur, () => { c.moveTo(x, 0); c.lineTo(bout - 150, H); c.lineTo(bout + 150, H); });
    });
    c.globalAlpha = 1;
    this.#boule(c, L / 2, 168 + 5 * pulse, 58, temps);
    for (const j of partie.joueurs) if (j.corps) for (const m of j.mains) if (m.v > 0.3) gant(c, m, j, j.torse * 0.11);
    for (const q of this.cibles) if (q.j.corps) this.#cible(c, q, temps);
  }

  #cible(c, q, temps) {
    const o = this.#position(q), r = RAYON * q.j.torse * 0.66, reste = Math.max(0, (q.quand - temps) / ANNONCE), couleur = COULEURS[q.main];
    const attend = q.etat === 'attend';
    // Les cibles lointaines restent discrètes : seule la prochaine attire l'œil
    c.globalAlpha = attend ? Math.min(1, (1 - reste) * 1.9) : Math.max(0, 1 - (temps - q.quand) / 0.35) * (q.etat === 'ratee' ? 0.35 : 1);
    ovale(c, voiler(couleur, attend ? 0.42 : 0.8), o.x, o.y, r * (attend ? 1 : 1.25));
    anneau(c, CREME, o.x, o.y, r, 7);
    if (attend) anneau(c, couleur, o.x, o.y, r * (1 + reste * 0.95), 9); // se referme pile sur le temps
    c.globalAlpha = 1;
  }

  #boule(c, x, y, r, t) {
    trait(c, '#d9d2e6', 4, [{ x, y: 0 }, { x, y: y - r }]);
    ovale(c, '#8b86a3', x, y, r);
    c.save();
    c.beginPath(); c.arc(x, y, r, 0, 7); c.clip();
    for (let i = -3; i < 4; i++) for (let k = -4; k < 5; k++) {
      const px = x + (((k * 22 + t * 26) % 198) + 198) % 198 - 99 + (i % 2 ? 11 : 0), clair = (i * 7 + k * 13 + Math.floor(t * 4)) % 5 === 0;
      c.fillStyle = clair ? '#fff' : i + k & 1 ? '#c9c4dd' : '#a9a3c2';
      c.fillRect(px, y + i * 18 - 8, 18, 15);
    }
    c.restore();
    ovale(c, AMBRE, x, y - r, 8);
  }
}

export default {
  id: 'disco',
  nom: 'La fièvre du disco',
  regle: 'Pose la main sur chaque cercle, pile quand il se referme.',
  detection: 'corps',
  cadrage: 'buste',
  duree: 60,
  accessoire: 'fluo',
  theme: { encre: '#1a0b3d', accent: '#ff5fa2', teinte: '#5b21b6', voile: 'rgba(26,11,61,.36)', decor: club },
  get rythme() { return rythme(); },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    if (!j.corps) return;
    for (const [main, cote] of [['mainG', 'cibleG'], ['mainD', 'cibleD']]) {
      const q = partie.regles.cibles.find(o => o.j === j && o.main === main && o.etat === 'attend');
      const signe = main === 'mainG' ? -1 : 1, repos = { x: j.epaules.x + signe * j.torse * 0.6, y: j.epaules.y + j.torse * 0.45 };
      const proche = q && q.quand - partie.temps < 0.38 - j.numero * 0.1;
      m[cote] = proche ? { x: j.epaules.x + q.place[0] * j.torse, y: j.epaules.y + q.place[1] * j.torse } : repos;
    }
  }
};
