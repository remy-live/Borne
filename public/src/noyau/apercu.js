// Un jeu qui se joue tout seul avec des marionnettes : l'aperçu du menu et les tests.
import { CADRAGES } from '../jeux/index.js';
import { accessoire } from '../dessin/accessoires.js';
import { dessinerDecor } from '../dessin/fonds.js';
import { bonhomme } from '../dessin/pantin.js';
import { nouvelleToile, peindreTete } from './portrait.js';
import { reglages } from '../reglages.js';
import { Joueur } from './joueurs.js';
import { Partie } from './partie.js';
import { placerMarionnettes } from './simulateur.js';

const PAS = 1 / 60;

export class Apercu {
  constructor(jeu, { nombre = 2, L = 1600, H = 900, annoncer } = {}) {
    Object.assign(this, { jeu, nombre, L, H, annoncer, toiles: [nouvelleToile(), nouvelleToile()] });
    this.recommencer();
  }

  recommencer() {
    this.t = 0;
    this.joueurs = Array.from({ length: this.nombre }, (_, i) => new Joueur(i));
    this.marionnettes = placerMarionnettes(this.nombre, this.L, CADRAGES[this.jeu.cadrage]);
    this.marionnettes.forEach((m, i) => { m.nourrir(this.joueurs[i], 0); this.joueurs[i].etalonner(1); });
    this.partie = new Partie(this.jeu, { joueurs: this.joueurs, vue: this, annoncer: this.annoncer, imageTete: (j, decore) => peindreTete(this.toiles[j.numero], j, this.jeu, this.t, null, decore) });
  }

  // Avance par petits pas réguliers, même si l'écran rame
  avancer(dt) {
    for (let reste = dt; reste > 0; reste -= PAS) this.#pas(Math.min(PAS, reste));
  }

  #pas(dt) {
    this.t += dt * 1000;
    this.marionnettes.forEach((m, i) => {
      const j = this.joueurs[i];
      m.relacher();
      this.jeu.robot(m, j, this.partie, dt);
      m.avancer(dt);
      m.nourrir(j, this.t);
      j.avancer(dt, this.t);
    });
    this.partie.avancer(dt, this.t);
  }

  dessiner(c) {
    dessinerDecor(c, this.jeu, this.L, this.H);
    this.partie.regles.derriere?.(c, 1);
    for (const j of this.jeu.incarne ? [] : this.joueurs) {
      bonhomme(c, j);
      if (reglages.accessoires) accessoire(c, this.jeu.accessoire, j.tete(this.t), j, this.t);
    }
    this.partie.dessiner(c);
  }
}
