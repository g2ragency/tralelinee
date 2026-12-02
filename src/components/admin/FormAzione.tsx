"use client";

import {
  createContext,
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Esito } from "@/lib/esito";

/*
  Form dell'area riservata che dice com'è andata.

  Prima ogni `<form action>` chiamava l'azione e la pagina si ricaricava sia
  che il database avesse salvato sia che avesse rifiutato: un indirizzo già
  usato da un altro progetto faceva perdere tutte le modifiche senza un
  avviso. Ora l'azione restituisce un `Esito` e qui lo si mostra.

  Tiene anche il conto delle modifiche non salvate, confrontando il contenuto
  del form con quello dell'ultimo salvataggio. Il confronto sui dati, e non
  sugli eventi, copre anche i campi nascosti che cambiano senza che nessuno
  scriva: le immagini appena caricate, le voci spostate con le frecce.
  Finché qualcosa resta in sospeso, chiudere la scheda chiede conferma.

  Il form si invia da onSubmit e non con : con l'attributo
  React 19 svuota i campi dopo ogni invio, e dopo un errore («indirizzo già
  usato») si perdeva proprio quello che si era appena scritto. Lo stato di
  attesa arriva a BottoneInvio da InvioInCorso, perché useFormStatus vede solo
  gli invii fatti con l'attributo.

  I form di uno stesso `gruppo` (i blocchi di un progetto) si salvano
  insieme (Veronika, 02/12/2026): «Salva blocco» invia anche gli altri
  blocchi con modifiche in sospeso. Con venti blocchi capitava di
  modificarne due, salvarne uno e perdere l'altro.
*/

export const InvioInCorso = createContext<boolean | null>(null);

const sospesi = new Set<symbol>();
let ascoltoUscita = false;

/* Gli altri form del gruppo: se hanno modifiche e se si possono inviare. */
type Membro = {
  inSospeso: () => boolean;
  invia: () => "inviato" | "vuoto" | "occupato";
};
const gruppi = new Map<string, Set<Membro>>();

function avvisaPrimaDiUscire() {
  if (ascoltoUscita || typeof window === "undefined") return;
  ascoltoUscita = true;
  window.addEventListener("beforeunload", (e) => {
    if (sospesi.size > 0) e.preventDefault();
  });
}

/* Solo i campi con un nome: sono quelli che arrivano all'azione. */
const fotografia = (form: HTMLFormElement) =>
  JSON.stringify(
    [...new FormData(form).entries()].filter(([k]) => !k.startsWith("$ACTION")),
  );

