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
