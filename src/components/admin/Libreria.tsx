"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { raggruppaFile, type FileArchivio, type Voce } from "@/lib/libreria";

/*
  Libreria dei file già caricati, da cui scegliere invece di ricaricare lo
  stesso file (Veronika, 02/12/2026). Mostra le foto e i video di tutti i
  progetti, dal più recente.

  Un file di un ALTRO progetto non si usa dalla sua cartella: si copia in
  quella del progetto che si sta modificando, nell'archivio stesso, senza
  passare dal computer, quindi è quasi immediato. Eliminare un progetto
  cancella tutta la sua cartella (vedi deleteProject): con un file in comune,
  eliminare il progetto da cui viene avrebbe lasciato un buco in questo. È la
  stessa scelta della duplicazione.
*/

const BUCKET = "portfolio-media";

type Dati = {
  voci: Voce[];
  titoli: Record<string, string>;
  miniature: Record<string, string>;
};

/* L'ultima lettura: riaprendo la libreria si vede subito, intanto si
   aggiorna. */
let ultima: Dati | null = null;

async function leggiLibreria(): Promise<Dati | null> {
  const supabase = createClient();
  if (!supabase) return null;
  const bucket = supabase.storage.from(BUCKET);

  const [{ data: cartelle, error }, { data: progetti }] = await Promise.all([
    bucket.list("progetti", { limit: 1000 }),
    supabase.from("projects").select("id, title"),
  ]);
  if (error || !cartelle) return null;

  // Le cartelle non hanno id. A gruppi, come la duplicazione: tutte insieme
  // si rischia il limite di richieste dell'archivio.
  const ids = cartelle.filter((c) => c.id === null).map((c) => c.name);
  const contenuti: { id: string; file: FileArchivio[] }[] = [];
  for (let i = 0; i < ids.length; i += 8) {
    const gruppo = ids.slice(i, i + 8);
    const esiti = await Promise.all(
      gruppo.map((id) => bucket.list(`progetti/${id}`, { limit: 1000 })),
    );
    esiti.forEach((r, j) => {
      if (r.data) contenuti.push({ id: gruppo[j], file: r.data });
    });
  }

  const voci = raggruppaFile(contenuti);

  // Le miniature: la foto piccola o il primo fotogramma. I video senza
  // anteprima si mostrano dal video stesso.
  const daFirmare = voci.map(
    (v) => v.miniatura ?? `progetti/${v.cartelle[0]}/${v.nome}`,
  );
  const miniature: Record<string, string> = {};
  for (let i = 0; i < daFirmare.length; i += 200) {
    const { data } = await bucket.createSignedUrls(daFirmare.slice(i, i + 200), 60 * 60);
    for (const r of data ?? []) if (r.path && r.signedUrl) miniature[r.path] = r.signedUrl;
  }

  const titoli: Record<string, string> = {};
  for (const p of progetti ?? []) titoli[p.id] = p.title || "Senza titolo";

  return { voci, titoli, miniature };
}

/*
  Il path da salvare per una voce scelta: quello nella cartella del progetto
  se il file c'è già, altrimenti lo si copia lì (con le sue varianti: la metà
  per lo srcSet, il primo fotogramma). Null se la copia non riesce.
*/
export async function usaVoce(projectId: string, voce: Voce): Promise<string | null> {
  const qui = `progetti/${projectId}/`;
  if (voce.cartelle.includes(projectId)) return qui + voce.nome;

  const supabase = createClient();
  if (!supabase) return null;
  const bucket = supabase.storage.from(BUCKET);
  const da = `progetti/${voce.cartelle[0]}/`;
  const copia = (nome: string) => bucket.copy(da + nome, qui + nome);
  /* Già copiato poco fa (la libreria non si era ancora aggiornata): va
     bene così, è lo stesso file. */
  const giaCe = (e: { message: string }) =>
    /exist|duplicate/i.test(e.message) ||
    (e as { statusCode?: string }).statusCode === "409";

  const { error } = await copia(voce.nome);
  if (error && !giaCe(error)) return null;
  // Le varianti aiutano ma non servono: senza, la pagina usa il file grande.
  await Promise.all(voce.file.filter((n) => n !== voce.nome).map(copia));
  return qui + voce.nome;
}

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
  const [progetto, setProgetto] = useState("");
  const [scelte, setScelte] = useState<Voce[]>([]);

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

  const adatte = useMemo(
    () => (dati?.voci ?? []).filter((v) => (v.video ? video : foto)),
    [dati, foto, video],
  );

  /* I progetti che hanno almeno un file adatto, questo per primo. */
  const progetti = useMemo(() => {
    const ids = new Set(adatte.flatMap((v) => v.cartelle));
    const titolo = (id: string) => dati?.titoli[id] ?? "Progetto eliminato";
    return [...ids]
      .sort((a, b) =>
        a === projectId ? -1 : b === projectId ? 1 : titolo(a).localeCompare(titolo(b)),
      )
      .map((id) => ({ id, titolo: titolo(id) }));
  }, [adatte, dati, projectId]);

  const visibili = useMemo(() => {
    const q = cerca.trim().toLowerCase();
    return adatte.filter(
      (v) =>
        (!progetto || v.cartelle.includes(progetto)) &&
        (!q || v.titolo.toLowerCase().includes(q)),
    );
  }, [adatte, cerca, progetto]);

  const clic = (v: Voce) => {
    if (!multipla) return onScegli([v]);
    setScelte((s) =>
      s.some((x) => x.nome === v.nome) ? s.filter((x) => x.nome !== v.nome) : [...s, v],
    );
  };

  const nomiProgetti = (v: Voce) => {
    const nomi = v.cartelle.map((id) => dati?.titoli[id] ?? "Progetto eliminato");
    return nomi.length > 2 ? `${nomi.slice(0, 2).join(", ")} +${nomi.length - 2}` : nomi.join(", ");
  };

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
              value={progetto}
              onChange={(e) => setProgetto(e.target.value)}
              aria-label="Progetto"
              className="max-w-[260px] border border-grey bg-background px-4 py-2 text-[16px]"
            >
              <option value="">Tutti i progetti</option>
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
                  const url = dati.miniature[v.miniatura ?? `progetti/${v.cartelle[0]}/${v.nome}`];
                  const scelta = scelte.some((x) => x.nome === v.nome);
                  return (
                    <li key={v.nome}>
                      <button
                        type="button"
                        onClick={() => clic(v)}
                        aria-pressed={multipla ? scelta : undefined}
                        title={v.titolo}
                        className="group flex w-full flex-col gap-1 text-left"
                      >
                        <span
                          className={`relative block aspect-[4/3] w-full overflow-hidden bg-box outline-offset-2 ${
                            scelta ? "outline-2 outline-foreground" : "group-hover:outline group-hover:outline-1 group-hover:outline-grey"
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
