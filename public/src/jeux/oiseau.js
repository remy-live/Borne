import { hasard, mix, vers, borner } from '../noyau/maths.js';
import { pourDescendre } from '../noyau/squelette.js';
import { boite, forme, ovale } from '../dessin/outils.js';
import { feuillage } from '../dessin/decor.js';

const AMPLITUDE = 0.5;           // un squat complet = les épaules descendent d'un demi-torse
const HAUT = 190, BAS = 730;     // hauteur de vol debout et accroupi
const VITESSE = [300, 470], ECART = [620, 520], PASSAGE = [330, 270];
const LARGEUR = 116, RAYON = 34;

function tronc(c, x, y1, y2, bout) {
  boite(c, '#6b4226', x - LARGEUR / 2, y1, LARGEUR, y2 - y1, 12);
  boite(c, '#855632', x - LARGEUR / 2 + 12, y1, 34, y2 - y1, 12);
  for (let y = y1 + 46; y < y2 - 30; y += 92) { ovale(c, '#54321b', x + 20, y, 17, 25); ovale(c, '#6b4226', x + 20, y, 8, 13); }
  for (const [dx, r] of [[-52, 34], [0, 44], [52, 34]]) ovale(c, dx ? '#2f6b35' : '#4a8f3c', x + dx, bout, r * 1.15, r * 0.8);
}

