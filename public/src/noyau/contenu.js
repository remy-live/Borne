// Les textes des jeux, une ligne chacun : modifiables dans le debug sans toucher au code.
const textes = { questions: [], blagues: [] };

const lignes = texte => texte.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));

export async function chargerContenu() {
  await Promise.all(Object.keys(textes).map(async nom => {
    const r = await fetch(`/api/contenu/${nom}`);
    if (!r.ok) throw new Error(`Les ${nom} sont illisibles`);
    textes[nom] = lignes(await r.text());
  }));
}

export const contenu = nom => textes[nom];

// Un texte vide rend les lignes d'origine
export async function enregistrerContenu(nom, texte) {
  const r = await fetch(`/api/contenu/${nom}`, { method: 'POST', body: texte });
  if (!r.ok) throw new Error((await r.json()).erreur);
  await chargerContenu();
}
