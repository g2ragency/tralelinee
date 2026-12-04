"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSuperAdmin } from "@/lib/auth";
import { eVideo } from "@/lib/media";
import { tabellaMancante } from "@/lib/home";
import { nessunaRiga, spiega, type Esito } from "@/lib/esito";

/*
  Salvataggio della homepage dall'area riservata (Veronika, 04/12/2026): per
  ora il video della hero. Come per i progetti, la barriera vera sono le RLS
  (migrazione 0009): scrive solo il super admin.
*/
export async function updateHome(_: Esito, formData: FormData): Promise<Esito> {
  if (!(await isSuperAdmin()))
    return {
      errore: "Sessione scaduta o permessi insufficienti: ricarica la pagina e rientra.",
    };

  const percorso = (nome: string) =>
    String(formData.get(nome) ?? "").trim() || null;
  const computer = percorso("hero_video_path");
  const telefono = percorso("hero_video_mobile_path");

  // Il campo accetta solo video, ma dalla libreria o a mano può arrivare
  // altro: un'immagine al posto del video lascerebbe la hero vuota.
  if ([computer, telefono].some((p) => p && !eVideo(p)))
    return { errore: "Scegli un video MP4 o WebM." };
  if (telefono && !computer)
    return {
      errore:
        "Scegli anche il video per computer: la versione per telefono da sola non basta. Per tornare allo showreel predefinito togli anche quella.",
    };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("home_settings")
    .update({ hero_video_path: computer, hero_video_mobile_path: telefono })
    .eq("id", true)
    .select("id");
  if (tabellaMancante(error))
    return {
      errore:
        "Manca la tabella della homepage: esegui supabase/migrations/0009_home.sql nel SQL Editor di Supabase, poi salva di nuovo.",
    };
  if (error) return spiega(error);
  if (!data?.length) return nessunaRiga();

  revalidatePath("/");
  revalidatePath("/admin/home");
  return {
    ok: computer
      ? "Salvato: la homepage mostra il nuovo video."
      : "Salvato: la homepage è tornata allo showreel predefinito.",
  };
}