export function FormAzione({
  action,
  className,
  children,
  /* Per i form da un solo bottone (pubblica, sposta, elimina): non c'è niente
     di «non salvato» da segnalare, e un «Salvato» accanto a una freccia è
     solo rumore. Gli errori invece si mostrano sempre. */
  semplice = false,
  /* Form che si salvano insieme: vedi sopra. */
  gruppo,
}: {
  action: (prev: Esito, formData: FormData) => Promise<Esito>;
  className?: string;
  children: React.ReactNode;
  semplice?: boolean;
  gruppo?: string;
}) {
  const [esito, formAction, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const base = useRef<string>("");
  const id = useRef(Symbol());
  const [modificato, setModificato] = useState(false);
  /* Gli altri blocchi dell'ultimo salvataggio: quanti sono partiti e quanti
     no per un campo obbligatorio vuoto. */
  const [insieme, setInsieme] = useState({ inviati: 0, vuoti: 0 });
  const membro = useRef<Membro | null>(null);
  const azione = useRef(formAction);
  const inCorso = useRef(pending);
  useEffect(() => {
    azione.current = formAction;
    inCorso.current = pending;
  });

  useEffect(() => {
    const form = ref.current;
    if (!gruppo || semplice || !form) return;
    const io: Membro = {
      inSospeso: () => fotografia(form) !== base.current,
      /* Con un campo obbligatorio vuoto non parte: si apre il blocco, dove
         resta «Modifiche non salvate», e chi ha cliccato lo legge nel
         messaggio. */
      invia: () => {
        if (inCorso.current) return "occupato";
        if (!form.checkValidity()) {
          form.closest("details:not([open])")?.setAttribute("open", "");
          return "vuoto";
        }
        const dati = new FormData(form);
        startTransition(() => azione.current(dati));
        return "inviato";
      },
    };
    membro.current = io;
    const membri = gruppi.get(gruppo) ?? new Set<Membro>();
    membri.add(io);
    gruppi.set(gruppo, membri);
    return () => {
      membri.delete(io);
    };
  }, [gruppo, semplice]);

  useEffect(() => {
    if (semplice) return;
    const form = ref.current;
    if (!form) return;
    avvisaPrimaDiUscire();
    const chiave = id.current;
    base.current = fotografia(form);

    const controlla = () => {
      const diverso = fotografia(form) !== base.current;
      setModificato(diverso);
      if (diverso) sospesi.add(chiave);
      else sospesi.delete(chiave);
    };
    form.addEventListener("input", controlla);
    form.addEventListener("change", controlla);
    // I campi nascosti cambiano da React senza eventi: per un input hidden il
    // valore è l'attributo, quindi l'osservatore lo vede.
    const osservatore = new MutationObserver(controlla);
    osservatore.observe(form, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["value"],
    });
    return () => {
      form.removeEventListener("input", controlla);
      form.removeEventListener("change", controlla);
      osservatore.disconnect();
      sospesi.delete(chiave);
    };
  }, [semplice]);

  /* Un errore in un blocco chiuso, partito col salvataggio di un altro, non
     lo vedrebbe nessuno: si apre il blocco. */
  useEffect(() => {
    if (esito?.errore) ref.current?.closest("details:not([open])")?.setAttribute("open", "");
  }, [esito]);

  // Dopo un salvataggio riuscito il nuovo punto di partenza è quello attuale.
  useEffect(() => {
    if (semplice || !esito?.ok || !ref.current) return;
    base.current = fotografia(ref.current);
    setModificato(false);
    sospesi.delete(id.current);
  }, [esito, semplice]);

  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const dati = new FormData(e.currentTarget);
        startTransition(() => formAction(dati));
        if (!gruppo) return;
        const conto = { inviati: 0, vuoti: 0 };
        for (const m of gruppi.get(gruppo) ?? []) {
          if (m === membro.current || !m.inSospeso()) continue;
          const r = m.invia();
          if (r === "inviato") conto.inviati++;
          if (r === "vuoto") conto.vuoti++;
        }
        setInsieme(conto);
      }}
    >
      <InvioInCorso.Provider value={pending}>{children}</InvioInCorso.Provider>
      {esito?.errore && (
        <p
          role="alert"
          className="border border-[#d33] px-4 py-2 text-[16px] text-[#d33]"
        >
          {esito.errore}
        </p>
      )}
      {!semplice && (modificato || esito?.ok) && (
        <p aria-live="polite" className="text-[15px] text-grey">
          {modificato
            ? "Modifiche non salvate"
            : `${esito?.ok}${
                insieme.inviati === 0
                  ? ""
                  : insieme.inviati === 1
                    ? " Salvato anche un altro blocco modificato."
                    : ` Salvati anche altri ${insieme.inviati} blocchi modificati.`
              }${
                insieme.vuoti === 0
                  ? ""
                  : insieme.vuoti === 1
                    ? " Un altro blocco modificato non è stato salvato perché ha un campo obbligatorio vuoto: l'ho aperto."
                    : ` Altri ${insieme.vuoti} blocchi modificati non sono stati salvati perché hanno un campo obbligatorio vuoto: li ho aperti.`
              }`}
        </p>
      )}
    </form>
  );
}
