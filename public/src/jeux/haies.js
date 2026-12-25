import { hasard, mix, vers } from '../noyau/maths.js';
import { boite, forme, ovale, trait } from '../dessin/outils.js';
import { stade } from '../dessin/decor.js';
import { PEAU, teteJoueur } from '../dessin/pantin.js';

const VITESSE = [400, 640], SAUT = 0.8, HAUTEUR_SAUT = 158;
const SEUIL_SAUT = 0.13, SEUIL_BAISSE = -0.24; // en torses
const PAR_METRE = 60;

class Regles {
  constructor(partie) {
    this.partie = partie;
    const { H, L } = partie;
    this.obstacles = []; // le même parcours pour les deux
    this.fin = 900;
    this.pistes = partie.joueurs.map((j, i) => ({
      // Les deux couloirs sont en bas, le plus loin un peu plus petit : on voit bien les joueurs au-dessus
      // et un peu en avance, pour que les coureurs ne se cachent pas l'un l'autre
      j, x: L * (partie.solo ? 0.2 : i ? 0.14 : 0.23), sol: partie.solo ? H * 0.9 : i ? H * 0.965 : H * 0.835, haut: partie.solo ? 1.3 : i ? 1 : 0.86,
      parcouru: 0, saut: 0, enAir: false, baisse: 0, chute: 0, juges: new Set()
    }));
  }

