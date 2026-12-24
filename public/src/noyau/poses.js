// Compare la pose d'un joueur à un modèle par les angles : la taille et la place ne comptent pas.
import { borner, ecartAngle } from './maths.js';
import { REPOS, mesurerPose, miroir } from './squelette.js';

const MEMBRES = ['brasG', 'brasD', 'jambeG', 'jambeD'];
const MARGE = 14;                             // degrés d'erreur sans pénalité
const TOLERANCE = { bras: 48, jambe: 58, torse: 34 }; // au-delà de marge + tolérance, l'os est faux

let toutes = [];

export async function chargerPoses() {
  const reponse = await fetch('/api/poses');
  if (!reponse.ok) throw new Error('Les poses sont illisibles');
  toutes = await reponse.json();
}

export const posesPour = jeu => toutes.filter(p => p.jeux.includes(jeu));

export async function enregistrerPose(pose) {
  const reponse = await fetch('/api/poses', { method: 'POST', body: JSON.stringify(pose) });
  if (!reponse.ok) throw new Error((await reponse.json()).erreur);
  await chargerPoses();
}

function comparer(mesure, modele) {
  const os = {};
  let total = 0, poids = 0;
  const juger = (nom, a, b, repos, tolerance) => {
    const ecart = Math.abs(ecartAngle(a, b));
    const juste = 1 - borner((ecart - MARGE) / tolerance, 0, 1);
    // Ce qui bouge par rapport à « debout, bras ballants » compte plus que ce qui ne bouge pas
    const p = 0.25 + Math.min(1, Math.abs(ecartAngle(b, repos)) / 45);
    os[nom] = juste;
    total += juste * p;
    poids += p;
  };
  juger('torse', mesure.torse, modele.torse, REPOS.torse, TOLERANCE.torse);
  for (const m of MEMBRES)
    for (const i of [0, 1]) juger(m + i, mesure[m][i], modele[m][i], REPOS[m][i], TOLERANCE[m.slice(0, -1)]);
  return { score: total / poids, os };
}

// Faire la pose de l'autre côté est aussi juste
export function noterPose(corps, modele) {
  const mesure = mesurerPose(corps);
  const [a, b] = [comparer(mesure, modele), comparer(mesure, miroir(modele))];
  return a.score >= b.score ? a : b;
}
