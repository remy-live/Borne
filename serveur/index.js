// Petit serveur local : sert la borne, range les photos et les poses.
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { preparerModeles } from './modeles.js';
import { ouvrirChrome } from './navigateur.js';

const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 4321;
const PHOTOS = process.env.PHOTOS || path.join(RACINE, 'photos');
const POSES = process.env.POSES || path.join(RACINE, 'poses');
const TAILLE_MAX = 12 * 1024 * 1024;

const DOSSIERS = [ // le premier préfixe qui correspond gagne
  ['/mediapipe/', path.join(RACINE, 'node_modules/@mediapipe/tasks-vision')],
  ['/modeles/', path.join(RACINE, 'modeles')],
  ['/photos/', PHOTOS],
  ['/', path.join(RACINE, 'public')]
];
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm',
  '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg'
};

// La page ne peut parler qu'à ce serveur. MediaPipe tente d'envoyer un journal d'utilisation
// à Google : le navigateur le bloque, comme tout autre envoi vers l'extérieur.
const SECURITE = [
  "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "connect-src 'self'",
  "img-src 'self' data: blob:", "media-src 'self' blob:", "object-src 'none'", "base-uri 'none'"
].join('; ');

const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const deux = n => String(n).padStart(2, '0');

function repondre(res, code, corps) {
  res.writeHead(code, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' });
  res.end(JSON.stringify(corps));
}

async function lireCorps(req) {
  const morceaux = [];
  let taille = 0;
  for await (const m of req) {
    taille += m.length;
    if (taille > TAILLE_MAX) throw Object.assign(new Error('Envoi trop gros'), { code: 413 });
    morceaux.push(m);
  }
  return Buffer.concat(morceaux);
}

async function rangerPhoto(req, url) {
  const image = await lireCorps(req);
  if (image[0] !== 0xff || image[1] !== 0xd8) throw Object.assign(new Error('Ce n’est pas un JPEG'), { code: 400 });
  // Une soirée continue après minuit : jusqu'à 6 h, on reste dans le dossier de la veille
  const t = new Date(), soir = new Date(t - 6 * 3600e3);
  const jour = `${soir.getFullYear()}-${deux(soir.getMonth() + 1)}-${deux(soir.getDate())}`;
  const heure = `${deux(t.getHours())}h${deux(t.getMinutes())}m${deux(t.getSeconds())}`;
  const nom = `${heure}-${String(t.getMilliseconds()).padStart(3, '0')}-${slug(url.searchParams.get('jeu') || 'photo')}.jpg`;
  await mkdir(path.join(PHOTOS, jour), { recursive: true });
  await writeFile(path.join(PHOTOS, jour, nom), image);
  return { fichier: `${jour}/${nom}` };
}

async function listerPoses() {
  const fichiers = (await readdir(POSES)).filter(f => f.endsWith('.json')).sort();
  return Promise.all(fichiers.map(async f => ({ id: f.slice(0, -5), ...JSON.parse(await readFile(path.join(POSES, f), 'utf8')) })));
}

async function rangerPose(req) {
  const pose = JSON.parse(await lireCorps(req));
  const id = slug(pose.nom);
  if (!id) throw Object.assign(new Error('Il faut un nom'), { code: 400 });
  await writeFile(path.join(POSES, `${id}.json`), JSON.stringify(pose, null, 2) + '\n');
  return { id };
}

async function servirFichier(req, res, chemin) {
  const [prefixe, dossier] = DOSSIERS.find(([p]) => chemin.startsWith(p));
  let fichier = path.join(dossier, chemin.slice(prefixe.length));
  if (chemin.endsWith('/')) fichier = path.join(fichier, 'index.html');
  const info = fichier.startsWith(dossier + path.sep) && await stat(fichier).catch(() => null);
  if (!info || !info.isFile()) return repondre(res, 404, { erreur: `${chemin} introuvable` });
  res.writeHead(200, {
    'content-type': TYPES[path.extname(fichier)] ?? 'application/octet-stream',
    'content-length': info.size, 'cache-control': 'no-cache', 'content-security-policy': SECURITE
  });
  if (req.method === 'HEAD') return res.end();
  createReadStream(fichier).on('error', () => res.destroy()).pipe(res);
}

const serveur = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const route = `${req.method} ${url.pathname}`;
    // Un site ouvert dans un autre onglet ne doit pas pouvoir écrire ici
    if (req.method === 'POST' && req.headers.origin !== url.origin) return repondre(res, 403, { erreur: 'Origine refusée' });
    if (route === 'POST /api/photos') return repondre(res, 201, await rangerPhoto(req, url));
    if (route === 'GET /api/poses') return repondre(res, 200, await listerPoses());
    if (route === 'POST /api/poses') return repondre(res, 201, await rangerPose(req));
    if (req.method !== 'GET' && req.method !== 'HEAD') return repondre(res, 405, { erreur: 'Méthode refusée' });
    await servirFichier(req, res, decodeURIComponent(url.pathname));
  } catch (e) {
    if (!res.headersSent) repondre(res, e.code >= 400 ? e.code : 500, { erreur: e.message });
  }
});

try {
  await preparerModeles(path.join(RACINE, 'modeles'));
} catch (e) {
  console.error(`Les modèles de détection n'ont pas pu être téléchargés (${e.message}).`);
  console.error('Il faut Internet au tout premier lancement. Ensuite, la borne marche sans.');
}

const kiosque = process.argv.includes('--kiosque'), ouvrir = kiosque || process.argv.includes('--ouvrir');
const adresse = `http://localhost:${PORT}/`;
serveur.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Le port ${PORT} est déjà pris : la borne tourne sûrement déjà.` : e.message);
  process.exit(1);
});
serveur.listen(PORT, '127.0.0.1', () => {
  console.log(`La borne est prête : ${adresse}`);
  console.log(`Photos : ${PHOTOS}`);
  if (!ouvrir) return;
  const chrome = ouvrirChrome(adresse, { kiosque, profil: path.join(RACINE, '.profil-chrome') });
  if (kiosque) chrome?.on('exit', () => process.exit()); // quitter le plein écran arrête aussi le serveur
});
