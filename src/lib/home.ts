/*
  Parti della home spente per il momento.

  Metodo è stata nascosta tutta su richiesta di Veronika (03/12/2026) e poi
  rimessa lo stesso giorno, ma solo col testo iniziale: le quattro schede
  restano spente. I componenti restano com'erano; per riaccendere una parte
  basta tornare a `true` qui. Con Metodo spenta sparisce anche la sua voce dal
  menu, che altrimenti porterebbe a un'ancora che non c'è.
*/
export const METODO_VISIBILE = true;
export const METODO_SCHEDE_VISIBILI = false;

/*
  Portfolio in home: solo i progetti «Portfolio», non i case study, e
  davanti a tutti questo — il Festival della Divina Sapienza in versione
  Portfolio, non il case study della 1a edizione (Veronika, 03/12/2026).
  Gli altri seguono l'ordine della pagina Portfolio. Se il progetto non
  c'è più (o cambia indirizzo), si parte semplicemente dal primo.
*/
export const PRIMO_IN_HOME = "festival-della-divina-sapienza";

/*
  Video della hero (Veronika, 04/12/2026): si sceglie dall'area riservata,
  Admin → Homepage, e sta nella tabella `home_settings` (migrazione 0009).
  Finché lì non c'è niente — o la tabella non c'è ancora, o l'archivio non
  risponde — si vede questo, lo showreel che sta nel sito: compresso da 74 MB
  a 7,4 MB (1920px) e 4 MB (1280px, per i telefoni), senza audio.

  Qui e non altrove: questo file non importa niente, quindi lo possono
  leggere anche i componenti del browser (l'header, la libreria dell'admin).
*/
export const SOLO_TELEFONO = "(max-width: 767px)";

export const VIDEO_HERO_PREDEFINITO = {
  /* Cambia quando cambia il video: la hero si rimonta e lo ricarica. */
  chiave: "predefinito",
  sorgenti: [
    { src: "/video/showreel-home-3.w1280.mp4", media: SOLO_TELEFONO },
    { src: "/video/showreel-home-3.w1920.mp4" },
  ] as { src: string; media?: string }[],
  poster: "/video/showreel-home-3.poster.avif" as string | undefined,
};

/*
  La tabella non c'è: la migrazione 0009 non è stata ancora eseguita.
  PGRST205 è la risposta delle API di Supabase per una tabella che non
  conoscono; 42P01 quella di Postgres, nelle versioni precedenti.
*/
export const tabellaMancante = (errore: { code?: string } | null) =>
  errore?.code === "PGRST205" || errore?.code === "42P01";
