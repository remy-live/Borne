// La tête d'un joueur dans un carré : prise dans l'image de la caméra, ou dessinée pour un robot.
import { reglages } from '../reglages.js';
import { accessoire } from '../dessin/accessoires.js';
import { teteJoueur } from '../dessin/pantin.js';

export const COTE = 240;

export function nouvelleToile() {
  const toile = document.createElement('canvas');
  toile.width = toile.height = COTE;
  return toile;
}

// vision : la caméra, ou null pour un joueur simulé. decore : avec l'accessoire du jeu.
export function peindreTete(toile, joueur, jeu, t, vision, decore = false) {
  const c = toile.getContext('2d'), tete = joueur.tete(t), nom = decore && reglages.accessoires ? jeu.accessoire : null;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = joueur.clair;
  c.fillRect(0, 0, COTE, COTE);
  const marge = nom ? 2.15 : 1.75; // un chapeau demande plus de place
  if (vision && tete) {
    const k = COTE / (2 * marge * tete.taille), y = tete.y + (nom ? -0.2 : 0.2) * tete.taille;
    c.setTransform(k, 0, 0, k, COTE / 2 - tete.x * k, COTE / 2 - y * k);
    vision.dessiner(c);
    accessoire(c, nom, tete, joueur, t);
  } else {
    const place = { x: COTE / 2, y: COTE * (nom ? 0.53 : 0.44), taille: COTE / 2 / marge * 1.02, angle: 0 };
    (jeu.tete ?? teteJoueur)(c, place, joueur, { sourire: 0.9 });
    accessoire(c, nom, place, joueur, t);
  }
  return toile;
}

export function portrait(joueur, jeu, t, vision) {
  const toile = peindreTete(nouvelleToile(), joueur, jeu, t, vision, true), c = toile.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'destination-in';
  c.beginPath();
  c.arc(COTE / 2, COTE / 2, COTE / 2, 0, 7);
  c.fill();
  return toile;
}
