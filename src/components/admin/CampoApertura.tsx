"use client";

import { useState } from "react";
import { FileUpload } from "./FileUpload";
import { eVideo } from "./useAnteprime";

/*
  Apertura della pagina e, se è un video, la sua anteprima: l'immagine che
  si vede prima del clic sul play (Veronika, 03/12/2026). Il campo
  dell'anteprima compare solo quando l'apertura è un video, anche appena
  scelto e non ancora salvato: per questo i due campi stanno insieme qui e
  i valori viaggiano in input nascosti propri.

  `conAnteprima`: la colonna c'è nel database. Finché la migrazione 0008
  non è stata eseguita il campo non si può salvare, e lo si dice invece di
  mostrare un campo che non tiene niente.
*/
export function CampoApertura({
  projectId,
  apertura,
  anteprima,
  conAnteprima,
}: {
  projectId: string;
  apertura: string;
  anteprima: string;
  conAnteprima: boolean;
}) {
  const [video, setVideo] = useState(apertura);
  const [poster, setPoster] = useState(anteprima);
  const eUnVideo = !!video && eVideo(video);

  return (
    <>
      <input type="hidden" name="hero_path" value={video} />
      <FileUpload
        name="hero_path"
        projectId={projectId}
        defaultPath={apertura}
        accept="image/*,video/mp4,video/webm"
        label="Apertura della pagina (facoltativa)"
        hint="Immagine o video in cima alla pagina del progetto, sotto il titolo. Diversa dalla copertina. Formato 16:9, almeno 2720×1530: da desktop il riquadro è più basso (21:9) e si taglia un po' in alto e in basso, quindi niente testi o dettagli importanti vicino ai bordi. I video partono al clic sul bottone play, senza audio, e solo allora si scaricano: prima si vede l'anteprima. Vuota, la pagina parte dal titolo e poi dai blocchi."
        onChange={setVideo}
      />

      {/* Con un'immagine in apertura l'anteprima non serve: si salva vuota. */}
      {conAnteprima && (
        <input type="hidden" name="hero_poster_path" value={eUnVideo ? poster : ""} />
      )}
      {eUnVideo &&
        (conAnteprima ? (
          <FileUpload
            name="hero_poster_path"
            projectId={projectId}
            defaultPath={poster}
            label="Anteprima del video di apertura (facoltativa)"
            hint="L'immagine che si vede prima del clic sul play. Stesso formato dell'apertura: 16:9, almeno 2720×1530, e da desktop si taglia un po' in alto e in basso. Vuota, si vede il primo fotogramma del video."
            onChange={setPoster}
          />
        ) : (
          <p className="text-[14px] text-grey">
            Per scegliere l&rsquo;anteprima del video va prima aggiornato il
            database: esegui supabase/migrations/0008_anteprima_apertura.sql
            nel SQL Editor di Supabase. Fino ad allora si vede il primo
            fotogramma.
          </p>
        ))}
    </>
  );
}
