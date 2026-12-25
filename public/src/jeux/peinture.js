import { auHasard, distance, hasard } from '../noyau/maths.js';
import { atelier } from '../dessin/decor.js';
import { CREME, boite, forme, ovale, texte, trait } from '../dessin/outils.js';

const GRILLE = { l: 80, h: 45 };       // pour compter la surface peinte
const FINESSE = 0.6;                   // pixels par unité de scène
const PINCEAU = 0.15, GROS = 0.32;     // rayon, en torses
const BONUS = 5;                       // secondes avec le gros pinceau
const TEINTES = [['#f0453a', '#ff7a59', '#d81e5b', '#ff9f1c'], ['#2b7fff', '#38c6d9', '#5b5bea', '#12a594']];

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.toile = document.createElement('canvas');
    this.toile.width = Math.round(partie.L * FINESSE);
    this.toile.height = Math.round(partie.H * FINESSE);
    this.c = this.toile.getContext('2d');
    this.c.scale(FINESSE, FINESSE);
    this.cases = new Uint8Array(GRILLE.l * GRILLE.h); // 0 : vide, sinon numéro du joueur + 1
    this.compte = [0, 0];
    this.pinceaux = new Map(partie.joueurs.map(j => [j, { mainG: null, mainD: null, gros: 0 }]));
    this.coulures = [];
    this.pot = null;
    this.prochainPot = 5;
    this.finale = false;
  }

  avancer(dt) {
    const { partie } = this;
    for (const [j, p] of this.pinceaux) {
      p.gros = Math.max(0, p.gros - dt);
      if (!j.corps) continue;
      const r = j.torse * (p.gros ? GROS : PINCEAU);
      for (const [i, nom] of ['mainG', 'mainD'].entries()) {
        const main = j.corps[nom];
        if (main.v < 0.3) { p[nom] = null; continue; }
        const teinte = TEINTES[j.numero][(Math.floor(partie.temps / 4) + i) % 4];
        this.#peindre(p[nom] ?? main, main, r, teinte, j.numero);
        if (p[nom] && distance(p[nom], main) > r * 0.8 && Math.random() < 0.1) this.coulures.push({ x: main.x + hasard(-r, r) * 0.6, y: main.y + r * 0.7, reste: hasard(40, 150), r: hasard(4, 9), teinte, numero: j.numero });
        p[nom] = { x: main.x, y: main.y };
        if (this.pot && distance(this.pot, main) < r + 52) this.#prendrePot(j, p);
      }
    }
    for (const g of this.coulures) { const pas = 120 * dt; this.#peindre(g, { x: g.x, y: g.y + pas }, g.r, g.teinte, g.numero); g.y += pas; g.reste -= pas; }
    this.coulures = this.coulures.filter(g => g.reste > 0);
    if (!this.pot && partie.temps > this.prochainPot && partie.reste > 5) this.pot = { x: partie.L * hasard(0.3, 0.7), y: hasard(210, 560), teinte: auHasard(['#ffd23f', '#7ed957', '#ff5fa2']) };
    for (const j of partie.joueurs) j.score = Math.round(this.compte[j.numero] / this.cases.length * 100);
    if (partie.reste < 0.7 && !this.finale) { this.finale = true; partie.annoncer('photo', { manuelle: true }); } // le tableau fini
  }

  #prendrePot(j, p) {
    const { partie, pot } = this;
    this.pot = null;
    this.prochainPot = partie.temps + 7;
    p.gros = BONUS;
    for (let i = 0; i < 16; i++) { // grosse éclaboussure
      const a = hasard(0, 7), d = hasard(0, 150), o = { x: pot.x + Math.cos(a) * d, y: pot.y + Math.sin(a) * d };
      this.#peindre(o, o, hasard(20, 74), auHasard(TEINTES[j.numero]), j.numero);
    }
    partie.bulles.dire('Gros pinceau !', pot.x, pot.y, CREME, 62);
    partie.annoncer('reussi', { joueur: j, son: 'splatch' });
    partie.photo(j);
  }

  #peindre(a, b, r, teinte, numero) {
    trait(this.c, teinte, r * 2, [a, { x: b.x + 0.01, y: b.y }]);
    const { L, H } = this.partie, { l, h } = GRILLE, d = distance(a, b), n = Math.max(1, Math.ceil(d / (r * 0.6)));
    for (let i = 0; i <= n; i++) {
      const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n;
      const x0 = Math.max(0, Math.floor((x - r) / L * l)), x1 = Math.min(l - 1, Math.floor((x + r) / L * l));
      const y0 = Math.max(0, Math.floor((y - r) / H * h)), y1 = Math.min(h - 1, Math.floor((y + r) / H * h));
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
        if (Math.hypot((cx + 0.5) / l * L - x, (cy + 0.5) / h * H - y) > r) continue;
        const k = cy * l + cx, avant = this.cases[k];
        if (avant === numero + 1) continue;
        if (avant) this.compte[avant - 1]--;
        this.cases[k] = numero + 1;
        this.compte[numero]++;
      }
    }
  }

  derriere(c, opacite) {
    c.globalAlpha = opacite;
    c.drawImage(this.toile, 0, 0, this.partie.L, this.partie.H);
    c.globalAlpha = 1;
  }

  dessiner(c) {
    const { partie } = this, { L, H } = partie;
    if (this.pot) {
      const { x, y, teinte } = this.pot, e = 1 + Math.sin(partie.temps * 6) * 0.07;
      ovale(c, 'rgba(255,250,240,.75)', x, y, 74 * e);
      boite(c, '#dfe5ea', x - 34, y - 26, 68, 66, 8);
      forme(c, teinte, () => { c.moveTo(x - 34, y - 26); c.lineTo(x + 34, y - 26); c.lineTo(x + 34, y - 4); c.quadraticCurveTo(x + 20, y + 26, x + 12, y - 2); c.quadraticCurveTo(x - 4, y + 14, x - 14, y - 2); c.lineTo(x - 34, y + 4); });
      c.strokeStyle = '#8b94a3'; c.lineWidth = 5; c.beginPath(); c.arc(x, y - 26, 34, Math.PI, 0); c.stroke();
    }
    for (const [j, p] of this.pinceaux) if (j.corps) for (const nom of ['mainG', 'mainD']) if (p[nom]) this.#pinceau(c, p[nom], j, p.gros ? 1.6 : 1, nom === 'mainG' ? -1 : 1);
    // La jauge du bas : à qui est le tableau ?
    const l = L * 0.5, x = L / 2 - l / 2, y = H - 54, parts = partie.joueurs.map(j => this.compte[j.numero] / this.cases.length);
    boite(c, 'rgba(51,48,74,.85)', x - 8, y - 8, l + 16, 46, 23);
    boite(c, partie.joueurs[0].couleur, x, y, Math.max(30, l * parts[0]), 30, 15);
    if (parts.length === 2) boite(c, partie.joueurs[1].couleur, x + l - Math.max(30, l * parts[1]), y, Math.max(30, l * parts[1]), 30, 15);
    if (partie.reste < 4) texte(c, 'Dernières touches !', L / 2, 170, 62);
  }

  #pinceau(c, { x, y }, j, e, s) {
    c.save();
    c.translate(x, y);
    c.rotate(s * -0.5);
    c.scale(e, e);
    boite(c, '#c99a66', -7, 8, 14, 74, 7);
    boite(c, '#c3cad3', -13, -14, 26, 28, 4);
    forme(c, j.couleur, () => { c.moveTo(-15, -12); c.quadraticCurveTo(-22, -44, 0, -64); c.quadraticCurveTo(22, -44, 15, -12); });
    c.restore();
  }
}

export default {
  id: 'peinture',
  nom: 'La bataille de peinture',
  regle: 'Peins avec les mains et couvre le plus de surface possible !',
  detection: 'corps',
  cadrage: 'buste',
  duree: 45,
  unite: '%',
  accessoire: 'beret',
  theme: { encre: '#33304a', accent: '#ffc43d', teinte: '#8b5cf6', decor: atelier },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    if (!j.corps) return;
    const t = partie.temps * (1.5 + j.numero * 0.15), { x, y } = j.epaules, { pot } = partie.regles, s = j.numero ? -1 : 1;
    m.xVoulu = partie.centre(j) + Math.sin(partie.temps * 0.55) * partie.L * 0.13 * s;
    m.cibleG = { x: x - j.torse * (0.75 + Math.cos(t * 2.1) * 0.4), y: y + Math.sin(t * 2.7) * j.torse * 0.85 };
    m.cibleD = { x: x + j.torse * (0.75 + Math.sin(t * 1.9) * 0.4), y: y + Math.cos(t * 2.4) * j.torse * 0.85 };
    if (pot && Math.abs(pot.x - x) < j.torse * 1.5) m[pot.x < x ? 'cibleG' : 'cibleD'] = pot;
  }
};
