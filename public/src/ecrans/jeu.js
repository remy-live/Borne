import { AMBRE, CREME, ROUGE, boite, texte } from '../dessin/outils.js';
import { teteJoueur } from '../dessin/pantin.js';
import { Partie } from '../noyau/partie.js';
import { voile } from './commun.js';

const DECOMPTE = 3.6;    // le temps de lire « Prêts ? » puis 3, 2, 1
const ABSENCE = 1.5;     // secondes hors de l'image avant la pause
const ABANDON = 12;      // secondes de pause avant de s'arrêter là

export class EcranJeu {
  constructor(borne, jeu, joueurs) { Object.assign(this, { borne, jeu, joueurs }); }

  entrer() {
    const { borne, jeu, joueurs } = this, { scene, bus, equipe, photographe } = borne;
    equipe.verrouiller(joueurs);
    for (const j of joueurs) j.repere = null;
    photographe.recommencer();
    this.partie = new Partie(jeu, { joueurs, vue: scene, annoncer: (nom, detail) => bus.annoncer(nom, detail) });
    this.decompte = DECOMPTE;
    this.absence = 0;
    this.enPause = false;
    this.photoDemandee = null;
    this.arreter = bus.ecouter('photo', detail => { this.photoDemandee = detail; });
  }

  sortir() { this.arreter(); this.borne.son.arreterRythme(); }

  avancer(dt, t) {
    const { borne, partie, joueurs } = this, { bus } = borne;
    this.absence = joueurs.every(j => j.present(t)) ? 0 : this.absence + dt;
    if (this.decompte > 0) {
      for (const j of joueurs) j.etalonner(1 - Math.exp(-3 * dt));
      const avant = Math.ceil(this.decompte);
      this.decompte -= dt;
      const reste = Math.ceil(this.decompte);
      if (reste !== avant && reste > 0) bus.annoncer('decompte', { reste });
      if (this.decompte <= 0) { bus.annoncer('depart', { jeu: this.jeu.id, joueurs: joueurs.length }); this.#rythme(); }
      return;
    }
    if (this.absence > ABSENCE !== this.enPause) {
      this.enPause = !this.enPause;
      bus.annoncer(this.enPause ? 'pause' : 'reprise');
      if (!this.enPause) this.#rythme();
    }
    if (this.absence > ABSENCE + ABANDON) return partie.temps > partie.duree * 0.3 ? borne.conclure(partie) : borne.menu();
    if (this.enPause) return;
    partie.avancer(dt, t);
    if (partie.finie) borne.conclure(partie);
  }

  #rythme() { if (this.jeu.rythme && this.borne.vitesse === 1) this.borne.son.lancerRythme(this.jeu.rythme, this.partie.temps); }

  commander() {}
  cliquer() {}

  dessiner(c, t) {
    const { borne, partie, joueurs } = this, { L, H } = borne.scene;
    if (this.decompte > 0) partie.t = t; // le jeu se voit déjà derrière le décompte
    partie.dessiner(c);
    if (this.photoDemandee) {
      borne.photographe.prendre(t, partie, this.photoDemandee.manuelle);
      this.photoDemandee = null;
    }
    joueurs.forEach((j, i) => this.#score(c, j, i ? L - 24 : 24, i ? -1 : 1));
    this.#chrono(c, L);
    borne.photographe.dessinerEclair(c);
    if (this.decompte > 0) {
      const reste = Math.ceil(this.decompte), k = this.decompte % 1;
      texte(c, reste > 3 ? 'Prêts ?' : reste, L / 2, H * 0.46, (reste > 3 ? 150 : 250) * (0.85 + k * 0.3), { couleur: AMBRE });
    }
    if (this.enPause) {
      voile(c, L, H, 0.7, this.jeu.theme.encre);
      const absents = joueurs.filter(j => !j.present(t)).map(j => j.nom);
      texte(c, `${absents.join(' et ')}, ${absents.length > 1 ? 'revenez' : 'reviens'} dans l’image !`, L / 2, H * 0.46, 76, { couleur: AMBRE, largeur: L * 0.9 });
      texte(c, 'La partie t’attend', L / 2, H * 0.57, 40, { graisse: 600 });
    }
  }

  #score(c, j, x, sens) {
    const l = this.jeu.unite ? 262 : 214, tete = this.jeu.tete ?? teteJoueur, unite = this.jeu.unite ? ` ${this.jeu.unite}` : '';
    boite(c, this.jeu.theme.encre, sens > 0 ? x : x - l, 18, l, 76, 38);
    boite(c, j.couleur, sens > 0 ? x : x - 92, 18, 92, 76, 38);
    tete(c, { x: x + sens * 46, y: 56, taille: 21 }, j, { sourire: 0.8 });
    texte(c, `${j.score}${unite}`, x + sens * (92 + (l - 92) / 2), 60, 50, { contour: null, couleur: CREME, largeur: l - 116 });
  }

  #chrono(c, L) {
    const reste = Math.ceil(this.partie.reste), presse = reste <= 5 && this.decompte <= 0;
    boite(c, presse ? ROUGE : this.jeu.theme.encre, L / 2 - 62, 14, 124, 70, 35);
    texte(c, reste, L / 2, 52, 48, { contour: null });
  }
}
