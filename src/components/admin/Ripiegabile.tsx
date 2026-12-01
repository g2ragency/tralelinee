"use client";

import { useEffect, useState } from "react";

/*
  <details> che ricorda se è aperto. Con `open` passato dal server, salvare
  un blocco appena aggiunto (da vuoto a pieno) lo richiudeva sotto le mani.

  Con `id` si apre anche dalla mappa della pagina, che cliccando un blocco
  manda l'evento «apri-blocco» con quell'id (vedi MappaInterattiva).
*/
export function Ripiegabile({
  aperto = false,
  id,
  children,
}: {
  aperto?: boolean;
  id?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(aperto);

  useEffect(() => {
    if (!id) return;
    const apri = (e: Event) => {
      if ((e as CustomEvent<string>).detail === id) setOpen(true);
    };
    window.addEventListener("apri-blocco", apri);
    return () => window.removeEventListener("apri-blocco", apri);
  }, [id]);

  return (
    <details
      className="group mt-3"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer text-[16px] underline-offset-4 hover:underline">
        {open ? "Chiudi" : "Modifica contenuto"}
      </summary>
      {children}
    </details>
  );
}
