/*
  Homepage — struttura delle sezioni dal Figma definitivo (frame 1230:2206).

  Ogni schermata occupa l'altezza della finestra. Metodo e Capabilities si
  dividono al loro interno in più schermate (intro e voci), quindi la
  suddivisione non è tutta visibile da qui.
*/
import { ChiSiamo } from "@/components/sections/ChiSiamo";
import { Metodo } from "@/components/sections/Metodo";
import { Clienti } from "@/components/sections/Clienti";
import { Capabilities } from "@/components/sections/Capabilities";
import { Contatti } from "@/components/sections/Contatti";
import { RivelaRighe } from "@/components/RivelaRighe";
import { VideoInVista } from "@/components/sections/VideoInVista";
import {
  METODO_VISIBILE,
  PRIMO_IN_HOME,
  SOLO_TELEFONO,
  VIDEO_HERO_PREDEFINITO,
} from "@/lib/home";
import { createClient } from "@/lib/supabase/server";
import { immaginiFirmate } from "@/lib/media";
import {
  PortfolioHome,
  type ProgettoHome,
} from "@/components/sections/PortfolioHome";

/*
  Quattro progetti del portfolio: solo i pubblicati e solo quelli
  «Portfolio», non i case study; davanti quello scelto in lib/home.ts, poi
  gli altri nell'ordine della pagina /portfolio. La copertina è l'anteprima
  del progetto; senza, si prende la foto o il video d'apertura.

  Per questo la home non è più statica: le immagini stanno in un archivio
  privato e i loro indirizzi firmati scadono, quindi vanno fatti a ogni
  apertura come nelle pagine del portfolio. Se l'archivio non risponde la
  sezione non c'è, e il resto della home si apre lo stesso.
*/
async function ProgettiInHome() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select("id, slug, title, cover_path, hero_path")
    .eq("published", true)
    .eq("category", "portfolio")
    .order("position");
  const tutte =
    (data as
      | {
          id: string;
          slug: string;
          title: string;
          cover_path: string | null;
          hero_path: string | null;
        }[]
      | null) ?? [];
  const primo = tutte.find((p) => p.slug === PRIMO_IN_HOME);
  const righe = (
    primo ? [primo, ...tutte.filter((p) => p !== primo)] : tutte
  ).slice(0, 4);
  if (!righe.length) return null;
  const media = await immaginiFirmate(
    righe.map((p) => p.cover_path ?? p.hero_path),
  );
  const progetti: ProgettoHome[] = righe.map((p, i) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    src: media[i]?.src ?? null,
    srcSet: media[i]?.srcSet ?? null,
    video: media[i]?.video ?? false,
    poster: media[i]?.poster ?? null,
  }));
  return <PortfolioHome progetti={progetti} />;
}

/*
  Video della hero (Veronika, 04/12/2026): quello scelto nell'area
  riservata, Admin → Homepage. Senza, o se la tabella non c'è ancora
  (migrazione 0009) o l'archivio non risponde, lo showreel che sta nel sito
  (lib/home.ts): la hero non resta mai vuota.

  Il video sta nell'archivio privato come quelli dei progetti, quindi
  l'indirizzo si firma qui a ogni apertura (e si riusa per un'ora, vedi
  lib/media.ts). Il primo fotogramma, che l'admin crea caricando il video,
  si vede mentre arriva. Con la versione per telefono, quella va agli
  schermi fino a 767px; il fotogramma resta quello del video per computer.
*/
async function videoHero() {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("home_settings")
      .select("hero_video_path, hero_video_mobile_path")
      .eq("id", true)
      .maybeSingle();
    const computer = data?.hero_video_path;
    if (computer) {
      const telefono = data.hero_video_mobile_path;
      const [c, t] = await immaginiFirmate([computer, telefono]);
      if (c) {
        return {
          chiave: `${computer}|${telefono ?? ""}`,
          sorgenti: [
            ...(t ? [{ src: t.src, media: SOLO_TELEFONO }] : []),
            { src: c.src },
          ],
          poster: c.poster ?? t?.poster,
        };
      }
    }
  } catch {
    // Archivio irraggiungibile: si resta sullo showreel del sito.
  }
  return VIDEO_HERO_PREDEFINITO;
}

async function VideoHero() {
  const video = await videoHero();
  return (
    /* Gira solo mentre si vede; «auto» perché è la prima cosa della
       pagina e deve partire subito. La chiave è il video e non l'indirizzo
       firmato: cambia solo quando si sceglie un altro video. */
    <VideoInVista
      key={video.chiave}
      sorgenti={video.sorgenti}
      poster={video.poster}
      preload="auto"
      className="absolute inset-0 -z-10 h-full w-full object-cover"
    />
  );
}

export default function Home() {
  return (
    <main>
      {/* Hero — showreel a tutto schermo e la frase in basso */}
      {/* Testo in basso a ogni misura */}
      <section className="relative isolate flex min-h-svh items-end overflow-hidden px-[10px] pb-10 xl:px-10">
        {/* Showreel di sfondo, a tutto schermo dietro il testo. */}
        <VideoHero />
        {/*
          Frase (Veronika, 26/11): più piccola e, da computer, su due righe.
          La prima metà misura 20,9 volte il corpo: 56px stanno anche nei
          1200px utili dello schermo più stretto (1280). Le due metà vanno a
          capo da sole come blocchi da xl in su; sul telefono due righe non ci
          stanno a un corpo leggibile, lì scende da 46 a 36px e va a capo da sé.

          Niente velo scuro (Gabriele, 26/11: «prova senza sfumatura e con
          fusione difference»). La frase si fonde col video in «difference»:
          dove sotto è chiaro diventa scura, dove è scuro resta chiara, così
          resta in contrasto col video senza scurirlo (sui grigi medi meno). La fusione resta
          dentro la hero perché la sezione è `isolate`. Colori fissi, quelli del
          tema scuro, anche col tema chiaro: in difference il testo scuro del
          tema chiaro si confonderebbe col video.
        */}
        <div className="relative w-full">
          {/* Figma: lh 100%, ls -4%. Tutta bianca #DFDFDF (Veronika,
              03/12/2026): prima solo «progresso» e «meccanismo protettivo»,
              il resto grigio #696969. Le righe salgono da dietro una maschera
              all'apertura della pagina. */}
          <RivelaRighe className="text-[36px] leading-none tracking-[-0.04em] text-[#DFDFDF] mix-blend-difference xl:text-[56px]">
            <span className="xl:block">
              Il concetto di progresso è un meccanismo protettivo
            </span>{" "}
            <span className="xl:block">che ci difende dai terrori del futuro</span>
          </RivelaRighe>
        </div>
      </section>

      {/* Chi Siamo — scroll orizzontale pinnato (A3) */}
      <ChiSiamo />

      {/* Portfolio — i primi quattro progetti, sezione bloccata che scorre
          in verticale (Veronika, 03/12/2026) */}
      <ProgettiInHome />

      {/* Clienti: fila di loghi che scorre (A8). Prima di Metodo, non più
          dopo (Veronika, 03/12/2026). */}
      <Clienti />

      {/* Metodo — intro e le quattro voci (A6); le voci sono spente per il
          momento: vedi lib/home.ts. */}
      {METODO_VISIBILE && <Metodo />}

      {/* Capabilities — digit sticky 01→05 (A4/A5) */}
      <Capabilities />

      {/* Contatti */}
      <Contatti />
    </main>
  );
}
