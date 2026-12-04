import { notFound } from "next/navigation";
import Link from "next/link";
import { LineaHover } from "@/components/LineaHover";
import { VideoConPlay } from "@/components/sections/VideoConPlay";
import { createClient } from "@/lib/supabase/server";
import { immaginiFirmate, MISURE, signedUrl } from "@/lib/media";
import { SchedaDati, getRenderer } from "@/lib/sections/render";
import type { SectionContent } from "@/lib/sections/schema";

type Sezione = {
  id: string;
  kind: string;
  content: SectionContent;
};

/* Blocchi che sono immagini a tutti gli effetti: fra due di questi lo stacco
   è quello della griglia, non quello fra sezioni. */
const IMMAGINI = new Set(["immagini", "media"]);

/* Blocchi fatti solo di immagini o video: da mobile stanno a 10px l'uno
   dall'altro. Da desktop i tre video affiancati restano staccati come una
   sezione. «apertura» è l'immagine o il video in cima alla pagina. */
const VISIVI = new Set([...IMMAGINI, "video-tre", "apertura"]);

/*
  Il titolo della scheda del browser è il TITOLO del progetto, non lo slug.
  Lo slug è un indirizzo, lo sceglie chi compila e può essere qualunque cosa:
  vederlo scritto «officina-lambro» in cima alla finestra è un dettaglio
  interno che è finito sotto gli occhi del pubblico.
*/
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select("title")
    .eq("slug", slug)
    .maybeSingle();
  return { title: `${data?.title ?? "Progetto"} — Tra le linee` };
}

