"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LineaHover } from "@/components/LineaHover";
import { VideoInVista } from "@/components/sections/VideoInVista";

gsap.registerPlugin(ScrollTrigger);

export type ProgettoHome = {
  id: string;
  slug: string;
  title: string;
  src: string | null;
  srcSet: string | null;
  video: boolean;
  poster: string | null;
};

/*
  Portfolio in home (Veronika, 03/12/2026): subito dopo «Chi siamo», a
  tutto schermo da desktop e alta il 70% da mobile. La sezione si blocca e, mentre si scorre, i primi quattro
  progetti del portfolio (stesso ordine della pagina) salgono uno sopra
  l'altro; quello di prima sale un po' anche lui, più lento, e resta sotto.
  Ogni schermata ha il suo «Scopri progetto» verso la pagina del progetto.

  Il blocco è quello di «Chi siamo» (ScrollTrigger con pin e scrub), solo in
  verticale: una schermata di scorrimento per ogni progetto dopo il primo.

  Testi bianchi in tutti e due i temi (Veronika, 03/12/2026): prima erano in
  «difference» come la frase della hero, e sulle foto prendevano i colori
  opposti (gialli sul blu e così via).
*/
export function PortfolioHome({ progetti }: { progetti: ProgettoHome[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const n = progetti.length;
  const [attiva, setAttiva] = useState(0);
  /*
    Schermate che si vedono adesso: una sola da ferma, due durante il
    passaggio. I video delle altre si fermano: sotto quella in vista sono
    ancora «nello schermo» per il browser, e girerebbero tutti insieme.
  */
  const [vista, setVista] = useState<[number, number]>([0, 0]);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section || n < 2) return;

    const ctx = gsap.context(() => {
      const schermate = gsap.utils.toArray<HTMLElement>("[data-schermata]");
      const tl = gsap.timeline({
        defaults: { ease: "none", duration: 1 },
        scrollTrigger: {
          trigger: section,
          pin: true,
          /* Da mobile la sezione è più bassa dello schermo: si blocca al
             centro, con lo sfondo sopra e sotto, invece che in cima con un
             vuoto tutto sotto. Da desktop è a tutto schermo e parte in cima. */
          start: () =>
            window.matchMedia("(min-width: 80rem)").matches
              ? "top top"
              : "center center",
          /*
            Legato allo scorrimento senza ritardo. Con lo scrub a 0,8 come
            in «Chi siamo» i progetti inseguivano lo scorrimento — già
            ammorbidito da Lenis — con quasi un secondo di ritardo: scorrendo
            svelti, la sezione si sbloccava con l'ultimo progetto ancora 82px
            sotto, e lui continuava a salire mentre lei se ne andava ed
            entrava Metodo («si bugga», Veronika 03/12/2026).
          */
          scrub: true,
          end: () => "+=" + (n - 1) * window.innerHeight,
          invalidateOnRefresh: true,
        },
        /* Dall'avanzamento DISEGNATO, non da quello dello scorrimento: con
           lo scrub il disegno arriva dopo, e i pallini e i video devono
           seguire quello che si vede. */
        onUpdate: () => {
          const p = tl.progress() * (n - 1);
          setAttiva(Math.round(p));
          const da = Math.floor(p);
          const a = Math.ceil(p);
          setVista((v) => (v[0] === da && v[1] === a ? v : [da, a]));
        },
      });
      schermate.forEach((s, i) => {
        if (i === 0) return;
        /* y: 0 insieme a yPercent: la posizione di partenza scritta nel
           markup (translateY 100%) GSAP la leggerebbe in pixel e la
           sommerebbe allo spostamento in percentuale. */
        tl.fromTo(s, { y: 0, yPercent: 100 }, { y: 0, yPercent: 0 }, i - 1).to(
          schermate[i - 1],
          { yPercent: -20 },
          i - 1,
        );
      });
    }, section);

    return () => ctx.revert();
  }, [n]);

  return (
    <>
      <section
        ref={sectionRef}
        id="portfolio"
        aria-labelledby="portfolio-titolo"
        /* Da mobile alta il 70% dello schermo (Veronika, 04/12/2026);
           da desktop a tutto schermo. */
        className="relative isolate h-[70svh] overflow-hidden bg-box xl:h-svh"
      >
        {progetti.map((p, i) => (
          <article
            key={p.id}
            data-schermata
            /* Prima che parta lo script le schermate dopo la prima aspettano
             sotto, fuori dalla sezione: senza, si vedrebbe l'ultima. */
            style={i ? { transform: "translateY(100%)" } : undefined}
            className="absolute inset-0 isolate overflow-hidden bg-box will-change-transform"
          >
            {p.src && p.video ? (
              <VideoInVista
                src={p.src}
                poster={p.poster ?? undefined}
                fermo={i < vista[0] || i > vista[1]}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              p.src && (
                /* eslint-disable-next-line @next/next/no-img-element --
                 URL firmato a scadenza: next/image lo rifirmerebbe e
                 scadrebbe in cache. */
                <img
                  src={p.src}
                  srcSet={p.srcSet ?? undefined}
                  sizes="100vw"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              )
            )}

            {/*
            Sfumatura scura in fondo, dietro i testi: col bianco pieno al
            posto della «difference» il testo deve leggersi anche sulle foto
            chiare. La copertina di «L'arte sopravviverà alle sue rovine» in
            basso a sinistra è carta bianca, e lì il titolo spariva.
          */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 via-black/20 to-transparent"
            />

            {/* In basso a sinistra: «Portfolio», titolo e sotto il link,
              staccato dal titolo quanto la riga sopra (10px, 16 da
              desktop). Non a destra: da desktop in quell'angolo sta fisso
              l'interruttore del tema, e il link ci finiva sotto. Ai lati i
              margini della hero (10px e 40px); sotto 110px e 140 da
              desktop: è salito due volte, da 40 a 70/80 e poi fin qui
              (Veronika, 03/12/2026). */}
            <div className="absolute inset-x-0 bottom-0 flex flex-col gap-[10px] px-[10px] pb-[110px] text-white xl:gap-4 xl:px-10 xl:pb-[140px]">
              <div>
                {/* Etichetta: era «anno - Portfolio», ora solo «Portfolio»
                  (03/12/2026). Prima ancora stava ferma in alto a sinistra. */}
                <p className="mb-[10px] text-[12px] font-medium leading-[1.1] tracking-[-0.04em] xl:mb-4 xl:text-[24px] xl:leading-[0.933]">
                  Portfolio
                </p>
                {/* Come la frase della hero: 36px da telefono, 56 da desktop. */}
                <h3 className="max-w-[1000px] text-[36px] leading-none tracking-[-0.04em] xl:text-[56px]">
                  {p.title}
                </h3>
              </div>
              <Link
                href={`/portfolio/${p.slug}`}
                className="w-fit shrink-0 text-[18px] leading-none tracking-[-0.04em] xl:text-[24px]"
              >
                <LineaHover>Scopri progetto</LineaHover>
                <span className="sr-only">: {p.title}</span>
              </Link>
            </div>
          </article>
        ))}

        {/* Titolo della sezione solo per chi usa un lettore di schermo: quello
          a vista stava in alto a sinistra ed è passato accanto all'anno. */}
        <h2 id="portfolio-titolo" className="sr-only">
          Portfolio
        </h2>

        {/* Paginazione in colonna, lo scorrimento qui è verticale: righe
          orizzontali, non più pallini (Veronika, 03/12/2026). 28px per 3, e
          quella del progetto in corso il doppio, 56; allineate a destra,
          così si allungano verso il centro. Restano in «difference»: stanno
          a metà altezza, fuori dalla sfumatura, e bianche sparivano sulle
          foto chiare. */}
        {n > 1 && (
          <div
            aria-hidden
            className="absolute right-[10px] top-1/2 flex -translate-y-1/2 flex-col items-end gap-[8px] mix-blend-difference xl:right-10"
          >
            {progetti.map((p, i) => (
              <span
                key={p.id}
                className={`h-[3px] transition-[width,background-color] duration-300 ${i === attiva ? "w-[56px] bg-[#DFDFDF]" : "w-[28px] bg-[#696969]"}`}
              />
            ))}
          </div>
        )}
      </section>

      {/*
        «Scopri tutti i progetti», allineato a destra, sotto i quattro
        progetti (Veronika, 04/12/2026). Sta fuori dalla sezione bloccata:
        arriva quando la sezione si è sbloccata e se ne va. Stesso stile dei
        «Scopri progetto» sui singoli progetti qui sopra: testo semplice,
        18px da telefono e 24 da desktop, con la linea che si disegna al
        passaggio del mouse (Veronika, 04/12/2026). Prima aveva bordo e
        angoli da 10px, come il vecchio «Vedi il portfolio» dei Contatti.
      */}
      <div className="flex justify-end px-[10px] pt-10 xl:px-10 xl:pt-[60px]">
        <Link
          href="/portfolio"
          className="w-fit shrink-0 text-[18px] leading-none tracking-[-0.04em] xl:text-[24px]"
        >
          <LineaHover>Scopri tutti i progetti</LineaHover>
        </Link>
      </div>
    </>
  );
}
