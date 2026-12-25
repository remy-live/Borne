// L'ordre du menu. Pour ajouter un jeu : un fichier dans ce dossier, une ligne ici.
import ecureuils from './ecureuils.js';
import oiseau from './oiseau.js';
import cadeaux from './cadeaux.js';
import haies from './haies.js';
import grimaces from './grimaces.js';
import pong from './pong.js';
import mur from './mur.js';
import disco from './disco.js';
import soleil from './soleil.js';
import gateau from './gateau.js';
import yoga from './yoga.js';
import couple from './couple.js';
import peinture from './peinture.js';
import gardien from './gardien.js';
import miroir from './miroir.js';
import rire from './rire.js';
import avion from './avion.js';

export const JEUX = [ecureuils, peinture, oiseau, cadeaux, couple, haies, grimaces, gardien, pong, rire, mur, disco, avion, soleil, gateau, miroir, yoga];

// Où se placer selon le jeu. torse et nez : taille et hauteur attendues dans l'image (écran de 900 de haut).
// marge : de combien le torse peut s'en écarter, enfants compris.
export const CADRAGES = {
  visage: { torse: 440, nez: 400, marge: [0.45, 1.5], ou: 'à un grand pas de l’écran', metres: '1,20 m' },
  buste: { torse: 270, nez: 250, marge: [0.62, 1.3], ou: 'à trois pas de l’écran', metres: '2 m' },
  pied: { torse: 205, nez: 205, marge: [0.55, 1.25], ou: 'assez loin pour voir tes pieds', metres: '2,60 m' }
};
