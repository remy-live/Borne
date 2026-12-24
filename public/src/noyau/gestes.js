// Commande de la borne à distance : balayer de la main pour changer, lever les deux bras pour valider.
import { distance } from './maths.js';

const FENETRE = 450;     // ms sur lesquelles on mesure le balayage
const REPOS = 900;       // ms sans nouveau balayage, le temps que la main revienne
export const TENUE = 1.1; // secondes bras levés pour valider

export class Gestes {
  constructor() { this.remettre(); }

  remettre() {
    this.traces = { mainG: [], mainD: [] };
    this.reposJusqua = 0;
    this.leves = 0;
    this.pret = false; // il faut avoir baissé les bras avant de pouvoir valider
  }

  // Renvoie 'suivant', 'precedent', 'valider' ou null
  lire(joueur, t, dt) {
    if (!joueur?.corpsBrut) { this.leves = 0; return null; }
    if (joueur.mainsLevees) {
      this.leves += this.pret ? dt : 0;
      this.traces.mainG.length = this.traces.mainD.length = 0;
      this.reposJusqua = t + REPOS;
      if (this.leves < TENUE) return null;
      this.leves = 0;
      this.pret = false;
      return 'valider';
    }
    this.pret = true;
    this.leves = Math.max(0, this.leves - dt * 3);
    return this.#balayage(joueur, t);
  }

  get progression() { return Math.min(1, this.leves / TENUE); }

  #balayage({ corpsBrut: p, torse, vuCorps }, t) {
    const hanches = (p.hancheG.y + p.hancheD.y) / 2;
    for (const [nom, trace] of Object.entries(this.traces)) {
      const main = p[nom];
      if (main.y > hanches - torse * 0.15 || main.v < 0.4) { trace.length = 0; continue; }
      if (trace.at(-1)?.t !== vuCorps) trace.push({ x: main.x, y: main.y, t: vuCorps });
      while (trace.length && trace[0].t < t - FENETRE) trace.shift();
      if (t < this.reposJusqua || trace.length < 3) continue;
      const debut = trace[0], fin = trace.at(-1), dx = fin.x - debut.x;
      if (Math.abs(dx) < torse * 0.85 || Math.abs(fin.y - debut.y) > Math.abs(dx) * 0.6) continue;
      if (distance(debut, fin) < torse * 0.85) continue;
      this.reposJusqua = t + REPOS;
      this.traces.mainG.length = this.traces.mainD.length = 0;
      return dx < 0 ? 'suivant' : 'precedent';
    }
    return null;
  }
}
