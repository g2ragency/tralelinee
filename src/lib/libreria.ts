/*
  Libreria dei file caricati (Veronika, 02/12/2026): nell'admin, accanto a
  «Scegli file», si può riprendere una foto o un video già caricato invece di
  caricarlo di nuovo, come la libreria media di WordPress.

  Una cartella sola per tutti, «libreria/» (Veronika, 02/12/2026). Prima ogni
  progetto aveva la sua, «progetti/<id>/», che si cancellava col progetto:
  per riusare un file altrove bisognava copiarlo. Ora un file non appartiene
  a nessun progetto, lo si usa dove si vuole e resta finché non lo si elimina
  dalla libreria, che lo permette solo se non è usato da nessuna parte. I
  file caricati prima restano nelle cartelle di allora e valgono lo stesso.

  Qui c'è solo il riordino dei dati, senza import interni, per restare
  collaudabile con `node --experimental-strip-types`.

  Nell'archivio un caricamento è più file con lo stesso nome fino al primo
  punto: la foto grande e la metà per lo srcSet («123-foto.w2720h1958.webp»,
  «123-foto.w1360h979.webp»), o il video e il suo primo fotogramma
  («123-clip.w1920h1080.mp4», «123-clip.w1920h1080.poster.webp»). Nella
  libreria sono una voce sola. Lo stesso nome in più cartelle (i progetti
  duplicati prima, che copiavano i file) è lo stesso file: una voce sola
  anche quello.
*/

export const CARTELLA = "libreria";

export type FileArchivio = { name: string; created_at?: string | null };

export type Voce = {
  /* Il file principale, es. «123-foto.w2720h1958.webp». */
  nome: string;
  /* Il nome come lo si è caricato, es. «foto». */
  titolo: string;
  video: boolean;
  /* Il path da salvare nel campo: la copia in libreria/ se c'è. */
  percorso: string;
  /* Tutte le copie del file principale: un progetto può usarne una qualunque. */
  percorsi: string[];
  /* La foto piccola o il primo fotogramma; null per un video senza anteprima. */
  miniatura: string | null;
  /* Per l'ordine, dal più recente. */
  data: number;
  /* Tutti i file da togliere per eliminarlo: copie e varianti. */
  file: string[];
};

const VIDEO = /\.(mp4|webm|mov|m4v)$/i;
const IMMAGINE = /\.(webp|jpe?g|png|gif|svg|avif)$/i;
const POSTER = /\.poster\.(webp|jpe?g|png)$/i;
const MISURA = /\.w(\d+)h(\d+)\./i;

const larghezza = (nome: string) => Number(nome.match(MISURA)?.[1] ?? 0);

/* `cartelle`: «libreria» e le vecchie «progetti/<id>», col loro contenuto. */
export function raggruppaFile(
  cartelle: { cartella: string; file: FileArchivio[] }[],
): Voce[] {
  const voci = new Map<string, Voce>();
  // La libreria per prima: se un file c'è anche lì, si usa quella copia.
  const ordinate = [...cartelle].sort(
    (a, b) => Number(b.cartella === CARTELLA) - Number(a.cartella === CARTELLA),
  );

  for (const { cartella, file } of ordinate) {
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
      const path = (n: string) => `${cartella}/${n}`;
      const tutti = nomi.map(path);

      const gia = voci.get(nome);
      if (gia) {
        gia.percorsi.push(path(nome));
        gia.file.push(...tutti);
        continue;
      }

      const piccola = video ? poster : foto[foto.length - 1];
      const prefisso = radice.match(/^(\d{10,})-/);
      const creato = gruppo.find((f) => f.name === nome)?.created_at;
      voci.set(nome, {
        nome,
        titolo: radice.replace(/^\d{10,}-/, "") || radice,
        video: Boolean(video),
        percorso: path(nome),
        percorsi: [path(nome)],
        miniatura: piccola ? path(piccola) : null,
        data: prefisso ? Number(prefisso[1]) : creato ? Date.parse(creato) || 0 : 0,
        file: tutti,
      });
    }
  }

  return [...voci.values()].sort((a, b) => b.data - a.data);
}

/*
  Dove è usato ogni file: path → id dei progetti. Si cercano tutti i testi
  che sono path dell'archivio, nelle colonne del progetto e ovunque nel
  contenuto dei blocchi (anche nascosti, anche nelle bozze).
*/
export function usiDeiFile(
  progetti: { id: string; [colonna: string]: unknown }[],
  sezioni: { project_id: string; content: unknown }[],
): Record<string, string[]> {
  const usi: Record<string, string[]> = {};
  const annota = (v: unknown, id: string) => {
    if (typeof v === "string") {
      if (!v.startsWith(`${CARTELLA}/`) && !v.startsWith("progetti/")) return;
      const elenco = (usi[v] ??= []);
      if (!elenco.includes(id)) elenco.push(id);
    } else if (Array.isArray(v)) v.forEach((x) => annota(x, id));
    else if (v && typeof v === "object") Object.values(v).forEach((x) => annota(x, id));
  };
  for (const p of progetti) {
    const { id, ...colonne } = p;
    annota(colonne, id);
  }
  for (const s of sezioni) annota(s.content, s.project_id);
  return usi;
}

/* I progetti che usano una voce, in una qualunque delle sue copie. */
export const progettiDi = (voce: Voce, usi: Record<string, string[]>) => [
  ...new Set(voce.percorsi.flatMap((p) => usi[p] ?? [])),
];
