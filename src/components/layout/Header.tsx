"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { VoceMenu } from "./VoceMenu";
import { ThemeSwitch } from "@/components/ThemeToggle";
import { METODO_VISIBILE } from "@/lib/home";

/*
  Header: logo espandibile + menu inline sopra il breakpoint xl,
  hamburger + overlay a tutto schermo sotto (Figma menu mobile 1:559).
  Nota: nel menu mobile la voce Capabilities è etichettata "Servizi".
*/
const NAV_ITEMS = [
  { label: "Chi siamo", mobileLabel: "Chi siamo", href: "#chi-siamo" },
  /* L'unica voce che porta a una PAGINA e non a una sezione della home:
     da qui in giu' va trattata diversamente in tre punti — non si
     prefissa con la home, non si cerca come ancora nel documento, e la
     sua evidenziazione guarda l'indirizzo invece dello scorrimento.
     Subito dopo «Chi siamo», non più in fondo (Veronika, 03/12/2026). */
  { label: "Portfolio", mobileLabel: "Portfolio", href: "/portfolio" },
  { label: "Metodo", mobileLabel: "Metodo", href: "#metodo" },
  { label: "Capabilities", mobileLabel: "Servizi", href: "#capabilities" },
  { label: "Contatti", mobileLabel: "Contatti", href: "#contatti" },
  // Metodo nascosta per il momento (lib/home.ts): via anche la sua voce.
].filter((voce) => METODO_VISIBILE || voce.href !== "#metodo");

/*
  Voce attiva = la sezione che sta attraversando la metà dello schermo.
  Il margine negativo al 50% riduce l'area osservata a una riga sottile a
  metà finestra: una sezione «interseca» solo mentre la taglia.
  Non si azzera quando nessuna la taglia — fra una sezione e l'altra (per
  esempio i Clienti, che non hanno una voce di menu) resta accesa l'ultima,
  invece di lampeggiare.
  Tranne sopra la prima: tornando su fino alla hero non si accende niente
  (Veronika, 03/12/2026: restava sottolineato «Chi siamo»).
*/
function useSezioneAttiva(attivo: boolean) {
  const [sezione, setSezione] = useState<string | null>(null);

  useEffect(() => {
    if (!attivo) return;
    /* Più la sezione Portfolio della home: la sua voce porta alla pagina,
       ma mentre si guarda la sezione è quella da accendere, non «Chi
       siamo» che la precede. */
    const sezioni = [
      ...NAV_ITEMS.filter((i) => i.href.startsWith("#")).map((i) => i.href),
      "#portfolio",
    ]
      .map((href) => document.querySelector(href))
      .filter((el): el is Element => !!el);
    if (sezioni.length === 0) return;
    // La più in alto nella pagina: l'ordine del menu non è quello delle
    // sezioni (Portfolio è in fondo alla lista ma viene seconda).
    const prima = sezioni.reduce((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING ? b : a,
    );

    const io = new IntersectionObserver(
      (voci) => {
        for (const v of voci) {
          if (v.isIntersecting) setSezione(`#${v.target.id}`);
          // La prima esce verso il basso: si è tornati sopra, nella hero.
          else if (
            v.target === prima &&
            v.boundingClientRect.top > window.innerHeight / 2
          )
            setSezione(null);
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    sezioni.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [attivo]);

  // Fuori dalla home il valore si deriva, non si azzera: azzerarlo dentro
  // l'effetto costringerebbe a un secondo giro di render.
  return attivo ? sezione : null;
}

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const inHome = pathname === "/";
  const sezione = useSezioneAttiva(inHome);

  /*
    Le voci del menu puntano a sezioni della home. Da un'altra pagina un
    «#metodo» da solo cerca quell'ancora nella pagina corrente, dove non
    esiste, e il clic non porta da nessuna parte: fuori dalla home diventa
    «/#metodo», cioè vai alla home e poi scendi a quella sezione.
  */
  const indirizzo = (href: string) =>
    href.startsWith("#") && !inHome ? `/${href}` : href;

  // Blocca lo scroll del body quando il menu è aperto
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <>
    {/*
      Figma mobile: padding 18px 10px.

      Niente velo sfumato dietro la barra (Veronika, 26/11): logo e voci si
      fondono con la pagina in «difference», come la frase della home. Il
      colore è bianco fisso in tutti e due i temi: in difference il bianco
      diventa nero sul chiaro e resta bianco sullo scuro, quindi si legge anche
      sul tema chiaro («anche sul bianco»). Il menu del telefono sta FUORI da
      questo elemento: dentro sarebbe fuso anche lui e il suo sfondo pieno
      sparirebbe.
    */}
    <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-between px-[10px] py-[18px] text-white mix-blend-difference xl:px-10 xl:py-5">

      <Logo />

      {/* Menu desktop */}
      <nav className="hidden xl:block" aria-label="Principale">
        {/* Voci menu: Diatype Medium 18px, interlinea 100%, spaziatura -2% */}
        <ul className="flex items-center gap-[30px] text-[18px] font-medium leading-none tracking-[-0.36px]">
          {NAV_ITEMS.map((item) => (
            <li key={item.href}>
              <VoceMenu
                href={indirizzo(item.href)}
                attiva={
                  item.href.startsWith("#")
                    ? sezione === item.href
                    : pathname.startsWith(item.href) ||
                      sezione === `#${item.href.slice(1)}`
                }
              >
                {item.label}
              </VoceMenu>
            </li>
          ))}
        </ul>
      </nav>

      {/* Hamburger mobile */}
      {/* Figma: 25×20, tre righe da 2px distanziate 4px. Il bersaglio
          tattile è allargato col padding e riassorbito col margine
          negativo: 25×20 sono pochi per un dito. */}
      <button
        type="button"
        className="-m-3 box-content flex h-[20px] w-[25px] flex-col justify-center gap-[4px] p-3 xl:hidden"
        aria-label="Apri menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(true)}
      >
        <span className="h-[2px] w-full bg-current" />
        <span className="h-[2px] w-full bg-current" />
        <span className="h-[2px] w-full bg-current" />
      </button>

    </header>

      {/* Overlay mobile: sempre montato, scorre da destra */}
      <nav
        className={`fixed inset-0 z-50 flex flex-col bg-background text-foreground transition-transform duration-500 ease-out xl:hidden ${menuOpen ? "translate-x-0" : "pointer-events-none translate-x-full"}`}
        aria-label="Menu mobile"
        aria-hidden={!menuOpen}
      >
          <div className="flex items-center justify-between px-[10px] py-[18px]">
            {/* Porta alla home e chiude il menu (Veronika, 04/12/2026):
                l'header resta montato cambiando pagina, e da un'altra pagina
                il menu restava aperto sopra la home. */}
            <Logo onClick={() => setMenuOpen(false)} />
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center"
              aria-label="Chiudi menu"
              onClick={() => setMenuOpen(false)}
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
                <path
                  d="M4 4l16 16M20 4L4 20"
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
              </svg>
            </button>
          </div>

          <ul className="mt-[60px] px-[10px]">
            {NAV_ITEMS.map((item) => (
              <li key={item.href} className="border-t border-grey/40 last:border-b">
                <a
                  href={indirizzo(item.href)}
                  onClick={() => setMenuOpen(false)}
                  className="block py-[10px] text-[36px] font-light leading-[1.2] tracking-[-1.44px]"
                >
                  {item.mobileLabel}
                </a>
              </li>
            ))}
          </ul>

          <div className="mt-auto px-[10px] pb-8">
            <ThemeSwitch />
          </div>
      </nav>
    </>
  );
}
