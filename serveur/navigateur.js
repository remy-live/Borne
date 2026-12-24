// Ouvre Chrome sur la borne, en fenêtre normale ou en plein écran verrouillé.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const CHEMINS = {
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],
  win32: [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]
    .filter(Boolean).map(d => path.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe')),
  linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
};

export function ouvrirChrome(url, { kiosque, profil }) {
  const chrome = (CHEMINS[process.platform] ?? []).find(existsSync);
  if (!chrome) {
    console.log(`Chrome est introuvable : ouvre ${url} toi-même.`);
    return null;
  }
  // Le profil à part garde l'autorisation de la caméra et les réglages de la borne
  const options = [`--user-data-dir=${profil}`, '--no-first-run', '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required'];
  if (kiosque) options.push('--kiosk', '--disable-pinch', '--noerrdialogs', '--disable-session-crashed-bubble');
  const processus = spawn(chrome, [...options, url], { stdio: 'ignore' });
  processus.on('error', e => console.log(`Chrome n'a pas démarré (${e.message}) : ouvre ${url} toi-même.`));
  return processus;
}
