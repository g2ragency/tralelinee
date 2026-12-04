import { redirect } from "next/navigation";
import Link from "next/link";
import { getProfile, getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { tabellaMancante } from "@/lib/home";
import { FormAzione } from "@/components/admin/FormAzione";
import { BottoneInvio } from "@/components/admin/BottoneInvio";
import { FileUpload } from "@/components/admin/FileUpload";
import { updateHome } from "./actions";

export const metadata = { title: "Homepage — Tra le linee" };

/*
  Homepage nell'area riservata (Veronika, 04/12/2026). Per ora solo il video
  della hero; i testi restano nel codice. Altri campi della home andranno
  qui, nella stessa riga di `home_settings`.
*/
export default async function HomeAdminPage() {
  const user = await getUser();
  if (!user) redirect("/admin/accesso");
  const me = await getProfile();
  if (!me) redirect("/portfolio");
  if (me.role !== "super_admin") redirect("/portfolio");

  const supabase = await createClient();
  const { data: home, error } = await supabase
    .from("home_settings")
    .select("*")
    .eq("id", true)
    .maybeSingle();

  return (
    <main className="min-h-svh px-6 py-32 xl:px-10">
      <Link href="/admin" className="text-[16px] text-grey">
        ← Amministrazione
      </Link>

      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[40px] leading-[1.02] tracking-[-1.6px] xl:text-[52px] xl:tracking-[-2.08px]">
            Homepage
          </h1>
          <p className="mt-2 text-[16px] text-grey">
            Per ora si cambia il video in apertura. I testi restano quelli del
            sito.
          </p>
        </div>
        <Link
          href="/"
          target="_blank"
          className="border border-grey px-4 py-2 text-[16px] text-grey"
        >
          Vedi la homepage ↗
        </Link>
      </div>

      <section className="mt-16 max-w-[720px]">
        <h2 className="text-[30px] tracking-[-1.2px]">Video della hero</h2>

        {tabellaMancante(error) ? (
          <p className="mt-4 border border-grey/60 px-4 py-3 text-[16px] text-grey">
            Per attivare questo campo va prima aggiornato il database: esegui
            supabase/migrations/0009_home.sql nel SQL Editor di Supabase, poi
            ricarica questa pagina. Fino ad allora la homepage mostra lo
            showreel predefinito.
          </p>
        ) : error || !home ? (
          <p
            role="alert"
            className="mt-4 border border-[#d33] px-4 py-2 text-[16px] text-[#d33]"
          >
            Non riesco a leggere le impostazioni della homepage. Ricarica la
            pagina; se si ripete, la sessione potrebbe essere scaduta.
          </p>
        ) : (
          <>
            <p className="mt-2 text-[16px] text-grey">
              {home.hero_video_path
                ? "Ora in homepage: il video scelto qui sotto."
                : "Ora in homepage: lo showreel predefinito del sito. Scegli un video per sostituirlo."}
            </p>
            <FormAzione action={updateHome} className="mt-6 flex flex-col gap-6">
              <FileUpload
                name="hero_video_path"
                projectId="home"
                defaultPath={home.hero_video_path ?? ""}
                accept="video/mp4,video/webm"
                label="Video della hero"
                hint="A tutto schermo dietro la frase della home, in loop e senza audio. MP4 (H.264) orizzontale 16:9, largo 1920px, meglio sotto i 10 MB: più pesante parte in ritardo, soprattutto da telefono. Riempie lo schermo, quindi a seconda della finestra si taglia un po' ai lati o sopra e sotto. Il primo fotogramma diventa l'immagine che si vede mentre il video arriva. Vuoto, torna lo showreel predefinito."
              />
              <FileUpload
                name="hero_video_mobile_path"
                projectId="home"
                defaultPath={home.hero_video_mobile_path ?? ""}
                accept="video/mp4,video/webm"
                label="Versione per telefono (facoltativa)"
                hint="Lo stesso video più leggero, per gli schermi fino a 767px: largo 1280px, meglio sotto i 5 MB. Può essere anche verticale (9:16), che sul telefono riempie lo schermo senza tagli. Vuota, anche i telefoni ricevono il video qui sopra."
              />
              {/* Pieno come «Salva i dati» dei progetti. */}
              <BottoneInvio className="self-start border border-foreground bg-foreground px-5 py-2 text-[16px] text-background">
                Salva
              </BottoneInvio>
            </FormAzione>
          </>
        )}
      </section>
    </main>
  );
}