export default async function CaseStudyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const supabase = await createClient();
  // Pagina aperta a tutti dal 25/11/2026. Le RLS fanno il lavoro: una bozza
  // non è leggibile da un non-admin, quindi
  // qui basta il notFound() quando la query non restituisce nulla.
  const { data: progetto } = await supabase
    .from("projects")
    /* Riga intera: con l'elenco esplicito una colonna non ancora creata
       (hero_poster_path, migrazione 0008) farebbe fallire la query, cioè un
       404 su tutti i progetti. */
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (!progetto) notFound();

  const { data } = await supabase
    .from("project_sections")
    .select("id, kind, content")
    .eq("project_id", progetto.id)
    .eq("visible", true)
    .order("position");
  /*
    Tipo non (ancora) registrato: si scarta invece di rompere la pagina.
    Capita se una sezione resta in archivio dopo che il suo tipo è stato
    rinominato o rimosso. Si scarta qui e non nel map perché lo stacco fra i
    blocchi guarda quello prima: un buco in mezzo lo falserebbe.
  */
  const sezioni = ((data as Sezione[] | null) ?? []).filter((s) =>
    getRenderer(s.kind),
  );

  /* L'anteprima scelta per il video di apertura (03/12/2026); se manca,
     quella che l'admin crea da solo caricando il video. */
  const [[apertura], anteprima] = await Promise.all([
    immaginiFirmate([progetto.hero_path]),
    signedUrl(progetto.hero_poster_path ?? null),
  ]);

  /*
    Da mobile la scheda dati sale sotto il titolo, sopra la prima immagine: il
    paragrafo dell'Intro resta dov'e', sotto. Vale per qualunque progetto,
    che l'immagine venga dall'apertura o da un blocco.
  */
  const haIntro = sezioni.some((s) => s.kind === "intro");
  /* Da mobile: 50px sopra il paragrafo dell'Intro, 45 fra tutti gli altri
     blocchi. Da desktop lo stacco e' sempre lo stesso. */
  /*
    Stacchi da mobile (da desktop e' sempre 95). La fila che segue la griglia
    dei numeri le resta attaccata: sono la stessa infografica, e il Figma le
    da' lo stesso gap delle righe interne. I blocchi che aprono con un titolo
    proprio prendono 50, gli altri 45. Fra immagini e video, compresi i tre
    video affiancati e l'apertura, 10 (Veronika, 04/12/2026). Classi scritte
    per intero: Tailwind non genera quelle costruite a runtime.
  */
  const TITOLATI = new Set(["intro", "voci", "loghi", "social", "conclusioni"]);
  const stacco = (kind?: string, precedente?: string) =>
    precedente === "griglia" ||
    (VISIVI.has(kind ?? "") && VISIVI.has(precedente ?? ""))
      ? "mt-[10px] xl:mt-[95px]"
      : /* Sotto l'Intro il Figma vuole 45, non 50: e' l'unico titolato che
           non allarga anche sotto di se'. */
        TITOLATI.has(kind ?? "") ||
          (TITOLATI.has(precedente ?? "") && precedente !== "intro")
        ? "mt-[50px] xl:mt-[95px]"
        : "mt-[45px] xl:mt-[95px]";

  /*
    Prossimo progetto: si gira in tondo, così l'ultimo riporta al primo invece
    di ritrovarsi senza uscita. Resta dentro la stessa categoria, altrimenti da
    un portfolio si finirebbe su un case study (e viceversa) senza preavviso.
    `published` è esplicito perché a un super admin le RLS lascerebbero vedere
    anche le bozze, e il link è rivolto ai lettori.
  */
  const { data: elenco } = await supabase
    .from("projects")
    .select("slug, title")
    .eq("published", true)
    .eq("category", progetto.category)
    .order("position");
  const tutti = elenco ?? [];
  const corrente = tutti.findIndex((p) => p.slug === slug);
  /*
    Gli altri, nell'ordine in cui li si incontrerebbe continuando da qui: da
    dopo il corrente fino in fondo, poi da capo. Il corrente resta fuori per
    costruzione, quindi il link non rimanda mai alla pagina che si sta gia'
    leggendo.

    Un progetto in BOZZA non sta nell'elenco dei pubblicati — lo vede solo un
    super admin in anteprima — e li' la ricerca dava -1. Prima quel -1 valeva
    «non c'e' un prossimo» e il link spariva anche con altri progetti
    pubblicati a disposizione: da una bozza si parte semplicemente dal primo.
  */
  const altri =
    corrente === -1
      ? tutti
      : [...tutti.slice(corrente + 1), ...tutti.slice(0, corrente)];
  const prossimo = altri[0] ?? null;
  /* Il precedente è l'ultimo dello stesso giro. Con un solo altro progetto
     sarebbe lo stesso del successivo: lo si mostra una volta, a destra. */
  const precedenteProgetto = altri.length > 1 ? altri[altri.length - 1] : null;

  return (
    /*
      Misure dal Figma su base 1440: sezioni a piena larghezza dentro il
      padding laterale del sito (40px), ~70px sotto l'header — alto 70px su
      desktop e 58px su mobile — e 60px fra intestazione e primo blocco.
      Da mobile sotto l'header sono 50px: 108 di padding meno i 58 dell'header.
    */
    <main className="min-h-svh px-[10px] pb-32 pt-[108px] xl:px-10 xl:pt-[140px]">
      {/*
        Uscita anche in cima, non solo in fondo: chi apre un progetto e capisce
        subito che non e' quello che cercava non deve scorrere tutta la pagina
        per tornare indietro. Stesso stile del link di coda; il testo dice
        «portfolio» su richiesta del 19/11 (quello di coda resta «indice»).
      */}
      <Link
        href="/portfolio"
        /* `block w-fit` e non `inline-block`: da inline il link si appoggia
           alla linea di base e si porta dietro l'interlinea della pagina,
           quattro pixel che falsavano lo stacco sotto l'header. Il bersaglio
           resta largo quanto il testo. */
        className="block w-fit text-[14px] leading-[1.2] tracking-[-0.04em] text-[#C4C4C4] xl:text-[24px]"
      >
        {/* Sottolineato al passaggio del mouse (Veronika, 19/11), come le
            voci del menu. */}
        <LineaHover>&larr; Torna al portfolio</LineaHover>
      </Link>

      {/* Intestazione: titolo e anno vengono dai dati del progetto, non da un
          blocco, così non vanno ricompilati per ogni case study.
          Figma: 86px e 52px, spaziatura -4%. Interlinea a 1 e non 1,2: tutto lo
          spazio fra il titolo e l'anno veniva da lì — metà sotto il titolo e
          metà sopra l'anno, 13,8px in tutto da desktop — e il design li vuole
          vicini. */}
      <header className="mt-10 xl:mt-14">
        <h1 className="text-[44px] leading-none tracking-[-1.76px] xl:text-[86px] xl:tracking-[-3.44px]">
          {progetto.title}
        </h1>
        {progetto.year && (
          <p className="text-[28px] leading-none tracking-[-1.12px] text-grey xl:text-[52px] xl:tracking-[-2.08px]">
            {progetto.year}
          </p>
        )}
      </header>

      {haIntro && (
        <SchedaDati
          industry={progetto.industry}
          services={progetto.services}
          className="mt-[44px] grid grid-cols-2 xl:hidden"
        />
      )}

      {/*
        Apertura: immagine o video in cima alla pagina, separata dalla
        copertina (che è solo la card dell'elenco). Prima erano la stessa
        immagine, e chi entrava nel progetto rivedeva la card appena cliccata;
        Veronika le vuole diverse (23/11). Facoltativa: vuota, la pagina parte
        dal titolo e poi dai blocchi.
        Stesse misure del blocco Media: 16:9 da mobile, 21:9 da desktop
        (più bassa, Veronika 01/12/2026), angoli 15px come tutti i riquadri
        del sito (03/12/2026).
      */}
      {apertura && (
        <figure className="mt-[46px] aspect-video w-full overflow-hidden rounded-[15px] bg-box xl:mt-[60px] xl:aspect-[21/9]">
          {apertura.video ? (
            /* Col bottone play: parte al clic (01/12/2026), senza audio, e
               solo allora si scarica (02/12/2026). */
            <VideoConPlay
              src={apertura.src}
              poster={anteprima ?? apertura.poster}
              className="h-full w-full object-cover"
            />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element --
               URL firmato a scadenza: next/image lo terrebbe in cache oltre la
               validità. */
            <img
              src={apertura.src}
              srcSet={apertura.srcSet}
              sizes={MISURE.piena}
              alt=""
              fetchPriority="high"
              className="h-full w-full object-cover"
            />
          )}
        </figure>
      )}

      {sezioni.length === 0 ? (
        <p className="mt-[60px] text-[18px] tracking-[-0.72px] text-grey">
          Questo case study non ha ancora contenuti.
        </p>
      ) : (
        /* 60px dall'intestazione, o dall'apertura se c'è: fra un'immagine
           e il blocco che la segue vale lo stesso stacco delle sezioni. */
        <div
          className={
            apertura
              ? stacco(sezioni[0]?.kind, "apertura")
              : "mt-[46px] xl:mt-[60px]"
          }
        >
          {sezioni.map((s, i) => {
            const Render = getRenderer(s.kind)!;
            /*
              ~95px fra un blocco e l'altro, ma due blocchi di immagini di
              fila stanno a 20px come le righe e le colonne dentro il blocco:
              così la sequenza si legge come una griglia sola invece che come
              sezioni staccate. Da mobile 10px, dentro e fra i blocchi
              (Veronika, 04/12/2026).
            */
            const attaccato =
              IMMAGINI.has(s.kind) && IMMAGINI.has(sezioni[i - 1]?.kind);
            return (
              <div
                key={s.id}
                className={
                  i === 0
                    ? ""
                    : attaccato
                      ? "mt-[10px] xl:mt-[20px]"
                      : stacco(s.kind, sezioni[i - 1]?.kind)
                }
              >
                {/* Senza apertura, il primo blocco fa da hero: se è un
                    video, prende il bottone play (02/12/2026). */}
                <Render
                  content={s.content}
                  project={progetto}
                  apertura={i === 0 && !apertura}
                />
              </div>
            );
          })}
        </div>
      )}

      {/*
        Progetto precedente a sinistra e successivo a destra, sulla stessa
        riga, col loro titolo: come gli ospiti di Demarcazioni (Veronika,
        19/11). Prima qui c'erano «Torna all'indice», doppione del link in
        cima, e «Guarda il prossimo progetto».
        Figma: 24px Regular, interlinea 120%, spaziatura -4%, #C4C4C4. Da
        mobile 18px, era 14 (Veronika, 04/12/2026).
      */}
      <nav
        aria-label="Altri progetti"
        className="mt-[16px] flex items-start justify-between gap-6 text-[18px] leading-[1.2] tracking-[-0.04em] text-[#C4C4C4] xl:mt-[95px] xl:text-[24px]"
      >
        {precedenteProgetto ? (
          <Link href={`/portfolio/${precedenteProgetto.slug}`} className="max-w-[48%]">
            <LineaHover>← {precedenteProgetto.title}</LineaHover>
          </Link>
        ) : (
          <span />
        )}
        {prossimo && (
          <Link href={`/portfolio/${prossimo.slug}`} className="max-w-[48%] text-right">
            <LineaHover>{prossimo.title} →</LineaHover>
          </Link>
        )}
      </nav>
    </main>
  );
}
