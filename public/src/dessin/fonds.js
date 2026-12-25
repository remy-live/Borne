// Garde chaque décor en image : le redessiner à chaque fois coûterait cher pour rien.
const FINESSE = 1.2; // pixels par unité de scène
const images = new Map();

export function dessinerDecor(c, jeu, L, H) {
  let image = images.get(jeu.id);
  if (!image || image.largeur !== L) {
    const toile = document.createElement('canvas');
    toile.width = Math.round(L * FINESSE);
    toile.height = Math.round(H * FINESSE);
    const k = toile.getContext('2d', { alpha: false });
    k.scale(FINESSE, FINESSE);
    jeu.theme.decor(k, L, H);
    image = { toile, largeur: L };
    images.set(jeu.id, image);
  }
  c.drawImage(image.toile, 0, 0, L, H);
}
