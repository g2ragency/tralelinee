"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSuperAdmin } from "@/lib/auth";
import { sanitizeBySchema } from "@/lib/sections/sanitize";
import { contenutoDaForm } from "@/lib/sections/contenuto";
import { nessunaRiga, spiega, type Esito } from "@/lib/esito";
import { BUCKET } from "@/lib/media";

/*
  Azioni del builder. I controlli qui servono all'interfaccia: la barriera
  vera sono le RLS, che rifiuterebbero la scrittura anche se queste azioni
  venissero invocate da un utente normale.

  Ognuna restituisce un `Esito` che `FormAzione` mostra: prima un rifiuto del
  database (indirizzo già usato, sessione scaduta) passava in silenzio e la
  pagina si ricaricava come se avesse salvato.
*/
const NON_AUTORIZZATO: Esito = {
  errore: "Sessione scaduta o permessi insufficienti: ricarica la pagina e rientra.",
};

/* Slug leggibile e stabile a partire dal titolo. */
function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // via gli accenti
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

const testo = (formData: FormData, nome: string) =>
  String(formData.get(nome) ?? "").trim();

/* Pagine da rinfrescare dopo una modifica al contenuto di un progetto. */
async function rinfresca(projectId: string) {
  revalidatePath(`/admin/progetti/${projectId}`);
  revalidatePath("/portfolio");
}

// ===========================================================================
// Progetti
// ===========================================================================

export async function createProject(_: Esito, formData: FormData): Promise<Esito> {
  if (!(await isSuperAdmin())) return NON_AUTORIZZATO;
  const title = testo(formData, "title");
  if (!title) return { errore: "Scrivi il titolo del progetto." };

  const supabase = await createClient();
  const slug = await slugLibero(supabase, slugify(title) || "progetto");

  const { data: creato, error } = await supabase
    .from("projects")
    .insert({ title, slug, position: await inFondo(supabase) })
    .select("id")
    .single();
  if (error) return spiega(error, "Creazione");

  revalidatePath("/admin/progetti");
  redirect(`/admin/progetti/${creato.id}`);
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/* Slug univoco: se esiste già si accoda un suffisso numerico. */
async function slugLibero(supabase: Supabase, base: string) {
  let slug = base;
  for (let i = 2; ; i++) {
    const { data } = await supabase
      .from("projects")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (!data) return slug;
    slug = `${base}-${i}`;
  }
}

/* Posizione dopo l'ultimo progetto dell'elenco. */
async function inFondo(supabase: Supabase) {
  const { data } = await supabase
    .from("projects")
    .select("position")
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.position ?? 0) + 1;
}

/*
  Ricopia un valore (colonna o contenuto jsonb di un blocco) sostituendo la
  cartella dei file del progetto originale con quella della copia. Annota i
  file trovati, per sapere quali copiare.
*/
function cambiaCartella(
  v: unknown,
  da: string,
  a: string,
  usati: Set<string>,
): unknown {
  if (typeof v === "string") {
    if (!v.startsWith(da)) return v;
    usati.add(v.slice(da.length));
    return a + v.slice(da.length);
  }
  if (Array.isArray(v)) return v.map((x) => cambiaCartella(x, da, a, usati));
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [k, cambiaCartella(x, da, a, usati)]),
    );
  return v;
}

