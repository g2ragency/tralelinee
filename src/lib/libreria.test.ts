/* node --experimental-strip-types src/lib/libreria.test.ts */
import assert from "node:assert/strict";
import { raggruppaFile } from "./libreria.ts";

const f = (...nomi: string[]) => nomi.map((name) => ({ name }));

// Foto grande e metà: una voce, si usa la grande, miniatura la piccola.
const [foto] = raggruppaFile([
  { id: "a", file: f("1700000000000-foto.w1360h979.webp", "1700000000000-foto.w2720h1958.webp") },
]);
assert.equal(foto.nome, "1700000000000-foto.w2720h1958.webp");
assert.equal(foto.miniatura, "progetti/a/1700000000000-foto.w1360h979.webp");
assert.equal(foto.titolo, "foto");
assert.equal(foto.video, false);
assert.deepEqual(foto.file.length, 2);

// Video e primo fotogramma: una voce, il poster fa da miniatura.
const [clip] = raggruppaFile([
  { id: "a", file: f("1700000000001-clip.w1920h1080.mp4", "1700000000001-clip.w1920h1080.poster.webp") },
]);
assert.equal(clip.nome, "1700000000001-clip.w1920h1080.mp4");
assert.equal(clip.video, true);
assert.equal(clip.miniatura, "progetti/a/1700000000001-clip.w1920h1080.poster.webp");
assert.equal(clip.file.length, 2);

// Video senza anteprima: niente miniatura, ma c'è.
const [nudo] = raggruppaFile([{ id: "a", file: f("1700000000002-vecchio.mp4") }]);
assert.equal(nudo.miniatura, null);

// Stesso file in due cartelle (progetto duplicato): una voce, due cartelle.
const doppi = raggruppaFile([
  { id: "a", file: f("1700000000000-foto.w2720h1958.webp") },
  { id: "b", file: f("1700000000000-foto.w2720h1958.webp") },
]);
assert.equal(doppi.length, 1);
assert.deepEqual(doppi[0].cartelle, ["a", "b"]);

// Segnaposto e file che non sono né foto né video restano fuori.
assert.equal(
  raggruppaFile([{ id: "a", file: f(".emptyFolderPlaceholder", "1700000000003-doc.pdf") }]).length,
  0,
);

// Dal più recente.
const ordine = raggruppaFile([
  { id: "a", file: f("1700000000000-prima.webp", "1800000000000-dopo.webp") },
]);
assert.deepEqual(ordine.map((v) => v.titolo), ["dopo", "prima"]);

console.log("libreria: ok");
