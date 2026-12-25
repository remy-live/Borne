import { auHasard, borner, melanger } from '../noyau/maths.js';
import { contenu } from '../noyau/contenu.js';
import { boudoir } from '../dessin/decor.js';
import { CREME, ROUGE, VERT, anneau, boite, forme, texte, trait } from '../dessin/outils.js';
import { medaillon } from '../dessin/pantin.js';

// Une manche : on lit, on compte jusqu'à trois, on lève le bras, on compare
const PHASES = { lire: 3.6, compter: 2.1, lever: 1.1, comparer: 2.2 };
const SUIVANTE = { lire: 'compter', compter: 'lever', lever: 'comparer', comparer: 'lire' };

// Le bras levé désigne quelqu'un : à gauche Rouge, à droite Bleu, pour les deux joueurs
function choixDe({ corpsBrut: p, torse }) {
  if (!p) return null;
  const seuil = p.nez.y + torse * 0.1, g = p.mainG.y < seuil, d = p.mainD.y < seuil;
  return g === d ? null : g ? 0 : 1;
}

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.liste = melanger(contenu('questions'));
    this.numero = -1;
    this.accords = this.jugees = 0;
    this.#phase('lire');
  }

  #phase(nom) {
    if (nom === 'lire') this.numero++;
    this.phase = nom;
    this.debut = this.partie.temps;
    if (nom === 'lire') this.choix = [null, null];
    if (nom === 'comparer') this.#comparer();
  }

  get question() { return this.liste[this.numero % this.liste.length]; }

  avancer() {
    const { partie } = this, passe = partie.temps - this.debut;
    if (this.phase === 'compter') {
      const n = Math.floor(passe / 0.7);
      if (n !== this.compte) { this.compte = n; partie.annoncer('bruit', { son: 'rebond' }); }
    } else this.compte = -1;
    // On garde le dernier bras levé avant la fin : lever trop tôt puis changer d'avis reste possible
    if (this.phase === 'lever' || (this.phase === 'compter' && passe > 1.6)) partie.joueurs.forEach((j, i) => { this.choix[i] = choixDe(j) ?? this.choix[i]; });
    if (passe > PHASES[this.phase]) this.#phase(SUIVANTE[this.phase]);
  }

  #comparer() {
    const { partie } = this, [a, b] = this.choix, { L } = partie;
    this.accord = a === null || b === null ? null : a === b;
    if (this.accord === null) return partie.bulles.dire('Il faut lever un bras !', L / 2, 460, ROUGE, 70);
    this.jugees++;
    if (this.accord) {
      this.accords++;
      for (const j of partie.joueurs) { j.score++; partie.eclats.jeter(j.corps?.nez.x ?? L / 2, 300, ['#ff4f7d', '#ffc2d6', '#fffaf0'], { nombre: 26, force: 640, taille: 13 }); }
      partie.annoncer('reussi', { joueur: partie.joueurs[a], son: 'coeur' });
      partie.photo(partie.joueurs[a]);
    } else {
      partie.annoncer('rate', { joueur: partie.joueurs[a] });
      partie.tempsFort(auHasard(partie.joueurs));
    }
  }

  get bilan() {
    const part = this.jugees ? Math.round(this.accords / this.jugees * 100) : 0;
    const mot = part >= 80 ? 'Vous vous connaissez par cœur' : part >= 50 ? 'Il y a encore des surprises' : 'Il va falloir discuter';
    return { titre: `Complicité : ${part} %`, detail: `${mot}. ${this.accords} accord${this.accords > 1 ? 's' : ''} sur ${this.jugees}` };
  }

  dessiner(c) {
    const { partie, phase } = this, { L, H } = partie, { encre, accent } = partie.jeu.theme, passe = partie.temps - this.debut;
    // Les deux réponses possibles, en haut à gauche et à droite
    partie.joueurs.forEach((j, i) => {
      const x = i ? L - 120 : 120, vote = phase === 'comparer' ? this.choix.filter(q => q === i).length : 0;
      medaillon(c, j, partie.jeu, x, 208, 76 + vote * 9 + (phase === 'lever' ? Math.sin(partie.temps * 14) * 5 : 0));
      texte(c, j.nom, x, 322, 44, { contour: encre });
      if (phase === 'lire' || phase === 'compter') this.#fleche(c, x, 378 + Math.sin(partie.temps * 5) * 7, j.couleur);
    });
    const l = Math.min(L - 520, 940), y = H - 214, h = 132;
    boite(c, encre, L / 2 - l / 2, y, l, h, 34);
    boite(c, CREME, L / 2 - l / 2 + 7, y + 7, l - 14, h - 14, 28);
    texte(c, this.question, L / 2, y + h / 2 + 4, 52, { contour: null, couleur: encre, largeur: l - 70 });
    if (phase === 'lire') texte(c, 'Attendez le signal…', L / 2, y + h + 40, 36, { graisse: 600, contour: encre });
    if (phase === 'compter') texte(c, Math.min(3, Math.floor(passe / 0.7) + 1), L / 2, 430, 210 * (1.15 - passe % 0.7 * 0.4), { couleur: accent, contour: encre });
    if (phase === 'lever') texte(c, 'Levez le bras !', L / 2, 420, 116 + Math.sin(partie.temps * 20) * 5, { couleur: accent, contour: encre });
    if (phase === 'comparer' && this.accord !== null) {
      texte(c, this.accord ? 'D’accord !' : 'Pas d’accord !', L / 2, 420, 116, { couleur: this.accord ? VERT : ROUGE, contour: CREME });
      partie.joueurs.forEach((j, i) => { if (j.corps) anneau(c, partie.joueurs[this.choix[i]].couleur, j.corps.nez.x, j.corps.nez.y, j.torse * 0.62, 15); });
    }
  }

  #fleche(c, x, y, couleur) {
    forme(c, CREME, () => { c.moveTo(x, y - 40); c.lineTo(x + 42, y + 8); c.lineTo(x - 42, y + 8); });
    trait(c, CREME, 30, [{ x, y: y + 6 }, { x, y: y + 34 }]);
    forme(c, couleur, () => { c.moveTo(x, y - 28); c.lineTo(x + 28, y + 3); c.lineTo(x - 28, y + 3); });
    trait(c, couleur, 17, [{ x, y: y + 2 }, { x, y: y + 34 }]);
  }
}

export default {
  id: 'couple',
  nom: 'Qui de nous deux ?',
  regle: 'Au signal, lève le bras du côté de ta réponse. Êtes-vous d’accord ?',
  detection: 'corps',
  cadrage: 'buste',
  duree: 81,
  deux: true,
  accessoire: 'coeurs',
  theme: { encre: '#5c1235', accent: '#ffd98a', teinte: '#d6336c', decor: boudoir },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const { phase, numero, debut } = partie.regles, passe = partie.temps - debut;
    if (!j.corps || !(phase === 'lever' || (phase === 'comparer' && passe < 1.3))) return;
    // Presque toujours d'accord : Bleu change d'avis une fois sur trois
    const cote = (numero % 2 + (j.numero && numero % 3 === 2 ? 1 : 0)) % 2 ? 1 : -1;
    m[cote < 0 ? 'cibleG' : 'cibleD'] = { x: j.epaules.x + cote * j.torse * 0.55, y: j.corps.nez.y - j.torse * borner(0.35 + passe, 0.35, 0.6) };
  }
};
