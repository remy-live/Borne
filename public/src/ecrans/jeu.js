import { AMBRE, CREME, ROUGE, boite, etoile, forme, texte } from '../dessin/outils.js';
import { medaillon } from '../dessin/pantin.js';
import { reglages } from '../reglages.js';
import { borner, vers } from '../noyau/maths.js';
import { Partie } from '../noyau/partie.js';
import { nouvelleToile, peindreTete, portrait } from '../noyau/portrait.js';
import { voile } from './commun.js';

const VERSUS = 2.6;      // secondes de présentation des joueurs
const DECOMPTE = 3;
const ABSENCE = 1.5;     // secondes hors de l'image avant la pause
const ABANDON = 12;      // secondes de pause avant de s'arrêter là
const FORT = { duree: 1.05, photo: 0.5, lenteur: 0.2, zoom: 0.42 }; // un temps fort : ralenti, zoom, photo

export class EcranJeu {
  constructor(borne, jeu, joueurs) {
    Object.assign(this, { borne, jeu, joueurs });
    this.immersif = true; // les joueurs peuvent être posés dans le décor
  }

  entrer() {
    const { borne, jeu, joueurs } = this, { scene, bus, equipe, photographe, miniVideo } = borne;
    equipe.verrouiller(joueurs);
    photographe.recommencer();
    miniVideo.recommencer();
    this.toiles = new Map(joueurs.map(j => [j, nouvelleToile()]));
    this.partie = new Partie(jeu, {
      joueurs, vue: scene, annoncer: (nom, detail) => bus.annoncer(nom, detail),
      imageTete: (j, decore) => peindreTete(this.toiles.get(j), j, jeu, performance.now(), borne.camera, decore)
    });
    for (const j of joueurs) { j.repere = null; j.portrait = portrait(j, jeu, performance.now(), borne.camera); }
    this.versus = reglages.versus ? VERSUS : 0;
    this.decompte = DECOMPTE;
    this.absence = 0;
    this.enPause = false;
    this.photoDemandee = null;
    this.fort = null;
    this.arrets = [
      bus.ecouter('photo', detail => { this.photoDemandee = detail; }),
      bus.ecouter('fort', ({ joueur }) => this.#tempsFort(joueur))
    ];
    if (this.versus) bus.annoncer('versus', { jeu: jeu.id });
  }

  sortir() { for (const arreter of this.arrets) arreter(); this.borne.son.arreterRythme(); }

  get enCours() { return this.versus <= 0 && this.decompte <= 0; }
  // Vitesse du jeu pendant un temps fort
  get lenteur() { return this.fort ? FORT.lenteur : 1; }

  // Un ralenti, puis la photo. Pas de ralenti sur de la musique : on perdrait le rythme.
  #tempsFort(joueur) {
    if (this.fort || !this.borne.photographe.pret(performance.now(), this.partie)) return;
    if (reglages.ralenti && !this.jeu.rythme) this.fort = { joueur, temps: 0, prise: false, zoom: 0 };
    else this.photoDemandee = { joueur };
  }

  // dt : temps du jeu, ralenti ou non. reel : temps qui passe vraiment.
  avancer(dt, t, reel) {
    const { borne, partie, joueurs } = this, { bus } = borne;
    this.absence = joueurs.every(j => j.present(t)) ? 0 : this.absence + reel;
    if (!this.enCours) return this.#preparer(dt);
    if (this.fort) this.#ralentir(reel);
    if (this.absence > ABSENCE !== this.enPause) {
      this.enPause = !this.enPause;
      bus.annoncer(this.enPause ? 'pause' : 'reprise');
      if (!this.enPause) this.#rythme();
    }
    if (this.absence > ABSENCE + ABANDON) return partie.temps > partie.duree * 0.3 ? borne.conclure(partie) : borne.menu();
    if (this.enPause) return;
    partie.avancer(dt, t);
    if (partie.finie && !this.fort) borne.conclure(partie); // on laisse finir un ralenti
  }

  #preparer(dt) {
    const { bus } = this.borne;
    for (const j of this.joueurs) j.etalonner(1 - Math.exp(-3 * dt));
    if (this.versus > 0) {
      this.versus -= dt;
      if (this.versus <= 0) bus.annoncer('decompte', { reste: DECOMPTE });
      return;
    }
    const avant = Math.ceil(this.decompte);
    this.decompte -= dt;
    const reste = Math.ceil(this.decompte);
    if (reste !== avant && reste > 0) bus.annoncer('decompte', { reste });
    if (this.decompte <= 0) { bus.annoncer('depart', { jeu: this.jeu.id, joueurs: this.joueurs.length }); this.#rythme(); }
  }

