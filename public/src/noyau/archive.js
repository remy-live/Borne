// Réunit des fichiers dans une archive zip, sans les compresser : photos et vidéos le sont déjà.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

function controle(octets) { // CRC-32, exigé par le format
  let c = 0xffffffff;
  for (const o of octets) c = TABLE[(c ^ o) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Écrit une suite de [taille en octets, valeur]
function entete(champs) {
  const v = new DataView(new ArrayBuffer(champs.reduce((n, [taille]) => n + taille, 0)));
  let i = 0;
  for (const [taille, valeur] of champs) {
    if (taille === 2) v.setUint16(i, valeur, true); else v.setUint32(i, valeur, true);
    i += taille;
  }
  return v.buffer;
}

export async function archiver(fichiers) {
  const corps = [], sommaire = [];
  let position = 0, longueur = 0;
  for (const f of fichiers) {
    const octets = new Uint8Array(await f.arrayBuffer()), nom = new TextEncoder().encode(f.name), d = new Date(f.lastModified);
    const commun = [
      [2, 20], [2, 0x800], [2, 0],                                               // version, noms en UTF-8, sans compression
      [2, d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1],
      [2, (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate()],
      [4, controle(octets)], [4, octets.length], [4, octets.length], [2, nom.length], [2, 0]
    ];
    const local = entete([[4, 0x04034b50], ...commun]);
    const index = entete([[4, 0x02014b50], [2, 20], ...commun, [2, 0], [2, 0], [2, 0], [4, 0], [4, position]]);
    corps.push(local, nom, octets);
    sommaire.push(index, nom);
    position += local.byteLength + nom.length + octets.length;
    longueur += index.byteLength + nom.length;
  }
  const n = fichiers.length;
  return new Blob([...corps, ...sommaire, entete([[4, 0x06054b50], [2, 0], [2, 0], [2, n], [2, n], [4, longueur], [4, position], [2, 0]])], { type: 'application/zip' });
}