/*
  Copia di un progetto: dati, blocchi e file. Nasce come bozza in fondo
  all'elenco e si apre subito, per cambiarle titolo e contenuti.

  I file si COPIANO nella cartella della copia invece di condividerli:
  eliminare un progetto cancella tutta la sua cartella (vedi deleteProject),
  e con i file in comune eliminare l'originale avrebbe svuotato la copia.
  Si copiano solo quelli che il progetto usa davvero, con le loro varianti
  (la metà per lo srcSet, l'anteprima dei video): nella cartella restano anche
  le immagini sostituite nel tempo, che alla copia non servono.
*/
export async function duplicateProject(_: Esito, formData: FormData): Promise<Esito> {
  if (!(await isSuperAdmin())) return NON_AUTORIZZATO;
  const id = testo(formData, "id");

  const supabase = await createClient();
  const { data: originale } = await supabase
    .from("projects")
    .select(
      "title, slug, category, client, year, industry, services, summary, cover_path, hero_path, hover_path",
    )
    .eq("id", id)
    .maybeSingle();
  if (!originale) return nessunaRiga("Duplicazione");

  const { data: sezioni, error: errSezioni } = await supabase
    .from("project_sections")
    .select("kind, position, content, visible")
    .eq("project_id", id)
    .order("position");
  if (errSezioni) return spiega(errSezioni, "Duplicazione");

  const nuovoId = crypto.randomUUID();
  const da = `progetti/${id}/`;
  const a = `progetti/${nuovoId}/`;
  const usati = new Set<string>();
  const percorso = (p: string | null) =>
    cambiaCartella(p, da, a, usati) as string | null;

  const progetto = {
    id: nuovoId,
    title: `${originale.title} (copia)`,
    slug: await slugLibero(supabase, slugify(`${originale.slug}-copia`)),
    category: originale.category,
    client: originale.client,
    year: originale.year,
    industry: originale.industry,
    services: originale.services,
    summary: originale.summary,
    cover_path: percorso(originale.cover_path),
    hero_path: percorso(originale.hero_path),
    hover_path: percorso(originale.hover_path),
    position: await inFondo(supabase),
  };
  const blocchi = (sezioni ?? []).map((s) => ({
    project_id: nuovoId,
    kind: s.kind,
    position: s.position,
    visible: s.visible,
    content: cambiaCartella(s.content, da, a, usati),
  }));

  /*
    Le varianti hanno lo stesso nome del file fino al primo punto:
    «123-foto.w2720h1958.webp» e «123-foto.w1360h979.webp», o
    «123-clip.w1920h1382.mp4» e «123-clip.w1920h1382.poster.webp».
  */
  const radice = (nome: string) => nome.split(".")[0];
  const radiciUsate = new Set([...usati].map(radice));
  const bucket = supabase.storage.from(BUCKET);
  const { data: elenco, error: errElenco } = await bucket.list(`progetti/${id}`, {
    limit: 1000,
  });
  if (errElenco) return { errore: `Duplicazione non riuscita: ${errElenco.message}` };
  const daCopiare = (elenco ?? [])
    .map((f) => f.name)
    .filter((n) => radiciUsate.has(radice(n)));

  // Se qualcosa va storto si toglie quello che è già stato copiato.
  const copiati: string[] = [];
  const annulla = async () => {
    if (copiati.length) await bucket.remove(copiati);
  };

  // A gruppi: uno alla volta un progetto con molte foto richiedeva parecchi
  // secondi, tutti insieme si rischia il limite di richieste dell'archivio.
  for (let i = 0; i < daCopiare.length; i += 6) {
    const gruppo = daCopiare.slice(i, i + 6);
    const esiti = await Promise.all(gruppo.map((n) => bucket.copy(da + n, a + n)));
    esiti.forEach((r, j) => {
      if (!r.error) copiati.push(a + gruppo[j]);
    });
    const errore = esiti.find((r) => r.error)?.error;
    if (errore) {
      await annulla();
      return { errore: `Copia dei file non riuscita: ${errore.message}` };
    }
  }

  const { error: errProgetto } = await supabase.from("projects").insert(progetto);
  if (errProgetto) {
    await annulla();
    return spiega(errProgetto, "Duplicazione");
  }

  if (blocchi.length) {
    const { error: errBlocchi } = await supabase
      .from("project_sections")
      .insert(blocchi);
    if (errBlocchi) {
      await supabase.from("projects").delete().eq("id", nuovoId);
      await annulla();
      return spiega(errBlocchi, "Duplicazione");
    }
  }

  revalidatePath("/admin/progetti");
  redirect(`/admin/progetti/${nuovoId}`);
}

