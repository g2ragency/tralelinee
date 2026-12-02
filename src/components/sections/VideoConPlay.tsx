"use client";

import { useEffect, useRef, useState } from "react";
import { dopoIlCaricamento } from "./dopoIlCaricamento";

/*
  Video con il bottone play al centro, per la hero dei progetti (icona di
  Veronika, 01/12/2026).

  A differenza di VideoInVista non parte da solo: lo avvia chi guarda, e
  proprio perché c'è un clic può avere l'audio (i browser avviano da soli
  solo i video muti). Un clic sul video lo mette in pausa e il bottone
  torna; torna anche a video finito, e il clic successivo riparte da capo.

  Si scarica solo al clic (Veronika, 02/12/2026): fino ad allora il video
  non ha nemmeno l'indirizzo e si vede l'anteprima, che è una foto leggera.
  L'indirizzo si assegna dentro il clic e non con uno stato di React: Safari
  su iPhone fa partire l'audio solo se `play()` arriva dal gesto stesso.

  Senza anteprima (i video caricati prima che l'admin la creasse da solo) il
  riquadro resterebbe vuoto: lì, a pagina caricata, si scarica solo quanto
  basta per il primo fotogramma («#t=0.1»).
*/
export function VideoConPlay({
  src,
  poster,
  className,
}: {
  src: string;
  poster?: string;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [inCorso, setInCorso] = useState(false);
  /* Il video ha già un indirizzo (dal clic o dal primo fotogramma). */
  const avviato = useRef(false);

  useEffect(() => {
    if (poster) return;
    let annullato = false;
    dopoIlCaricamento().then(() => {
      const v = ref.current;
      if (annullato || !v || avviato.current) return;
      avviato.current = true;
      v.preload = "metadata";
      v.src = `${src}#t=0.1`;
    });
    return () => {
      annullato = true;
    };
  }, [src, poster]);

  const alterna = () => {
    const v = ref.current;
    if (!v) return;
    if (!v.paused) {
      v.pause();
      return;
    }
    if (!avviato.current) {
      avviato.current = true;
      v.src = src;
    }
    v.preload = "auto";
    // Se il browser rifiuta l'audio, meglio partire muti che non partire.
    v.play().catch(() => {
      v.muted = true;
      v.play().catch(() => {});
    });
  };

  return (
    <div className="relative h-full w-full">
      <video
        ref={ref}
        poster={poster}
        playsInline
        preload="none"
        onPlay={() => setInCorso(true)}
        onPause={() => setInCorso(false)}
        onEnded={() => setInCorso(false)}
        className={className}
      />
      {/* Tutto il riquadro è il bottone: da fermo mostra l'icona, durante la
          riproduzione è trasparente e serve per la pausa. */}
      <button
        type="button"
        onClick={alterna}
        aria-label={inCorso ? "Metti in pausa il video" : "Avvia il video"}
        className="group absolute inset-0 grid cursor-pointer place-items-center"
      >
        <IconaPlay
          className={`w-[72px] transition duration-300 ease-out group-hover:scale-105 xl:w-[162px] ${
            inCorso ? "opacity-0" : "opacity-100"
          }`}
        />
      </button>
    </div>
  );
}

/* L'SVG fornito, così com'è (versione corretta del 02/12/2026): cerchio
   chiaro al 51% e freccia nera. */
function IconaPlay({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 161.78 161.78" aria-hidden className={className}>
      <circle
        cx="80.89"
        cy="80.89"
        r="80.89"
        fill="#e8e8e8"
        opacity=".51"
        style={{ isolation: "isolate" }}
      />
      <rect
        x="100.24"
        y="41.29"
        width="8.26"
        height="40.16"
        transform="translate(-12.84 91.74) rotate(-44.98)"
      />
      <rect x="40.3" y="76.78" width="68.68" height="8.26" />
      <rect
        x="84.29"
        y="96.4"
        width="40.16"
        height="8.26"
        transform="translate(-40.52 103.2) rotate(-44.98)"
      />
    </svg>
  );
}
