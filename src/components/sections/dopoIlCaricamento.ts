/*
  Si risolve quando la pagina ha finito di caricare quello che si vede: testi,
  foto nella schermata, script. Serve ai video per non partire prima
  (Veronika, 02/12/2026): un video da qualche MB che si scarica insieme alle
  foto le rallenta tutte, e chi apre la pagina vede prima quelle.

  Tre attese, una dopo l'altra:
  1. l'evento `load` della finestra, se non c'è già stato;
  2. le foto che stanno nella schermata e non sono ancora arrivate. Servono
     per la navigazione interna: passando da una pagina all'altra senza
     ricaricare, il `load` c'è già stato da un pezzo, ma le foto della pagina
     nuova sono appena partite;
  3. un momento libero del browser, così anche il primo disegno è finito.

  Con un tetto di 4 secondi sulle foto: una foto bloccata o lentissima non
  deve tenere fermi i video per sempre.
*/
export function dopoIlCaricamento(): Promise<void> {
  return new Promise((fatto) => {
    const libero = () => {
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(() => fatto(), { timeout: 1000 });
      } else {
        setTimeout(fatto, 200);
      }
    };

    const fotoInVista = () => {
      const altezza = window.innerHeight;
      const inArrivo = Array.from(document.images).filter((img) => {
        if (img.complete) return false;
        const b = img.getBoundingClientRect();
        return b.bottom > 0 && b.top < altezza && b.width > 0;
      });
      if (inArrivo.length === 0) return libero();

      let mancano = inArrivo.length;
      let finito = false;
      const chiudi = () => {
        if (finito) return;
        finito = true;
        libero();
      };
      const una = () => {
        if (--mancano === 0) chiudi();
      };
      for (const img of inArrivo) {
        img.addEventListener("load", una, { once: true });
        img.addEventListener("error", una, { once: true });
      }
      setTimeout(chiudi, 4000);
    };

    if (document.readyState === "complete") fotoInVista();
    else window.addEventListener("load", fotoInVista, { once: true });
  });
}
