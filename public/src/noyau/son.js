// Bruitages et rythme fabriqués à la volée : aucun fichier à charger.
import { reglages } from '../reglages.js';

const MORCEAU = '/musique/disco'; // déposé depuis le panneau de debug

const GAMME = [523.25, 659.25, 783.99, 1046.5];
// Boucle de 16 doubles-croches pour le jeu Disco
const GROSSE_CAISSE = 'x...x...x...x...', CLAP = '....x.......x...', CHARLEY = '..x...x...x...x.';
const BASSE = [55, 0, 0, 55, 0, 0, 55, 0, 65.41, 0, 0, 65.41, 0, 73.42, 0, 82.41];

export class Son {
  constructor(bus) {
    this.contexte = null;
    this.boucle = null;
    this.morceau = null;   // le disco peut jouer un vrai morceau
    this.lecture = null;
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
      case 'reussi': return this.#bruiter(t, detail.son ?? 'clochette');
      case 'rate': return this.#bruiter(t, detail.son ?? 'chute');
      case 'bruit': return this.#bruiter(t, detail.son);
      case 'fort': return this.#glisse(t, 520, 130, 0.7, 0.16, 'sine');
      case 'versus': return [0, 0.16, 0.42].forEach((d, i) => this.#glisse(t + d, 150 + i * 60, 60, 0.24, 0.6, 'sawtooth'));
      case 'photo': return [0, 0.09].forEach(d => this.#souffle(t + d, 0.04, 5000, 3000, 0.5));
      case 'pause': return this.arreterRythme();
      case 'fin': this.arreterRythme(); return GAMME.forEach((f, i) => this.#note(t + i * 0.12, f, 0.35, 'triangle', 0.35));
    }
  }

  #bruiter(t, son) {
    switch (son) {
      case 'croque': return [[0, 1500], [0.09, 1100]].forEach(([d, f]) => this.#souffle(t + d, 0.06, f, f * 0.7, 0.9));
      case 'rebond': return this.#glisse(t, 320, 520, 0.09);
      case 'saut': return this.#glisse(t, 300, 700, 0.18);
      case 'tarte': return this.#souffle(t, 0.35, 500, 140, 0.9);
      case 'splatch': return this.#souffle(t, 0.22, 900, 260, 0.7);
      case 'chute': return this.#glisse(t, 260, 90, 0.35);
      case 'tir': return this.#glisse(t, 190, 60, 0.12, 0.8, 'sine');
      case 'sifflet': return [0, 0.17].forEach(d => { this.#note(t + d, 2350, 0.12, 'square', 0.07); this.#note(t + d, 2410, 0.12, 'square', 0.07); });
      case 'coeur': return [0, 4, 7, 12].forEach((n, i) => this.#note(t + i * 0.08, 523.25 * 2 ** (n / 12), 0.35, 'sine', 0.3));
      case 'prout': return this.#prout(t);
      case 'clochette': this.#note(t, 880, 0.1, 'triangle', 0.3); return this.#note(t + 0.07, 1318.5, 0.2, 'triangle', 0.3);
    }
  }

  // Une dent de scie très grave qui tremblote, étouffée : jamais deux fois la même
  #prout(t) {
    const duree = 0.35 + Math.random() * 0.5, o = this.contexte.createOscillator(), f = this.contexte.createBiquadFilter();
    o.type = 'sawtooth';
    f.type = 'lowpass';
    f.frequency.value = 420;
    let hauteur = 85 + Math.random() * 40;
    for (let d = 0; d < duree; d += 0.03) { hauteur *= 0.97 + Math.random() * 0.05; o.frequency.setValueAtTime(hauteur * (0.8 + Math.random() * 0.4), t + d); }
    o.connect(f).connect(this.#enveloppe(t, duree, 0.9));
    o.start(t);
    o.stop(t + duree);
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
    if (reglages.morceau && this.morceau) {
      this.lecture = this.contexte.createBufferSource();
      this.lecture.buffer = this.morceau;
      this.lecture.loop = true;
      this.lecture.connect(this.sortie);
      return this.lecture.start(0, (reglages.departMorceau + ecoule) % this.morceau.duration);
    }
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

  arreterRythme() {
    clearInterval(this.boucle);
    this.boucle = null;
    this.lecture?.stop();
    this.lecture = null;
  }

  // Charge le morceau du disco. Renvoie sa durée, ou lève une erreur s'il est illisible.
  async chargerMorceau() {
    this.morceau = null;
    if (!reglages.morceau) return 0;
    const r = await fetch(MORCEAU);
    if (!r.ok) throw new Error('morceau introuvable');
    this.morceau = await this.contexte.decodeAudioData(await r.arrayBuffer());
    return this.morceau.duration;
  }
}
