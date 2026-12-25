// Petit serveur local : sert la borne, range les photos et les poses.
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ouvrirChrome } from './navigateur.js';

const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 4321;
const PHOTOS = process.env.PHOTOS || path.join(RACINE, 'photos');
const PUBLIC = path.join(RACINE, 'public');
const POSES = process.env.POSES || path.join(PUBLIC, 'poses.json');
const CONTENU = path.join(PUBLIC, 'contenu');                             // textes d'origine
const PERSO = process.env.PERSO || path.join(RACINE, 'contenu/perso');    // textes personnels, ignorés par git
const MUSIQUE = process.env.MUSIQUE || path.join(RACINE, 'musique');
const TAILLE_MAX = 40 * 1024 * 1024;

const DOSSIERS = [ // le premier préfixe qui correspond gagne
  ['/photos/', PHOTOS],
  ['/musique/', MUSIQUE],
  ['/', PUBLIC]
];
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm',
  '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm'
};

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
    if (taille > TAILLE_MAX) refuser(413, 'Envoi trop gros');
    morceaux.push(m);
  }
  return Buffer.concat(morceaux);
}

// On reconnaît un fichier à ses premiers octets, pas à ce qu'il prétend être
const debute = (donnees, position, signature) => donnees.subarray(position, position + signature.length).equals(Buffer.from(signature, 'latin1'));
function extensionImage(d) {
  if (debute(d, 0, '\xff\xd8')) return 'jpg';
  if (debute(d, 4, 'ftyp')) return 'mp4';
  if (debute(d, 0, '\x1a\x45\xdf\xa3')) return 'webm';
  return null;
}
const estSonore = d => debute(d, 0, 'ID3') || (d[0] === 0xff && (d[1] & 0xe0) === 0xe0) || debute(d, 0, 'RIFF')
  || debute(d, 4, 'ftyp') || debute(d, 0, 'OggS') || debute(d, 0, 'fLaC');
const refuser = (code, message) => { throw Object.assign(new Error(message), { code }); };

// Photos et mini-vidéos
async function rangerPhoto(req, url) {
  const image = await lireCorps(req), extension = extensionImage(image);
  if (!extension) refuser(400, 'Ni une photo, ni une vidéo');
  // Une soirée continue après minuit : jusqu'à 6 h, on reste dans le dossier de la veille
  const t = new Date(), soir = new Date(t - 6 * 3600e3);
  const jour = `${soir.getFullYear()}-${deux(soir.getMonth() + 1)}-${deux(soir.getDate())}`;
  const heure = `${deux(t.getHours())}h${deux(t.getMinutes())}m${deux(t.getSeconds())}`;
  const nom = `${heure}-${String(t.getMilliseconds()).padStart(3, '0')}-${slug(url.searchParams.get('jeu') || 'photo')}.${extension}`;
  await mkdir(path.join(PHOTOS, jour), { recursive: true });
  await writeFile(path.join(PHOTOS, jour, nom), image);
  return { fichier: `${jour}/${nom}` };
}

async function rangerPose(req) {
  const pose = JSON.parse(await lireCorps(req)), id = slug(pose.nom);
  if (!id) refuser(400, 'Il faut un nom');
  const poses = JSON.parse(await readFile(POSES, 'utf8')).filter(p => p.id !== id);
  poses.push({ id, ...pose });
  await writeFile(POSES, `[\n${poses.map(p => `  ${JSON.stringify(p)}`).join(',\n')}\n]\n`); // une pose par ligne
}

// Questions et blagues : la version personnelle si elle existe, sinon celle d'origine
async function lireContenu(nom) {
  return readFile(path.join(PERSO, `${nom}.txt`), 'utf8').catch(() => readFile(path.join(CONTENU, `${nom}.txt`), 'utf8'));
}

async function rangerContenu(req, nom) {
  const texte = (await lireCorps(req)).toString('utf8').trim(), fichier = path.join(PERSO, `${nom}.txt`);
  if (!texte) return rm(fichier, { force: true });
  await mkdir(PERSO, { recursive: true });
  await writeFile(fichier, texte + '\n');
}

async function rangerMusique(req) {
  const son = await lireCorps(req);
  if (!estSonore(son)) refuser(400, 'Ce n’est pas un fichier audio reconnu');
  await mkdir(MUSIQUE, { recursive: true });
  await writeFile(path.join(MUSIQUE, 'disco'), son);
}

async function servirFichier(req, res, chemin) {
  const [prefixe, dossier] = DOSSIERS.find(([p]) => chemin.startsWith(p));
  let fichier = path.join(dossier, chemin.slice(prefixe.length));
  if (chemin.endsWith('/')) fichier = path.join(fichier, 'index.html');
  const info = fichier.startsWith(dossier + path.sep) && await stat(fichier).catch(() => null);
  if (!info || !info.isFile()) return repondre(res, 404, { erreur: `${chemin} introuvable` });
  res.writeHead(200, {
    'content-type': TYPES[path.extname(fichier)] ?? 'application/octet-stream',
    'content-length': info.size, 'cache-control': 'no-cache'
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
    if (route === 'GET /api/') return repondre(res, 200, {}); // la page sait ainsi qu'un serveur range pour elle
    if (route === 'POST /api/photos') return repondre(res, 201, await rangerPhoto(req, url));
    if (route === 'POST /api/poses') { await rangerPose(req); return repondre(res, 201, {}); }
    const [, textes] = url.pathname.match(/^\/api\/contenu\/(questions|blagues)$/) ?? [];
    if (textes && req.method === 'POST') { await rangerContenu(req, textes); return repondre(res, 201, {}); }
    if (textes && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(await lireContenu(textes));
    }
    if (route === 'POST /api/musique') { await rangerMusique(req); return repondre(res, 201, {}); }
    if (req.method !== 'GET' && req.method !== 'HEAD') return repondre(res, 405, { erreur: 'Méthode refusée' });
    await servirFichier(req, res, decodeURIComponent(url.pathname));
  } catch (e) {
    if (!res.headersSent) repondre(res, e.code >= 400 ? e.code : 500, { erreur: e.message });
  }
});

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
