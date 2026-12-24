import { hasard, mix, vers } from '../noyau/maths.js';
import { boite, ovale, trait } from '../dessin/outils.js';
import { tete } from '../dessin/ecureuil.js';

const VITESSE = [400, 640], SAUT = 0.8, HAUTEUR_SAUT = 158;
const SEUIL_SAUT = 0.13, SEUIL_BAISSE = -0.24; // en torses
const PAR_METRE = 60;

class Regles {
  constructor(partie) {
    this.partie = partie;
    const { H, L } = partie;
    this.obstacles = []; // le même parcours pour les deux
    this.fin = 900;
    this.x = L * 0.2;
    this.pistes = partie.joueurs.map((j, i) => ({
      j, sol: partie.solo ? H * 0.84 : i ? H * 0.93 : H * 0.5, haut: partie.solo ? 1.25 : 1,
      ciel: partie.solo ? 620 : i ? 285 : 450, // place libre au-dessus de la piste
      parcouru: 0, saut: 0, enAir: false, baisse: 0, chute: 0, juges: new Set()
    }));
  }

  avancer(dt) {
    const { partie } = this, p = partie.progression, premier = Math.max(...this.pistes.map(q => q.parcouru));
    while (this.fin < premier + partie.L + 400) {
      this.obstacles.push({ d: this.fin, genre: Math.random() < 0.55 ? 'haie' : 'branche' });
      this.fin += hasard(620, 900) * mix(1, 1.25, p);
    }
    for (const q of this.pistes) this.#courir(q, mix(...VITESSE, p), dt);
    this.obstacles = this.obstacles.filter(o => o.d > Math.min(...this.pistes.map(q => q.parcouru)) - 600);
  }

  #courir(q, vitesse, dt) {
    const { partie } = this, { j } = q;
    q.chute = Math.max(0, q.chute - dt);
    q.parcouru += vitesse * (q.chute ? 0.35 : 1) * dt;
    // Un vrai saut est bref : il déclenche un saut complet du personnage
    const monte = j.hauteur > SEUIL_SAUT;
    if (monte && !q.enAir && !q.saut) { q.saut = SAUT; partie.annoncer('reussi', { joueur: j, son: 'saut' }); partie.photo(j); }
    q.enAir = monte;
    q.saut = Math.max(0, q.saut - dt);
    q.baisse = vers(q.baisse, j.hauteur < SEUIL_BAISSE && !q.saut ? 1 : 0, 18, dt);
    for (const o of this.obstacles) {
      if (q.juges.has(o)) continue;
      const devant = o.d - q.parcouru;
      if (devant < -70) q.juges.add(o);
      else if (Math.abs(devant) < 34 && (o.genre === 'haie' ? this.#altitude(q) < 58 : q.baisse < 0.5)) {
        q.juges.add(o);
        o.casse = true;
        q.chute = 1.1;
        partie.perdre(j, 0, { x: this.x + 40, y: q.sol - 190 * q.haut, mot: 'Aïe !' });
        partie.eclats.jeter(this.x + 40, q.sol - 60, o.genre === 'haie' ? ['#4a8f3c', '#2f6b35'] : ['#855632', '#4a8f3c'], { nombre: 18 });
      }
    }
    j.score = Math.floor(q.parcouru / PAR_METRE);
  }

  #altitude(q) { return q.saut ? Math.sin((1 - q.saut / SAUT) * Math.PI) * HAUTEUR_SAUT : 0; }

  dessiner(c) {
    const { partie } = this, { L } = partie;
    for (const q of this.pistes) {
      c.fillStyle = 'rgba(201,138,75,.9)';
      c.fillRect(0, q.sol, L, partie.solo ? partie.H - q.sol : 74);
      c.fillStyle = 'rgba(74,143,60,.95)';
      c.fillRect(0, q.sol - 8, L, 16);
      for (let x = -(q.parcouru % 150); x < L; x += 150) boite(c, 'rgba(255,248,231,.75)', x, q.sol + 36, 70, 9, 4);
      for (const o of this.obstacles) {
        const x = this.x + o.d - q.parcouru;
        if (x < -120 || x > L + 120) continue;
        c.save();
        c.translate(x, q.sol);
        c.scale(q.haut, q.haut);
        c.globalAlpha = q.juges.has(o) ? 0.45 : 1;
        if (o.genre === 'haie') this.#haie(c); else this.#branche(c, q.ciel);
        c.restore();
      }
      this.#coureur(c, q);
    }
  }

