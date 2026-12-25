// Une partie en cours : le temps, les scores et les effets communs. Les règles viennent du jeu.
//
// Un jeu est un fichier de src/jeux/ qui exporte :
//   id, nom, regle       ce que le joueur lit
//   detection            'corps' ou 'visage'
//   cadrage              'visage', 'buste' ou 'pied' : la distance à la borne
//   duree                en secondes
//   theme                { encre, accent, teinte, decor(c, L, H) } : les couleurs et le décor du jeu,
//                        et facultativement voile : une couleur posée sur l'image brute de la caméra
//   rythme               facultatif, en battements par minute
//   equipes, tete        facultatifs : noms et couleurs des équipes, tête affichée à côté des scores
//   accessoire           facultatif : nom d'un accessoire de dessin/accessoires.js, posé sur la tête
//   deux                 vrai si le jeu n'a de sens qu'à deux
//   incarne              vrai si le jeu représente lui-même les joueurs : ils ne sont pas montrés en grand
//   creer(partie)        renvoie { avancer(dt), dessiner(c) } et, si besoin :
//                          derriere(c, opacite)  ce qui se dessine entre le décor et les joueurs
//                          bilan                 { titre, detail } pour l'écran de résultat
//   robot(m, joueur, partie, dt)   fait jouer une marionnette : aperçus, tests, debug
import { reglages } from '../reglages.js';
import { AMBRE, Bulles, Eclats, ROUGE } from '../dessin/outils.js';
import { borner } from './maths.js';

export class Partie {
  // vue : ce qui porte la largeur L et la hauteur H, qui peuvent changer en cours de partie
  // imageTete(joueur, decore) : sa tête en direct, dans un carré, avec l'accessoire du jeu ou sans
  constructor(jeu, { joueurs, vue, annoncer = () => {}, imageTete }) {
    Object.assign(this, { jeu, joueurs, vue, annoncer, imageTete });
    this.solo = joueurs.length === 1;
    this.duree = jeu.duree * reglages.dureePartie;
    this.temps = 0;
    this.t = 0;
    this.eclats = new Eclats();
    this.bulles = new Bulles(this);
    for (const j of joueurs) { j.score = 0; j.habiller(jeu.equipes); }
    this.regles = jeu.creer(this);
  }

  get L() { return this.vue.L; }
  get H() { return this.vue.H; }
  get progression() { return borner(this.temps / this.duree, 0, 1); }
  get reste() { return Math.max(0, this.duree - this.temps); }
  get finie() { return this.temps >= this.duree; }

  // Place normale d'un joueur dans la largeur de l'écran
  centre(joueur) { return this.L * (this.solo ? 0.5 : this.joueurs.indexOf(joueur) ? 0.73 : 0.27); }
  // Couloir réservé à un joueur : [gauche, droite]
  couloir(joueur) {
    if (this.solo) return [this.L * 0.2, this.L * 0.8];
    return this.joueurs.indexOf(joueur) ? [this.L * 0.54, this.L * 0.9] : [this.L * 0.1, this.L * 0.46];
  }

  avancer(dt, t) {
    this.temps += dt;
    this.t = t;
    this.regles.avancer(dt);
    this.eclats.avancer(dt);
    this.bulles.avancer(dt);
  }

  dessiner(c) {
    this.regles.dessiner(c);
    this.eclats.dessiner(c);
    this.bulles.dessiner(c);
  }

  gagner(joueur, points, { x, y, mot, son } = {}) {
    joueur.score += points;
    if (x !== undefined) this.bulles.dire(mot ?? `+${points}`, x, y, AMBRE);
    this.annoncer('reussi', { joueur, points, son });
  }

  perdre(joueur, points, { x, y, mot, son } = {}) {
    joueur.score = Math.max(0, joueur.score - points);
    if (x !== undefined) this.bulles.dire(mot ?? (points ? `-${points}` : 'Aïe !'), x, y, ROUGE);
    this.annoncer('rate', { joueur, son });
  }

  photo(joueur) { this.annoncer('photo', { joueur }); }
  // Un moment à ne pas rater : ralenti, zoom, puis photo
  tempsFort(joueur) { this.annoncer('fort', { joueur }); }
}
