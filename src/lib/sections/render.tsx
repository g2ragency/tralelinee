import type { ReactNode } from "react";
import {
  immaginiFirmate,
  MISURE,
  signedUrl,
  signedUrls,
  type Firmata,
} from "@/lib/media";
import { VociLaterali } from "@/components/sections/VociLaterali";
import { Carosello } from "@/components/sections/Carosello";
import { FilaBox } from "@/components/sections/GrigliaNumeri";
import { Loghi } from "@/components/sections/Loghi";
import { VideoInVista } from "@/components/sections/VideoInVista";
import { VideoConPlay } from "@/components/sections/VideoConPlay";
import { CaroselloScorrimento } from "@/components/sections/CaroselloScorrimento";
import { raggruppa } from "./griglia";
import type { SectionContent } from "./schema";

/*
  Alcuni blocchi mostrano dati del progetto e non solo il proprio contenuto
  (es. Intro legge industry e servizi), quindi il renderer li riceve entrambi.
*/
export type ProjectInfo = {
  title: string;
  client: string | null;
  year: string | null;
  industry: string | null;
  services: string | null;
  summary: string | null;
};

/*
  Renderer dei tipi di sezione. Sono Server Component asincroni: leggono dal
  bucket privato per firmare gli URL, quindi non possono stare in `schema.ts`,
  che è importato anche dal form client.

  Aggiungere un tipo = una voce qui + una voce in schema.ts.
*/
export type SectionRenderer = (props: {
  content: SectionContent;
  project: ProjectInfo;
  /* Il blocco fa da hero: è il primo e il progetto non ha un'apertura. */
  apertura?: boolean;
}) => ReactNode | Promise<ReactNode>;

const s = (v: unknown) => (typeof v === "string" ? v : "");

/* Converte un link YouTube/Vimeo nella sua forma incorporabile. */
function embedUrl(raw: string): string | null {
  const url = raw.trim();
  if (!url) return null;
  const yt = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/,
  );
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

