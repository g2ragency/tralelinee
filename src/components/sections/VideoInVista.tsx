"use client";

import { useEffect, useRef, useState } from "react";
import { dopoIlCaricamento } from "./dopoIlCaricamento";

/*
  Video in loop che gira solo quando si vede.

  Le pagine portfolio ne hanno fino a otto: tutti in riproduzione insieme
  terrebbero occupato il decodificatore anche fuori dallo schermo, e lo
  scorrimento tornerebbe a scattare. Qui il video non si scarica finché non
  si avvicina (preload none), parte entrando in vista e si ferma uscendo.

  E prima ancora aspetta la pagina (Veronika, 02/12/2026): finché testi e
  foto non sono arrivati il video non ha nemmeno l'indirizzo, quindi il
  browser non può scaricarne neanche un pezzo. Si vede l'anteprima, che è
  una foto. Fa eccezione il video della hero (preload "auto"): è la prima
  cosa della pagina e deve partire subito.

  Muto, perché i browser avviano da soli solo i video senza audio. Chi ha
  chiesto meno animazioni vede l'anteprima ferma.
*/
export function VideoInVista({
  src,
  sorgenti,
  poster,
  preload = "none",
  fermo = false,
  className,
}: {
  src?: string;
  /* Più misure dello stesso video: il browser prende la prima il cui
     `media` corrisponde (es. una più leggera per i telefoni). */
  sorgenti?: { src: string; media?: string }[];
  poster?: string;
  /* "auto" quando il video è la prima cosa della pagina (la hero). */
  preload?: "none" | "metadata" | "auto";
  /* Fermo anche se è nello schermo: per esempio coperto da un'altra
     schermata (il portfolio della home), dove per il browser «si vede». */
  fermo?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const subito = preload === "auto";
  const [pronta, setPronta] = useState(subito);
  const inVista = useRef(false);
  const fermoRef = useRef(fermo);

  useEffect(() => {
    if (subito) return;
    let annullato = false;
    dopoIlCaricamento().then(() => {
      if (!annullato) setPronta(true);
    });
    return () => {
      annullato = true;
    };
  }, [subito]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !pronta) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.muted = true;
    const osserva = new IntersectionObserver(
      ([e]) => {
        inVista.current = e.isIntersecting;
        if (e.isIntersecting && !fermoRef.current) v.play().catch(() => {});
        else v.pause();
      },
      /* Parte mezza schermata prima di entrare: il tempo di scaricare
         l'inizio, così quando arriva è già in movimento. */
      { rootMargin: "50% 0px" },
    );
    osserva.observe(v);
    return () => osserva.disconnect();
  }, [pronta]);

  useEffect(() => {
    fermoRef.current = fermo;
    const v = ref.current;
    if (!v || !pronta) return;
    if (fermo) v.pause();
    else if (
      inVista.current &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      v.play().catch(() => {});
  }, [fermo, pronta]);

  return (
    <video
      ref={ref}
      src={sorgenti || !pronta ? undefined : src}
      poster={poster}
      muted
      loop
      playsInline
      preload={preload}
      aria-hidden
      className={className}
    >
      {pronta &&
        sorgenti?.map((s) => (
          <source key={s.src} src={s.src} media={s.media} type="video/mp4" />
        ))}
    </video>
  );
}
