// La borne telle que GitHub Pages la sert : sous /Borne/, sans serveur, avec les seuls fichiers suivis par Git.
// Demande Playwright : npm install --no-save playwright
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = 4397, SITE = `http://localhost:${PORT}/Borne/`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const suivis = new Set(execFileSync('git', ['ls-files', '-z'], { cwd: RACINE }).toString().split('\0'));
const manquants = [];
const serveur = http.createServer(async (req, res) => {
  let chemin = decodeURIComponent(new URL(req.url, SITE).pathname);
  if (chemin.endsWith('/')) chemin += 'index.html';
  const fichier = chemin.replace('/Borne/', '');
  if (req.method !== 'GET' || !chemin.startsWith('/Borne/') || !suivis.has(fichier)) {
    manquants.push(`${req.method} ${chemin}`);
    return res.writeHead(404, { 'content-type': 'text/html' }).end('404');
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(fichier)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' });
  res.end(await readFile(path.join(RACINE, fichier)));
}).listen(PORT, '127.0.0.1');

const navigateur = await chromium.launch({ channel: 'chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
let echecs = 0;
const verifier = (nom, bon, detail = '') => { if (!bon) echecs++; console.log(bon ? 'ok   ' : 'ECHEC', nom, detail); };
try {
  const page = await navigateur.newPage({ viewport: { width: 1600, height: 900 } }), dehors = new Set();
  page.on('pageerror', e => { echecs++; console.log('ERREUR', e.message); });
  page.on('response', r => { const u = new URL(r.url()); if (u.protocol.startsWith('http') && u.origin !== new URL(SITE).origin) dehors.add(u.host); });
  await page.goto(`${SITE}?debug`);
  await page.waitForFunction(() => window.borne);
  verifier('l’adresse du site mène à la borne', page.url() === `${SITE}public/?debug`, page.url());
  verifier('le message de démarrage est parti', await page.locator('#demarrage').count() === 0);
  verifier('la caméra attend un clic', await page.evaluate(() => borne.vision.etat) === 'eteinte');

  await page.click('#a-camera');
  await page.waitForFunction(() => borne.vision.etat === 'prete' || borne.vision.etat === 'erreur', null, { timeout: 60000 });
  verifier('la détection démarre', await page.evaluate(() => borne.vision.etat) === 'prete', await page.evaluate(() => borne.vision.message || borne.vision.stats.calcul));
  await page.waitForFunction(() => borne.vision.stats.parSeconde > 0, null, { timeout: 30000 });
  verifier('elle répond', true);

  // Une partie de robots, puis les photos
  await page.evaluate(async () => {
    const { JEUX } = await import(new URL('src/jeux/index.js', document.baseURI));
    borne.simuler('robots', 2);
    borne.lancerDirect(JEUX.find(j => j.id === 'cadeaux'));
  });
  await page.waitForFunction(() => borne.photographe.photos.length > 0 && borne.miniVideo.pret, null, { timeout: 60000 });
  await page.evaluate(() => { borne.partie.temps = borne.partie.duree; });
  await page.waitForFunction(() => borne.miniVideo.rangee !== null, null, { timeout: 30000 });
  verifier('photos et vidéo gardées dans la page', await page.evaluate(() => borne.photographe.photos.every(p => p.rangee) && borne.miniVideo.rangee));
  const cadre = await page.locator('#scene').boundingBox();
  const [envoi] = await Promise.all([page.waitForEvent('download'), page.mouse.click(cadre.x + cadre.width / 2, cadre.y + cadre.height * 0.55)]);
  const archive = await envoi.path();
  const contenu = execFileSync('unzip', ['-t', archive]).toString();
  verifier('elles s’enregistrent en un clic', /No errors/.test(contenu) && /\.jpg/.test(contenu) && /\.(mp4|webm)/.test(contenu), envoi.suggestedFilename());

  // Les réglages de la soirée tiennent sans serveur
  const garde = await page.evaluate(async () => {
    const { stockage } = await import(new URL('src/noyau/stockage.js', document.baseURI));
    const { enregistrerPose, posesPour } = await import(new URL('src/noyau/poses.js', document.baseURI));
    await stockage.rangerTexte('questions', 'Qui a choisi le DJ ?');
    await stockage.rangerMorceau(new Blob([new Uint8Array(1000)]));
    const avant = posesPour('yoga').length;
    await enregistrerPose({ nom: 'Essai', jeux: ['yoga'], torse: 0, brasG: [0, 0], brasD: [0, 0], jambeG: [0, 0], jambeD: [0, 0] });
    return { poses: posesPour('yoga').length - avant, morceau: (await stockage.morceau()).byteLength };
  });
  verifier('pose et morceau gardés', garde.poses === 1 && garde.morceau === 1000);
  await page.reload();
  await page.waitForFunction(() => window.borne);
  verifier('questions gardées après rechargement', await page.evaluate(async () => (await import(new URL('src/noyau/contenu.js', document.baseURI))).contenu('questions').join()) === 'Qui a choisi le DJ ?');

  await page.click('#a-souris');
  await page.waitForTimeout(500);
  verifier('on peut essayer à la souris', await page.evaluate(() => borne.source === 'souris' && borne.equipe.presents(performance.now()).length === 1));
  verifier('aucun fichier ne manque', manquants.every(m => m === 'GET /Borne/public/api/index.html'), manquants.join(', '));
  verifier('rien ne sort du site', dehors.size === 0, [...dehors].join(', '));
} finally {
  await navigateur.close();
  serveur.close();
}
console.log(echecs ? `${echecs} problème(s)` : 'La borne marche en ligne');
process.exit(echecs ? 1 : 0);