/*
  Media — immagine o video a piena larghezza.
  Figma: 1360×765 su base 1440 (16:9), angoli 30px nel Figma, 15 sul
  sito come tutti i riquadri (Veronika, 03/12/2026).

  Da desktop il riquadro è più basso, 21:9 (1360×583): a 16:9 il primo e
  l'ultimo riquadro della pagina erano troppo alti (Veronika, 01/12/2026).
  L'immagine resta caricata a 16:9 e si taglia un po' in alto e in basso.
  Da mobile resta 16:9: lì è alto appena 210px circa.
*/
async function MediaRender({
  content,
  apertura = false,
}: {
  content: SectionContent;
  apertura?: boolean;
}) {
  const tipo = s(content.tipo) || "immagine";
  const alt = s(content.alt);
  const base =
    /* Nero2 quando non c'è ancora un'immagine, come i riquadri del carosello */
    "relative w-full overflow-hidden rounded-[15px] bg-box aspect-video";
  const cornice = `${base} xl:aspect-[21/9]`;

  if (tipo === "video_embed") {
    const src = embedUrl(s(content.embed));
    if (!src) return null;
    /* Il lettore di YouTube/Vimeo non si può ritagliare: in un riquadro
       più basso del video aggiungerebbe due bande nere ai lati. Resta 16:9. */
    return (
      <figure className={base}>
        <iframe
          src={src}
          title={alt || "Video"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      </figure>
    );
  }

  if (tipo === "video_file") {
    const [[video], scelta] = await Promise.all([
      immaginiFirmate([s(content.video) || null]),
      signedUrl(s(content.poster) || null),
    ]);
    if (!video) return null;
    const { src } = video;
    /* L'anteprima scelta a mano; se manca, quella che l'admin crea da solo
       caricando il video (il primo fotogramma). */
    const poster = scelta ?? video.poster;

    /*
      Primo blocco di un case study senza apertura: è la hero, e lì il
      video non parte da solo né si scarica finché non si clicca il play,
      qualunque riproduzione sia stata scelta (Veronika, 02/12/2026).
    */
    if (apertura) {
      return (
        <figure className={cornice}>
          <VideoConPlay
            src={src}
            poster={poster}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </figure>
      );
    }

    /* In loop: le animazioni del Figma (sigle, loop di marchio) girano da
       sole come una GIF. Senza audio, altrimenti il browser non le avvia. */
    if (s(content.modo) === "loop") {
      return (
        <figure className={cornice}>
          <VideoInVista
            src={src}
            poster={poster}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </figure>
      );
    }
    /* Con i comandi: niente da scaricare finché non si preme play. */
    return (
      <figure className={cornice}>
        <video
          src={src}
          poster={poster}
          controls
          playsInline
          preload="none"
          aria-label={alt || undefined}
          className="absolute inset-0 h-full w-full object-cover"
        />
      </figure>
    );
  }

  const [im] = await immaginiFirmate([s(content.immagine) || null]);
  if (!im) return <figure className={cornice} aria-hidden />;
  return (
    <figure className={cornice}>
      {/* eslint-disable-next-line @next/next/no-img-element --
          URL firmato a scadenza: next/image lo metterebbe in cache oltre la
          validità, restituendo immagini rotte. */}
      <img
        src={im.src}
        srcSet={im.srcSet}
        sizes={MISURE.piena}
        /* Da hero è la prima cosa che si vede: si scarica per prima. */
        loading={apertura ? "eager" : "lazy"}
        fetchPriority={apertura ? "high" : undefined}
        decoding="async"
        alt={alt}
        className="absolute inset-0 h-full w-full object-cover"
      />
    </figure>
  );
}

/*
  Formati del blocco immagini. Le proporzioni sono quelle del Figma su base
  1440: larghezza utile 1360 e 20px di gap, quindi gli affiancati sono 670.

  Le classi stanno scritte per intero perché Tailwind legge il sorgente: una
  costruita a pezzi (`aspect-[${x}]`) non finirebbe mai nel CSS.
*/
/*
  aspetto vuoto = proporzione dell'immagine stessa, senza ritaglio: copre le
  tante misure isolate delle tavole senza un formato per ciascuna.
*/
const FORMATI: Record<string, { doppio: boolean; aspetto: string }> = {
  "16-9": { doppio: false, aspetto: "aspect-video" },
  alta: { doppio: false, aspetto: "aspect-[1360/980]" },
  "3-2": { doppio: false, aspetto: "aspect-[3/2]" },
  "2-1": { doppio: false, aspetto: "aspect-[2/1]" },
  fascia: { doppio: false, aspetto: "aspect-[1360/300]" },
  originale: { doppio: false, aspetto: "" },
  "verticali-3-4": { doppio: true, aspetto: "aspect-[3/4]" },
  verticali: { doppio: true, aspetto: "aspect-[670/820]" },
  quadrate: { doppio: true, aspetto: "aspect-square" },
  "originale-doppie": { doppio: true, aspetto: "" },
};

/*
  Immagini — un formato per blocco, tante immagini quante se ne caricano.

  Il formato decide proporzione e numero di colonne, non quante immagini
  accettare: due formati «affiancati» con quattro immagini danno due righe,
  senza bisogno di un tipo di sezione per ogni combinazione.
*/
async function ImmaginiRender({ content }: { content: SectionContent }) {
  const f = FORMATI[s(content.formato)] ?? FORMATI["16-9"];
  const paths = Array.isArray(content.immagini)
    ? (content.immagini as unknown[]).filter(
        (p): p is string => typeof p === "string",
      )
    : [];
  const firmate = (await immaginiFirmate(paths)).filter(
    (u): u is Firmata => !!u,
  );

  // Senza immagini restano i riquadri vuoti, come nel blocco Media: si vede
  // il formato scelto mentre si monta la pagina.
  const celle: (Firmata | null)[] = firmate.length
    ? firmate
    : Array(f.doppio ? 2 : 1).fill(null);

  const libera = !f.aspetto;
  return (
    <section
      /* 10px da mobile, 20 da desktop: come lo stacco fra due blocchi di
         immagini di fila (Veronika, 04/12/2026). */
      className={`grid gap-[10px] xl:gap-[20px] ${f.doppio ? "grid-cols-2 items-start" : ""}`}
    >
      {celle.map((im, i) => (
        <div
          key={i}
          className={`w-full overflow-hidden rounded-[15px] bg-box ${
            libera ? (im?.w ? "" : "aspect-video") : f.aspetto
          }`}
          /* Proporzione libera ma nota dal nome del file: il riquadro ha già
             l'altezza giusta e la pagina non si allunga mentre si scorre. */
          style={libera && im?.w && im.h ? { aspectRatio: `${im.w} / ${im.h}` } : undefined}
        >
          {im?.video ? (
            /* Un video al posto della foto: stessa cella, stesse
               proporzioni, parte da solo quando si vede. */
            <VideoInVista
              src={im.src}
              poster={im.poster}
              className={
                libera && !im.w ? "block h-auto w-full" : "h-full w-full object-cover"
              }
            />
          ) : im && (
            /* eslint-disable-next-line @next/next/no-img-element --
               URL firmato a scadenza: next/image lo terrebbe in cache oltre
               la validità. Lazy: una pagina portfolio ne ha anche trenta. */
            <img
              src={im.src}
              srcSet={im.srcSet}
              sizes={f.doppio ? MISURE.mezza : MISURE.piena}
              alt=""
              loading="lazy"
              decoding="async"
              className={
                libera && !im.w ? "block h-auto w-full" : "h-full w-full object-cover"
              }
            />
          )}
        </div>
      ))}
    </section>
  );
}

/*
  Scheda dati del progetto (Industry / Servizi).

  Sta qui dentro nel blocco Intro da desktop, ma da mobile il Figma la vuole
  in cima alla pagina — sopra l'immagine, mentre il paragrafo resta sotto — e
  la pagina la rimonta li'. Un elemento non si puo' rendere in due punti,
  quindi ce ne sono due e ognuna si mostra alla propria misura.
  Figma: 18px Medium da desktop, 14px Medium su due colonne da mobile;
  interlinea 120%, spaziatura -4%.
*/
export function SchedaDati({
  industry,
  services,
  className,
}: {
  industry: string | null;
  services: string | null;
  className: string;
}) {
  const voci = [
    { label: "Industry", value: industry },
    { label: "Servizi", value: services },
  ].filter((v) => v.value);
  if (voci.length === 0) return null;

  return (
    <dl
      className={`gap-x-[20px] text-[14px] font-medium leading-[1.2] tracking-[-0.04em] xl:text-[18px] ${className}`}
    >
      {voci.map((v) => (
        <div key={v.label} className="xl:mb-6">
          <dt className="text-grey">{v.label}</dt>
          <dd>{v.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/*
  Intro — due colonne: scheda dati (dal progetto) e paragrafo.
  Figma: paragrafo 30px Regular da desktop, 14px Medium da mobile,
  interlinea 120% e spaziatura -4%. Da mobile ora 18px, come tutti i
  paragrafi del sito (Veronika, 04/12/2026).
*/
function IntroRender({
  content,
  project,
}: {
  content: SectionContent;
  project: ProjectInfo;
}) {
  const paragrafi = s(content.testo)
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    /* Paragrafo da metà pagina, sulla stessa colonna del Testo a schede e
       delle Conclusioni (19/11): due metà con 20px in mezzo, a 1440 parte da
       730 come nel Figma. Prima era largo al massimo 693px e appoggiato a
       destra, e su schermi larghi finiva lontano dagli altri testi. */
    <section className="grid xl:grid-cols-2 xl:gap-x-[20px]">
      {/* Figma: colonna dati larga 440, i servizi vanno a capo. Con la
          colonna a metà pagina (670) stavano su una riga sola lunghissima. */}
      <SchedaDati
        industry={project.industry}
        services={project.services}
        className="hidden xl:block xl:max-w-[440px]"
      />

      {/* Senza stacco i paragrafi si leggevano come uno solo: il ritorno a
          capo da solo non basta a farli vedere separati. */}
      {/* Sempre nella colonna di destra: senza dati del progetto la scheda
          a sinistra non c'è, e la griglia portava il paragrafo a sinistra. */}
      <div className="xl:col-start-2 [&_p]:mt-[1.2em] [&_p:first-child]:mt-0">
        {paragrafi.map((p, i) => (
          <p
            key={i}
            className="text-[18px] font-medium leading-[1.2] tracking-[-0.04em] xl:text-[30px] xl:font-normal"
          >
            {p}
          </p>
        ))}
      </div>
    </section>
  );
}

/*
  Carosello — scorrimento orizzontale con agganci.

  Le card conservano la proporzione del Figma (596×760) e la larghezza cresce
  col viewport fino a un tetto: a 1440 ne restano 2,2 in vista come da design,
  su schermi molto grandi se ne vedono di più invece di gonfiarle a dismisura.
*/
async function CaroselloRender({ content }: { content: SectionContent }) {
  const paths = Array.isArray(content.immagini)
    ? (content.immagini as unknown[]).filter(
        (p): p is string => typeof p === "string",
      )
    : [];
  if (paths.length === 0) return null;

  // Gli URL si firmano qui (server); scorrimento e trascinamento sono client.
  const urls = (await signedUrls(paths)).filter((u): u is string => !!u);
  if (urls.length === 0) return null;
  return <Carosello urls={urls} />;
}

/*
  Doppio carosello che si muove con lo scorrimento. Le foto si firmano qui
  (server), il movimento è client. Senza foto restano tre riquadri vuoti per
  fila: si vede il blocco mentre si monta la pagina.
*/
const ASPETTO_CAROSELLO: Record<string, string> = {
  "3-2": "aspect-[3/2]",
  "16-9": "aspect-video",
};

async function CaroselloScorrimentoRender({ content }: { content: SectionContent }) {
  const percorsi = (v: unknown) =>
    Array.isArray(v) ? v.filter((p): p is string => typeof p === "string") : [];
  const righe = await Promise.all(
    [content.riga1, content.riga2].map(async (v) => {
      const firmate = (await immaginiFirmate(percorsi(v))).filter(
        (f): f is Firmata => !!f,
      );
      return firmate.length ? firmate : [null, null, null];
    }),
  );
  return (
    <CaroselloScorrimento
      righe={righe}
      aspetto={ASPETTO_CAROSELLO[s(content.formato)] ?? ASPETTO_CAROSELLO["3-2"]}
    />
  );
}

/* Griglia numeri — riquadri con i numeri e testo di raccordo sotto. */
function GrigliaRender({ content }: { content: SectionContent }) {
  const sopra = raggruppa(content.sopra);
  const testo = s(content.testo);
  if (sopra.length === 0 && !testo) return null;

  return (
    /* Figma: 14px fra righe e colonne, riquadri #1B1B1B raggio 20px nel Figma, 15 sul sito */
    <section className="flex flex-col gap-[10px] xl:gap-[14px]">
      <FilaBox boxes={sopra} variante="sopra" />
      {testo && (
        <div
          /* 30px, interlinea 120%, spaziatura -4%, GRIGIO1; il grassetto
             non ingrossa, schiarisce — l'enfasi qui è di colore. */
          className="rounded-[15px] bg-box p-[20px] text-[18px] xl:px-[30px] xl:py-[28px] leading-[1.2] tracking-[-0.04em] text-grey xl:text-[30px] [&_a]:underline [&_p]:mt-[1.2em] [&_p:first-child]:mt-0 [&_strong]:font-normal [&_strong]:text-foreground"
          dangerouslySetInnerHTML={{ __html: testo }}
        />
      )}
    </section>
  );
}

/*
  Riquadri social — erano la fila sotto la griglia, ora blocco a sé: si
  possono mettere altrove nella pagina e in numero diverso dai numeri sopra.
*/
function SocialRender({ content }: { content: SectionContent }) {
  const riquadri = raggruppa(content.riquadri);
  if (riquadri.length === 0) return null;
  return (
    <section>
      <FilaBox boxes={riquadri} variante="sotto" />
    </section>
  );
}

/* Copertura stampa — due righe di loghi in movimento, delegate al client. */
async function LoghiRender({ content }: { content: SectionContent }) {
  const percorsi = (campo: unknown) =>
    Array.isArray(campo)
      ? (campo as unknown[]).filter((p): p is string => typeof p === "string")
      : [];

  const [riga1, riga2] = await Promise.all([
    signedUrls(percorsi(content.riga1)),
    signedUrls(percorsi(content.riga2)),
  ]);
  const pulisci = (urls: (string | null)[]) =>
    urls.filter((u): u is string => !!u);

  return (
    <Loghi
      titolo={s(content.titolo)}
      righe={[pulisci(riga1), pulisci(riga2)]}
    />
  );
}

/* Voci laterali — interattivo, quindi delegato a un client component. */
function VociRender({ content }: { content: SectionContent }) {
  const voci = Array.isArray(content.voci)
    ? (content.voci as unknown[])
        .filter((v): v is Record<string, unknown> => !!v && typeof v === "object")
        .map((v) => ({ titolo: s(v.titolo), testo: s(v.testo) }))
        .filter((v) => v.titolo)
    : [];
  if (voci.length === 0) return null;
  return <VociLaterali voci={voci} />;
}

/*
  Conclusioni — stesso impianto delle voci laterali con un titolo solo: cambia
  che il titolo non è selezionabile, e di quello si occupa già il componente.
*/
function ConclusioniRender({ content }: { content: SectionContent }) {
  const titolo = s(content.titolo);
  const testo = s(content.testo);
  if (!titolo && !testo) return null;
  return <VociLaterali voci={[{ titolo, testo }]} />;
}

/*
  Tre video affiancati — la chiusura dei case study.

  Il contenitore ha le proporzioni del blocco Media (16:9 da tablet, 21:9 da
  desktop) e le tre colonne ne prendono tutta l'altezza: così i tre riquadri
  sono alti esattamente quanto il riquadro unico che sostituiscono. In loop e
  muti come i video del blocco Immagini; senza video la cella resta grigia,
  come gli altri riquadri vuoti.

  Da telefono uno sotto l'altro (Veronika, 02/12/2026), a tutta larghezza e
  con le proporzioni che hanno da desktop, 440×583: il video si taglia allo
  stesso modo su ogni schermo. Affiancati, lì erano tre strisce di 117px.
  Da tablet in su tornano affiancati: impilati a 1024px sarebbero alti
  1300px l'uno.
*/
async function VideoTreRender({ content }: { content: SectionContent }) {
  const video = await immaginiFirmate(
    ["video1", "video2", "video3"].map((k) => s(content[k]) || null),
  );
  return (
    <section className="grid gap-[10px] md:aspect-video md:grid-cols-3 xl:aspect-[21/9] xl:gap-[20px]">
      {video.map((v, i) => (
        <div
          key={i}
          className="relative aspect-[440/583] overflow-hidden rounded-[15px] bg-box md:aspect-auto"
        >
          {v?.video && (
            <VideoInVista
              src={v.src}
              poster={v.poster}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
        </div>
      ))}
    </section>
  );
}

export const RENDERERS: Record<string, SectionRenderer> = {
  conclusioni: ConclusioniRender,
  intro: IntroRender,
  voci: VociRender,
  carosello: CaroselloRender,
  "carosello-scorrimento": CaroselloScorrimentoRender,
  immagini: ImmaginiRender,
  griglia: GrigliaRender,
  social: SocialRender,
  loghi: LoghiRender,
  media: MediaRender,
  "video-tre": VideoTreRender,
};

export function getRenderer(kind: string): SectionRenderer | undefined {
  return RENDERERS[kind];
}
