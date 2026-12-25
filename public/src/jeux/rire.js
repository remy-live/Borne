import { hasard, melanger } from '../noyau/maths.js';
import { contenu } from '../noyau/contenu.js';
import { cirque } from '../dessin/decor.js';
import { CREME, ROUGE, VERT, boite, ovale, texte, voiler } from '../dessin/outils.js';
import { frimousse } from '../dessin/visage.js';

const DUREES = { blague: 6.5, deforme: 5, danse: 5 };
const CHUTE = 3;            // secondes avant la chute d'une blague
const SOURIRE = 0.42;       // au-delà, c'est un sourire
const AU_DESSUS = 0.28;     // et il doit dépasser d'autant le visage au repos
const TENU = 0.3;           // secondes : un tic ne compte pas
const REPRISE = 2.6;        // secondes pour retrouver son sérieux

const sourireDe = ({ visageBrut: v }) => ((v.expressions.mouthSmileLeft ?? 0) + (v.expressions.mouthSmileRight ?? 0)) / 2;

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.blagues = melanger(contenu('blagues'));
    this.numero = -1;
    this.etats = new Map(partie.joueurs.map(j => [j, { repos: 0.2, sourire: 0, tenu: 0 }]));
    this.pause = 1.6; // le temps de mesurer les visages au repos
    this.perdants = [];
    this.gag = null;
  }

  #suivant() {
    const { partie } = this;
    this.numero++;
    const genre = ['blague', 'deforme', 'blague', 'danse'][this.numero % 4];
    this.gag = { genre, debut: partie.temps, chute: false, bruit: 0, victime: partie.joueurs[Math.floor(this.numero / 4) % partie.joueurs.length],
      blague: this.blagues[Math.floor(this.numero / 2) % this.blagues.length].split('|').map(s => s.trim()) };
  }

  avancer(dt) {
    const { partie } = this;
    for (const [j, e] of this.etats) if (j.visageVisible(partie.t)) {
      e.sourire = sourireDe(j);
      if (this.pause > 0) e.repos += (Math.min(e.sourire, 0.45) - e.repos) * (1 - Math.exp(-3 * dt));
    }
    if (this.pause > 0) {
      if ((this.pause -= dt) <= 0) { this.perdants = []; this.#suivant(); }
      return;
    }
    const g = this.gag, passe = partie.temps - g.debut;
    if (g.genre === 'blague' && passe > CHUTE && !g.chute) { g.chute = true; partie.annoncer('bruit', { son: 'rebond' }); }
    if (g.genre === 'danse' && passe > g.bruit) { g.bruit = passe + hasard(0.7, 1.3); partie.annoncer('bruit', { son: 'prout' }); }
    for (const [j, e] of this.etats) {
      const rit = j.visageVisible(partie.t) && e.sourire > Math.max(SOURIRE, e.repos + AU_DESSUS);
      e.tenu = rit ? e.tenu + dt : 0;
      if (e.tenu > TENU) this.perdants.push(j);
    }
    if (this.perdants.length) return this.#rire();
    if (passe < DUREES[g.genre]) return;
    for (const j of partie.joueurs) if (j.visage) partie.gagner(j, 1, { x: j.visage.x, y: j.visage.y - j.visage.taille * 1.9, mot: 'Impassible ! +1' });
    this.#suivant();
  }

  #rire() {
    const { partie } = this;
    for (const j of this.perdants) {
      const { x, y, taille } = j.visage;
      partie.perdre(j, 0, { x, y: y - taille * 1.9, mot: 'Tu as ri !' });
      partie.eclats.jeter(x, y, ['#ffc43d', '#f0453a', '#38c6d9'], { nombre: 30, force: 700, taille: 12 });
    }
    for (const j of partie.joueurs) if (!this.perdants.includes(j) && j.visage) partie.gagner(j, 2, { x: j.visage.x, y: j.visage.y - j.visage.taille * 1.9 });
    partie.tempsFort(this.perdants[0]);
    for (const e of this.etats.values()) { e.tenu = 0; e.repos = 0.2; }
    this.pause = REPRISE;
    this.gag = null;
  }

  dessiner(c) {
    const { partie, gag: g } = this, { L, H } = partie, { encre } = partie.jeu.theme;
    for (const [j, e] of this.etats) if (j.visageVisible(partie.t)) this.#jauge(c, j, e, encre);
    if (!g) {
      const mot = this.perdants.length ? 'On reprend son sérieux…' : 'Prends l’air sérieux…';
      boite(c, encre, L / 2 - 340, H - 170, 680, 104, 52);
      return texte(c, mot, L / 2, H - 114, 48, { contour: null });
    }
    const passe = partie.temps - g.debut, x = partie.solo ? L - 270 : L / 2;
    if (g.genre === 'blague') this.#blague(c, g, passe, encre);
    else if (g.genre === 'deforme') this.#deformer(c, partie.imageTete(g.victime), x, H * 0.42, passe, encre);
    else this.#danser(c, x, H * 0.4, passe);
  }

  #jauge(c, j, e, encre) { // plus elle monte, plus le rire est proche
    const { x, y, taille } = j.visage, l = taille * 2.6, bas = Math.min(this.partie.H - 292, y + taille * 2.1), k = Math.min(1, e.sourire / Math.max(SOURIRE, e.repos + AU_DESSUS));
    boite(c, voiler(encre, 0.85), x - l / 2, bas, l, 34, 17);
    boite(c, k > 0.75 ? ROUGE : k > 0.45 ? '#ffc43d' : VERT, x - l / 2 + 6, bas + 6, Math.max(22, (l - 12) * k), 22, 11);
  }

  #blague(c, { blague: [question, chute] }, passe, encre) {
    const { L, H } = this.partie, l = L * 0.84, y = H - 236;
    boite(c, encre, L / 2 - l / 2 + 8, y + 10, l, 206, 34);
    boite(c, '#fff', L / 2 - l / 2, y, l, 206, 34);
    texte(c, question, L / 2, y + 66, 46, { contour: null, couleur: encre, largeur: l - 80 });
    if (passe > CHUTE) texte(c, chute, L / 2, y + 146, 56 * Math.min(1, 0.5 + (passe - CHUTE) * 4), { contour: null, couleur: ROUGE, largeur: l - 80 });
    else texte(c, '.'.repeat(1 + Math.floor(passe * 2) % 3), L / 2, y + 132, 70, { contour: null, couleur: '#c9c4dd' });
  }

  // Miroir de fête foraine : la tête en direct, étirée bande par bande
  #deformer(c, tete, x, y, t, encre) {
    const r = 168, bandes = 120, n = tete.width;
    ovale(c, encre, x, y, r * 1.16, r * 1.42); ovale(c, '#ffc43d', x, y, r * 1.1, r * 1.35);
    c.save();
    c.beginPath(); c.ellipse(x, y, r, r * 1.24, 0, 0, 7); c.clip();
    c.fillStyle = '#cfe6ff'; c.fillRect(x - r, y - r * 1.3, r * 2, r * 2.6);
    let haut = y - r * 1.24;
    const poids = Array.from({ length: bandes }, (_, i) => 1 + 0.75 * Math.sin(i / bandes * 7 + t * 2.6)), somme = poids.reduce((a, b) => a + b);
    for (let i = 0; i < bandes; i++) {
      const h = poids[i] / somme * r * 2.48, l = r * 2 * (1.05 + 0.5 * Math.sin(i / bandes * 9 - t * 3.4));
      c.drawImage(tete, 0, i / bandes * n, n, n / bandes, x - l / 2 + Math.sin(i / bandes * 7 + t * 4) * 14, haut, l, h + 1);
      haut += h;
    }
    c.restore();
  }

  #danser(c, x, y, t) { // une patate qui danse, et qui a mangé des haricots
    const b = Math.sin(t * 9), saut = Math.abs(Math.sin(t * 9)) * 34;
    for (let i = 0; i < 4; i++) { const k = (t * 1.3 + i / 4) % 1; c.globalAlpha = (1 - k) * 0.7; ovale(c, '#a8d66a', x - 96 - k * 120, y + 108 - k * 60, 16 + k * 44); }
    c.globalAlpha = 1;
    c.strokeStyle = '#8a5a34'; c.lineWidth = 15; c.lineCap = 'round';
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(x + s * 40, y + 110 - saut); c.lineTo(x + s * (58 + b * 14 * s), y + 178 - (s * b > 0 ? 24 : 0)); c.stroke();
      c.beginPath(); c.moveTo(x + s * 88, y + 10 - saut); c.lineTo(x + s * 142, y - 30 * s * b - saut); c.stroke();
    }
    c.save();
    c.translate(x, y - saut); c.rotate(b * 0.2);
    ovale(c, '#d9a066', 0, 20, 104, 132); ovale(c, '#c48a50', 58, 88, 14, 9); ovale(c, '#c48a50', -66, -36, 11, 8);
    c.restore();
    frimousse(c, { x, y: y - 14 - saut, taille: 58, angle: b * 0.2 }, { peau: '#d9a066' }, { ouverture: 0.5 + 0.4 * b, sourcils: b, clinD: b > 0.4 ? 1 : 0, sourire: 1 });
  }
}

export default {
  id: 'rire',
  nom: 'Ne ris pas !',
  regle: 'Garde ton sérieux. Le premier qui sourit a perdu !',
  detection: 'visage',
  cadrage: 'visage',
  duree: 75,
  accessoire: 'clown',
  theme: { encre: '#5a1220', accent: '#ffc43d', teinte: '#d8342f', decor: cirque },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const { gag, numero } = partie.regles, craque = gag && numero % 3 === 2 && j.numero === Math.floor(numero / 3) % partie.joueurs.length;
    const rire = craque && partie.temps - gag.debut > 3.3 ? 0.9 : 0.12;
    m.expressions = { mouthSmileLeft: rire, mouthSmileRight: rire };
    m.bouche = rire > 0.5 ? 0.6 : 0;
  }
};
