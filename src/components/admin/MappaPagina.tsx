import { getSchema } from "@/lib/sections/schema";
import { raggruppa } from "@/lib/sections/griglia";
import { eVideo, signedUrls, variante } from "@/lib/media";
import { MappaInterattiva } from "./MappaInterattiva";

/*
  Mappa della pagina, accanto all'editor del progetto.

  Con venti blocchi chiamati «7. Carosello di immagini» non si capiva più
  dove finisse nella pagina il contenuto che si stava inserendo (Veronika,
  01/12/2026). Qui la pagina finita è disegnata in piccolo, dall'alto in
  basso come la vede chi la visita: ogni blocco ha la sua forma (foto
  affiancate, carosello, testo a due colonne…) con le miniature vere e lo
  stesso numero dell'elenco. Cliccandolo si arriva al blocco nell'editor.

  È uno schema, non la pagina vera: misure e testi sono indicativi. Mostra il
  contenuto SALVATO e si aggiorna a ogni salvataggio. I blocchi nascosti ci
  sono, sbiaditi, perché la numerazione resti quella dell'elenco.
*/

type Sezione = {
  id: string;
  kind: string;
  visible: boolean;
  content: Record<string, unknown> | null;
};

type Url = (path: unknown) => string | null;

const s = (v: unknown) => (typeof v === "string" ? v : "");
const elenco = (v: unknown) =>
  Array.isArray(v) ? v.filter((p): p is string => typeof p === "string" && !!p) : [];
const testoPuro = (v: unknown) =>
  s(v).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/* Righe di testo da disegnare: indicative, ma un testo lungo si vede lungo. */
const righePer = (v: unknown, perRiga = 70, massimo = 9) =>
  Math.min(massimo, Math.max(1, Math.ceil(testoPuro(v).length / perRiga)));

/* Tutti i file citati nel contenuto, ovunque stiano: nella libreria comune
   o nelle cartelle di progetto di prima. */
