// Joueurs simulés : ils jouent dans les aperçus du menu, dans les tests et pour le debug sans caméra.
import { borner, vers } from './maths.js';
import { REPOS, accroupi, construire, melerPoses, tendreBras } from './squelette.js';

export class Marionnette {
  constructor({ x, sol, torse }) {
    Object.assign(this, { x, sol, torse, xVoulu: x, temps: 0 });
    this.relacher();
    this.pose = structuredClone(REPOS);
    this.mainG = this.mainD = null;
  }

  // Ce que la marionnette doit faire. Un robot ou la souris remplit ces champs à chaque image.
  relacher() {
    this.accroupi = 0;       // 0 debout, 1 accroupi
    this.saut = 0;           // hauteur en torses
    this.poseVoulue = null;  // pose à prendre
    this.cibleG = this.cibleD = null; // où mettre les mains
    this.bouche = 0;         // 0 fermée, 1 grande ouverte
    this.expressions = {};
    this.gigote = 0;         // 0 immobile, 1 très agité
  }

  avancer(dt) {
    this.temps += dt;
    this.x = vers(this.x, this.xVoulu, 7, dt);
    const voulue = this.poseVoulue ?? accroupi(borner(this.accroupi, 0, 1));
    this.pose = melerPoses(this.pose, voulue, 1 - Math.exp(-12 * dt));
    for (const c of ['G', 'D']) {
      const cible = this[`cible${c}`], main = this[`main${c}`];
      if (!cible) this[`main${c}`] = null;
      else this[`main${c}`] = main ? { x: vers(main.x, cible.x, 14, dt), y: vers(main.y, cible.y, 14, dt) } : { ...cible };
    }
  }

  get corps() {
    const { temps: t, gigote: g, torse } = this;
    const pose = { ...this.pose, torse: this.pose.torse + Math.sin(t * 1.7) * 1.2 + Math.sin(t * 13) * 10 * g };
    pose.brasG = [pose.brasG[0] - 25 * g * (1 + Math.sin(t * 15)), pose.brasG[1] - 60 * g * (1 + Math.sin(t * 15))];
    pose.brasD = [pose.brasD[0] + 25 * g * (1 - Math.sin(t * 15)), pose.brasD[1] + 60 * g * (1 - Math.sin(t * 15))];
    const p = construire(pose, { x: this.x, sol: this.sol - (this.saut + Math.abs(Math.sin(t * 13)) * 0.12 * g) * torse, torse });
    if (this.mainG) tendreBras(p, 'G', this.mainG, torse);
    if (this.mainD) tendreBras(p, 'D', this.mainD, torse);
    return p;
  }

  // Un visage plausible autour du nez, au même format que la caméra
  visageDe(corps) {
    const u = this.torse * 0.31, { x, y } = corps.nez, o = this.bouche * 0.62 * u;
    const p = (dx, dy) => ({ x: x + dx * u, y: y + dy * u });
    return {
      oeilG: p(-0.5, -0.42), oeilD: p(0.5, -0.42), front: p(0, -1.35),
      levreH: p(0, 0.42), levreB: { x, y: y + 0.42 * u + o }, menton: { x, y: y + 0.98 * u + o },
      expressions: { jawOpen: this.bouche, mouthSmileLeft: 0.5, mouthSmileRight: 0.5, ...this.expressions }
    };
  }

  nourrir(joueur, t) {
    const corps = this.corps;
    joueur.recevoirCorps(corps, t);
    joueur.recevoirVisage(this.visageDe(corps), t);
  }
}

// Place des marionnettes comme de vrais joueurs devant la borne
export const placerMarionnettes = (nombre, L, { torse, nez }) => {
  const sol = nez + (0.46 + 1 + 1.62) * torse; // du nez aux chevilles
  return (nombre === 1 ? [0.5] : [0.27, 0.73]).map(x => new Marionnette({ x: L * x, sol, torse }));
};
