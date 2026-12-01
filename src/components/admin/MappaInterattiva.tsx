"use client";

import { useEffect, useRef } from "react";
import { useLenis } from "lenis/react";

/*
  La parte viva della mappa della pagina (il disegno lo fa MappaPagina, sul
  server): il clic su un blocco porta al suo contenuto nell'editor e lo apre,
  e mentre si scorre l'editor la mappa evidenzia il blocco che si ha sotto gli
  occhi.

  I bersagli nell'editor sono gli elementi con `data-blocco` e un id; le voci
  della mappa li indicano con `data-vai`.
*/

/* A che altezza dello schermo un blocco conta come «quello che si guarda». */
const LINEA = 0.3;
/* Lo spazio sopra il blocco raggiunto, per l'header fisso, lo dà il suo
   `scroll-margin-top` (scroll-mt-24): lo rispettano sia Lenis sia il browser. */

export function MappaInterattiva({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const lenis = useLenis();

  useEffect(() => {
    const mappa = ref.current;
    if (!mappa) return;
    let richiesta = 0;

    const aggiorna = () => {
      richiesta = 0;
      const bersagli = document.querySelectorAll<HTMLElement>("[data-blocco]");
      const linea = window.innerHeight * LINEA;
      let corrente: string | null = null;
      for (const el of bersagli) {
        if (el.getBoundingClientRect().top > linea) break;
        corrente = el.id;
      }
      // In fondo alla pagina gli ultimi blocchi non arrivano alla linea.
      const inFondo =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      if (inFondo && bersagli.length) corrente = bersagli[bersagli.length - 1].id;

      const voce = corrente
        ? mappa.querySelector<HTMLElement>(`[data-vai="${corrente}"]`)
        : null;
      if (voce?.hasAttribute("data-attivo")) return;
      mappa
        .querySelectorAll("[data-attivo]")
        .forEach((v) => v.removeAttribute("data-attivo"));
      if (!voce) return;
      voce.setAttribute("data-attivo", "");

      // Se la mappa è più alta del suo spazio, la voce attiva resta in vista.
      const m = mappa.getBoundingClientRect();
      const v = voce.getBoundingClientRect();
      if (v.top < m.top || v.bottom > m.bottom)
        mappa.scrollTo({
          top: mappa.scrollTop + v.top - m.top - m.height / 3,
          behavior: "smooth",
        });
    };
    const pianifica = () => {
      if (!richiesta) richiesta = requestAnimationFrame(aggiorna);
    };

    aggiorna();
    window.addEventListener("scroll", pianifica, { passive: true });
    window.addEventListener("resize", pianifica);
    // Aprire o chiudere un blocco sposta quelli sotto senza far scorrere.
    document.addEventListener("toggle", pianifica, true);
    return () => {
      cancelAnimationFrame(richiesta);
      window.removeEventListener("scroll", pianifica);
      window.removeEventListener("resize", pianifica);
      document.removeEventListener("toggle", pianifica, true);
    };
  }, []);

  const vai = (e: React.MouseEvent) => {
    const voce = (e.target as HTMLElement).closest<HTMLElement>("[data-vai]");
    const id = voce?.dataset.vai;
    const meta = id ? document.getElementById(id) : null;
    if (!id || !meta) return;
    // Il blocco si apre (vedi Ripiegabile) e poi ci si scorre sopra.
    window.dispatchEvent(new CustomEvent("apri-blocco", { detail: id }));
    /*
      Due fotogrammi: il primo perché React apra il blocco, il secondo perché
      la pagina abbia la nuova altezza. Poi Lenis la rimisura: tiene da parte
      quella vecchia, e verso il fondo fermava lo scorrimento a metà strada.
      Lo scorrimento lo governa Lenis: chiederlo al browser verrebbe annullato
      al fotogramma dopo.
    */
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!lenis) {
          meta.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
        lenis.resize();
        lenis.scrollTo(meta, { duration: 1 });
      }),
    );
  };

  return (
    <nav
      ref={ref}
      aria-label="Mappa della pagina"
      onClick={vai}
      /* La mappa scorre da sé quando è più alta dello schermo: senza questo
         Lenis prenderebbe la rotella e farebbe scorrere la pagina. In basso
         si ferma prima dell'interruttore del tema, fisso nell'angolo. */
      data-lenis-prevent
      className="max-h-[50svh] overflow-y-auto overscroll-contain rounded-[10px] border border-grey/40 p-4 lg:sticky lg:top-[96px] lg:max-h-[calc(100svh-180px)]"
    >
      {children}
    </nav>
  );
}
