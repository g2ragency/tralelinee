import Link from "next/link";
import { LineaHover } from "@/components/LineaHover";

/*
  Attesa della pagina di un progetto, con la sua sagoma: il link di ritorno,
  titolo e anno, e UN riquadro con le misure della hero.

  Prima non c'era e valeva quella dell'elenco (portfolio/loading.tsx, che
  copre anche le pagine sotto /portfolio): due card 4:3 affiancate, che poi
  diventavano un riquadro solo (Veronika, 02/12/2026).

  Le misure sono quelle di [slug]/page.tsx: se cambiano lì, vanno cambiate
  qui, altrimenti all'arrivo della pagina il riquadro salta.
*/
export default function CaricamentoProgetto() {
  return (
    <main
      className="min-h-svh px-[10px] pb-32 pt-[108px] xl:px-10 xl:pt-[140px]"
      aria-busy="true"
    >
      <p className="sr-only">Caricamento…</p>
      {/* Uguale in tutti i progetti: si mostra vero, e si può già usare. */}
      <Link
        href="/portfolio"
        className="block w-fit text-[14px] leading-[1.2] tracking-[-0.04em] text-[#C4C4C4] xl:text-[24px]"
      >
        <LineaHover>&larr; Torna al portfolio</LineaHover>
      </Link>

      <div className="animate-pulse motion-reduce:animate-none">
        {/* Titolo e anno: stesse altezze delle righe vere (interlinea 1). */}
        <div className="mt-10 xl:mt-14" aria-hidden>
          <div className="h-[44px] w-[60%] max-w-[520px] rounded-[10px] bg-box xl:h-[86px]" />
          <div className="mt-[6px] h-[22px] w-[90px] rounded-[10px] bg-box xl:mt-[10px] xl:h-[42px] xl:w-[150px]" />
        </div>

        {/* Hero: 16:9 da mobile, 21:9 da desktop, come in page.tsx. */}
        <div
          aria-hidden
          className="mt-[46px] aspect-video w-full rounded-[15px] bg-box xl:mt-[60px] xl:aspect-[21/9] xl:rounded-[30px]"
        />
      </div>
    </main>
  );
}
