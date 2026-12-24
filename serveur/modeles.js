// Les modèles de détection viennent de Google au premier lancement, puis restent sur la machine.
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SOURCE = 'https://storage.googleapis.com/mediapipe-models';
const MODELES = {
  'pose_landmarker_lite.task': `${SOURCE}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
  'face_landmarker.task': `${SOURCE}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`
};

export async function preparerModeles(dossier) {
  await mkdir(dossier, { recursive: true });
  for (const [nom, url] of Object.entries(MODELES)) {
    const fichier = path.join(dossier, nom);
    if (await stat(fichier).catch(() => null)) continue;
    console.log(`Téléchargement de ${nom}…`);
    const reponse = await fetch(url);
    if (!reponse.ok) throw new Error(`${nom} : réponse ${reponse.status}`);
    // Écrit à côté puis renommé : une coupure ne laisse pas un modèle à moitié téléchargé
    await writeFile(`${fichier}.partiel`, Buffer.from(await reponse.arrayBuffer()));
    await rename(`${fichier}.partiel`, fichier);
  }
}