export async function updateProject(_: Esito, formData: FormData): Promise<Esito> {
  if (!(await isSuperAdmin())) return NON_AUTORIZZATO;
  const id = testo(formData, "id");
  const title = testo(formData, "title");
  if (!title) return { errore: "Il titolo non può restare vuoto." };
  const slug = slugify(testo(formData, "slug"));
  if (!slug)
    return { errore: "L'indirizzo deve contenere almeno una lettera o un numero." };

  // Whitelist: il vincolo in banca dati rifiuterebbe comunque un valore
  // inventato, ma così l'errore non arriva nemmeno.
  const category =
    formData.get("category") === "portfolio" ? "portfolio" : "case_study";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .update({
      title,
      slug,
      category,
      cover_path: testo(formData, "cover_path") || null,
      hero_path: testo(formData, "hero_path") || null,
      hover_path: testo(formData, "hover_path") || null,
      client: testo(formData, "client") || null,
      year: testo(formData, "year") || null,
      industry: testo(formData, "industry") || null,
      services: testo(formData, "services") || null,
      summary: testo(formData, "summary") || null,
    })
    .eq("id", id)
    .select("id");
  if (error) return spiega(error);
  if (!data?.length) return nessunaRiga();

  await rinfresca(id);
  revalidatePath("/admin/progetti");
  return { ok: "Dati salvati." };
}

export async function setPublished(_: Esito, formData: FormData): Promise<Esito> {
  if (!(await isSuperAdmin())) return NON_AUTORIZZATO;
  const id = testo(formData, "id");
  const published = formData.get("published") === "true";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .update({ published })
    .eq("id", id)
    .select("id");
  if (error) return spiega(error, published ? "Pubblicazione" : "Ritiro");
  if (!data?.length) return nessunaRiga(published ? "Pubblicazione" : "Ritiro");

  revalidatePath("/admin/progetti");
  await rinfresca(id);
  return { ok: published ? "Pubblicato." : "Ritirato." };
}

/*
  Ordine dei progetti nell'elenco del portfolio: si scambia la posizione con
  il vicino, come per le sezioni.
*/
export async function moveProject(_: Esito, formData: FormData): Promise<Esito> {
  if (!(await isSuperAdmin())) return NON_AUTORIZZATO;
  const id = testo(formData, "id");
  const su = formData.get("direction") === "up";

  const supabase = await createClient();
  const { data: corrente } = await supabase
    .from("projects")
    .select("id, position")
    .eq("id", id)
    .maybeSingle();
  if (!corrente) return nessunaRiga("Spostamento");

  const { data: vicino } = await supabase
    .from("projects")
    .select("id, position")
    [su ? "lt" : "gt"]("position", corrente.position)
    .order("position", { ascending: !su })
    .limit(1)
    .maybeSingle();
  if (!vicino) return undefined;

  const a = await supabase
    .from("projects")
    .update({ position: vicino.position })
    .eq("id", corrente.id);
  const b = await supabase
    .from("projects")
    .update({ position: corrente.position })
    .eq("id", vicino.id);
  if (a.error || b.error) return spiega(a.error ?? b.error, "Spostamento");

  revalidatePath("/admin/progetti");
  revalidatePath("/portfolio");
  return undefined;
}

export async function deleteProject(_: Esito, formData: FormData): Promise<Esito> {
  if (!(await isSuperAdmin())) return NON_AUTORIZZATO;
  const id = testo(formData, "id");

  const supabase = await createClient();
  // Le sezioni cadono per ON DELETE CASCADE.
  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) return spiega(error, "Eliminazione");
  if (!data?.length) return nessunaRiga("Eliminazione");

  /*
    I file del progetto stanno tutti sotto progetti/<id>/: senza questo
    restavano nel bucket per sempre, invisibili e pagati. Se la pulizia non
    riesce il progetto è comunque eliminato, quindi non la si segnala.
  */
  const cartella = `progetti/${id}`;
  const { data: file } = await supabase.storage
    .from("portfolio-media")
    .list(cartella, { limit: 1000 });
  if (file?.length) {
    await supabase.storage
      .from("portfolio-media")
      .remove(file.map((f) => `${cartella}/${f.name}`));
  }

  revalidatePath("/admin/progetti");
  revalidatePath("/portfolio");
  redirect("/admin/progetti");
}

// ===========================================================================
// Sezioni
// ===========================================================================