  #haie(c) {
    for (const s of [-1, 1]) boite(c, '#855632', s * 26 - 6, -58, 12, 58, 4);
    for (const [dx, dy, r] of [[-28, -62, 25], [28, -62, 25], [0, -72, 30], [-14, -48, 23], [16, -46, 23]]) ovale(c, dy < -60 ? '#4a8f3c' : '#2f6b35', dx, dy, r);
    ovale(c, '#fff', -10, -72, 5); ovale(c, '#fff', 20, -60, 5); ovale(c, '#ffb3d1', 4, -54, 5);
  }

  #branche(c, ciel) { // elle pend du haut : il faut se baisser
    for (const [dx, x] of [[-16, -26], [22, 18]]) trait(c, '#6b4226', 11, [{ x: dx, y: -ciel }, { x: dx + 5, y: -ciel / 2 - 80 }, { x, y: -150 }]);
    for (const [dx, dy, r] of [[-40, -140, 30], [0, -168, 38], [36, -205, 34], [-16, -122, 24], [30, -150, 28]]) ovale(c, dy > -150 ? '#2f6b35' : '#4a8f3c', dx, dy, r, r * 0.8);
  }

  #coureur(c, q) {
    const { j } = q, t = q.parcouru / 46, court = !q.saut;
    c.save();
    c.translate(this.x, q.sol - this.#altitude(q) * q.haut);
    c.scale(q.haut, q.haut);
    if (q.chute) c.rotate(Math.sin(q.chute * 14) * 0.25);
    const y = -58 + q.baisse * 22 + (court ? Math.abs(Math.sin(t)) * -7 : 0);
    const queue = Math.sin(t) * 9;
    c.lineCap = 'round';
    c.strokeStyle = j.ombre; c.lineWidth = 34;
    c.beginPath(); c.moveTo(-26, y + 6); c.bezierCurveTo(-74, y + 24, -92, y - 34 + queue, -66, y - 66 + queue + q.baisse * 26); c.stroke();
    for (const s of [0, Math.PI]) {
      const a = court ? Math.sin(t + s) : s ? 0.9 : -0.9;
      trait(c, j.ombre, 15, [{ x: -8 + s * 6, y: y + 16 }, { x: -8 + s * 6 + a * 25, y: y + 42 - q.baisse * 12 }, { x: -2 + s * 6 + a * 36, y: -4 }]);
    }
    ovale(c, j.poil, 0, y, 38, 29 - q.baisse * 5, -0.35 + q.baisse * 0.3);
    ovale(c, '#fff3dc', 9, y + 8, 22, 16, -0.3);
    trait(c, j.poil, 12, [{ x: 16, y: y - 2 }, { x: 34 + Math.sin(t) * 9, y: y + 13 }]);
    tete(c, { x: 27 + q.baisse * 14, y: y - 45 + q.baisse * 30, taille: 27, angle: 0.08 }, j, q.chute ? { ouverture: 0.7, clinG: 1, clinD: 1 } : { sourire: 0.7 });
    c.restore();
  }
}

export default {
  id: 'haies',
  nom: 'La course de haies',
  regle: 'Saute par-dessus les haies, baisse-toi sous les branches.',
  detection: 'corps',
  cadrage: 'pied',
  duree: 60,
  unite: 'm',
  creer: partie => new Regles(partie),
  robot(m, j, partie, dt) {
    const { pistes, obstacles } = partie.regles, q = pistes.find(p => p.j === j);
    const o = obstacles.find(a => a.d > q.parcouru - 60 && !q.juges.has(a));
    const devant = o ? o.d - q.parcouru : 1e9;
    m.elan = Math.max(0, (m.elan ?? 0) - dt);
    if (o && !m.decide?.has(o)) (m.decide ??= new Map()).set(o, Math.random() > (j.numero ? 0.2 : 0.08));
    const reagit = o && m.decide.get(o);
    if (reagit && o.genre === 'haie' && devant < 215 && devant > 90 && !m.elan) m.elan = 0.55;
    m.saut = m.elan > 0.2 ? Math.sin((0.55 - m.elan) / 0.35 * Math.PI) * 0.4 : 0;
    m.accroupi = reagit && o.genre === 'branche' && devant < 260 ? 0.85 : 0;
  }
};
