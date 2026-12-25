// Découpe les joueurs dans l'image de la caméra, à partir des masques de MediaPipe.
// Le liseré blanc façon autocollant n'est pas que joli : il cache les bords un peu flous.
const BAS = 0.35, HAUT = 0.7;   // confiance en dessous de laquelle on efface, au-dessus de laquelle on garde
const FINESSE = 640;            // largeur du masque commun
const LISERE = 0.0075;          // épaisseur, en part de la hauteur de l'image
// Os à suivre (numéros MediaPipe) : au-delà d'une certaine distance, ce n'est plus le joueur
const OS = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 24], [12, 23], [11, 13], [13, 15], [15, 19], [12, 14], [14, 16], [16, 20],
  [23, 25], [25, 27], [27, 31], [24, 26], [26, 28], [28, 32]];
const AUTOUR = 0.62, TETE = 0.6; // largeur gardée autour des os et rayon autour du nez, en torses

const OPACITE = new Uint8ClampedArray(256).map((_, i) => {
  const k = Math.min(1, Math.max(0, (i / 255 - BAS) / (HAUT - BAS)));
  return 255 * k * k * (3 - 2 * k);
});

export class Decoupeur {
  constructor() {
    this.pixels = new Map(); // une image de travail par taille de masque
    for (const nom of ['brut', 'masque', 'zone', 'personnes', 'sortie']) this[nom] = new OffscreenCanvas(1, 1).getContext('2d');
  }

  #ajuster(c, l, h) { if (c.canvas.width !== l || c.canvas.height !== h) { c.canvas.width = l; c.canvas.height = h; } }

  // Réunit les masques en une seule forme blanche. Celui d'un joueur vu de près ne couvre que son cadre.
  #peindreMasque(masques, proportion) {
    const { brut, masque } = this, L = FINESSE, H = Math.round(FINESSE * proportion);
    this.#ajuster(masque, L, H);
    masque.clearRect(0, 0, L, H);
    for (const { l, h, valeurs, cadre } of masques) {
      const cle = `${l}x${h}`, n = l * h;
      if (!this.pixels.has(cle)) this.pixels.set(cle, new ImageData(new Uint8ClampedArray(n * 4).fill(255), l, h));
      const image = this.pixels.get(cle), p = image.data;
      for (let i = 0; i < n; i++) p[i * 4 + 3] = OPACITE[valeurs[i] * 255 | 0];
      this.#ajuster(brut, l, h);
      brut.putImageData(image, 0, 0);
      masque.drawImage(brut.canvas, cadre.x * L, cadre.y * H, cadre.l * L, cadre.h * H);
    }
  }

  // Sur un fond chargé, le modèle garde parfois un meuble : on ne retient que le voisinage du squelette
  #limiter(corps) {
    const { zone, masque } = this, { width: l, height: h } = masque.canvas;
    this.#ajuster(zone, l, h);
    zone.clearRect(0, 0, l, h);
    zone.lineCap = 'round';
    for (const { points } of corps) {
      const p = i => [points[i].x * l, points[i].y * h];
      const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = [11, 12, 23, 24].map(p);
      const torse = Math.max(Math.hypot((ax + bx - cx - dx) / 2, (ay + by - cy - dy) / 2), Math.hypot(ax - bx, ay - by) * 1.39);
      zone.lineWidth = torse * AUTOUR;
      zone.beginPath();
      for (const [i, j] of OS) { zone.moveTo(...p(i)); zone.lineTo(...p(j)); }
      zone.stroke();
      const [nx, ny] = p(0);
      zone.beginPath();
      zone.arc(nx, ny - torse * 0.08, torse * TETE, 0, 7);
      zone.fill();
    }
    masque.globalCompositeOperation = 'destination-in';
    masque.drawImage(zone.canvas, 0, 0);
    masque.globalCompositeOperation = 'source-over';
  }

  decouper(image, corps, contour) {
    const { masque, personnes, sortie } = this, { width: l, height: h } = image;
    this.#peindreMasque(corps.map(j => j.masque).filter(Boolean), h / l);
    this.#limiter(corps);
    this.#ajuster(personnes, l, h);
    this.#ajuster(sortie, l, h);
    personnes.globalCompositeOperation = 'copy';
    personnes.drawImage(image, 0, 0);
    personnes.globalCompositeOperation = 'destination-in';
    personnes.drawImage(masque.canvas, 0, 0, l, h);
    sortie.clearRect(0, 0, l, h);
    if (contour) {
      const e = h * LISERE;
      for (let i = 0; i < 12; i++) sortie.drawImage(masque.canvas, Math.cos(i / 6 * Math.PI) * e, Math.sin(i / 6 * Math.PI) * e, l, h);
    }
    sortie.drawImage(personnes.canvas, 0, 0);
    return sortie.canvas.transferToImageBitmap();
  }
}
