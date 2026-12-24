// Toute la borne dessine dans une hauteur de 900 unités ; la largeur suit la forme de l'écran.
export const H = 900;
const LIGNES_MAX = 1080; // au-delà, on perd en fluidité sans gagner à l'œil

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d', { alpha: false });
    this.H = H;
    addEventListener('resize', () => this.redimensionner());
    this.redimensionner();
  }

  redimensionner() {
    this.L = Math.round(H * innerWidth / innerHeight);
    this.echelle = Math.min(innerHeight * (devicePixelRatio || 1), LIGNES_MAX) / H;
    this.canvas.width = Math.round(this.L * this.echelle);
    this.canvas.height = Math.round(H * this.echelle);
  }

  preparer() {
    this.c.setTransform(this.echelle, 0, 0, this.echelle, 0, 0);
    this.c.globalAlpha = 1;
    return this.c;
  }

  // Position de la souris -> unités de la scène
  convertir(e) {
    const b = this.canvas.getBoundingClientRect(); // le panneau de debug réduit la scène
    return { x: (e.clientX - b.x) / b.width * this.L, y: (e.clientY - b.y) / b.height * H };
  }
}
