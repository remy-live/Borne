// Réglages de la borne. Le panneau de debug (touche D) les modifie et les garde sur la machine.
const DEFAUT = {
  titre: 'La borne à jeux',        // affiché au menu et sous les photos
  camera: '',                      // identifiant de la webcam, vide = celle par défaut
  volume: 0.8,
  transparence: 0.8,               // masques d'écureuil : 1 = opaque
  seuilBouche: 0.11,               // ouverture de bouche à atteindre
  dureePartie: 1,                  // multiplie la durée de tous les jeux
  photosParPartie: 4,
  detourage: true,                 // pose les joueurs dans le décor du jeu
  contour: true,                   // liseré blanc autour des joueurs détourés
  accessoires: true,               // chapeaux et lunettes
  ralenti: true,                   // ralenti et zoom sur les temps forts
  versus: true,                    // écran « Rouge contre Bleu »
  miniVideo: true,                 // deux secondes en va-et-vient à la fin
  jeuxCaches: [],                  // identifiants des jeux retirés du menu
  morceau: '',                     // nom du morceau choisi pour le disco, vide = rythme de la borne
  tempo: 120,                      // battements par minute de ce morceau
  departMorceau: 0                 // secondes avant son premier temps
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
