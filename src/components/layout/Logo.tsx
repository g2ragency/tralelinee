import Link from "next/link";

/*
  Logo «| T | L | L |». Statico: c'era un'animazione che apriva le lettere al
  passaggio del mouse (T→TRA, L→LE, L→INEE), tolta su richiesta del cliente.
*/
const LETTERE = ["T", "L", "L"];

/* `compatto`: versione per le pagine di accesso, dove il logo sta al centro
   della finestra e non nell'header. `onClick`: nel menu del telefono lo
   chiude, oltre a portare alla home. */
export function Logo({
  compatto,
  onClick,
}: {
  compatto?: boolean;
  onClick?: () => void;
}) {
  const barra = compatto ? "px-[9px]" : "px-[5px] xl:px-[8px]";
  /*
    Da desktop la prima barra parte dal bordo dei contenuti (Veronika,
    02/12/2026): con lo spazio a sinistra e il margine interno del carattere
    il segno cadeva 10px più a destra di foto e testi. Niente spazio prima,
    e -2px per il margine del carattere a 24px (misurato sui pixel).
  */
  const prima = compatto ? barra : "px-[5px] xl:-ml-[2px] xl:pl-0 xl:pr-[8px]";

  return (
    <Link
      href="/"
      onClick={onClick}
      /* Figma: 85×22 su mobile, 126×30 da desktop. leading fissa l'altezza del
         riquadro, che altrimenti dipenderebbe dall'interlinea del font. */
      className={`flex items-baseline font-medium tracking-tight ${
        compatto
          ? "text-[26px] leading-none"
          : "text-[17px] leading-[22px] xl:text-[24px] xl:leading-[30px]"
      }`}
      aria-label="Tra le linee — home"
    >
      {LETTERE.map((lettera, i) => (
        <span key={i} className="flex items-baseline">
          <span className={i === 0 ? prima : barra}>|</span>
          <span>{lettera}</span>
        </span>
      ))}
      <span className={barra}>|</span>
    </Link>
  );
}
