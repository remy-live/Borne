// Chef d'orchestre : quel écran est affiché, qui fournit les joueurs, dans quel ordre on dessine.
import { CADRAGES } from '../jeux/index.js';
import { reglages } from '../reglages.js';
import { accessoire } from '../dessin/accessoires.js';
import { dessinerDecor } from '../dessin/fonds.js';
import { ovale } from '../dessin/outils.js';
import { bonhomme } from '../dessin/pantin.js';
import { EcranJeu } from '../ecrans/jeu.js';
import { EcranMenu } from '../ecrans/menu.js';
import { EcranPlacement } from '../ecrans/placement.js';
import { EcranResultat } from '../ecrans/resultat.js';
import { placerMarionnettes } from './simulateur.js';

const NOUVEL_ESSAI = 4000; // ms entre deux tentatives de rallumer la caméra

export class Borne {
  constructor({ scene, vision, equipe, bus, son, photographe, miniVideo }) {
    Object.assign(this, { scene, vision, equipe, bus, son, photographe, miniVideo });
    this.source = 'camera';   // 'camera', 'souris' ou 'robots'
    this.simules = 2;         // nombre de joueurs simulés
    this.vitesse = 1;
    this.marionnettes = [];
    this.pilote = null;       // le panneau de debug y branche la souris
    this.essai = 0;
    this.accueil = new EcranMenu(this);
    this.ecran = this.accueil;
    this.ecran.entrer();
  }

  get jeu() { return this.ecran.jeu ?? null; }
  // La caméra si c'est elle qui montre les joueurs, sinon null
  get camera() { return this.source === 'camera' && this.vision.utilisable ? this.vision : null; }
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

  #installer(cadrage = (this.ecran instanceof EcranMenu ? null : this.ecran.jeu?.cadrage) ?? 'buste') {
    this.marionnettes = this.source === 'camera' ? [] : placerMarionnettes(this.simules, this.scene.L, CADRAGES[cadrage]);
  }

  // Lance un jeu sans passer par le placement
  lancerDirect(jeu) {
    const t = performance.now();
    if (this.source !== 'camera') {
      this.#installer(jeu.cadrage);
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
      if (!manuel && partie && this.ecran.enCours) partie.jeu.robot(m, j, partie, dt);
      m.avancer(dt);
      m.nourrir(j, t);
    });
  }

  // --- Boucle ---

  avancer(dt, t) {
    const { ecran } = this, enJeu = ecran instanceof EcranJeu, rapide = dt * (enJeu ? this.vitesse * this.ecran.lenteur : 1);
    if (this.source === 'camera') {
      this.vision.chercher(t, {
        visages: enJeu && this.jeu.detection === 'visage',
        decouper: enJeu && reglages.detourage && !this.jeu.incarne, contour: reglages.contour,
        aDeux: ecran instanceof EcranPlacement || (enJeu && ecran.joueurs.length === 2)
      });
      if (this.vision.etat === 'erreur' && t - this.essai > NOUVEL_ESSAI) { this.essai = t; this.vision.allumer(reglages.camera); }
    } else this.#animer(rapide, t);
    // Au ralenti, les vrais joueurs, eux, bougent toujours à leur vitesse
    for (const j of this.equipe.joueurs) j.avancer(this.source === 'camera' ? dt : rapide, t);
    this.ecran.avancer(rapide, t, dt);
    this.photographe.avancer(dt);
  }

  dessiner(t) {
    const c = this.scene.preparer(), { L, H } = this.scene, { ecran, jeu, camera } = this;
    const incarne = ecran.immersif && jeu.incarne, detoure = camera && !incarne && ecran.immersif && reglages.detourage && camera.detourageFiable(t);
    const direct = camera && !incarne && !detoure; // l'image de la caméra en plein écran
    c.save();
    ecran.cadrer?.(c);
    if (direct) {
      camera.dessiner(c);
      if (ecran.immersif && jeu.theme.voile) { c.fillStyle = jeu.theme.voile; c.fillRect(0, 0, L, H); }
    }
    else dessinerDecor(c, jeu, L, H);
    ecran.derriere?.(c, direct ? 0.72 : 1);
    if (detoure) { this.#ombres(c, t); camera.dessinerJoueurs(c, t); }
    const presents = incarne ? [] : this.equipe.presents(t).filter(j => j.corps);
    if (this.source !== 'camera') for (const j of presents) bonhomme(c, j);
    if (ecran.immersif && reglages.accessoires) for (const j of presents) accessoire(c, jeu.accessoire, j.tete(t), j, t);
    ecran.dessinerScene?.(c, t);
    c.restore();
    ecran.dessiner(c, t);
    return c;
  }

  // Une ombre sous les pieds : sans elle, un joueur détouré a l'air de flotter
  #ombres(c, t) {
    for (const j of this.equipe.presents(t)) {
      const { chevilleG: g, chevilleD: d } = j.corps ?? {};
      if (g && Math.min(g.v, d.v) > 0.5) ovale(c, 'rgba(20,16,40,.28)', (g.x + d.x) / 2, Math.max(g.y, d.y) + j.torse * 0.1, Math.abs(d.x - g.x) / 2 + j.torse * 0.38, j.torse * 0.1);
    }
  }

  commander(ordre) { this.ecran.commander(ordre); }
  cliquer(point) { this.ecran.cliquer(point); }
}
