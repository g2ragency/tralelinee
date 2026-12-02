/*
  Libreria dei file caricati (Veronika, 02/12/2026): nell'admin, accanto a
  «Scegli file», si può riprendere una foto o un video già caricato invece di
  caricarlo di nuovo, come la libreria media di WordPress.

  Qui c'è solo il riordino dell'elenco che arriva dall'archivio, senza import
  interni, per restare collaudabile con `node --experimental-strip-types`.

  Nell'archivio un caricamento è più file con lo stesso nome fino al primo
  punto: la foto grande e la metà per lo srcSet («123-foto.w2720h1958.webp»,
  «123-foto.w1360h979.webp»), o il video e il suo primo fotogramma
  («123-clip.w1920h1080.mp4», «123-clip.w1920h1080.poster.webp»). Nella
  libreria sono una voce sola.

  Duplicare un progetto copia i file col nome identico nella cartella nuova,
  e lo stesso fa la libreria quando si sceglie un file di un altro progetto:
  lo stesso nome in più cartelle è lo stesso file, e si vede una volta.
*/

export type FileArchivio = { name: string; created_at?: string | null };

export type Voce = {
  /* Il file da usare, es. «123-foto.w2720h1958.webp». */
  nome: string;
  /* Il nome come lo si è caricato, es. «foto». */
  titolo: string;
  video: boolean;
  /* Path completo della miniatura (la foto piccola o il primo fotogramma);
     null per un video caricato senza anteprima. */
  miniatura: string | null;
  /* Per l'ordine, dal più recente. */
  data: number;
  /* Gli id dei progetti nella cui cartella c'è il file. */
  cartelle: string[];
  /* Il file e le sue varianti, nella prima cartella: quelli da copiare. */
  file: string[];
};

const VIDEO = /\.(mp4|webm|mov|m4v)$/i;
const IMMAGINE = /\.(webp|jpe?g|png|gif|svg|avif)$/i;
const POSTER = /\.poster\.(webp|jpe?g|png)$/i;
const MISURA = /\.w(\d+)h(\d+)\./i;

const larghezza = (nome: string) => Number(nome.match(MISURA)?.[1] ?? 0);

export function raggruppaFile(
  cartelle: { id: string; file: FileArchivio[] }[],
): Voce[] {
  const voci = new Map<string, Voce>();

  for (const { id, file } of cartelle) {
    const gruppi = new Map<string, FileArchivio[]>();
    for (const f of file) {
      // «.emptyFolderPlaceholder» e simili.
      if (!f.name || f.name.startsWith(".")) continue;
      const radice = f.name.split(".")[0];
      gruppi.set(radice, [...(gruppi.get(radice) ?? []), f]);
    }

    for (const [radice, gruppo] of gruppi) {
      const nomi = gruppo.map((f) => f.name);
      const poster = nomi.find((n) => POSTER.test(n)) ?? null;
      const video = nomi.find((n) => VIDEO.test(n));
      const foto = nomi
        .filter((n) => IMMAGINE.test(n) && !POSTER.test(n))
        .sort((a, b) => larghezza(b) - larghezza(a));

      const nome = video ?? foto[0];
      // Né foto né video (un PDF, un HEIC che il browser non sa mostrare).
      if (!nome) continue;

      const gia = voci.get(nome);
      if (gia) {
        gia.cartelle.push(id);
        continue;
      }

      const piccola = video ? poster : foto[foto.length - 1];
      const prefisso = radice.match(/^(\d{10,})-/);
      const creato = gruppo.find((f) => f.name === nome)?.created_at;
      voci.set(nome, {
        nome,
        titolo: radice.replace(/^\d{10,}-/, "") || radice,
        video: Boolean(video),
        miniatura: piccola ? `progetti/${id}/${piccola}` : null,
        data: prefisso ? Number(prefisso[1]) : creato ? Date.parse(creato) || 0 : 0,
        cartelle: [id],
        file: video ? nomi.filter((n) => n === video || n === poster) : foto,
      });
    }
  }

  return [...voci.values()].sort((a, b) => b.data - a.data);
}