function percorsi(v: unknown, trovati: string[] = []): string[] {
  if (typeof v === "string" && /^(libreria|progetti)\//.test(v)) trovati.push(v);
  else if (Array.isArray(v)) v.forEach((x) => percorsi(x, trovati));
  else if (v && typeof v === "object")
    Object.values(v).forEach((x) => percorsi(x, trovati));
  return trovati;
}

/* Il file più leggero che mostra il contenuto: la metà di una foto,
   l'anteprima di un video (vedi le convenzioni in lib/media.ts). */
function miniatura(path: string) {
  if (eVideo(path)) return path.replace(/\.[a-z0-9]+$/i, ".poster.webp");
  return variante(path)?.path ?? path;
}

/* Proporzione scritta nel nome del file («.w2720h1958.»), se c'è. */
function proporzione(path: string): number | null {
  const m = path.match(/\.w(\d+)h(\d+)\.[a-z0-9.]+$/i);
  return m ? Number(m[1]) / Number(m[2]) : null;
}

/*
  Formati del blocco Immagini, in numeri: le stesse proporzioni di FORMATI in
  lib/sections/render.tsx. Un formato nuovo che manca qui si disegna 16:9.
*/
/* Apertura e blocco Media da desktop: 21:9, come in render.tsx (01/12/2026).
   La mappa disegna la pagina da desktop. I video YouTube/Vimeo restano 16:9. */
const RIQUADRO = 21 / 9;

const FORMATI: Record<string, { doppio: boolean; aspetto: number | null }> = {
  "16-9": { doppio: false, aspetto: 16 / 9 },
  alta: { doppio: false, aspetto: 1360 / 980 },
  "3-2": { doppio: false, aspetto: 3 / 2 },
  "2-1": { doppio: false, aspetto: 2 },
  fascia: { doppio: false, aspetto: 1360 / 300 },
  originale: { doppio: false, aspetto: null },
  "verticali-3-4": { doppio: true, aspetto: 3 / 4 },
  verticali: { doppio: true, aspetto: 670 / 820 },
  quadrate: { doppio: true, aspetto: 1 },
  "originale-doppie": { doppio: true, aspetto: null },
};

/* Blocchi di sole immagini: due di fila stanno attaccati, come nella pagina. */
const IMMAGINI = new Set(["immagini", "media"]);

// ---------------------------------------------------------------------------
// Pezzi del disegno
// ---------------------------------------------------------------------------

function Foto({
  path,
  url,
  aspetto,
  className = "",
  anteprima,
}: {
  path?: string;
  url: Url;
  aspetto: number;
  className?: string;
  /* L'immagine scelta per un video, al posto del primo fotogramma. */
  anteprima?: string | null;
}) {
  const src = path ? url(miniatura(anteprima || path)) : null;
  const video = !!path && eVideo(path);
  return (
    <span
      className={`relative block overflow-hidden rounded-[2px] bg-box ${className}`}
      style={{ aspectRatio: aspetto }}
    >
      {src && (
        /* eslint-disable-next-line @next/next/no-img-element --
           URL firmato a scadenza: next/image lo terrebbe in cache oltre la
           validità. */
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      {video && (
        <span className="absolute inset-0 grid place-items-center text-[9px] text-white/90">
          ▶
        </span>
      )}
    </span>
  );
}

/* Spazio per un contenuto non ancora caricato. */
function Vuoto({ aspetto, className = "" }: { aspetto: number; className?: string }) {
  return (
    <span
      className={`block rounded-[2px] border border-dashed border-grey/60 ${className}`}
      style={{ aspectRatio: aspetto }}
    />
  );
}

function Righe({ n, forte = false }: { n: number; forte?: boolean }) {
  return (
    <span className="flex flex-col gap-[3px]">
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          className={`block h-[2px] rounded-full ${forte ? "bg-foreground/70" : "bg-grey/80"}`}
          style={{ width: n > 1 && i === n - 1 ? "55%" : "100%" }}
        />
      ))}
    </span>
  );
}

/* Titoli a sinistra e testo a destra: Intro, Voci e Conclusioni. */
function DueColonne({
  sinistra,
  destra,
}: {
  sinistra: React.ReactNode;
  destra: React.ReactNode;
}) {
  return (
    <span className="grid grid-cols-2 gap-[6px] py-[2px]">
      <span className="flex flex-col gap-[4px]">{sinistra}</span>
      <span className="flex flex-col gap-[4px]">{destra}</span>
    </span>
  );
}

/* Riquadri dei numeri (Griglia, Social): fino a 4 per riga, come da desktop. */
function Riquadri({ valore, vuoto }: { valore: unknown; vuoto: string }) {
  const boxes = raggruppa(valore);
  if (boxes.length === 0) return <Etichetta testo={vuoto} />;
  const colonne = Math.min(boxes.length, 4);
  return (
    <span
      className="grid gap-[3px]"
      style={{ gridTemplateColumns: `repeat(${colonne}, minmax(0, 1fr))` }}
    >
      {boxes.map((slides, i) => (
        <span
          key={i}
          className="flex min-h-[24px] flex-col justify-end overflow-hidden rounded-[2px] bg-box p-[3px] text-[8px] leading-[1.1]"
        >
          {slides[0]?.etichetta && (
            <span className="truncate text-grey">{slides[0].etichetta}</span>
          )}
          <span className="truncate">{slides[0]?.numero || "—"}</span>
        </span>
      ))}
    </span>
  );
}

