// Les textes des jeux, une ligne chacun : modifiables dans le debug sans toucher au code.
import { stockage } from './stockage.js';

const textes = { questions: [], blagues: [] };

const lignes = texte => texte.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));

export async function chargerContenu() {
  await Promise.all(Object.keys(textes).map(async nom => { textes[nom] = lignes(await stockage.texte(nom)); }));
}

export const contenu = nom => textes[nom];

// Un texte vide rend les lignes d'origine
export async function enregistrerContenu(nom, texte) {
  await stockage.rangerTexte(nom, texte);
  await chargerContenu();
}
