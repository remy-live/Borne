// Chef d'orchestre : quel écran est affiché, qui fournit les joueurs, dans quel ordre on dessine.
import { CADRAGES } from '../jeux/index.js';
import { reglages } from '../reglages.js';
import { clairiere } from '../dessin/decor.js';
import { ecureuil } from '../dessin/pantin.js';
import { EcranJeu } from '../ecrans/jeu.js';
import { EcranMenu } from '../ecrans/menu.js';
import { EcranPlacement } from '../ecrans/placement.js';
import { EcranResultat } from '../ecrans/resultat.js';
import { placerMarionnettes } from './simulateur.js';

const NOUVEL_ESSAI = 4000; // ms entre deux tentatives de rallumer la caméra

export class Borne {
  constructor({ scene, vision, equipe, bus, son, photographe }) {
    Object.assign(this, { scene, vision, equipe, bus, son, photographe });
    this.source = 'camera';   // 'camera', 'souris' ou 'robots'
    this.simules = 2;         // nombre de joueurs simulés
    this.vitesse = 1;
    this.marionnettes = [];
    this.pilote = null;       // le panneau de debug y branche la souris
    this.essai = 0;
    this.images = 0;
    this.accueil = new EcranMenu(this);
    this.ecran = this.accueil;
    this.ecran.entrer();
  }

  get jeu() { return this.ecran.jeu ?? null; }
  get partie() { return this.ecran instanceof EcranJeu ? this.ecran.partie : null; }

  #aller(ecran) {
    this.ecran.sortir?.();
    this.ecran = ecran;
    this.#installer();
    ecran.entrer();
  }

  menu(ordre) {
    this.#aller(this.accueil);
    this.bus.annoncer('menu');
    if (ordre) this.accueil.commander(ordre);
  }

  placer(jeu) {
    this.bus.annoncer('choix', { jeu: jeu.id });
    this.#aller(new EcranPlacement(this, jeu));
  }

  jouer(jeu, joueurs) { this.#aller(new EcranJeu(this, jeu, joueurs)); }

  conclure(partie) {
    this.bus.annoncer('fin', { jeu: partie.jeu.id, scores: partie.joueurs.map(j => j.score) });
    this.#aller(new EcranResultat(this, partie));
  }

  // --- Joueurs simulés ---

  simuler(source, nombre = this.simules) {
    this.source = source;
    this.simules = nombre;
    for (const j of this.equipe.joueurs) j.oublier();
    this.#installer();
  }

  #installer() {
    const cadrage = CADRAGES[this.ecran instanceof EcranMenu ? 'buste' : this.ecran.jeu?.cadrage ?? 'buste'];
    this.marionnettes = this.source === 'camera' ? [] : placerMarionnettes(this.simules, this.scene.L, cadrage);
  }

  // Lance un jeu sans passer par le placement
  lancerDirect(jeu) {
    const t = performance.now();
    if (this.source !== 'camera') {
      this.ecran = { jeu }; // pour installer les marionnettes au bon cadrage
      this.#installer();
      this.marionnettes.forEach((m, i) => { this.equipe.joueurs[i].oublier(); m.nourrir(this.equipe.joueurs[i], t); });
    }
    const joueurs = this.equipe.presents(t);
    if (joueurs.length) this.jouer(jeu, joueurs);
    return joueurs.length > 0;
  }

  #animer(dt, t) {
    this.marionnettes.forEach((m, i) => {
      const j = this.equipe.joueurs[i], { partie } = this;
      m.relacher();
      const manuel = this.source === 'souris' && i === 0 && this.pilote?.(m, j, this, dt);
      if (!manuel && partie && this.ecran.decompte <= 0) partie.jeu.robot(m, j, partie, dt);
      m.avancer(dt);
      m.nourrir(j, t);
    });
  }

  // --- Boucle ---

  avancer(dt, t) {
    const enJeu = this.ecran instanceof EcranJeu, rapide = dt * (enJeu ? this.vitesse : 1);
    if (this.source === 'camera') {
      this.vision.chercher(t, enJeu && this.jeu.detection === 'visage');
      if (this.vision.etat === 'erreur' && t - this.essai > NOUVEL_ESSAI) { this.essai = t; this.vision.allumer(reglages.camera); }
    } else this.#animer(rapide, t);
    for (const j of this.equipe.joueurs) j.avancer(rapide, t);
    this.ecran.avancer(rapide, t);
    this.photographe.avancer(dt);
  }

  dessiner(t) {
    const c = this.scene.preparer(), { L, H } = this.scene;
    if (this.source === 'camera' && this.vision.utilisable) this.vision.dessiner(c);
    else clairiere(c, L, H);
    if (this.source !== 'camera') for (const j of this.equipe.presents(t)) if (j.corps) ecureuil(c, j);
    this.ecran.dessiner(c, t);
    return c;
  }

  commander(ordre) { this.ecran.commander(ordre); }
  cliquer(point) { this.ecran.cliquer(point); }
}
