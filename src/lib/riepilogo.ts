/*
  Il messaggio sotto il bottone di salvataggio dell'admin, quando insieme al
  form cliccato partono gli altri con modifiche in sospeso (vedi FormAzione):
  dati del progetto e blocchi. Dice cosa si è salvato e cosa no, man mano
  che le risposte arrivano.

  Senza import interni, per restare collaudabile con
  `node --experimental-strip-types`.
*/

export type Tipo = "dati" | "blocco";
export type Altro = { tipo: Tipo; stato: "attesa" | "ok" | "errore" | "vuoto" };

const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function riepilogo(proprio: Tipo, altri: Altro[]): string {
  const conta = (tipo: Tipo, stato: Altro["stato"]) =>
    altri.filter((a) => a.tipo === tipo && a.stato === stato).length;
  /* «un altro blocco» solo se anche quello cliccato è un blocco. */
  const altro = proprio === "blocco";
  const blocchi = (n: number) =>
    n === 1
      ? `${altro ? "un altro" : "un"} blocco modificato`
      : `${altro ? "altri " : ""}${n} blocchi modificati`;
  const salvati = (n: number) => (n === 1 ? "è stato salvato" : "sono stati salvati");
  const aperti = (n: number) => (n === 1 ? "l'ho aperto" : "li ho aperti");
  const frasi: string[] = [];

  const datiOk = conta("dati", "ok") > 0;
  const bloccoOk = conta("blocco", "ok");
  if (datiOk || bloccoOk) {
    const parti = [datiOk && "i dati del progetto", bloccoOk && blocchi(bloccoOk)];
    frasi.push(
      `${!datiOk && bloccoOk === 1 ? "Salvato" : "Salvati"} anche ${parti
        .filter(Boolean)
        .join(" e ")}.`,
    );
  }
  if (conta("dati", "errore"))
    frasi.push("I dati del progetto non sono stati salvati per un errore: lo trovi in cima alla pagina.");
  if (conta("dati", "vuoto"))
    frasi.push("I dati del progetto non sono stati salvati perché manca un campo obbligatorio.");

  const bloccoErrore = conta("blocco", "errore");
  if (bloccoErrore)
    frasi.push(
      `${maiuscola(blocchi(bloccoErrore))} non ${salvati(bloccoErrore)} per un errore: ${aperti(bloccoErrore)}.`,
    );
  const bloccoVuoto = conta("blocco", "vuoto");
  if (bloccoVuoto)
    frasi.push(
      `${maiuscola(blocchi(bloccoVuoto))} non ${salvati(bloccoVuoto)} perché ${
        bloccoVuoto === 1 ? "ha" : "hanno"
      } un campo obbligatorio vuoto: ${aperti(bloccoVuoto)}.`,
    );

  return frasi.map((f) => ` ${f}`).join("");
}
