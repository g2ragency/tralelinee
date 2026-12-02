/* node --experimental-strip-types src/lib/libreria.test.ts */
import assert from "node:assert/strict";
import { progettiDi, raggruppaFile, usiDeiFile } from "./libreria.ts";

const f = (...nomi: string[]) => nomi.map((name) => ({ name }));

// Foto grande e metà: una voce, si usa la grande, miniatura la piccola.
const [foto] = raggruppaFile([
  { cartella: "libreria", file: f("1700000000000-foto.w1360h979.webp", "1700000000000-foto.w2720h1958.webp") },
]);
assert.equal(foto.percorso, "libreria/1700000000000-foto.w2720h1958.webp");
assert.equal(foto.miniatura, "libreria/1700000000000-foto.w1360h979.webp");
assert.equal(foto.titolo, "foto");
assert.equal(foto.video, false);
assert.equal(foto.file.length, 2);

// Video e primo fotogramma: una voce, il poster fa da miniatura.
const [clip] = raggruppaFile([
  { cartella: "libreria", file: f("1700000000001-clip.w1920h1080.mp4", "1700000000001-clip.w1920h1080.poster.webp") },
]);
assert.equal(clip.percorso, "libreria/1700000000001-clip.w1920h1080.mp4");
assert.equal(clip.video, true);
assert.equal(clip.miniatura, "libreria/1700000000001-clip.w1920h1080.poster.webp");
assert.equal(clip.file.length, 2);

// Video senza anteprima: niente miniatura, ma c'è.
const [nudo] = raggruppaFile([{ cartella: "progetti/a", file: f("1700000000002-vecchio.mp4") }]);
assert.equal(nudo.miniatura, null);
assert.equal(nudo.percorso, "progetti/a/1700000000002-vecchio.mp4");

// Stesso file in due cartelle (un vecchio progetto duplicato): una voce,
// tutte e due le copie da eliminare, e si usa quella della libreria.
const doppi = raggruppaFile([
  { cartella: "progetti/a", file: f("1700000000000-foto.w2720h1958.webp", "1700000000000-foto.w1360h979.webp") },
  { cartella: "libreria", file: f("1700000000000-foto.w2720h1958.webp") },
]);
assert.equal(doppi.length, 1);
assert.equal(doppi[0].percorso, "libreria/1700000000000-foto.w2720h1958.webp");
assert.equal(doppi[0].percorsi.length, 2);
assert.equal(doppi[0].file.length, 3);

// Segnaposto e file che non sono né foto né video restano fuori.
assert.equal(
  raggruppaFile([{ cartella: "libreria", file: f(".emptyFolderPlaceholder", "1700000000003-doc.pdf") }]).length,
  0,
);

// Dal più recente.
const ordine = raggruppaFile([
  { cartella: "libreria", file: f("1700000000000-prima.webp", "1800000000000-dopo.webp") },
]);
assert.deepEqual(ordine.map((v) => v.titolo), ["dopo", "prima"]);

// Usi: colonne del progetto e contenuto dei blocchi, a qualunque profondità.
const usi = usiDeiFile(
  [
    { id: "p1", cover_path: "libreria/1700000000000-foto.w2720h1958.webp", hero_path: null },
    { id: "p2", cover_path: "progetti/a/1700000000000-foto.w2720h1958.webp" },
  ],
  [
    { project_id: "p1", content: { immagini: ["libreria/1800000000000-dopo.webp"], titolo: "Un testo" } },
    { project_id: "p2", content: { righe: [{ img: "libreria/1800000000000-dopo.webp" }] } },
    { project_id: "p2", content: { testo: "Ciao" } },
  ],
);
assert.deepEqual(usi["libreria/1800000000000-dopo.webp"], ["p1", "p2"]);
assert.deepEqual(progettiDi(doppi[0], usi).sort(), ["p1", "p2"]);
assert.deepEqual(progettiDi(clip, usi), []);

console.log("libreria: ok");