export async function addSection(_: Esito, formData: FormData): Promise<Esito> {
  if (!(await isSuperAdmin())) return NON_AUTORIZZATO;
  const projectId = testo(formData, "project_id");
  const kind = testo(formData, "kind");
  if (!projectId || !kind) return { errore: "Scegli il tipo di blocco." };

  const supabase = await createClient();
  const { data: ultima } = await supabase
    .from("project_sections")
    .select("position")
    .eq("project_id", projectId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("project_sections").insert({
    project_id: projectId,
    kind,
    position: (ultima?.position ?? 0) + 1,
  });
  if (error) return spiega(error, "Aggiunta");

  await rinfresca(projectId);
  return { ok: "Blocco aggiunto in fondo alla pagina." };
}

export async function updateSection(_: Esito, formData: FormData): Promise<Esito> {
  if (!(await isSuperAdmin())) return NON_AUTORIZZATO;
  const id = testo(formData, "id");
  const projectId = testo(formData, "project_id");
  const kind = testo(formData, "kind");

  const supabase = await createClient();

  /*
    Serve il contenuto già archiviato: i campi con `showIf` non sono a schermo
    quando la condizione non vale, quindi non arrivano nel form, e vanno
    conservati invece che cancellati. Il perché in dettaglio sta in
    `contenutoDaForm`.
  */
  const { data: attuale } = await supabase
    .from("project_sections")
    .select("content")
    .eq("id", id)
    .maybeSingle();
  if (!attuale) return nessunaRiga();

  const content = contenutoDaForm(kind, formData, attuale.content);

  // Unico punto in cui l'HTML entra in archivio: qui va sanificato,
  // compresi i campi rich text annidati nei repeater.
  const pulito = sanitizeBySchema(kind, content);

  const { data, error } = await supabase
    .from("project_sections")
    .update({ content: pulito })
    .eq("id", id)
    .select("id");
  if (error) return spiega(error);
  if (!data?.length) return nessunaRiga();

  await rinfresca(projectId);
  return { ok: "Blocco salvato." };
}

export async function setSectionVisible(_: Esito, formData: FormData): Promise<Esito> {
  if (!(await isSuperAdmin())) return NON_AUTORIZZATO;
  const id = testo(formData, "id");
  const projectId = testo(formData, "project_id");
  const visible = formData.get("visible") === "true";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_sections")
    .update({ visible })
    .eq("id", id)
    .select("id");
  if (error) return spiega(error);
  if (!data?.length) return nessunaRiga();

  await rinfresca(projectId);
  return undefined;
}

export async function moveSection(_: Esito, formData: FormData): Promise<Esito> {
  if (!(await isSuperAdmin())) return NON_AUTORIZZATO;
  const id = testo(formData, "id");
  const projectId = testo(formData, "project_id");
  const su = formData.get("direction") === "up";

  const supabase = await createClient();
  const { data: corrente } = await supabase
    .from("project_sections")
    .select("id, position")
    .eq("id", id)
    .maybeSingle();
  if (!corrente) return nessunaRiga("Spostamento");

  // La vicina nella direzione richiesta: si scambiano le posizioni.
  const { data: vicina } = await supabase
    .from("project_sections")
    .select("id, position")
    .eq("project_id", projectId)
    [su ? "lt" : "gt"]("position", corrente.position)
    .order("position", { ascending: !su })
    .limit(1)
    .maybeSingle();
  if (!vicina) return undefined;

  const a = await supabase
    .from("project_sections")
    .update({ position: vicina.position })
    .eq("id", corrente.id);
  const b = await supabase
    .from("project_sections")
    .update({ position: corrente.position })
    .eq("id", vicina.id);
  if (a.error || b.error) return spiega(a.error ?? b.error, "Spostamento");

  await rinfresca(projectId);
  return undefined;
}

export async function deleteSection(_: Esito, formData: FormData): Promise<Esito> {
  if (!(await isSuperAdmin())) return NON_AUTORIZZATO;
  const id = testo(formData, "id");
  const projectId = testo(formData, "project_id");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_sections")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) return spiega(error, "Eliminazione");
  if (!data?.length) return nessunaRiga("Eliminazione");

  await rinfresca(projectId);
  return undefined;
}
