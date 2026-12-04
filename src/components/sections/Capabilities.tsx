"use client";

import { forwardRef, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { EvidenziaScroll } from "@/components/EvidenziaScroll";

gsap.registerPlugin(ScrollTrigger);

/*
  A4/A5 — Capabilities: UN solo numero gigante pinnato a sinistra (digit
  sticky) che cambia testo 01→05 a ogni sezione mentre si scorre (come il
  sito live: numberText aggiornato al trigger "top" di ogni sezione),
  visibile solo dentro la sezione. Accordion di sottovoci con icona "+"
  (un solo pannello aperto per sezione).
  Titoli/sottovoci verbatim dal Figma definitivo (1230:2206), descrizioni
  degli accordion dal sito live (assenti nel Figma).
  La sesta sezione, «Futures Policy LAB», è stata tolta su richiesta di
  Veronika (02/12/2026).
*/
type Item = { t: string; d: string };
type Cap = { num: string; title: string; items: Item[] };

const SECTIONS: Cap[] = [
  {
    num: "01",
    title: "Futures Strategy Unit",
    items: [
      { t: "Trend Intelligence & Media Monitoring", d: "Analisi dei segnali deboli e dei trend; mappatura degli scenari emergenti ad alta potenzialità" },
      { t: "Speculative Brand Positioning", d: "Posizionamento strategico per contesti attuali e futuri selezionando nuove opportunità" },
      { t: "Future Audience Mapping", d: "Profilazione avanzata, anticipazione delle esigenze delle audience attuali e future" },
      { t: "Competitor Analysis", d: "Analisi dei competitor e identificazione delle loro potenziali strategie di scenario" },
      { t: "Brand Identity", d: "Visioni di storytelling speculativo ed ecosistema di rete relazionale profonda" },
    ],
  },
  {
    num: "02",
    title: "Pr & Future Media Relations",
    items: [
      { t: "Narrative PR & Speculative Relations", d: "Visioni di storytelling speculativo ed ecosistema di rete relazionale profonda" },
      { t: "Media Relations Aumentate", d: "Gestione proattiva delle relazioni stampa basata su narrazioni ad alto capitale simbolico" },
      { t: "Crisis Prevention", d: "Potenziamento della comunicazione di crisi attraverso lo sviluppo di protocolli e strategie mirate" },
      { t: "Press Office", d: "Produzione di materiali stampa, strumenti comunicativi e hardware di supporto visivo" },
      { t: "Influencer Narrative Collaborations", d: "Collaborazioni tattiche o strategiche con opinion leader e decisori" },
    ],
  },
  {
    num: "03",
    title: "Speculative Storytelling LAB",
    items: [
      { t: "Content & Digital Strategy", d: "Contenuti digitali che fondono copywriting, design fiction, arte visiva e nuovi linguaggi" },
      { t: "Social Media Casting", d: "Strategie social in grado di esplorare scenari inediti, con forme di comunicazione ad intenso capitale narrativo" },
      { t: "Content Marketing", d: "Elaborazione di contenuti strategici mirati ad influenzare l’agenda setting e i topic trend" },
      { t: "SEO & Cultural Framing", d: "SEO orientato al posizionamento su keyword competitive nel contesto presente e futuro" },
      { t: "Interactive Experiences", d: "Contenuti interattivi per coinvolgere e fidelizzare gli utenti con esperienze immersive" },
    ],
  },
  {
    num: "04",
    title: "Influence Design Studio",
    items: [
      { t: "Visual Communication & Design Fiction", d: "Comunicazione visiva potenziata per raccontare il presente e il prossimo futuro" },
      { t: "Brand Identity Evolution", d: "Sviluppo di identità visive versatili, adattabili e in grado di costruire frame meta-narrativi" },
      { t: "Artefatti Speculativi", d: "Creazione di oggetti simbolici e discorsivi, prototipi per il mondo di domani" },
      { t: "Advertising Concepts Disruptive", d: "Campagne pubblicitarie innovative, coinvolgenti e mirate su target segmentati" },
      { t: "Future UX/UI Design", d: "Progettazione di interfacce tecnologicamente avanzate e visivamente impattanti" },
    ],
  },
  {
    num: "05",
    title: "Alternative Events & Experience Design",
    items: [
      { t: "Workshop", d: "Organizzazione di laboratori interattivi" },
      { t: "Hybrid Reality Events", d: "Eventi fisici con tecnologie immersive" },
      { t: "Brand Fiction Installations", d: "Spazi esperienziali creativi ad alto contenuto ingaggiante" },
      { t: "Speculative Product Launches", d: "Lanci prodotto con elementi di design fiction" },
    ],
  },
];

const CapSection = forwardRef<HTMLDivElement, Cap>(function CapSection(
  { num, title, items },
  ref,
) {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div ref={ref}>
      <div>
        {/* Regular, ls -4%: 26px lh 93% su mobile, dove il numero precede il
            titolo senza parentesi; 52px da desktop, dove il numero sta nella
            colonna sticky a sinistra. */}
        <h3 className="mb-4 text-[26px] font-normal leading-[0.93] tracking-[-0.04em] xl:mb-6 xl:text-[52px]">
          <span className="text-grey xl:hidden">{num} </span>
          {title}
        </h3>
        <ul className="border-b border-grey/40">
          {items.map((item, i) => {
            const isOpen = open === i;
            return (
              <li key={item.t} className="border-t border-grey/40">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left xl:gap-6"
                >
                  {/*
                    Voci padre: Regular, ls -4%, GRIGIO1; 26px lh 80% su
                    mobile, 30px lh 93.3% da desktop.

                    Su mobile la riga non va a capo: se il titolo è lungo
                    prosegue sotto il «+», e una sfumatura verso il colore di
                    sfondo copre il taglio invece di lasciarlo netto.
                  */}
                  {/*
                    py + -my: l'overflow serve al taglio orizzontale, ma
                    ritaglia anche in verticale, e con l'interlinea all'80% le
                    discendenti (p, g, j) escono dalla riga e venivano
                    mozzate. Il padding allarga la finestra di ritaglio, il
                    margine negativo la riassorbe: il ritmo resta quello.
                  */}
                  <span className="relative -my-[6px] min-w-0 flex-1 overflow-hidden py-[6px] xl:my-0 xl:overflow-visible xl:py-0">
                    {/* nowrap senza `truncate`: niente puntini di sospensione,
                        il taglio lo nasconde la sfumatura */}
                    <span className="block whitespace-nowrap text-[26px] font-normal leading-[0.8] tracking-[-0.04em] text-grey xl:whitespace-normal xl:text-[30px] xl:leading-[0.933]">
                      {item.t}
                    </span>
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-y-0 right-0 w-14 bg-gradient-to-r from-transparent to-background xl:hidden"
                    />
                  </span>
                  <svg
                    aria-hidden
                    viewBox="0 0 22 22"
                    className={`h-[22px] w-[22px] shrink-0 text-grey transition-transform duration-300 ${isOpen ? "rotate-45" : ""}`}
                  >
                    <path d="M11 0v22M0 11h22" stroke="currentColor" strokeWidth="1" />
                  </svg>
                </button>
                <div
                  className={`grid transition-[grid-template-rows] duration-300 ease-out ${isOpen ? "[grid-template-rows:1fr]" : "[grid-template-rows:0fr]"}`}
                >
                  <div className="overflow-hidden">
                    <p
                      /* Descrizione che si apre: Regular 18px, ls -4%, anche
                         da mobile, dove era 15 (Veronika, 04/12/2026). */
                      className={`max-w-[720px] pb-5 text-[18px] font-normal leading-[1.02] tracking-[-0.72px] text-grey transition-opacity duration-300 ${isOpen ? "opacity-100" : "opacity-0"}`}
                    >
                      {item.d}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
});

export function Capabilities() {
  const digitRef = useRef<HTMLParagraphElement>(null);
  const sectionRefs = useRef<(HTMLDivElement | null)[]>([]);

  useLayoutEffect(() => {
    const digit = digitRef.current;
    if (!digit) return;

    const ctx = gsap.context(() => {
      /*
        UN solo numero: ogni sezione aggiorna il testo del digit (01→05 e
        ritorno) quando il suo titolo arriva ALL'ALTEZZA del numero, che sta
        fermo a 100px dall'alto — non quando passa la meta' dello schermo,
        dove il numero cambiava con il titolo ancora mezzo schermo piu' giu'.
        Il titolo e' il primo figlio del blocco, quindi la cima del blocco e'
        la cima del titolo.
      */
      sectionRefs.current.forEach((el, i) => {
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: "top 100px",
          end: "bottom 100px",
          onEnter: () => (digit.textContent = SECTIONS[i].num),
          onEnterBack: () => (digit.textContent = SECTIONS[i].num),
        });
      });
    });

    return () => ctx.revert();
  }, []);

  return (
    <section id="capabilities" className="px-[10px] pb-24 xl:px-10 xl:pb-40">
      {/* Servizi col suo testo, poi la pila con numeri e accordion.

          Fra il testo e il primo accordion un terzo di schermo (33svh), e lo
          stesso sotto i loghi dei Clienti e sotto il testo di Metodo
          (Veronika, 04/12/2026: «il padding deve essere uguale»). Prima era
          una schermata a sé col testo centrato, e quello spazio cambiava con
          la finestra e con la lunghezza del testo: con Metodo, più lungo,
          non poteva tornare uguale. Un terzo di schermo è quanto misurava
          qui su un portatile da 1440×900 e su un telefono da 390×844.

          In cima il margine di prima, 96px e 112 da desktop: la voce del
          menu si ferma alla cima della sezione, e l'etichetta resta lì
          sotto la barra. */}
      <div className="flex flex-col pb-[33svh] pt-24 xl:pt-28">
        {/* Etichetta: Medium 12px lh 110% su mobile, 24px lh 93.3% da desktop */}
        <p className="mb-[10px] text-[12px] font-medium leading-[1.1] tracking-[-0.04em] text-label xl:mb-6 xl:text-[24px] xl:leading-[0.933] xl:tracking-[-0.72px]">
          Servizi
        </p>
        {/* Intro: Regular 26px su mobile e 52px da desktop, lh 102%, ls -4%;
            si accende con lo scroll. Niente classi colore: lo «spento» lo fa
            l'opacità dei caratteri. */}
        <EvidenziaScroll
          paragrafi={[
            "Chiamati dalla vocazione agli scenari del futuro, plasmiamo il dibattito pubblico costruendo nuovi mondi narrativi. Il nostro obiettivo è creare cornici culturali dove istituzioni, corporate e professionisti possano affermarsi come leader di pensiero sviluppando concept in grado di ispirare politiche.",
          ]}
          classeP="text-left text-[26px] font-normal leading-[1.02] tracking-[-0.04em] xl:text-[52px]"
          rivela
        />
      </div>

      {/* Desktop: digit unico pinnato a sinistra + colonna sezioni a destra.
          Il numero è sticky per l'intera pila e il suo testo cambia 01→05. */}
      <div className="xl:grid xl:grid-cols-[385px_1fr]">
        <div className="hidden xl:block">
          <p
            ref={digitRef}
            aria-hidden
            className="sticky top-[100px] w-fit text-[52px] font-medium leading-[0.933] tracking-[-2.08px] text-grey"
          >
            01
          </p>
        </div>
        {/* Fra una sezione numerata e l'altra, da desktop, lo stesso terzo
            di schermo degli altri stacchi della home: prima erano 420px
            (Veronika, 04/12/2026: «diminuire lo spazio tra i numeri»). Da
            telefono restano 160px, già meno di un terzo di schermo. */}
        <div className="flex flex-col gap-[160px] xl:gap-[33svh]">
          {SECTIONS.map((section, i) => (
            <CapSection
              key={section.num}
              ref={(el) => {
                sectionRefs.current[i] = el;
              }}
              {...section}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
