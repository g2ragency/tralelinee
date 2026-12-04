import { Loghi, type MisureLoghi } from "./Loghi";

/*
  Clienti — la fila di loghi che scorre, come nel sito precedente.

  Riusa il carosello della copertura stampa: è già una pista che scorre
  all'infinito con la velocità calcolata sulla larghezza misurata, e un
  secondo componente che fa la stessa cosa sarebbe solo una copia da tenere
  allineata a mano.

  I file stanno in `public` e non nel bucket: sono i loghi dell'agenzia, non
  contenuto che si compila dall'area riservata, quindi non hanno bisogno né di
  un caricamento né di un indirizzo firmato.

  Come su tralelinee.com (Veronika, 03/12/2026): i PNG originali, ognuno con
  i suoi spazi trasparenti ai lati già calibrati da chi li ha disegnati, tutti
  alti 100px e a 60px l'uno dall'altro (da telefono ora più vicini, vedi
  sotto). Prima erano
  ritagliati sull'inchiostro, e senza quegli spazi la fila risultava fitta e
  sproporzionata rispetto al sito originale.

  Da telefono più vicini (Veronika, 04/12/2026): ogni PNG ha già circa 64px
  trasparenti per lato, quindi coi 60px di gap fra un marchio e l'altro
  restavano ~188px di vuoto. Senza gap e coi bordi trasparenti sovrapposti di
  34px per lato ne restano ~60 (prima ~96, ancora troppi). Da desktop come
  prima.
*/
const MISURE: MisureLoghi = {
  img: "-mx-[34px] h-[100px] w-auto max-w-none shrink-0 xl:mx-0",
  gap: "gap-0 xl:gap-[60px]",
};
const LOGHI = [
  "/clienti/logo-1.png",
  "/clienti/logo-2.png",
  "/clienti/logo-3.png",
  "/clienti/logo-10.png",
  "/clienti/logo-4.png",
  "/clienti/logo-alkemy.png",
  "/clienti/logo-5.png",
  "/clienti/logo-6.png",
  "/clienti/logo-7.png",
  "/clienti/logo-8.png",
  "/clienti/logo-9.png",
];

export function Clienti() {
  return (
    /* Sotto i loghi lo stesso spazio fra il testo di Servizi e gli accordion
       (Veronika, 04/12/2026): un terzo di schermo in tutto, contando
       anche il margine in cima a Metodo (96px, 112 da desktop) — vedi
       Capabilities. */
    <section className="px-[10px] pb-[calc(33svh-96px)] pt-20 xl:px-10 xl:pb-[calc(33svh-112px)] xl:pt-32">
      {/* Stessa etichetta delle altre sezioni: 24px grigia */}
      <p className="text-[18px] leading-[1.2] tracking-[-0.04em] text-grey xl:text-[24px]">
        Clienti
      </p>
      <div className="mt-10 xl:mt-16">
        <Loghi titolo="" righe={[LOGHI]} misure={MISURE} />
      </div>
    </section>
  );
}