function Etichetta({ testo }: { testo: string }) {
  return (
    <span className="block rounded-[2px] border border-dashed border-grey/60 px-[4px] py-[6px] text-center text-[9px] text-grey">
      {testo}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Un blocco
// ---------------------------------------------------------------------------

function Disegno({ sezione, url }: { sezione: Sezione; url: Url }) {
  const c = sezione.content ?? {};

  switch (sezione.kind) {
    case "intro":
      return (
        <DueColonne
          sinistra={
            <>
              <span className="block h-[2px] w-1/3 rounded-full bg-grey/80" />
              <span className="block h-[2px] w-2/3 rounded-full bg-grey/80" />
              <span className="mt-[2px] block h-[2px] w-1/3 rounded-full bg-grey/80" />
              <span className="block h-[2px] w-3/4 rounded-full bg-grey/80" />
            </>
          }
          destra={<Righe n={righePer(c.testo, 50)} forte />}
        />
      );

    case "voci": {
      const voci = Array.isArray(c.voci)
        ? (c.voci as Record<string, unknown>[]).filter((v) => v && typeof v === "object")
        : [];
      if (voci.length === 0) return <Etichetta testo="Testo a schede, vuoto" />;
      return (
        <DueColonne
          sinistra={voci.slice(0, 8).map((v, i) => (
            <span
              key={i}
              className={`block h-[3px] rounded-full ${i === 0 ? "bg-foreground/80" : "bg-grey/80"}`}
              style={{ width: `${Math.min(100, 30 + s(v.titolo).length * 3)}%` }}
            />
          ))}
          destra={<Righe n={righePer(voci[0]?.testo, 60, 6)} forte />}
        />
      );
    }

    case "conclusioni":
      return (
        <DueColonne
          sinistra={<span className="block h-[3px] w-2/3 rounded-full bg-foreground/80" />}
          destra={
            <>
              <Righe n={Math.min(4, righePer(c.testo, 60))} forte />
              <span className="mt-[1px] block h-[2px] w-1/4 rounded-full bg-grey/80" />
            </>
          }
        />
      );

    case "carosello": {
      const paths = elenco(c.immagini);
      return <FilaCarosello paths={paths} url={url} larghezza="44%" aspetto={596 / 760} />;
    }

    case "carosello-scorrimento": {
      const aspetto = c.formato === "16-9" ? 16 / 9 : 3 / 2;
      return (
        <span className="flex flex-col gap-[3px]">
          <FilaCarosello paths={elenco(c.riga1)} url={url} larghezza="36%" aspetto={aspetto} />
          <FilaCarosello
            paths={elenco(c.riga2)}
            url={url}
            larghezza="36%"
            aspetto={aspetto}
            spostata
          />
        </span>
      );
    }

    case "griglia":
      return (
        <span className="flex flex-col gap-[3px]">
          <Riquadri valore={c.sopra} vuoto="Numeri in evidenza, vuoto" />
          {testoPuro(c.testo) && (
            <span className="block rounded-[2px] bg-box p-[4px]">
              <Righe n={righePer(c.testo, 80, 4)} />
            </span>
          )}
        </span>
      );

    case "social":
      return <Riquadri valore={c.riquadri} vuoto="Numeri dei social, vuoto" />;

    case "loghi": {
      const righe = [elenco(c.riga1), elenco(c.riga2)].filter((r) => r.length);
      return (
        <span className="flex flex-col gap-[4px] py-[2px]">
          {s(c.titolo) && <span className="block h-[3px] w-1/3 rounded-full bg-foreground/80" />}
          {righe.length === 0 && <Etichetta testo="Loghi, vuoto" />}
          {righe.map((r, i) => (
            <span
              key={i}
              className={`flex items-center gap-[6px] overflow-hidden ${i === 1 ? "pl-[12%]" : ""}`}
            >
              {r.slice(0, 10).map((p, j) => {
                const src = url(miniatura(p));
                return src ? (
                  /* eslint-disable-next-line @next/next/no-img-element --
                     URL firmato a scadenza, come sopra. */
                  <img
                    key={j}
                    src={src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-[9px] w-auto max-w-[40px] shrink-0 object-contain"
                  />
                ) : (
                  <span key={j} className="block h-[6px] w-[22px] shrink-0 rounded-full bg-grey/60" />
                );
              })}
            </span>
          ))}
        </span>
      );
    }

    case "immagini": {
      const f = FORMATI[s(c.formato)] ?? FORMATI["16-9"];
      const paths = elenco(c.immagini);
      const aspettoDi = (p?: string) =>
        f.aspetto ?? (p ? proporzione(p) : null) ?? (f.doppio ? 3 / 4 : 16 / 9);
      return (
        <span className={`grid items-start gap-[3px] ${f.doppio ? "grid-cols-2" : ""}`}>
          {paths.length === 0
            ? Array.from({ length: f.doppio ? 2 : 1 }, (_, i) => (
                <Vuoto key={i} aspetto={aspettoDi()} />
              ))
            : paths.map((p, i) => <Foto key={i} path={p} url={url} aspetto={aspettoDi(p)} />)}
        </span>
      );
    }

    case "media": {
      if (c.tipo === "video_embed")
        return (
          <span className="relative grid aspect-video place-items-center rounded-[2px] bg-box text-[9px] text-grey">
            <span>▶ YouTube / Vimeo</span>
          </span>
        );
      if (c.tipo === "video_file") {
        // L'anteprima scelta a mano, se c'è; altrimenti quella del video.
        const poster = s(c.poster);
        const video = s(c.video);
        if (!video && !poster) return <Vuoto aspetto={RIQUADRO} />;
        return (
          <span className="relative block">
            <Foto path={poster || video} url={url} aspetto={RIQUADRO} />
            {poster && (
              <span className="absolute inset-0 grid place-items-center text-[9px] text-white/90">
                ▶
              </span>
            )}
          </span>
        );
      }
      const immagine = s(c.immagine);
      return immagine ? (
        <Foto path={immagine} url={url} aspetto={RIQUADRO} />
      ) : (
        <Vuoto aspetto={RIQUADRO} />
      );
    }

    case "video-tre":
      /* Tre colonne alte quanto il riquadro del blocco Media. */
      return (
        <span className="grid grid-cols-3 gap-[3px]">
          {["video1", "video2", "video3"].map((k) => {
            const v = s(c[k]);
            return v ? (
              <Foto key={k} path={v} url={url} aspetto={RIQUADRO / 3} />
            ) : (
              <Vuoto key={k} aspetto={RIQUADRO / 3} />
            );
          })}
        </span>
      );

    default:
      return <Etichetta testo={`${sezione.kind}: tipo non più previsto`} />;
  }
}

/* Fila di un carosello: tre riquadri e mezzo visibili, gli altri oltre il bordo. */
function FilaCarosello({
  paths,
  url,
  larghezza,
  aspetto,
  spostata = false,
}: {
  paths: string[];
  url: Url;
  larghezza: string;
  aspetto: number;
  spostata?: boolean;
}) {
  const voci: (string | null)[] = paths.length ? paths.slice(0, 5) : [null, null, null];
  return (
    <span className={`flex gap-[3px] overflow-hidden ${spostata ? "pl-[14%]" : ""}`}>
      {voci.map((p, i) => (
        <span key={i} className="shrink-0" style={{ width: larghezza }}>
          {p ? <Foto path={p} url={url} aspetto={aspetto} /> : <Vuoto aspetto={aspetto} />}
        </span>
      ))}
    </span>
  );
}

// ---------------------------------------------------------------------------
// La mappa
// ---------------------------------------------------------------------------

/* Una voce cliccabile della mappa: numero a sinistra, disegno a destra. */
function Voce({
  vai,
  numero,
  nome,
  nascosto = false,
  className = "",
  children,
}: {
  vai: string;
  numero?: number;
  nome: string;
  nascosto?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const descrizione = numero ? `${numero}. ${nome}${nascosto ? " (nascosto)" : ""}` : nome;
  return (
    <button
      type="button"
      data-vai={vai}
      title={descrizione}
      aria-label={`Vai a ${descrizione}`}
      className={`group grid w-full cursor-pointer grid-cols-[18px_minmax(0,1fr)] gap-[6px] text-left ${className}`}
    >
      <span className="pt-[1px] text-right text-[10px] leading-none tabular-nums text-grey group-hover:text-foreground group-data-[attivo]:text-foreground">
        {numero}
      </span>
      <span className="relative block rounded-[3px] outline outline-1 outline-offset-[3px] outline-transparent transition-[outline-color] group-hover:outline-grey/70 group-focus-visible:outline-foreground group-data-[attivo]:outline-foreground">
        <span className={`block ${nascosto ? "opacity-30" : ""}`}>{children}</span>
        {nascosto && (
          <span className="absolute right-[2px] top-[2px] rounded-[2px] bg-background/90 px-[3px] text-[8px] leading-[1.4] text-grey">
            nascosto
          </span>
        )}
      </span>
    </button>
  );
}

export async function MappaPagina({
  progetto,
  sezioni,
}: {
  progetto: {
    title: string;
    year: string | null;
    hero_path: string | null;
    hero_poster_path?: string | null;
  };
  sezioni: Sezione[];
}) {
  // Una sola richiesta per tutte le miniature della pagina.
  const tutti = [
    ...(progetto.hero_path ? [progetto.hero_path] : []),
    ...(progetto.hero_poster_path ? [progetto.hero_poster_path] : []),
    ...sezioni.flatMap((x) => percorsi(x.content)),
  ].map(miniatura);
  const firme = await signedUrls(tutti);
  const mappa = new Map(tutti.map((p, i) => [p, firme[i]]));
  const url: Url = (p) => (typeof p === "string" ? (mappa.get(p) ?? null) : null);

  return (
    <MappaInterattiva>
      <p className="text-[18px] tracking-[-0.72px]">Mappa della pagina</p>
      <p className="mt-1 text-[13px] leading-[1.3] text-grey">
        Clicca un blocco per aprirlo. Mostra il contenuto salvato.
      </p>

      <div className="mt-5 flex flex-col pb-2">
        {/* Intestazione: titolo, anno e apertura vengono dai dati del progetto. */}
        <Voce vai="dati" nome="Titolo e apertura (Dati del progetto)">
          <span className="flex flex-col gap-[3px]">
            <span className="truncate text-[11px] leading-none">{progetto.title}</span>
            {progetto.year && (
              <span className="text-[9px] leading-none text-grey">{progetto.year}</span>
            )}
          </span>
          {progetto.hero_path && (
            <Foto
              path={progetto.hero_path}
              anteprima={progetto.hero_poster_path}
              url={url}
              aspetto={RIQUADRO}
              className="mt-[6px]"
            />
          )}
        </Voce>

        {sezioni.map((x, i) => {
          const attaccato = IMMAGINI.has(x.kind) && IMMAGINI.has(sezioni[i - 1]?.kind);
          return (
            <Voce
              key={x.id}
              vai={`blocco-${x.id}`}
              numero={i + 1}
              nome={getSchema(x.kind)?.label ?? x.kind}
              nascosto={!x.visible}
              className={attaccato ? "mt-[4px]" : "mt-[12px]"}
            >
              <Disegno sezione={x} url={url} />
            </Voce>
          );
        })}

        {sezioni.length === 0 && (
          <span className="ml-[24px] mt-[12px]">
            <Etichetta testo="Nessun blocco: aggiungine uno" />
          </span>
        )}

        {/* Fondo pagina: progetto precedente e successivo, non si modifica. */}
        <span
          aria-hidden
          className="ml-[24px] mt-[12px] flex justify-between opacity-60"
        >
          <span className="block h-[2px] w-1/4 rounded-full bg-grey/80" />
          <span className="block h-[2px] w-1/4 rounded-full bg-grey/80" />
        </span>
      </div>
    </MappaInterattiva>
  );
}