  avancer(dt) {
    const { partie } = this, p = partie.progression, premier = Math.max(...this.pistes.map(q => q.parcouru));
    while (this.fin < premier + partie.L + 400) {
      this.obstacles.push({ d: this.fin, genre: Math.random() < 0.55 ? 'haie' : 'barre' });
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
        partie.perdre(j, 0, { x: q.x + 40, y: q.sol - 190 * q.haut, mot: 'Aïe !' });
        partie.tempsFort(j);
        partie.eclats.jeter(q.x + 40, q.sol - 60, o.genre === 'haie' ? ['#fffaf0', j.couleur] : ['#ffc43d', '#1d1a2b'], { nombre: 18 });
      }
    }
    j.score = Math.floor(q.parcouru / PAR_METRE);
  }

  #altitude(q) { return q.saut ? Math.sin((1 - q.saut / SAUT) * Math.PI) * HAUTEUR_SAUT : 0; }

  dessiner(c) {
    const { partie } = this, { L, H } = partie, haut = this.pistes[0].sol - (partie.solo ? 96 : 88);
    boite(c, '#fffaf0', 0, haut - 7, L, 7);
    boite(c, '#d8512f', 0, haut, L, H - haut);
    boite(c, '#c44526', 0, haut, L, 16);
    this.pistes.forEach((q, i) => {
      if (i) boite(c, '#fffaf0', 0, (this.pistes[0].sol + q.sol) / 2 + 2, L, 5); // ligne entre les couloirs
      for (let x = -(q.parcouru % 210); x < L; x += 210) boite(c, 'rgba(255,250,240,.4)', x, q.sol + 14, 84, 6, 3);
    });
    for (const q of this.pistes) {
      for (const o of this.obstacles) {
        const x = q.x + o.d - q.parcouru;
        if (x < -120 || x > L + 120) continue;
        c.save();
        c.translate(x, q.sol);
        c.scale(q.haut, q.haut);
        c.globalAlpha = q.juges.has(o) ? 0.45 : 1;
        if (o.genre === 'haie') this.#haie(c, q.j); else this.#barre(c);
        c.restore();
      }
      this.#coureur(c, q);
    }
  }

  #haie(c, j) {
    for (const s of [-1, 1]) { boite(c, '#33304a', s * 34 - 5, -70, 10, 72, 4); boite(c, '#33304a', s * 34 - 20, -4, 40, 8, 4); }
    boite(c, '#fffaf0', -50, -84, 100, 24, 6);
    for (const x of [-46, -8, 30]) boite(c, j.couleur, x, -84, 18, 24);
  }

  #barre(c) { // trop basse pour passer debout, trop haute pour sauter
    for (const s of [-1, 1]) boite(c, '#33304a', s * 52 - 6, -226, 12, 228, 4);
    c.save();
    c.beginPath(); c.roundRect(-64, -222, 128, 118, 12); c.clip();
    boite(c, '#ffc43d', -64, -222, 128, 118);
    for (let x = -190; x < 90; x += 52) forme(c, '#1d1a2b', () => { c.moveTo(x, -104); c.lineTo(x + 26, -104); c.lineTo(x + 144, -222); c.lineTo(x + 118, -222); });
    c.restore();
    ovale(c, '#fffaf0', 0, -163, 38);
    trait(c, '#f0453a', 11, [{ x: 0, y: -184 }, { x: 0, y: -146 }, { x: -15, y: -160 }, { x: 0, y: -144 }, { x: 15, y: -160 }]);
  }

  #coureur(c, q) {
    const { j, baisse: b } = q, t = q.parcouru / 46, saute = q.saut > 0;
    c.save();
    c.translate(q.x, q.sol - this.#altitude(q) * q.haut);
    c.scale(q.haut, q.haut);
    if (q.chute) c.rotate(Math.sin(q.chute * 14) * 0.3);
    const vers = (p, a, l) => ({ x: p.x + Math.sin(a) * l, y: p.y + Math.cos(a) * l });
    const hanche = { x: -4, y: -56 + 25 * b - (saute ? 0 : Math.abs(Math.sin(t)) * 6 * (1 - b)) };
    const penche = Math.PI - 0.24 - b * 1.05, cou = vers(hanche, penche, 46); // le buste plonge vers l'avant
    const membre = (depart, a1, a2, l1, l2, epais, couleur) => {
      const milieu = vers(depart, a1, l1), bout = vers(milieu, a2, l2);
      bout.y = Math.min(bout.y, saute ? 99 : -3);
      trait(c, couleur, epais, [depart, milieu, bout]);
      return bout;
    };
    for (const s of [Math.PI, 0]) { // jambe du fond, puis jambe de devant
      const a = saute ? (s ? -1.1 : 1.25) : Math.sin(t + s) * 0.95;
      const pied = membre(hanche, a, a - (saute ? (s ? 0.9 : 0.1) : 0.3 + 0.9 * Math.max(0, -Math.cos(t + s))), 28, 30, 13, s ? '#e8bf98' : PEAU);
      ovale(c, '#fffaf0', pied.x + 5, pied.y - 1, 12, 7);
      if (s) membre(cou, Math.sin(t) * 0.9, Math.sin(t) * 0.9 + 1.3, 20, 20, 10, '#e8bf98');
    }
    trait(c, '#33304a', 25, [hanche, vers(hanche, penche, 8)]);
    trait(c, j.couleur, 27, [vers(hanche, penche, 14), vers(cou, penche, -6)]);
    membre(cou, -Math.sin(t) * 0.9, -Math.sin(t) * 0.9 + 1.3, 20, 20, 11, PEAU);
    const nez = vers(cou, penche, 27);
    teteJoueur(c, { x: nez.x + 3, y: nez.y - 4, taille: 19, angle: 0.06 + b * 0.25 }, j, q.chute ? { ouverture: 0.8, clinG: 1, clinD: 1 } : { sourire: 0.9 });
    c.restore();
  }
}

export default {
  id: 'haies',
  nom: 'La course de haies',
  regle: 'Saute par-dessus les haies, baisse-toi sous les barres.',
  detection: 'corps',
  cadrage: 'pied',
  duree: 60,
  accessoire: 'bandeau',
  theme: { encre: '#1f2f63', accent: '#ffc43d', teinte: '#d8512f', decor: stade },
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
    m.accroupi = reagit && o.genre === 'barre' && devant < 260 ? 0.85 : 0;
  }
};