function oiseau(c, { x, y, aile, pique, etourdi }, j) {
  c.save();
  c.translate(x, y);
  c.rotate(pique);
  forme(c, j.ombre, () => { c.moveTo(-24, -4); c.lineTo(-66, -20); c.lineTo(-58, 2); c.lineTo(-68, 18); c.lineTo(-22, 14); });
  ovale(c, j.poil, 0, 0, RAYON * 1.18, RAYON);
  ovale(c, '#fff3dc', 6, 12, RAYON * 0.8, RAYON * 0.55);
  ovale(c, j.ombre, -10, 2 - aile * 12, 23, 13 + Math.abs(aile) * 10, -0.35 + aile * 0.7);
  forme(c, '#ffb52e', () => { c.moveTo(34, -8); c.lineTo(60, 1); c.lineTo(34, 11); });
  ovale(c, '#fff', 19, -12, 12);
  if (etourdi) {
    c.strokeStyle = '#2b1a12'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(13, -18); c.lineTo(25, -6); c.moveTo(25, -18); c.lineTo(13, -6); c.stroke();
  } else ovale(c, '#2b1a12', 23, -11, 6);
  forme(c, j.clair, () => { c.moveTo(-6, -30); c.quadraticCurveTo(-20, -56, -26, -50); c.quadraticCurveTo(-24, -38, -16, -27); });
  c.restore();
}

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.obstacles = [];
    this.fruits = [];
    this.parcouru = 0;
    this.prochain = 0;
    this.vols = new Map(partie.joueurs.map((j, i) => [j, { x: partie.L * 0.24 - i * 105, y: HAUT, aile: 0, pique: 0, etourdi: 0, squat: false }]));
  }

  avancer(dt) {
    const { partie, obstacles } = this, p = partie.progression, v = mix(...VITESSE, p);
    this.parcouru += v * dt;
    if (this.parcouru >= this.prochain) {
      const x = partie.L + LARGEUR, avant = obstacles.at(-1)?.trou ?? HAUT;
      const trou = borner(avant + hasard(-330, 330), HAUT + 50, BAS - 60);
      obstacles.push({ x, trou, demi: mix(...PASSAGE, p) / 2, juges: new Set() });
      this.fruits.push({ x: x + mix(...ECART, p) / 2, y: hasard(HAUT, BAS), pris: false });
      this.prochain = this.parcouru + mix(...ECART, p);
    }
    for (const o of [...obstacles, ...this.fruits]) o.x -= v * dt;
    this.obstacles = obstacles.filter(o => o.x > -200);
    this.fruits = this.fruits.filter(f => f.x > -100 && !f.pris);
    for (const [j, o] of this.vols) this.#voler(j, o, dt);
  }

  #voler(j, vol, dt) {
    const { partie } = this, avant = vol.y;
    const cible = mix(HAUT, BAS, borner(-j.hauteur / AMPLITUDE, -0.1, 1));
    vol.y = vers(vol.y, cible, 14, dt);
    vol.pique = vers(vol.pique, borner((vol.y - avant) / dt / 900, -0.6, 0.6), 10, dt);
    vol.aile = Math.sin(partie.temps * 16);
    vol.etourdi = Math.max(0, vol.etourdi - dt);
    if (j.hauteur < -AMPLITUDE * 0.85 && !vol.squat) { vol.squat = true; partie.photo(j); }
    if (j.hauteur > -0.1) vol.squat = false;
    for (const f of this.fruits) if (Math.hypot(f.x - vol.x, f.y - vol.y) < RAYON + 26) {
      f.pris = true;
      partie.gagner(j, 1, { x: vol.x, y: vol.y - 50 });
    }
    for (const o of this.obstacles) {
      if (o.juges.has(j)) continue;
      const dedans = Math.abs(o.x - vol.x) < LARGEUR / 2 + RAYON * 0.7;
      if (dedans && !vol.etourdi && Math.abs(vol.y - o.trou) > o.demi - RAYON * 0.6) {
        o.juges.add(j);
        vol.etourdi = 1.2;
        partie.perdre(j, 0, { x: vol.x + 60, y: vol.y - 60, mot: 'Boum !' });
        partie.eclats.jeter(vol.x, vol.y, [j.poil, j.clair, '#fff'], { nombre: 18, taille: 11 });
      } else if (o.x < vol.x - LARGEUR / 2 - RAYON) {
        o.juges.add(j);
        partie.gagner(j, 1, { x: vol.x, y: vol.y - 50 });
      }
    }
  }

  dessiner(c) {
    const { partie } = this, { L, H } = partie;
    c.fillStyle = 'rgba(111,195,216,.28)';
    c.fillRect(0, 0, L, H);
    for (const o of this.obstacles) {
      tronc(c, o.x, -20, o.trou - o.demi, o.trou - o.demi);
      tronc(c, o.x, o.trou + o.demi, H + 20, o.trou + o.demi);
    }
    for (const f of this.fruits) {
      for (const [dx, dy] of [[-9, -7], [9, -7], [-14, 5], [0, 4], [14, 5], [-6, 15], [7, 15]]) ovale(c, dx ? '#d92e62' : '#f2648d', f.x + dx, f.y + dy, 11);
      ovale(c, '#4a8f3c', f.x, f.y - 19, 14, 6);
    }
    for (const [j, vol] of this.vols) {
      c.globalAlpha = vol.etourdi && Math.sin(partie.temps * 40) > 0.3 ? 0.35 : 1;
      oiseau(c, vol, j);
    }
    c.globalAlpha = 1;
    feuillage(c, L, 0.7);
  }
}

export default {
  id: 'oiseau',
  nom: 'L’oiseau en squat',
  regle: 'Accroupis-toi pour descendre, relève-toi pour monter. Évite les troncs !',
  detection: 'corps',
  cadrage: 'buste',
  duree: 60,
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const { vols, obstacles, fruits } = partie.regles, vol = vols.get(j);
    const devant = [...obstacles.map(o => ({ x: o.x + LARGEUR / 2 + 30, y: o.trou })), ...fruits].filter(o => o.x > vol.x - 20).sort((a, b) => a.x - b.x)[0];
    if (!devant) return;
    const y = devant.y + Math.sin(partie.temps * 1.3 + j.numero * 2) * (j.numero ? 120 : 45);
    m.accroupi = pourDescendre(borner((y - HAUT) / (BAS - HAUT), 0, 1) * AMPLITUDE);
  }
};
