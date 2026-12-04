"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/*
  A3 — Chi Siamo: sezione pinnata con scroll orizzontale scrub e indicatore
  di avanzamento aggiornato via containerAnimation (trigger "left center"),
  visibile solo durante il pin. Desktop: contatore "n/4" (Figma 1230:2292);
  mobile: trattini di paginazione e testo a sinistra (Figma 1230:2619).
  Copy verbatim dal Figma (slide 1 dal frame definitivo 1230:2206,
  slide 2-4 dai text node 1230:2146/2148/2150).
*/
const SLIDES: ReactNode[] = [
  /* Figma 1237:551 — Regular 400, enfasi col colore (bianco/grigio) */
  <>
    Tra le linee{" "}
    <span className="text-grey">
      è un&rsquo;agenzia di comunicazione cross mediale e interdisciplinare
      specializzata nell&rsquo;
    </span>
    elaborazione <span className="text-grey">e gestione di </span>
    sistemi di influenza integrati.
  </>,
  <span key="2" className="text-grey">
    <span className="font-normal text-foreground">Progettiamo significati</span>
    , costruiamo senso e visione per chi vuole affermare il proprio
    posizionamento profondo e coerente.
  </span>,
  <span key="3" className="text-grey">
    Pensiamo narrazioni e produciamo immagini influenzando narrazioni pubbliche
    e private attraverso{" "}
    <span className="font-normal text-foreground">
      meccanismi di elaborazione e diffusione
    </span>{" "}
    di frame target.
  </span>,
  <span key="4" className="text-grey">
    Applichiamo lo{" "}
    <span className="font-normal text-foreground">speculative design</span> alla
    comunicazione classica per creare strumenti innovativi ed efficaci,
    editoriali, relazionali e istituzionali.
  </span>,
];

export function ChiSiamo() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(1);
  const [pinned, setPinned] = useState(false);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;

    const ctx = gsap.context(() => {
      const scrollLength = () => track.scrollWidth - window.innerWidth;

      const tween = gsap.to(track, {
        x: () => -scrollLength(),
        ease: "none",
        scrollTrigger: {
          trigger: section,
          pin: true,
          // scrub morbido: la posizione insegue lo scroll in ~0.8s
          scrub: 0.8,
          /*
            Niente anticipatePin: blocca la sezione in anticipo in base alla
            velocità, utile quando ScrollTrigger arriva in ritardo sullo
            scroll nativo. Qui lo aggiorna Lenis nello stesso fotogramma, e
            l'anticipo diventava un salto: la sezione si fissava a 70px dalla
            cima e scattava su di colpo (misurato fotogramma per fotogramma).
          */
          end: () => "+=" + scrollLength(),
          invalidateOnRefresh: true,
          onToggle: (self) => setPinned(self.isActive),
        },
      });

      Array.from(track.children).forEach((slide, i) => {
        ScrollTrigger.create({
          trigger: slide,
          containerAnimation: tween,
          start: "left center",
          onEnter: () => setActive(i + 1),
          onLeaveBack: () => setActive(Math.max(i, 1)),
        });
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="chi-siamo"
      className="relative flex h-svh items-center overflow-hidden"
    >
      <div ref={trackRef} className="flex will-change-transform">
        {SLIDES.map((slide, i) => (
          <div
            key={i}
            className="grid w-screen shrink-0 place-items-center px-[10px] xl:px-10"
          >
            {/* Figma: Regular 26px, interlinea 100%, spaziatura -4%, centrato */}
            <p className="max-w-[1009px] text-center text-[26px] leading-none tracking-[-0.04em] xl:text-[52px]">
              {slide}
            </p>
          </div>
        ))}
      </div>
      {/*
        Paginazione: righe verticali, non più pallini (Veronika,
        03/12/2026). 3px per 20, a 12px l'una dall'altra, e quella della
        schermata in corso il doppio, 40. Centrate fra loro: quella in corso
        si allunga di 10px in su e 10 in giù, non più solo verso il basso
        (Veronika, 04/12/2026). Più in basso di prima (la fila parte 210px
        sotto il centro, 150 da telefono): il testo più lungo arriva a 104px
        sotto il centro da desktop e a 78 da telefono.
        Attiva #DFDFDF e spente #696969 via token, così sul tema chiaro
        restano visibili.

        Niente «scattino» quando si allunga (Veronika, 04/12/2026). Prima si
        animava l'altezza: a metà passaggio la riga che si accorciava e
        quella che si allungava erano tutte e due a 30px, la fila si
        abbassava a 30 e tornava a 40, e centrate com'erano tutte le righe
        salivano e scendevano di 5px. Ora la fila è alta 40px fissi, ogni
        riga è lunga 40 e quelle spente sono schiacciate a metà (scale):
        nessuna misura cambia, e la riga cresce dal suo centro senza
        spostare le altre. Lo fa il compositore, senza rifare
        l'impaginazione a ogni fotogramma.
      */}
      <div
        aria-hidden
        className={`absolute left-1/2 top-[calc(50%+150px)] -translate-x-1/2 transition-opacity duration-300 xl:top-[calc(50%+210px)] ${pinned ? "opacity-100" : "opacity-0"}`}
      >
        <div className="flex h-[40px] items-center gap-[12px]">
          {SLIDES.map((_, i) => (
            <span
              key={i}
              className={`h-[40px] w-[3px] transition-[scale,background-color] duration-300 ${i + 1 === active ? "scale-y-100 bg-foreground" : "scale-y-50 bg-grey"}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
