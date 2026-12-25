// Détection dans un processus à part : le dessin du jeu ne l'attend jamais.
// Reçoit une image, renvoie les corps et les visages en coordonnées de l'image (0 à 1),
// et si on le demande les joueurs détourés, prêts à poser sur un décor.
import { FaceLandmarker, FilesetResolver, PoseLandmarker } from '../../mediapipe/vision_bundle.mjs';
import moteur from '../../mediapipe/wasm/vision_wasm_module_internal.js';
import { ChercheurDeCorps } from './corps.js';
import { Decoupeur } from './decoupe.js';

const COTE_VISAGE = 256;
const POINTS_VISAGE = { oeilD: 33, oeilG: 263, front: 10, menton: 152, levreH: 13, levreB: 14 };

const lien = chemin => new URL(`../../${chemin}`, import.meta.url).href;
const FICHIERS = { // à télécharger, et leur poids en octets pour afficher l'avancement
  moteur: ['mediapipe/wasm/vision_wasm_module_internal.wasm', 13793942],
  corps: ['modeles/pose_landmarker_lite.task', 5777746],
  visage: ['modeles/face_landmarker.task', 3758596]
};

let corps = null;
const decoupeur = new Decoupeur();
let visages = []; // un détecteur par joueur, chacun suit sa propre tête

async function telecharger() {
  const total = Object.values(FICHIERS).reduce((n, [, poids]) => n + poids, 0), modeles = {};
  let recus = 0;
  await Promise.all(Object.entries(FICHIERS).map(async ([nom, [chemin]]) => {
    const r = await fetch(lien(chemin));
    if (!r.ok) throw new Error(`${chemin} est introuvable`);
    const compteur = new TransformStream({ transform(morceau, sortie) {
      recus += morceau.length;
      postMessage({ type: 'charge', part: recus / total });
      sortie.enqueue(morceau);
    } });
    modeles[nom] = new Uint8Array(await new Response(r.body.pipeThrough(compteur)).arrayBuffer());
  }));
  return modeles;
}

async function demarrer() {
  const modeles = await telecharger(); // MediaPipe relira ensuite son moteur dans le cache du navigateur
  const fichiers = await FilesetResolver.forVisionTasks(lien('mediapipe/wasm'), true);
  // MediaPipe efface ModuleFactory après chaque création, et un module importé ne s'exécute
  // qu'une fois : sans ce rappel, seul le premier détecteur démarrerait.
  const nouveau = (Tache, options) => {
    self.ModuleFactory = moteur;
    return Tache.createFromOptions(fichiers, options);
  };
  const creer = async delegate => {
    const base = nom => ({
      baseOptions: { modelAssetBuffer: modeles[nom], delegate },
      canvas: new OffscreenCanvas(1, 1), runningMode: 'VIDEO'
    });
    corps = new ChercheurDeCorps(
      await nouveau(PoseLandmarker, { ...base('corps'), numPoses: 2 }),
      await nouveau(PoseLandmarker, { ...base('corps'), numPoses: 1, runningMode: 'IMAGE' }));
    visages = [];
    for (let i = 0; i < 2; i++) {
      const zone = new OffscreenCanvas(COTE_VISAGE, COTE_VISAGE);
      visages.push({
        zone, c: zone.getContext('2d', { willReadFrequently: delegate === 'CPU' }),
        detecteur: await nouveau(FaceLandmarker, {
          ...base('visage'), numFaces: 1, outputFaceBlendshapes: true
        })
      });
    }
    return delegate;
  };
  return creer('GPU').catch(() => creer('CPU'));
}

// On zoome sur la tête trouvée par le corps : le visage est lu de près comme de loin.
function lireVisage(i, image, tete, t) {
  const { zone, c, detecteur } = visages[i];
  const cote = tete.cote * image.height;
  const x = tete.x * image.width - cote / 2, y = tete.y * image.height - cote / 2;
  c.fillStyle = '#000';
  c.fillRect(0, 0, COTE_VISAGE, COTE_VISAGE);
  c.drawImage(image, x, y, cote, cote, 0, 0, COTE_VISAGE, COTE_VISAGE);
  const r = detecteur.detectForVideo(zone, t);
  const points = r.faceLandmarks[0];
  if (!points) return null;
  const visage = { expressions: {} };
  for (const [nom, k] of Object.entries(POINTS_VISAGE))
    visage[nom] = { x: (x + points[k].x * cote) / image.width, y: (y + points[k].y * cote) / image.height };
  for (const e of r.faceBlendshapes[0]?.categories ?? []) visage.expressions[e.categoryName] = e.score;
  return visage;
}

onmessage = async ({ data }) => {
  if (data.type === 'demarrer') {
    try {
      postMessage({ type: 'pret', calcul: await demarrer() });
    } catch (e) {
      postMessage({ type: 'erreur', message: e.message || String(e) });
    }
    return;
  }
  const { image, t, chercherCorps, tetes, decouper, contour, aDeux } = data;
  const resultat = { type: 'resultat', t, corps: null, visages: [null, null], decoupe: null, dePres: false, msCorps: 0, msVisages: 0, msDecoupe: 0 };
  try {
    if (chercherCorps) {
      const d = performance.now(), trouves = await corps.chercher(image, t, { decouper, aDeux });
      resultat.corps = trouves.map(c => c.points);
      resultat.dePres = trouves.some(c => c.dePres);
      resultat.msCorps = performance.now() - d;
      if (decouper && trouves.length) {
        const e = performance.now();
        resultat.decoupe = decoupeur.decouper(image, trouves, contour);
        resultat.msDecoupe = performance.now() - e;
      }
    }
    const d = performance.now();
    tetes.forEach((tete, i) => { if (tete) resultat.visages[i] = lireVisage(i, image, tete, t); });
    resultat.msVisages = performance.now() - d;
  } catch (e) {
    resultat.erreur = e.message || String(e);
  }
  image.close();
  postMessage(resultat, resultat.decoupe ? [resultat.decoupe] : []);
};
