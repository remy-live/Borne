// Prend l'image du jeu (sans les scores), ajoute un bandeau et la range sur la machine.
import { reglages } from '../reglages.js';
import { POLICE } from '../dessin/outils.js';

const PAUSE = 2.5; // secondes entre deux photos

export class Photographe {
  constructor(scene) {
    this.scene = scene;
    this.recommencer();
  }

  recommencer() {
    this.photos = [];
    this.derniere = -1e9;
    this.eclair = 0;
  }

  // Les photos automatiques sont réparties sur la partie, pas toutes prises dans les dix premières secondes
  pret(t, { progression }) {
    const permises = Math.min(reglages.photosParPartie, 1 + Math.floor(progression * reglages.photosParPartie * 1.2));
    return this.photos.length < permises && t - this.derniere > PAUSE * 1000;
  }

  // Appelé juste après le dessin du jeu. Renvoie vrai si la photo est prise.
  prendre(t, partie, manuelle = false) {
    if (!manuelle && !this.pret(t, partie)) return false;
    const { jeu } = partie;
    this.derniere = t;
    this.eclair = 1;
    const { canvas } = this.scene, bandeau = Math.round(canvas.height * 0.09);
    const image = document.createElement('canvas');
    image.width = canvas.width;
    image.height = canvas.height + bandeau;
    const c = image.getContext('2d');
    c.drawImage(canvas, 0, 0);
    c.fillStyle = '#fffaf0';
    c.fillRect(0, canvas.height, image.width, bandeau);
    c.fillStyle = jeu.theme.encre;
    c.textBaseline = 'middle';
    c.font = `800 ${bandeau * 0.55}px ${POLICE}`;
    c.fillText(reglages.titre, bandeau * 0.5, canvas.height + bandeau * 0.54);
    c.font = `600 ${bandeau * 0.4}px ${POLICE}`;
    c.textAlign = 'right';
    c.fillText(`${jeu.nom}, ${new Date().toLocaleDateString('fr-FR')}`, image.width - bandeau * 0.5, canvas.height + bandeau * 0.54);
    const photo = { image, rangee: null };
    this.photos.push(photo);
    image.toBlob(async blob => {
      try {
        const r = await fetch(`/api/photos?jeu=${encodeURIComponent(jeu.id)}`, { method: 'POST', body: blob });
        photo.rangee = r.ok;
      } catch { photo.rangee = false; }
      if (!photo.rangee) console.warn('Une photo n’a pas pu être rangée');
    }, 'image/jpeg', 0.9);
    return true;
  }

  avancer(dt) { this.eclair = Math.max(0, this.eclair - dt * 3); }

  dessinerEclair(c) {
    if (!this.eclair) return;
    c.globalAlpha = this.eclair ** 2;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, this.scene.L, this.scene.H);
    c.globalAlpha = 1;
  }
}
