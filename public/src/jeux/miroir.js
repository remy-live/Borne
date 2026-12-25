import { auHasard, borner, vers } from '../noyau/maths.js';
import { noterPose } from '../noyau/poses.js';
import { REPOS, construire, mesurerPose } from '../noyau/squelette.js';
import { theatre } from '../dessin/decor.js';
import { CREME, anneau, boite, texte, voiler } from '../dessin/outils.js';
import { guide, silhouette } from '../dessin/pantin.js';

const PHASES = { inventer: 4.5, copier: 5.5, juger: 1.7 };
const SUIVANTE = { inventer: 'copier', copier: 'juger', juger: 'inventer' };
const ANGLES = [-160, -125, -90, -50, -15]; // directions franches, faciles à lire

// Une pose franche au hasard : la borne en invente quand on joue seul, les robots aussi
function inventer() {
  const bras = s => { const a = auHasard(ANGLES); return [s * -a, s * -(auHasard([a, a, a - 90, a + 90]))]; };
  const jambes = auHasard([[REPOS.jambeG, REPOS.jambeD], [[-26, -26], [26, 26]], [[-60, -4], [60, 4]], [[-4, 0], [62, -40]]]);
  return { torse: auHasard([0, 0, -16, 16]), brasG: bras(-1), brasD: bras(1), jambeG: jambes[0], jambeD: jambes[1] };
}

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.tour = -1;
    this.#phase('inventer');
  }

  #phase(nom) {
    const { partie } = this;
    if (nom === 'inventer') { this.tour++; this.idee = inventer(); this.modele = null; }
    // Seul, la borne invente : on passe vite à la copie
    this.duree = nom === 'inventer' && partie.solo ? 1.2 : PHASES[nom];
    if (nom === 'copier') {
      this.modele = this.meneur?.corps ? mesurerPose(this.meneur.corps) : this.idee;
      this.score = this.meilleur = 0;
      this.note = null;
      partie.annoncer('bruit', { son: 'saut' });
    }
    this.phase = nom;
    this.debut = partie.temps;
    if (nom === 'juger') this.#juger();
  }

  get meneur() { return this.partie.solo ? null : this.partie.joueurs[this.tour % 2]; }
  get copieur() { return this.partie.solo ? this.partie.joueurs[0] : this.partie.joueurs[(this.tour + 1) % 2]; }

  avancer(dt) {
    const { partie, copieur: j } = this;
    if (this.phase === 'copier' && j.corps) {
      this.note = noterPose(j.corps, this.modele);
      this.score = vers(this.score, this.note.score, 10, dt);
      if (partie.temps - this.debut > 0.8) this.meilleur = Math.max(this.meilleur, this.score);
    }
    const parfait = this.phase === 'copier' && this.meilleur > 0.94;
    if (parfait || partie.temps - this.debut > this.duree) this.#phase(SUIVANTE[this.phase]);
  }

  #juger() {
    const { partie, copieur: j, meneur } = this, points = Math.round(10 * borner((this.meilleur - 0.45) / 0.47, 0, 1));
    const o = { x: j.corps?.nez.x ?? partie.centre(j), y: (j.corps?.nez.y ?? 300) - 120 };
    if (points >= 4) {
      partie.gagner(j, points, { ...o, mot: points === 10 ? 'Copie parfaite ! +10' : `+${points}`, son: points > 7 ? 'coeur' : undefined });
      partie.eclats.jeter(o.x, o.y + 90, ['#ffc43d', CREME, j.couleur], { nombre: 26, force: 600 });
      partie.photo(j);
    } else { // trop difficile : les points vont à celui qui a inventé
      partie.perdre(j, 0, { ...o, mot: 'Raté !' });
      if (meneur) partie.gagner(meneur, 3, { x: meneur.corps?.nez.x ?? partie.centre(meneur), y: o.y, mot: 'Trop dur ! +3' });
      partie.tempsFort(j);
    }
  }

  derriere(c) { // la silhouette à imiter, dans le miroir du copieur
    if (this.phase !== 'copier') return;
    const { partie, copieur: j } = this, torse = j.torse || 205;
    const p = construire(this.modele, { x: j.corps ? j.hanches.x : partie.centre(j), sol: Math.min(partie.H - 30, j.corps ? Math.max(j.corps.chevilleG.y, j.corps.chevilleD.y) : 840), torse });
    silhouette(c, p, voiler(partie.jeu.theme.accent, 0.95), 1.95);
    silhouette(c, p, voiler(partie.jeu.theme.teinte, 0.9), 1.65);
  }

  dessiner(c) {
    const { partie, meneur, copieur } = this, { L, H } = partie, { encre, accent } = partie.jeu.theme;
    const reste = 1 - (partie.temps - this.debut) / this.duree;
    const mot = this.phase === 'inventer' ? (meneur ? `${meneur.nom}, invente une pose !` : 'Regarde bien…')
      : this.phase === 'copier' ? `${partie.solo ? 'Copie la pose' : `${copieur.nom}, copie`} !` : 'Et voilà !';
    // Entre les deux joueurs, ou à côté du joueur seul : jamais devant un visage
    const l = Math.min(L * 0.28, 450), x = partie.solo ? L * 0.19 : L / 2, y = partie.solo ? 250 : 100;
    boite(c, encre, x - l / 2, y, l, 84, 42);
    texte(c, mot, x, y + 45, 42, { contour: null, largeur: l - 60 });
    boite(c, voiler(CREME, 0.25), x - l / 2 + 40, y + 92, l - 80, 12, 6);
    boite(c, accent, x - l / 2 + 40, y + 92, (l - 80) * Math.max(0, reste), 12, 6);
    if (this.phase === 'inventer' && meneur?.corps) {
      const n = Math.ceil(reste * this.duree);
      anneau(c, accent, meneur.corps.nez.x, meneur.corps.nez.y, meneur.torse * 0.6, 13, reste);
      if (n <= 3) texte(c, n, x, H * 0.48, 170, { couleur: accent, contour: encre });
    }
    if (this.phase === 'copier') {
      if (meneur?.corps) anneau(c, voiler(accent, 0.6), meneur.corps.nez.x, meneur.corps.nez.y, meneur.torse * 0.6, 9);
      if (copieur.corps && this.note) guide(c, copieur.corps, this.note.os, copieur.torse * 0.07);
      texte(c, `${Math.round(100 * borner(this.score, 0, 1))} %`, x, H * 0.52, 110, { couleur: this.score > 0.8 ? '#7ed957' : CREME, contour: encre });
    }
  }
}

export default {
  id: 'miroir',
  nom: 'Le miroir',
  regle: 'L’un invente une pose, l’autre la copie. Puis on échange !',
  detection: 'corps',
  cadrage: 'pied',
  duree: 71,
  accessoire: 'hautDeForme',
  theme: { encre: '#3a1258', accent: '#ffc43d', teinte: '#7a2a9c', decor: theatre },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const { phase, debut, meneur, idee, modele, tour } = partie.regles, passe = partie.temps - debut;
    if (j === meneur) m.poseVoulue = phase === 'juger' || (phase === 'inventer' && passe < 1) ? null : idee;
    else if (phase === 'copier' && passe > 1.1) m.poseVoulue = tour % 5 === 3 ? inventerFaux(modele) : modele;
    else if (phase === 'juger') m.poseVoulue = m.derniere;
    m.derniere = m.poseVoulue;
  }
};

const inventerFaux = modele => ({ ...modele, brasG: REPOS.brasG, brasD: [60, 0] }); // le robot se trompe parfois
