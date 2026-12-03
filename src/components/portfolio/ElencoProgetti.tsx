"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { VideoInVista } from "@/components/sections/VideoInVista";

export type Scheda = {
  id: string;
  slug: string;
  title: string;
  client: string | null;
  category: string | null;
  cover: string | null;
  coverSet?: string | null;
  /* Copertina video (Veronika, 02/12/2026): gira in loop, muta, e si
     scarica solo dopo il resto della pagina. Prima si vede l'anteprima. */
  coverVideo?: boolean;
  coverPoster?: string | null;
  /* Immagine al passaggio del mouse (Fabio, 25/11/2026). Facoltativa. */
  hover?: string | null;
  hoverSet?: string | null;
};

type Categoria = { chiave: string; label: string };

const USCITA = 180;

/* Etichetta grigia sopra il titolo della scheda. */
const ETICHETTE: Record<string, string> = {
  case_study: "Case Study",
  portfolio: "Portfolio",
};

const MISURA_SCHEDA = "(min-width: 1280px) calc(50vw - 50px), calc(100vw - 20px)";

/* La copertina che si dissolve al passaggio del mouse (vedi la scheda). */
const DISSOLVENZA =
  "transition-opacity duration-500 ease-in-out group-hover:opacity-0 group-focus-visible:opacity-0 motion-reduce:transition-none [@media(hover:hover)]:will-change-[opacity]";

const indirizzo = (chiave: string) =>
  chiave ? `/portfolio?categoria=${chiave}` : "/portfolio";

