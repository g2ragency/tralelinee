"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import {
  CARTELLA,
  progettiDi,
  raggruppaFile,
  usiDeiFile,
  type FileArchivio,
  type Voce,
} from "@/lib/libreria";
import { tabellaMancante } from "@/lib/home";

/*
  Libreria dei file già caricati, da cui scegliere invece di ricaricare lo
  stesso file (Veronika, 02/12/2026): le foto e i video di tutti i progetti,
  dal più recente, ognuno col nome dei progetti che lo usano.

  Un file scelto si usa dov'è, senza copiarlo: i file non appartengono più a
  un progetto (vedi lib/libreria.ts) e restano finché non li si elimina da
  qui. Si possono eliminare solo quelli che non usa nessuno.
*/

const BUCKET = "portfolio-media";
/* La homepage fra gli «usi» dei file: lo stesso id che il suo campo passa
   come `projectId`, così nella libreria aperta da lì viene per prima. */
const HOME = "home";

type Dati = {
  voci: Voce[];
  titoli: Record<string, string>;
  usi: Record<string, string[]>;
  miniature: Record<string, string>;
};

/* L'ultima lettura: riaprendo la libreria si vede subito, intanto si
   aggiorna. */
let ultima: Dati | null = null;

/* Dove è usato ogni file, letto dal database al momento. */
async function leggiUsi() {
  const supabase = createClient();
  if (!supabase) return null;
  /* Riga intera: ogni colonna con un file conta (copertine, apertura e la
     sua anteprima), comprese quelle aggiunte in futuro. Anche la homepage
     usa i file della libreria (il video della hero, 04/12/2026): conta
     come un progetto, «Homepage», così il suo video non si può eliminare
     mentre è in uso. Senza la migrazione 0009 la tabella non c'è e non
     c'è niente da contare; con un altro errore non si rischia. */
  const [{ data: progetti, error }, home] = await Promise.all([
    supabase.from("projects").select("*"),
    supabase.from("home_settings").select("*"),
  ]);
  if (error || !progetti) return null;
  if (home.error && !tabellaMancante(home.error)) return null;
  const righe = [
    ...progetti,
    ...(home.data ?? []).map((r) => ({ ...r, id: HOME })),
  ];

  // A pagine: il database non restituisce più di mille righe per volta.
  const sezioni: { project_id: string; content: unknown }[] = [];
  for (let da = 0; ; da += 1000) {
    const { data, error: e } = await supabase
      .from("project_sections")
      .select("project_id, content")
      .order("id")
      .range(da, da + 999);
    if (e || !data) return null;
    sezioni.push(...data);
    if (data.length < 1000) break;
  }

  const titoli: Record<string, string> = { [HOME]: "Homepage" };
  for (const p of progetti) titoli[p.id] = p.title || "Senza titolo";
  return { usi: usiDeiFile(righe, sezioni), titoli };
}

async function leggiLibreria(): Promise<Dati | null> {
  const supabase = createClient();
  if (!supabase) return null;
  const bucket = supabase.storage.from(BUCKET);

  /* Tutto il contenuto di una cartella, a pagine di mille. */
  const elenca = async (cartella: string) => {
    const tutti: (FileArchivio & { id: string | null })[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await bucket.list(cartella, { limit: 1000, offset });
      if (error || !data) return null;
      tutti.push(...data);
      if (data.length < 1000) return tutti;
    }
  };

  const [libreria, vecchie, uso] = await Promise.all([
    elenca(CARTELLA),
    elenca("progetti"),
    leggiUsi(),
  ]);
  if (!libreria || !vecchie || !uso) return null;

  /* Le cartelle di progetto di prima della libreria: i file che contengono
     sono ancora usati e valgono come gli altri. Le cartelle non hanno id.
     A gruppi: tutte insieme si rischia il limite di richieste dell'archivio. */
  const cartelle = [{ cartella: CARTELLA, file: libreria }];
  const nomi = vecchie.filter((c) => c.id === null).map((c) => `progetti/${c.name}`);
  for (let i = 0; i < nomi.length; i += 8) {
    const gruppo = nomi.slice(i, i + 8);
    const esiti = await Promise.all(gruppo.map(elenca));
    esiti.forEach((file, j) => {
      if (file) cartelle.push({ cartella: gruppo[j], file });
    });
  }

  const voci = raggruppaFile(cartelle);

  // Le miniature: la foto piccola o il primo fotogramma. I video senza
  // anteprima si mostrano dal video stesso.
  const daFirmare = voci.map((v) => v.miniatura ?? v.percorso);
  const miniature: Record<string, string> = {};
  for (let i = 0; i < daFirmare.length; i += 200) {
    const { data } = await bucket.createSignedUrls(daFirmare.slice(i, i + 200), 60 * 60);
    for (const r of data ?? []) if (r.path && r.signedUrl) miniature[r.path] = r.signedUrl;
  }

  return { voci, titoli: uso.titoli, usi: uso.usi, miniature };
}

const NON_USATI = "__non-usati";

