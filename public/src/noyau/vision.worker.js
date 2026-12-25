// Détection dans un processus à part : le dessin du jeu ne l'attend jamais.
// Reçoit une image, renvoie les corps et les visages en coordonnées de l'image (0 à 1),
// et si on le demande les joueurs détourés, prêts à poser sur un décor.
import { FaceLandmarker, FilesetResolver, PoseLandmarker } from '../../mediapipe/vision_bundle.mjs';
import moteur from '../../mediapipe/wasm/vision_wasm_module_internal.js';
import { Decoupeur } from './decoupe.js';

const LARGEUR_CORPS = 640;    // le modèle travaille en 256 x 256 : lui donner plus grand coûte sans rien apporter
const COTE_VISAGE = 256;
const POINTS_VISAGE = { oeilD: 33, oeilG: 263, front: 10, menton: 152, levreH: 13, levreB: 14 };

const lien = chemin => new URL(`../../${chemin}`, import.meta.url).href;
const FICHIERS = { // à télécharger, et leur poids en octets pour afficher l'avancement
  moteur: ['mediapipe/wasm/vision_wasm_module_internal.wasm', 13793942],
  corps: ['modeles/pose_landmarker_lite.task', 5777746],
  visage: ['modeles/face_landmarker.task', 3758596]
};

let corps = null;
let decoupage = false;
const decoupeur = new Decoupeur(), reduite = new OffscreenCanvas(1, 1), cReduite = reduite.getContext('2d');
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
    corps = await nouveau(PoseLandmarker, { ...base('corps'), numPoses: 2 });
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

async function chercherLesCorps(image, t, decouper) {
  if (decouper !== decoupage) { // changer cette option relance le modèle : seulement quand il le faut
    await corps.setOptions({ outputSegmentationMasks: decouper });
    decoupage = decouper;
  }
  const h = Math.round(LARGEUR_CORPS * image.height / image.width);
  if (reduite.height !== h) { reduite.width = LARGEUR_CORPS; reduite.height = h; }
  cReduite.drawImage(image, 0, 0, LARGEUR_CORPS, h);
  // Il existe une version avec fonction de rappel, plus économe, mais sur carte graphique
  // elle rend des masques vides : on prend celle qui copie, et on libère les copies.
  const r = corps.detectForVideo(reduite, t);
  const points = r.landmarks.map(corps => corps.map(p => ({ x: p.x, y: p.y, v: p.visibility ?? 1 })));
  const masques = !decouper ? [] : (r.segmentationMasks ?? []).map(m => ({ l: m.width, h: m.height, valeurs: m.getAsFloat32Array() }));
  r.close();
  return { points, masques };
}

// Un passant au fond n'entre pas dans le décor : on ne garde que les corps de taille comparable
function garderLesJoueurs({ points, masques }) {
  const tailles = points.map(p => Math.hypot(p[11].x - p[12].x, p[11].y - p[12].y) + Math.abs(p[11].y - p[23].y));
  const grand = Math.max(...tailles);
  const garder = liste => liste.filter((_, i) => tailles[i] > grand * 0.45);
  return { masques: garder(masques), corps: garder(points) };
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
  const { image, t, chercherCorps, tetes, decouper, contour } = data;
  const resultat = { type: 'resultat', t, corps: null, visages: [null, null], decoupe: null, msCorps: 0, msVisages: 0, msDecoupe: 0 };
  try {
    if (chercherCorps) {
      const d = performance.now(), trouves = await chercherLesCorps(image, t, decouper);
      resultat.corps = trouves.points;
      resultat.msCorps = performance.now() - d;
      if (trouves.masques.length) {
        const e = performance.now();
        resultat.decoupe = decoupeur.decouper(image, garderLesJoueurs(trouves), contour);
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