/*
  Elenco e filtri.

  Le schede arrivano tutte insieme dal server e il filtro lavora qui: con una
  navigazione, ogni clic sarebbe un giro di rete — query, firma delle
  copertine, nuovo albero — e il cambio si sentirebbe. Il portfolio è un
  elenco corto, quindi tenerlo tutto in pagina costa meno del ritardo.

  L'indirizzo resta allineato con la History API, senza passare dal router:
  così il link è condivisibile e il tasto Indietro fa quello che ci si aspetta,
  ma non parte nessuna richiesta.
*/
export function ElencoProgetti({
  schede,
  categorie,
  iniziale,
  azioni,
}: {
  schede: Scheda[];
  categorie: Categoria[];
  iniziale: string;
  /* Di solito non arriva nulla. Resta il posto per un comando legato
     all'ELENCO. */
  azioni?: ReactNode;
}) {
  const [attiva, setAttiva] = useState(iniziale);
  const [uscita, setUscita] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Indietro/Avanti del browser: l'indirizzo cambia senza passare da noi.
  useEffect(() => {
    const sync = () => {
      const c = new URLSearchParams(location.search).get("categoria") ?? "";
      setAttiva(categorie.some((x) => x.chiave === c) ? c : "");
    };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [categorie]);

  useEffect(
    () => () => void (timer.current && clearTimeout(timer.current)),
    [],
  );

  const scegli = (e: MouseEvent<HTMLAnchorElement>, chiave: string) => {
    // ctrl/cmd/shift o tasto centrale: apre in una scheda nuova, non tocca a noi
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (chiave === attiva) return;

    window.history.pushState({}, "", indirizzo(chiave));
    // Prima l'uscita, poi il cambio: senza questa pausa le schede vecchie
    // sparirebbero di colpo, che è esattamente quello che si voleva evitare.
    setUscita(true);
    timer.current = setTimeout(() => {
      setAttiva(chiave);
      setUscita(false);
    }, USCITA);
  };

  const visibili = attiva
    ? schede.filter((s) => s.category === attiva)
    : schede;

  return (
    /*
      Su mobile i comandi di servizio stanno in fondo alla pagina: nella riga
      dei filtri andrebbero a capo fra i filtri e le card, sballando sia i
      50px sotto l'header sia i 65px prima della griglia. Da desktop tornano
      in alto a destra, in posizione assoluta: così restano un elemento solo
      nel markup invece di essere stampati due volte.
    */
    <div className="relative flex flex-col">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-4">
        {/* Figma: Regular, interlinea 120%, spaziatura -4%; 26px su mobile e
            30px da desktop. La voce attiva è bianca e sottolineata. */}
        <p className="text-[26px] leading-[1.2] tracking-[-0.04em] text-grey xl:text-[30px]">
          {categorie.map((c, i) => (
            <span key={c.chiave || "tutti"}>
              {i > 0 && ", "}
              <Link
                href={indirizzo(c.chiave)}
                onClick={(e) => scegli(e, c.chiave)}
                aria-current={attiva === c.chiave ? "page" : undefined}
                className={`transition-colors duration-200 hover:text-foreground ${
                  attiva === c.chiave
                    ? /* 6px come le altre sottolineature del sito: attaccata
                         al testo la riga sembrava parte delle lettere */
                      "text-foreground underline underline-offset-[6px]"
                    : ""
                }`}
              >
                {c.label}
              </Link>
            </span>
          ))}
        </p>
      </div>

      <div
        /* La chiave rimonta la griglia al cambio: è quello che fa ripartire
           l'animazione d'entrata delle schede. */
        key={attiva}
        className={`griglia-entra transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none ${
          uscita ? "translate-y-2 opacity-0" : "opacity-100"
        }`}
      >
        {visibili.length === 0 ? (
          <p className="mt-16 text-[18px] tracking-[-0.72px] text-grey">
            {attiva
              ? "Nessun progetto in questa categoria."
              : "Nessun progetto pubblicato al momento."}
          </p>
        ) : (
          /* Figma: sotto la riga dei filtri 65px su mobile e 60px da desktop;
             20px fra le colonne; fra le righe 30px su mobile e 44px da desktop */
          <ul className="mt-[65px] grid gap-x-[20px] gap-y-[30px] xl:mt-[60px] xl:grid-cols-2 xl:gap-y-[44px]">
            {visibili.map((p) => (
              <li key={p.id}>
                <Link href={`/portfolio/${p.slug}`} className="group block">
                  {/*
                    Copertina e, se c'è, la seconda immagine. Al passaggio del
                    mouse (o col fuoco da tastiera) la COPERTINA si dissolve via
                    in 500ms con partenza e arrivo dolci (Gabriele, 25/11) e
                    scopre la seconda, che sta sotto.

                    Perché la seconda sta sotto, opaca, e non sopra trasparente:
                    un'immagine a opacità 0 il browser non la disegna, quindi la
                    decodificava solo al passaggio del mouse e per un attimo ne
                    mostrava una versione sgranata (Veronika, 25/11; misurato:
                    33ms di decodifica su schermo Retina proprio al passaggio).
                    Sotto la copertina è disegnata da subito: al passaggio è già
                    pronta. In più la copertina sta da subito su un livello suo
                    (will-change): altrimenti al passaggio il browser la
                    spostava su un livello nuovo e ridisegnava, con un'altra
                    decodifica su schermo Retina. Con tutte e due le cose, nella
                    traccia del passaggio del mouse non si decodifica più niente,
                    né a densità 1 né 2. Solo dove c'è il mouse: sul telefono
                    il livello in più sarebbe memoria sprecata.

                    image-rendering: optimizeQuality — per Safari. Quando una foto
                    rimpicciolita viene ridisegnata (qui: inizio e fine della
                    dissolvenza) Safari la disegna prima a bassa qualità e la
                    rifà bene circa mezzo secondo dopo; con questo valore la
                    disegna subito bene. Solo in Safari: la condizione
                    (font: -apple-system-body) la riconosce solo il suo motore.
                    In Firefox lo stesso valore rende le foto un po' più morbide
                    (misurato: nitidezza da 4,48 a 4,29), quindi lì non va. Veronika (Mac, 25/11) vedeva ancora la seconda foto
                    sgranata per un attimo, anche in incognito; qui su Windows
                    non si riproduce con nessun motore, quindi è la misura per
                    il caso del Mac, da confermare con lei.

                    group-hover di Tailwind 4 vale solo dove il mouse esiste: dal
                    telefono resta la copertina.
                  */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[15px] bg-box">
                    {p.hover && (
                      /* eslint-disable-next-line @next/next/no-img-element --
                         URL firmato a scadenza: next/image lo rifirmerebbe e
                         scadrebbe in cache. */
                      <img
                        src={p.hover}
                        srcSet={p.hoverSet ?? undefined}
                        sizes={MISURA_SCHEDA}
                        alt=""
                        aria-hidden
                        className="absolute inset-0 h-full w-full object-cover [@supports(font:-apple-system-body)]:[image-rendering:optimizeQuality]"
                      />
                    )}
                    {p.cover && p.coverVideo ? (
                      /* Copertina video: stessa dissolvenza al passaggio del
                         mouse, con la seconda immagine sotto. */
                      <VideoInVista
                        src={p.cover}
                        poster={p.coverPoster ?? undefined}
                        className={`relative h-full w-full object-cover${
                          p.hover ? ` ${DISSOLVENZA}` : ""
                        }`}
                      />
                    ) : (
                      p.cover && (
                        /* eslint-disable-next-line @next/next/no-img-element --
                           come sopra */
                        <img
                          src={p.cover}
                          srcSet={p.coverSet ?? undefined}
                          sizes={MISURA_SCHEDA}
                          alt=""
                          className={`relative h-full w-full object-cover [@supports(font:-apple-system-body)]:[image-rendering:optimizeQuality]${
                            p.hover ? ` ${DISSOLVENZA}` : ""
                          }`}
                        />
                      )
                    )}
                  </div>
                  {/* 8px fra copertina ed etichetta grigia, poi il titolo
                      attaccato. L'etichetta è il TIPO del progetto (Veronika,
                      25/11): prima c'era il cliente, che nessun progetto ha. */}
                  <p className="mt-2 text-[18px] leading-[1.2] tracking-[-0.04em] text-grey">
                    {ETICHETTE[p.category ?? ""] ?? " "}
                  </p>
                  {/* Regular, lh 120%, ls -4%: 26px su mobile, 30px da desktop */}
                  <h2 className="text-[26px] leading-[1.2] tracking-[-0.04em] xl:text-[30px]">
                    {p.title}
                  </h2>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {azioni && (
        <div className="mt-16 xl:absolute xl:right-0 xl:top-[10px] xl:mt-0">
          {azioni}
        </div>
      )}
    </div>
  );
}
