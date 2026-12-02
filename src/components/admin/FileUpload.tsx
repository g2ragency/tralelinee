"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { eVideo, useAnteprime } from "./useAnteprime";
import { caricaFile } from "./carica";
import { Libreria, usaVoce } from "./Libreria";
import type { Voce } from "@/lib/libreria";

/*
  Caricamento diretto dal browser al bucket privato.

  Non passa da una Server Action di proposito: il limite di body delle funzioni
  serverless su Vercel (~4.5MB) taglierebbe fuori immagini e video di peso
  normale. Il permesso di scrittura è concesso dalla policy storage sul solo
  super admin, quindi la sessione basta e non serve alcuna chiave privilegiata.

  Il path finisce in un input hidden: il salvataggio avviene col submit del
  form della sezione.
*/
export function FileUpload({
  name,
  projectId,
  defaultPath,
  accept = "image/*",
  label,
  hint,
  onChange,
}: {
  name: string;
  projectId: string;
  defaultPath?: string;
  accept?: string;
  label: string;
  hint?: string;
  /* Se presente, il path risale al genitore (repeater) invece di finire nel
     FormData con un campo proprio. */
  onChange?: (path: string) => void;
}) {
  const [path, setPath] = useState(defaultPath ?? "");
  const [stato, setStato] = useState<"idle" | "carico" | "errore">("idle");
  const [libreria, setLibreria] = useState(false);
  const anteprima = useAnteprime(path && !eVideo(path) ? [path] : [])[path];

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const supabase = createClient();
    if (!supabase) {
      setStato("errore");
      return;
    }

    setStato("carico");
    const destinazione = await caricaFile(supabase, projectId, file);
    if (!destinazione) {
      setStato("errore");
      return;
    }
    setPath(destinazione);
    onChange?.(destinazione);
    setStato("idle");
  }

  /* Un file già caricato, dalla libreria: se viene da un altro progetto lo
     si copia nella cartella di questo (vedi usaVoce). */
  async function onLibreria([voce]: Voce[]) {
    setLibreria(false);
    if (!voce) return;
    setStato("carico");
    const destinazione = await usaVoce(projectId, voce);
    if (!destinazione) {
      setStato("errore");
      return;
    }
    setPath(destinazione);
    onChange?.(destinazione);
    setStato("idle");
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[16px] text-grey">{label}</span>
      {!onChange && <input type="hidden" name={name} value={path} />}

      <div className="flex flex-wrap items-center gap-3">
        <label className="cursor-pointer border border-grey px-4 py-2 text-[16px]">
          {path ? "Sostituisci" : "Scegli file"}
          <input
            type="file"
            accept={accept}
            onChange={onPick}
            className="hidden"
          />
        </label>
        <button
          type="button"
          onClick={() => setLibreria(true)}
          className="border border-grey px-4 py-2 text-[16px]"
        >
          Dalla libreria
        </button>

        {stato === "carico" && (
          <span className="text-[16px] text-grey">Caricamento…</span>
        )}
        {stato === "errore" && (
          <span role="alert" className="text-[16px] text-grey">
            Caricamento non riuscito. Riprova.
          </span>
        )}
        {path && stato === "idle" && (
          <>
            {anteprima && (
              /* eslint-disable-next-line @next/next/no-img-element --
                 URL firmato a scadenza, solo per l'anteprima. */
              <img
                src={anteprima}
                alt=""
                className="h-14 w-20 bg-box object-cover"
              />
            )}
            <span className="max-w-[320px] truncate text-[16px] text-grey">
              {path.split("/").pop()}
            </span>
            <button
              type="button"
              onClick={() => {
                setPath("");
                onChange?.("");
              }}
              className="text-[16px] text-grey underline"
            >
              Rimuovi
            </button>
          </>
        )}
      </div>
      {hint && <span className="text-[14px] text-grey">{hint}</span>}
      {libreria && (
        <Libreria
          projectId={projectId}
          accept={accept}
          onScegli={onLibreria}
          onChiudi={() => setLibreria(false)}
        />
      )}
    </div>
  );
}
