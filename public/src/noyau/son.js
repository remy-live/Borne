// Bruitages et rythme fabriqués à la volée : aucun fichier à charger.
import { reglages } from '../reglages.js';

const GAMME = [523.25, 659.25, 783.99, 1046.5];
// Boucle de 16 doubles-croches pour le jeu Disco
const GROSSE_CAISSE = 'x...x...x...x...', CLAP = '....x.......x...', CHARLEY = '..x...x...x...x.';
const BASSE = [55, 0, 0, 55, 0, 0, 55, 0, 65.41, 0, 0, 65.41, 0, 73.42, 0, 82.41];

export class Son {
  constructor(bus) {
    this.contexte = null;
    this.boucle = null;
    bus.ecouter('*', (detail, nom) => this.#reagir(nom, detail));
  }

  // Le navigateur n'autorise le son qu'après un premier geste (ou en mode kiosque)
  reveiller() {
    if (!this.contexte) {
      this.contexte = new AudioContext();
      this.sortie = this.contexte.createGain();
      this.sortie.connect(this.contexte.destination);
      const n = this.contexte.sampleRate, tampon = this.contexte.createBuffer(1, n, n), d = tampon.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.bruit = tampon;
    }
    this.contexte.resume();
    this.regler();
  }

  regler() { if (this.sortie) this.sortie.gain.value = reglages.volume; }

  #reagir(nom, detail) {
    if (this.contexte?.state !== 'running') return;
    const t = this.contexte.currentTime;
    switch (nom) {
      case 'menu': case 'balayage': return this.#souffle(t, 0.16, 900, 2600, 0.25);
      case 'choix': return [0, 2, 3].forEach((n, i) => this.#note(t + i * 0.07, GAMME[n], 0.14, 'triangle', 0.35));
      case 'decompte': return this.#note(t, 440, 0.16, 'square', 0.14);
      case 'depart': return this.#note(t, 880, 0.45, 'square', 0.16);
      case 'reussi': return this.#reussi(t, detail.son);
      case 'rate': return detail.son === 'tarte' ? this.#souffle(t, 0.35, 500, 140, 0.9) : this.#glisse(t, 260, 90, 0.35);
      case 'photo': return [0, 0.09].forEach(d => this.#souffle(t + d, 0.04, 5000, 3000, 0.5));
      case 'pause': return this.arreterRythme();
      case 'fin': this.arreterRythme(); return GAMME.forEach((f, i) => this.#note(t + i * 0.12, f, 0.35, 'triangle', 0.35));
    }
  }

  #reussi(t, son) {
    if (son === 'croque') return [[0, 1500], [0.09, 1100]].forEach(([d, f]) => this.#souffle(t + d, 0.06, f, f * 0.7, 0.9));
    if (son === 'rebond') return this.#glisse(t, 320, 520, 0.09);
    if (son === 'saut') return this.#glisse(t, 300, 700, 0.18);
    this.#note(t, 880, 0.1, 'triangle', 0.3);
    this.#note(t + 0.07, 1318.5, 0.2, 'triangle', 0.3);
  }

  #enveloppe(t, duree, volume) {
    const g = this.contexte.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duree);
    g.connect(this.sortie);
    return g;
  }

  #note(t, frequence, duree, forme, volume) {
    const o = this.contexte.createOscillator();
    o.type = forme;
    o.frequency.value = frequence;
    o.connect(this.#enveloppe(t, duree, volume));
    o.start(t);
    o.stop(t + duree);
  }

  #glisse(t, de, a, duree, volume = 0.35, forme = 'triangle') {
    const o = this.contexte.createOscillator();
    o.type = forme;
    o.frequency.setValueAtTime(de, t);
    o.frequency.exponentialRampToValueAtTime(a, t + duree);
    o.connect(this.#enveloppe(t, duree, volume));
    o.start(t);
    o.stop(t + duree);
  }

  #souffle(t, duree, de, a, volume) {
    const s = this.contexte.createBufferSource(), f = this.contexte.createBiquadFilter();
    s.buffer = this.bruit;
    f.type = 'bandpass';
    f.frequency.setValueAtTime(de, t);
    f.frequency.exponentialRampToValueAtTime(a, t + duree);
    s.connect(f).connect(this.#enveloppe(t, duree, volume));
    s.start(t, Math.random() * 0.5, duree);
  }

  // Le rythme est programmé à l'avance sur l'horloge audio : il ne tremble pas si l'image ralentit.
  // « ecoule » = secondes déjà passées dans le morceau, pour reprendre au bon endroit après une pause.
  lancerRythme(bpm, ecoule = 0) {
    this.arreterRythme();
    if (this.contexte?.state !== 'running') return;
    const pas = 60 / bpm / 4, origine = this.contexte.currentTime - ecoule;
    let n = Math.ceil(ecoule / pas);
    const programmer = () => {
      for (; origine + n * pas < this.contexte.currentTime + 0.25; n++) {
        const t = origine + n * pas, i = ((n % 16) + 16) % 16;
        if (t < this.contexte.currentTime) continue;
        if (GROSSE_CAISSE[i] === 'x') this.#glisse(t, 150, 45, 0.22, 0.9, 'sine');
        if (CLAP[i] === 'x') this.#souffle(t, 0.13, 1900, 1200, 0.6);
        if (CHARLEY[i] === 'x') this.#souffle(t, 0.05, 9000, 8000, 0.3);
        if (BASSE[i]) this.#note(t, BASSE[i] * 2, pas * 1.6, 'sawtooth', 0.13);
      }
    };
    programmer();
    this.boucle = setInterval(programmer, 60);
  }

  arreterRythme() { clearInterval(this.boucle); this.boucle = null; }
}
