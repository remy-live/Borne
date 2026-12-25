// Les jeux annoncent ce qui se passe, sans savoir qui écoute : le son, les photos,
// le journal de debug et, plus tard, l'Arduino des lumières.
//
// Annonces : menu, choix {jeu}, placement {jeu}, decompte {reste}, depart {jeu},
//   reussi {joueur}, rate {joueur}, photo {joueur}, fort {joueur}, bruit {son}, pause, reprise, fin {jeu}, victoire {joueur}
export class Bus {
  #ecouteurs = new Map();

  // nom = '*' pour tout recevoir
  ecouter(nom, fonction) {
    if (!this.#ecouteurs.has(nom)) this.#ecouteurs.set(nom, new Set());
    this.#ecouteurs.get(nom).add(fonction);
    return () => this.#ecouteurs.get(nom).delete(fonction);
  }

  annoncer(nom, detail = {}) {
    for (const cle of [nom, '*'])
      for (const f of this.#ecouteurs.get(cle) ?? []) f(detail, nom);
  }
}
