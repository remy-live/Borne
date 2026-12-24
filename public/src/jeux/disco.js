import { auHasard, distance } from '../noyau/maths.js';
import { AMBRE, CREME, anneau, ovale, trait } from '../dessin/outils.js';
import { patte } from '../dessin/pantin.js';

const RYTHME = 112, TEMPS = 60 / RYTHME;
const ANNONCE = 1.5;    // secondes entre l'apparition d'une cible et son temps
const FENETRE = 0.24;   // secondes d'avance ou de retard acceptées
const RAYON = 0.34;     // en torses
// Places autour des épaules, en torses
const PLACES = { mainG: [[-1.0, -0.72], [-1.25, 0.0], [-0.85, 0.72]], mainD: [[1.0, -0.72], [1.25, 0.0], [0.85, 0.72]] };
const COULEURS = { mainG: '#ff5fa2', mainD: '#4fd1ff' };

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.cibles = [];
    this.battement = 3; // laisse une mesure pour entrer dans le rythme
    this.series = new Map(partie.joueurs.map(j => [j, 0]));
  }

  // Combien de battements entre deux cibles : on accélère au fil de la partie
  get cadence() { return this.partie.progression < 0.3 ? 2 : 1; }

  avancer() {
    const { partie } = this;
    while (this.battement * TEMPS < partie.temps + ANNONCE && this.battement * TEMPS < partie.duree - 1) {
      const mains = Math.random() < 0.22 ? ['mainG', 'mainD'] : [auHasard(['mainG', 'mainD'])]; // parfois les deux
      for (const main of mains) {
        const place = auHasard(PLACES[main]);
        for (const j of partie.joueurs) this.cibles.push({ j, main, place, quand: this.battement * TEMPS, etat: 'attend' });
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
    const { partie } = this, { L, H, temps } = partie, pulse = 1 - (temps / TEMPS) % 1;
    c.fillStyle = 'rgba(38,16,74,.42)';
    c.fillRect(0, 0, L, H);
    ['#ff5fa2', '#4fd1ff', '#ffd23f', '#8cff6b'].forEach((couleur, i) => { // projecteurs
      const a = Math.sin(temps * 0.9 + i * 1.7) * 0.5, x = L / 2, bout = x + Math.tan(a) * H;
      c.globalAlpha = 0.1 + pulse * 0.1;
      c.fillStyle = couleur;
      c.beginPath(); c.moveTo(x, 70); c.lineTo(bout - 130, H); c.lineTo(bout + 130, H); c.fill();
    });
    c.globalAlpha = 1;
    this.#boule(c, L / 2, 128 + 4 * pulse, 58, temps);
    for (const q of this.cibles) {
      if (!q.j.corps) continue;
      const o = this.#position(q), r = RAYON * q.j.torse * 0.72, reste = (q.quand - temps) / ANNONCE;
      if (q.etat !== 'attend') { c.globalAlpha = Math.max(0, 1 - (temps - q.quand) / 0.4) * (q.etat === 'ratee' ? 0.4 : 1); }
      else c.globalAlpha = Math.min(1, (1 - reste) * 4);
      const alpha = c.globalAlpha;
      c.globalAlpha = alpha * 0.45;
      ovale(c, COULEURS[q.main], o.x, o.y, r);
      c.globalAlpha = alpha;
      anneau(c, CREME, o.x, o.y, r, 7);
      if (q.etat === 'attend') anneau(c, COULEURS[q.main], o.x, o.y, r * (1 + Math.max(0, reste) * 1.7), 9); // se referme pile sur le temps
      c.globalAlpha = 1;
    }
    for (const j of partie.joueurs) if (j.corps) for (const m of j.mains) if (m.v > 0.3) patte(c, m, j, j.torse * 0.13);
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
  nom: 'Disco casse-noisette',
  regle: 'Pose la main sur chaque cercle, pile quand il se referme.',
  detection: 'corps',
  cadrage: 'buste',
  duree: 60,
  rythme: RYTHME,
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
