// Parcourt la borne uniquement avec des gestes : balayer, lever les bras, jouer, revenir au menu.
// Demande Playwright : npm install --no-save playwright
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = 4398;
const serveur = spawn(process.execPath, ['serveur/index.js'], { cwd: RACINE, stdio: ['ignore', 'pipe', 'inherit'],
  env: { ...process.env, PORT, PHOTOS: path.join(os.tmpdir(), 'borne-photos-test') } });
await new Promise(ok => serveur.stdout.on('data', d => String(d).includes('prête') && ok()));
const navigateur = await chromium.launch({ channel: 'chrome' });
let echecs = 0;
const verifier = (nom, bon, detail = '') => { if (!bon) echecs++; console.log(bon ? 'ok   ' : 'ECHEC', nom, detail); };
try {
  const page = await navigateur.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', e => { echecs++; console.log('ERREUR', e.message); });
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.borne);
  const etat = () => page.evaluate(() => ({ ecran: borne.ecran.constructor.name, choisi: borne.accueil.choisi, jeu: borne.jeu?.id }));
  // Le geste joué par la première marionnette : { mainD: [[secondes, x, y], …] } en torses depuis les épaules
  await page.evaluate(() => {
    let film = null, debut = 0;
    window.jouerGeste = f => { film = f; debut = performance.now(); return new Promise(ok => setTimeout(() => { film = null; ok(); }, f.duree * 1000)); };
    borne.pilote = (m, j) => {
      if (!film || !j.corps) return true;
      const t = (performance.now() - debut) / 1000;
      for (const [main, cible] of [['mainG', 'cibleG'], ['mainD', 'cibleD']]) {
        const cles = film[main];
        if (!cles) continue;
        const i = Math.max(1, cles.findIndex(k => k[0] > t)), [a, b] = [cles[i - 1], cles[i]], k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
        m[cible] = { x: j.epaules.x + (a[1] + (b[1] - a[1]) * k) * j.torse, y: j.epaules.y + (a[2] + (b[2] - a[2]) * k) * j.torse };
      }
      return true;
    };
    borne.simuler('souris', 1);
  });
  const geste = f => page.evaluate(g => jouerGeste(g), f);
  await page.waitForTimeout(800);

  await geste({ duree: 1.6, mainD: [[0, 0.7, 0.9], [0.5, 1.0, 0.1], [0.8, 1.0, 0.1], [1.05, -0.35, 0.1], [1.15, -0.35, 0.1], [1.5, 0.9, 0.2], [1.6, 0.9, 0.3]] });
  await page.waitForTimeout(900);
  verifier('balayer vers la gauche avance d’un jeu, le retour de la main ne compte pas', (await etat()).choisi === 1, `rang ${(await etat()).choisi}`);

  await geste({ duree: 1.4, mainG: [[0, -0.7, 0.9], [0.5, -1.0, 0], [0.8, -1.0, 0], [1.05, 0.35, 0], [1.4, 0.35, 0.3]] });
  await page.waitForTimeout(900);
  verifier('balayer vers la droite revient en arrière', (await etat()).choisi === 0, `rang ${(await etat()).choisi}`);

  await geste({ duree: 3, mainD: [[0, 0.7, 0.9], [1, 0.8, -0.9], [2, 0.6, -0.9], [3, 0.7, 0.9]], mainG: [[0, -0.6, 0.9], [1.5, -0.5, 0.4], [3, -0.6, 0.9]] });
  verifier('lever un seul bras ou bouger lentement ne fait rien', (await etat()).choisi === 0 && (await etat()).ecran === 'EcranMenu');

  await geste({ duree: 1.4, mainD: [[0, 1.0, 0.1], [0.3, 1.0, 0.1], [0.55, -0.35, 0.1], [1.4, 0.3, 0.8]] });
  const bras = { duree: 2.2, mainG: [[0, -0.6, 0.8], [0.4, -0.5, -0.95], [2, -0.5, -0.95], [2.2, -0.6, 0.6]], mainD: [[0, 0.6, 0.8], [0.4, 0.5, -0.95], [2, 0.5, -0.95], [2.2, 0.6, 0.6]] };
  await page.waitForTimeout(600);
  await geste(bras);
  verifier('lever les deux bras lance le placement', (await etat()).ecran === 'EcranPlacement', JSON.stringify(await etat()));

  await page.waitForFunction(() => borne.ecran.constructor.name === 'EcranJeu', null, { timeout: 8000 });
  verifier('bien placé, la partie démarre', true, JSON.stringify(await etat()));
  await page.evaluate(() => { borne.ecran.partie.duree = 1; });
  await page.waitForFunction(() => borne.ecran.constructor.name === 'EcranResultat', null, { timeout: 9000 });
  await page.waitForTimeout(1800);
  await geste({ duree: 1.4, mainD: [[0, 0.7, 0.9], [0.5, 1.0, 0.1], [0.8, 1.0, 0.1], [1.05, -0.35, 0.1], [1.4, 0.2, 0.6]] });
  verifier('au résultat, balayer mène au jeu suivant du menu', (await etat()).ecran === 'EcranMenu' && (await etat()).choisi === 2, JSON.stringify(await etat()));
} finally {
  await navigateur.close();
  serveur.kill();
}
process.exit(echecs ? 1 : 0);
