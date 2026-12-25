import { borner, distance, hasard, mix } from '../noyau/maths.js';
import { stadeNuit } from '../dessin/decor.js';
import { ROUGE, anneau, ovale, trait } from '../dessin/outils.js';
import { gant } from '../dessin/pantin.js';

const VOL = [1.75, 1.05];        // secondes de vol du ballon, au début et à la fin
const RAYON = 42;                // du ballon arrivé au but
const POTEAU = 170;              // hauteur de la barre à l'écran
const TOLERANCE = 0.16;          // part du vol après l'arrivée où l'on peut encore arrêter : compense la caméra
// Ce qui arrête un ballon, avec sa portée en torses
const PARADES = { mainG: 0.3, mainD: 0.3, poignetG: 0.16, poignetD: 0.16, nez: 0.3, genouG: 0.22, genouD: 0.22, chevilleG: 0.28, chevilleD: 0.28 };

function ballon(c, x, y, r, a) {
  ovale(c, '#fff', x, y, r);
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, 7); c.clip();
  for (let i = 0; i < 6; i++) { const q = a + i * 1.257, d = i < 5 ? r * 0.92 : 0; ovale(c, '#2b2440', x + Math.cos(q) * d, y + Math.sin(q) * d, r * 0.31); }
  c.restore();
  c.strokeStyle = '#2b2440'; c.lineWidth = r * 0.07;
  c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
}

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.buts = new Map(partie.joueurs.map((j, i) => {
      const { L } = partie, [g, d] = partie.solo ? [0.18, 0.82] : i ? [0.525, 0.965] : [0.035, 0.475];
      return [j, { g: L * g, d: L * d, ballon: null, prochain: 0.6, secousse: 0 }];
    }));
  }

  avancer(dt) { for (const [j, but] of this.buts) this.#jouer(j, but, dt); }

  #jouer(j, but, dt) {
    const { partie } = this, b = but.ballon;
    but.secousse = Math.max(0, but.secousse - dt * 1.6);
    if (!b) {
      if (partie.temps > but.prochain && j.corps && partie.reste > 1.5) this.#tirer(j, but);
      return;
    }
    b.a += dt * 9;
    if (b.etat === 'renvoye') {
      b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y > partie.H + 120 || b.x < -100 || b.x > partie.L + 100) this.#suivant(but);
      return;
    }
    if (b.etat === 'but') { if ((b.attente -= dt) < 0) this.#suivant(but); return; }
    b.k += dt / b.vol;
    const k = Math.min(1, b.k);
    b.x = mix(b.x0, b.xt, k); b.y = mix(partie.H + 70, b.yt, k) - Math.sin(k * Math.PI) * 130; b.r = mix(120, RAYON, k);
    if (b.k > 0.94 && this.#arrete(j, b)) {
      const { x } = j.epaules;
      Object.assign(b, { etat: 'renvoye', vx: Math.sign(b.x - x || 1) * hasard(260, 620), vy: -hasard(420, 760) });
      partie.gagner(j, 1, { x: b.x, y: b.y - 70, mot: ['Arrêt !', 'Quelle parade !', 'Le mur !'][j.score % 3], son: 'tir' });
      partie.eclats.jeter(b.x, b.y, ['#fff', j.couleur], { nombre: 12, force: 420 });
      partie.photo(j);
    } else if (b.k > 1 + TOLERANCE) {
      Object.assign(b, { etat: 'but', attente: 0.7 });
      but.secousse = 1;
      partie.perdre(j, 0, { x: (but.g + but.d) / 2, y: POTEAU + 90, mot: 'But !', son: 'sifflet' });
      partie.tempsFort(j);
    }
  }

  #suivant(but) { but.ballon = null; but.prochain = this.partie.temps + 0.35; }

  // Toujours à portée du joueur : en haut, au milieu ou au ras du sol
  #tirer(j, but) {
    const { partie } = this, { x } = j.hanches, t = j.torse, tirage = Math.random();
    const sol = Math.min(partie.H - 60, Math.max(j.corps.chevilleG.y, j.corps.chevilleD.y));
    const [y, large] = tirage < 0.45 ? [hasard(j.corps.nez.y - t * 0.6, j.epaules.y), 1.35] : tirage < 0.8 ? [hasard(j.epaules.y, j.hanches.y), 1.5] : [hasard(sol - t * 0.5, sol - t * 0.1), 0.95];
    but.ballon = {
      etat: 'vole', k: 0, vol: mix(...VOL, partie.progression), a: 0, r: 120, x0: mix(partie.L / 2, x, 0.5), x: partie.L / 2, y: partie.H + 70,
      xt: borner(x + hasard(-large, large) * t, but.g + 60, but.d - 60), yt: borner(y, POTEAU + 60, partie.H - 70)
    };
    partie.annoncer('bruit', { son: 'tir' });
  }

  #arrete(j, b) {
    if (!j.corps) return false;
    if (Object.entries(PARADES).some(([nom, portee]) => distance(j.corps[nom], b) < portee * j.torse + RAYON)) return true;
    const { x, y } = j.epaules, bas = j.hanches; // le torse
    return Math.abs(b.x - (x + bas.x) / 2) < j.torse * 0.34 + RAYON * 0.6 && b.y > y - RAYON && b.y < bas.y + RAYON;
  }

  derriere(c) {
    const { H } = this.partie, sol = H - 44;
    for (const { g, d, secousse } of this.buts.values()) {
      const tremble = x => Math.sin(x / 38 + this.partie.temps * 42) * 13 * secousse;
      c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 2.5;
      c.beginPath();
      for (let x = g + 38; x < d; x += 38) { c.moveTo(x, POTEAU); c.lineTo(x + tremble(x), (POTEAU + sol) / 2); c.lineTo(x, sol); }
      for (let y = POTEAU + 38; y < sol; y += 38) { c.moveTo(g, y); c.lineTo((g + d) / 2, y + tremble(y)); c.lineTo(d, y); }
      c.stroke();
      trait(c, '#fff', 17, [{ x: g, y: sol }, { x: g, y: POTEAU }, { x: d, y: POTEAU }, { x: d, y: sol }]);
    }
  }

  dessiner(c) {
    for (const [j, { ballon: b }] of this.buts) {
      if (j.corps) for (const m of j.mains) if (m.v > 0.3) gant(c, m, j, j.torse * 0.17);
      if (!b) continue;
      if (b.etat === 'vole') { // où le ballon va arriver
        const reste = Math.max(0, 1 - b.k);
        ovale(c, 'rgba(255,196,61,.25)', b.xt, b.yt, RAYON * 1.15);
        anneau(c, reste < 0.25 ? ROUGE : '#ffc43d', b.xt, b.yt, RAYON * (1.15 + reste * 1.5), 8);
      }
      ballon(c, b.x, b.y, b.r, b.a);
    }
  }
}

export default {
  id: 'gardien',
  nom: 'Le gardien de but',
  regle: 'Arrête les ballons avec les mains, la tête ou les pieds !',
  detection: 'corps',
  cadrage: 'pied',
  duree: 60,
  accessoire: 'casquette',
  theme: { encre: '#0c1b3a', accent: '#ffc43d', teinte: '#2f9a4d', decor: stadeNuit },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const but = partie.regles.buts.get(j), b = but.ballon;
    if (!b || b.etat !== 'vole' || !j.corps) return;
    b.reussi ??= Math.random() < (j.numero ? 0.62 : 0.8);
    if (b.k < 0.35) return;
    const o = b.reussi ? { x: b.xt, y: b.yt } : { x: b.xt - (b.xt - j.epaules.x) * 0.75, y: b.yt - j.torse };
    m.xVoulu = partie.centre(j) + (b.xt - partie.centre(j)) * 0.35;
    if (b.yt > j.hanches.y + j.torse * 0.4 && b.reussi) { m.accroupi = 1; m.xVoulu = b.xt; }
    m[b.xt < j.epaules.x ? 'cibleG' : 'cibleD'] = o;
  }
};
