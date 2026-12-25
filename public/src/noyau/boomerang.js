// Mini-vidéo : la dernière seconde avant un moment fort, jouée en va-et-vient.
import { reglages } from '../reglages.js';
import { POLICE } from '../dessin/outils.js';

const IMAGES = 16, CADENCE = 1000 / 15; // ms entre deux images
const APRES = 350;                      // ms gardés après la photo
const L = 640, H = 360, BANDEAU = 40;
const BOUCLES = 2;
const FORMATS = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];

export class Boomerang {
  constructor(scene) {
    this.scene = scene;
    this.film = this.#pellicule();   // en cours d'enregistrement, tourne en rond
    this.garde = this.#pellicule();  // la séquence retenue
    this.recommencer();
  }

  #pellicule() {
    return Array.from({ length: IMAGES }, () => {
      const c = document.createElement('canvas');
      c.width = L; c.height = H;
      return c;
    });
  }

  recommencer() { this.numero = 0; this.derniere = 0; this.finA = 0; this.pret = false; this.rangee = null; }

  // Appelé juste après le dessin du jeu, sans les scores
  capter(t) {
    if (t - this.derniere < CADENCE) return;
    this.derniere = t;
    this.film[this.numero++ % IMAGES].getContext('2d').drawImage(this.scene.canvas, 0, 0, L, H);
    if (!this.finA || t < this.finA || this.numero < IMAGES) return;
    this.finA = 0;
    // La pellicule tourne en rond : on remet les images dans l'ordre et on échange les deux bobines
    const debut = this.numero % IMAGES, ordre = [...this.film.slice(debut), ...this.film.slice(0, debut)];
    this.film = this.garde;
    this.garde = ordre;
    this.pret = true;
  }

  garder(t) { this.finA = t + APRES; }

  image(t) {
    const tour = IMAGES * 2 - 2, i = Math.floor(t / CADENCE) % tour;
    return this.garde[i < IMAGES ? i : tour - i];
  }

  // Enregistre la séquence pendant que l'écran de résultat s'affiche
  async enregistrer(jeu) {
    const format = FORMATS.find(f => window.MediaRecorder?.isTypeSupported(f));
    if (!this.pret || !format) return;
    const toile = document.createElement('canvas'), images = this.garde;
    toile.width = L; toile.height = H + BANDEAU;
    const c = toile.getContext('2d');
    c.fillStyle = '#fffaf0';
    c.fillRect(0, 0, L, H + BANDEAU);
    c.fillStyle = jeu.theme.encre;
    c.font = `800 22px ${POLICE}`;
    c.textBaseline = 'middle';
    c.fillText(reglages.titre, 16, H + BANDEAU / 2 + 2);
    const peindre = i => { const tour = IMAGES * 2 - 2, k = i % tour; c.drawImage(images[k < IMAGES ? k : tour - k], 0, 0); };
    peindre(0);
    const morceaux = [], camera = new MediaRecorder(toile.captureStream(30), { mimeType: format, videoBitsPerSecond: 4e6 });
    camera.ondataavailable = e => morceaux.push(e.data);
    const fini = new Promise(ok => { camera.onstop = ok; });
    camera.start();
    await new Promise(ok => {
      let i = 0;
      const tic = setInterval(() => { peindre(++i); if (i >= (IMAGES * 2 - 2) * BOUCLES) { clearInterval(tic); ok(); } }, CADENCE);
    });
    camera.stop();
    await fini;
    try {
      const r = await fetch(`/api/photos?jeu=${encodeURIComponent(jeu.id)}`, { method: 'POST', body: new Blob(morceaux, { type: format }) });
      this.rangee = r.ok;
    } catch { this.rangee = false; }
    if (!this.rangee) console.warn('La mini-vidéo n’a pas pu être rangée');
  }
}