export function Libreria({
  projectId,
  accept,
  multipla = false,
  onScegli,
  onChiudi,
}: {
  projectId: string;
  /* Lo stesso `accept` del campo: decide se mostrare foto, video o tutti e due. */
  accept: string;
  multipla?: boolean;
  onScegli: (voci: Voce[]) => void;
  onChiudi: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [dati, setDati] = useState<Dati | null>(ultima);
  const [errore, setErrore] = useState(false);
  const [cerca, setCerca] = useState("");
  const [filtro, setFiltro] = useState("");
  const [scelte, setScelte] = useState<Voce[]>([]);
  const [eliminando, setEliminando] = useState<string | null>(null);
  const [avviso, setAvviso] = useState("");

  const foto = /image/.test(accept);
  const video = /video/.test(accept);

  useEffect(() => {
    ref.current?.showModal();
    let attivo = true;
    leggiLibreria()
      .then((d) => {
        if (!attivo) return;
        if (!d) return setErrore(true);
        ultima = d;
        setDati(d);
      })
      .catch(() => attivo && setErrore(true));
    return () => {
      attivo = false;
    };
  }, []);

  const usatoDa = (v: Voce) => (dati ? progettiDi(v, dati.usi) : []);

  const adatte = useMemo(
    () => (dati?.voci ?? []).filter((v) => (v.video ? video : foto)),
    [dati, foto, video],
  );

  /* I progetti che usano almeno un file adatto, questo per primo. */
  const progetti = useMemo(() => {
    if (!dati) return [];
    const ids = new Set(adatte.flatMap((v) => progettiDi(v, dati.usi)));
    const titolo = (id: string) => dati.titoli[id] ?? "Progetto eliminato";
    return [...ids]
      .sort((a, b) =>
        a === projectId ? -1 : b === projectId ? 1 : titolo(a).localeCompare(titolo(b)),
      )
      .map((id) => ({ id, titolo: titolo(id) }));
  }, [adatte, dati, projectId]);

  const visibili = useMemo(() => {
    const q = cerca.trim().toLowerCase();
    return adatte.filter((v) => {
      if (q && !v.titolo.toLowerCase().includes(q)) return false;
      if (!filtro || !dati) return true;
      const usi = progettiDi(v, dati.usi);
      return filtro === NON_USATI ? usi.length === 0 : usi.includes(filtro);
    });
  }, [adatte, cerca, filtro, dati]);

  const clic = (v: Voce) => {
    if (!multipla) return onScegli([v]);
    setScelte((s) =>
      s.some((x) => x.nome === v.nome) ? s.filter((x) => x.nome !== v.nome) : [...s, v],
    );
  };

  const nomiProgetti = (v: Voce) => {
    const nomi = usatoDa(v).map((id) => dati?.titoli[id] ?? "Progetto eliminato");
    if (nomi.length === 0) return "Non usato";
    return nomi.length > 2 ? `${nomi.slice(0, 2).join(", ")} +${nomi.length - 2}` : nomi.join(", ");
  };

  async function elimina(v: Voce) {
    setAvviso("");
    if (
      !window.confirm(
        `Eliminare «${v.titolo}» dall'archivio?\n\nNon è usato in nessun progetto. Non si torna indietro.`,
      )
    )
      return;
    setEliminando(v.nome);
    /* Si ricontrolla al momento: può averlo appena usato un altro progetto,
       o un campo di questa pagina non ancora salvato (i campi tengono il
       path in un input nascosto, da solo o dentro un elenco JSON). */
    const uso = await leggiUsi();
    const inPagina = [...document.querySelectorAll<HTMLInputElement>('input[type="hidden"]')].some(
      (i) => v.percorsi.some((p) => i.value.includes(p)),
    );
    if (!uso || inPagina || progettiDi(v, uso.usi).length > 0) {
      setEliminando(null);
      setAvviso(
        !uso
          ? "Non riesco a controllare dove è usato: per sicurezza non l'ho eliminato. Riprova."
          : `«${v.titolo}» è usato in un progetto o in un campo non ancora salvato: non l'ho eliminato.`,
      );
      return;
    }
    const supabase = createClient();
    const esito = await supabase?.storage.from(BUCKET).remove(v.file);
    setEliminando(null);
    if (!esito || esito.error) {
      setAvviso("Eliminazione non riuscita. Riprova.");
      return;
    }
    setScelte((s) => s.filter((x) => x.nome !== v.nome));
    setDati((d) => {
      if (!d) return d;
      const dopo = { ...d, voci: d.voci.filter((x) => x.nome !== v.nome) };
      ultima = dopo;
      return dopo;
    });
  }

  /* Fuori dal form della sezione: un Invio nel campo di ricerca lo avrebbe
     salvato. `data-area` per avere gli stessi angoli del resto dell'admin. */
  return createPortal(
    <div data-area="admin">
      <dialog
        ref={ref}
        aria-label="Libreria dei file caricati"
        onCancel={(e) => {
          e.preventDefault();
          onChiudi();
        }}
        /* Un clic sullo sfondo scuro chiude: lì il bersaglio è il dialog
           stesso, dentro è sempre un suo figlio. */
        onClick={(e) => e.target === e.currentTarget && onChiudi()}
        /* Lenis guida lo scorrimento di tutto il sito e si prenderebbe la
           rotella anche qui dentro. */
        data-lenis-prevent
        className="m-auto h-[min(880px,calc(100svh-32px))] max-h-none w-[min(1200px,calc(100vw-32px))] max-w-none border border-grey bg-background p-0 text-foreground backdrop:bg-black/70"
      >
        <div className="flex h-full flex-col">
          {/* Angoli dritti: la regola dell'admin arrotonderebbe anche la riga
              di separazione. */}
          <header
            style={{ borderRadius: 0 }}
            className="flex flex-wrap items-center gap-3 border-b border-grey/40 p-4 xl:px-6"
          >
            <h2 className="mr-auto text-[22px]">Libreria</h2>
            <input
              type="search"
              value={cerca}
              onChange={(e) => setCerca(e.target.value)}
              placeholder="Cerca per nome"
              aria-label="Cerca per nome del file"
              className="w-[220px] border border-grey bg-background px-4 py-2 text-[16px]"
            />
            <select
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              aria-label="Mostra"
              className="max-w-[260px] border border-grey bg-background px-4 py-2 text-[16px]"
            >
              <option value="">Tutti i file</option>
              <option value={NON_USATI}>Non usati</option>
              {progetti.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id === projectId ? `${p.titolo} (questo)` : p.titolo}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onChiudi}
              className="border border-grey px-4 py-2 text-[16px]"
            >
              Chiudi
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto p-4 xl:px-6">
            {avviso && (
              <p role="alert" className="mb-4 text-[16px] text-grey">
                {avviso}
              </p>
            )}
            {!dati ? (
              <p className="text-[16px] text-grey">
                {errore
                  ? "Non riesco a leggere la libreria. Chiudi e riprova."
                  : "Carico la libreria…"}
              </p>
            ) : visibili.length === 0 ? (
              <p className="text-[16px] text-grey">
                {adatte.length === 0
                  ? "Non c'è ancora nessun file da riusare."
                  : "Nessun file corrisponde alla ricerca."}
              </p>
            ) : (
              <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                {visibili.map((v) => {
                  const url = dati.miniature[v.miniatura ?? v.percorso];
                  const scelta = scelte.some((x) => x.nome === v.nome);
                  const libero = usatoDa(v).length === 0;
                  return (
                    <li key={v.nome} className="flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => clic(v)}
                        aria-pressed={multipla ? scelta : undefined}
                        title={v.titolo}
                        className="group flex w-full flex-col gap-1 text-left"
                      >
                        <span
                          className={`relative block aspect-[4/3] w-full overflow-hidden bg-box outline-offset-2 ${
                            scelta
                              ? "outline-2 outline-foreground"
                              : "group-hover:outline group-hover:outline-1 group-hover:outline-grey"
                          }`}
                        >
                          {url && v.miniatura ? (
                            /* eslint-disable-next-line @next/next/no-img-element --
                               URL firmato a scadenza, solo per la miniatura. */
                            <img
                              src={url}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                            />
                          ) : url ? (
                            <video
                              src={`${url}#t=0.1`}
                              muted
                              playsInline
                              preload="metadata"
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                          {v.video && (
                            <span className="absolute left-2 top-2 bg-black/70 px-2 py-0.5 text-[12px] text-white">
                              Video
                            </span>
                          )}
                          {scelta && (
                            <span className="absolute right-2 top-2 bg-foreground px-2 py-0.5 text-[12px] text-background">
                              {scelte.findIndex((x) => x.nome === v.nome) + 1}
                            </span>
                          )}
                        </span>
                        <span className="truncate text-[14px]">{v.titolo}</span>
                        <span className="truncate text-[12px] text-grey">
                          {nomiProgetti(v)}
                        </span>
                      </button>
                      {libero && (
                        <button
                          type="button"
                          onClick={() => elimina(v)}
                          disabled={eliminando !== null}
                          className="w-fit text-[12px] text-grey underline disabled:opacity-40"
                        >
                          {eliminando === v.nome ? "Elimino…" : "Elimina"}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {multipla && (
            <footer
              style={{ borderRadius: 0 }}
              className="flex items-center justify-end gap-3 border-t border-grey/40 p-4 xl:px-6"
            >
              <span className="text-[16px] text-grey">
                {scelte.length === 0
                  ? "Seleziona uno o più file"
                  : `${scelte.length} ${scelte.length === 1 ? "selezionato" : "selezionati"}`}
              </span>
              <button
                type="button"
                disabled={scelte.length === 0}
                onClick={() => onScegli(scelte)}
                className="border border-foreground bg-foreground px-4 py-2 text-[16px] text-background disabled:opacity-30"
              >
                Aggiungi
              </button>
            </footer>
          )}
        </div>
      </dialog>
    </div>,
    document.body,
  );
}