  #ralentir(reel) {
    const f = this.fort;
    f.temps += reel;
    f.zoom = vers(f.zoom, f.temps < FORT.duree - 0.25 ? 1 : 0, 11, reel);
    if (f.temps > FORT.photo && !f.prise) { f.prise = true; this.photoDemandee = { joueur: f.joueur }; }
    if (f.temps > FORT.duree) this.fort = null;
  }

  #rythme() { if (this.jeu.rythme && this.borne.vitesse === 1) this.borne.son.lancerRythme(this.jeu.rythme, this.partie.temps); }

  commander() {}
  cliquer() {}

  // Zoom vers le joueur d'un temps fort, sans jamais montrer le bord de la scène
  cadrer(c) {
    const f = this.fort, tete = f?.joueur?.corps?.nez ?? f?.joueur?.visage;
    if (!f || !tete) return;
    const { L, H } = this.borne.scene, e = 1 + FORT.zoom * f.zoom;
    const decaler = (p, taille) => borner(taille / 2 * f.zoom + p * (1 - f.zoom) - p * e, taille - taille * e, 0);
    c.translate(decaler(tete.x, L), decaler(tete.y + H * 0.12, H));
    c.scale(e, e);
  }

  derriere(c, opacite) { this.partie.regles.derriere?.(c, opacite); }

  // La scène du jeu, photographiée telle quelle
  dessinerScene(c, t) {
    const { partie } = this, { photographe, miniVideo } = this.borne;
    if (!this.enCours) partie.t = t; // le jeu se voit déjà derrière le décompte
    partie.dessiner(c);
    if (reglages.miniVideo && this.enCours) miniVideo.capter(t);
    if (!this.photoDemandee) return;
    if (photographe.prendre(t, partie, this.photoDemandee.manuelle)) miniVideo.garder(t);
    this.photoDemandee = null;
  }

  dessiner(c, t) {
    const { borne, joueurs } = this, { L, H } = borne.scene;
    if (this.versus > 0) return this.#presenter(c, t);
    joueurs.forEach((j, i) => this.#score(c, j, i ? L - 24 : 24, i ? -1 : 1));
    this.#chrono(c, L);
    borne.photographe.dessinerEclair(c);
    if (this.decompte > 0) texte(c, Math.ceil(this.decompte), L / 2, H * 0.46, 250 * (0.85 + (this.decompte % 1) * 0.3), { couleur: AMBRE });
    if (this.enPause) {
      voile(c, L, H, 0.7, this.jeu.theme.encre);
      const absents = joueurs.filter(j => !j.present(t)).map(j => j.nom);
      texte(c, `${absents.join(' et ')}, ${absents.length > 1 ? 'revenez' : 'reviens'} dans l’image !`, L / 2, H * 0.46, 76, { couleur: AMBRE, largeur: L * 0.9 });
      texte(c, 'La partie t’attend', L / 2, H * 0.57, 40, { graisse: 600 });
    }
  }

  // Rouge contre Bleu : les deux portraits arrivent de chaque côté
  #presenter(c, t) {
    const { L, H } = this.borne.scene, { joueurs, jeu } = this, { theme } = jeu, passe = VERSUS - this.versus;
    const entree = 1 - Math.exp(-passe * 7), sortie = this.versus < 0.25 ? this.versus / 0.25 : 1, y = H * 0.44;
    c.globalAlpha = sortie;
    if (joueurs.length === 1) {
      const [j] = joueurs;
      voile(c, L, H, 1, theme.teinte);
      for (let i = 0; i < 16; i += 2) forme(c, theme.accent + '2e', () => { const a = i / 8 * Math.PI + t / 4000, b = a + Math.PI / 8; c.moveTo(L / 2, y); c.lineTo(L / 2 + Math.cos(a) * L, y + Math.sin(a) * L); c.lineTo(L / 2 + Math.cos(b) * L, y + Math.sin(b) * L); });
      medaillon(c, j, jeu, L / 2, y, 205 * (0.6 + 0.4 * entree));
      texte(c, `À toi de jouer, ${j.nom} !`, L / 2, y + 296, 84, { contour: theme.encre, largeur: L * 0.9 });
    } else {
      const [a, b] = joueurs, biais = 130;
      for (const [j, s] of [[a, -1], [b, 1]]) {
        const dx = s * (1 - entree) * L * 0.6;
        forme(c, j.couleur, () => { c.moveTo(L / 2 + s * L / 2 + dx, 0); c.lineTo(L / 2 + biais + dx, 0); c.lineTo(L / 2 - biais + dx, H); c.lineTo(L / 2 + s * L / 2 + dx, H); });
        medaillon(c, j, jeu, L / 2 + s * L * 0.27 + dx, y, 190);
        texte(c, j.nom, L / 2 + s * L * 0.27 + dx, y + 270, 92, { contour: j.ombre });
      }
      const k = Math.max(0, Math.min(1, (passe - 0.35) * 5)), r = 150 * k * (1 + Math.sin(t / 130) * 0.03);
      etoile(c, theme.encre, L / 2, y, r * 1.12, 0.2, 12, 0.76);
      etoile(c, theme.accent, L / 2, y, r, 0.2, 12, 0.76);
      if (k) texte(c, jeu.deux ? 'et' : 'contre', L / 2, y + 4, 62 * k, { contour: null, couleur: theme.encre });
    }
    texte(c, jeu.nom, L / 2, H - 78, 54, { contour: theme.encre, couleur: theme.accent, largeur: L * 0.9 });
    c.globalAlpha = 1;
  }

  #score(c, j, x, sens) {
    const { unite, theme } = this.jeu, l = unite ? 262 : 214;
    boite(c, theme.encre, sens > 0 ? x : x - l, 18, l, 76, 38);
    texte(c, `${j.score}${unite ? ` ${unite}` : ''}`, x + sens * (92 + (l - 92) / 2), 60, 50, { contour: null, couleur: CREME, largeur: l - 116 });
    medaillon(c, j, this.jeu, x + sens * 44, 56, 42);
  }

  #chrono(c, L) {
    const reste = Math.ceil(this.partie.reste), presse = reste <= 5 && this.enCours;
    boite(c, presse ? ROUGE : this.jeu.theme.encre, L / 2 - 62, 14, 124, 70, 35);
    texte(c, reste, L / 2, 52, 48, { contour: null });
  }
}
