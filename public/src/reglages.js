// Réglages de la borne. Le panneau de debug (touche D) les modifie et les garde sur la machine.
const DEFAUT = {
  titre: 'La borne des écureuils', // affiché au menu et sous les photos
  camera: '',                      // identifiant de la webcam, vide = celle par défaut
  volume: 0.8,
  transparence: 0.8,               // masques d'écureuil : 1 = opaque
  seuilBouche: 0.11,               // ouverture de bouche à atteindre
  dureePartie: 1,                  // multiplie la durée de tous les jeux
  photosParPartie: 4
};
const CLE = 'borne.reglages';

function lire() {
  try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; }
}

export const reglages = { ...DEFAUT, ...lire() };

export function regler(nom, valeur) {
  reglages[nom] = valeur;
  try { localStorage.setItem(CLE, JSON.stringify(reglages)); } catch { /* navigation privée */ }
}
