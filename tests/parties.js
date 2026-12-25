// Chaque jeu est joué en entier par des robots, seul puis à deux, dans Chrome sans fenêtre.
// Demande Playwright : npm install --no-save playwright
import { spawn } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = 4399;
const CAPTURES = path.join(RACINE, 'tests/captures'), PHOTOS = path.join(os.tmpdir(), 'borne-photos-test');
await rm(PHOTOS, { recursive: true, force: true });
await mkdir(CAPTURES, { recursive: true });

const serveur = spawn(process.execPath, ['serveur/index.js'], { cwd: RACINE, env: { ...process.env, PORT, PHOTOS }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(ok => serveur.stdout.on('data', d => String(d).includes('prête') && ok()));
const navigateur = await chromium.launch({ channel: 'chrome' });
let echecs = 0;
try {
  const page = await navigateur.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', e => { echecs++; console.log('ERREUR', e.message); });
  await page.goto(`http://localhost:${PORT}/style.css`); // même origine, sans démarrer la borne
  const jeux = await page.evaluate(async () => {
    const [{ JEUX }, { chargerPoses }, { chargerContenu }] = await Promise.all([import('/src/jeux/index.js'), import('/src/noyau/poses.js'), import('/src/noyau/contenu.js')]);
    await Promise.all([chargerPoses(), chargerContenu()]);
    return JEUX.map(({ id, deux }) => ({ id, nombres: deux ? [2] : [1, 2] }));
  });
  for (const { id, nombres } of jeux) for (const nombre of nombres) {
    const r = await page.evaluate(async ([id, nombre]) => {
      const [{ JEUX }, { Apercu }] = await Promise.all([import('/src/jeux/index.js'), import('/src/noyau/apercu.js')]);
      const annonces = {}, images = [];
      const a = new Apercu(JEUX.find(j => j.id === id), { nombre, annoncer: nom => { annonces[nom] = (annonces[nom] ?? 0) + 1; } });
      const toile = document.createElement('canvas');
      toile.width = 1600; toile.height = 900;
      const c = toile.getContext('2d');
      const debut = performance.now();
      for (let pas = 1; !a.partie.finie; pas++) {
        a.avancer(1 / 30);
        if (pas % 15 === 0) a.dessiner(c); // dessiner aussi, pour attraper les erreurs d'affichage
        if ([270, 810].includes(pas)) images.push(toile.toDataURL('image/jpeg', 0.8));
      }
      return { annonces, images, scores: a.joueurs.map(j => j.score), ms: Math.round(performance.now() - debut) };
    }, [id, nombre]);
    const bon = r.scores.some(s => s > 0) && r.scores.every(Number.isFinite) && (r.annonces.photo ?? 0) + (r.annonces.fort ?? 0) > 0;
    if (!bon) echecs++;
    console.log(bon ? 'ok   ' : 'ECHEC', id.padEnd(10), `${nombre} joueur(s)`, 'scores', r.scores.join(' / ').padEnd(10), JSON.stringify(r.annonces), `${r.ms} ms`);
    for (const [i, img] of r.images.entries()) await writeFile(path.join(CAPTURES, `${id}-${nombre}-${i + 1}.jpg`), Buffer.from(img.split(',')[1], 'base64'));
  }
} finally {
  await navigateur.close();
  serveur.kill();
}
console.log(echecs ? `${echecs} problème(s)` : 'Tous les jeux se jouent jusqu’au bout');
process.exit(echecs ? 1 : 0);
