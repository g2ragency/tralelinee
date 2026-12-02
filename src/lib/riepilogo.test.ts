/* node --experimental-strip-types src/lib/riepilogo.test.ts */
import assert from "node:assert/strict";
import { riepilogo, type Altro } from "./riepilogo.ts";

const ok = (tipo: Altro["tipo"]): Altro => ({ tipo, stato: "ok" });

// Niente altri: niente da aggiungere.
assert.equal(riepilogo("blocco", []), "");

// Dal bottone di un blocco.
assert.equal(riepilogo("blocco", [ok("blocco")]), " Salvato anche un altro blocco modificato.");
assert.equal(
  riepilogo("blocco", [ok("blocco"), ok("blocco")]),
  " Salvati anche altri 2 blocchi modificati.",
);
assert.equal(riepilogo("blocco", [ok("dati")]), " Salvati anche i dati del progetto.");
assert.equal(
  riepilogo("blocco", [ok("dati"), ok("blocco")]),
  " Salvati anche i dati del progetto e un altro blocco modificato.",
);

// Dal bottone dei dati: «un blocco», non «un altro».
assert.equal(riepilogo("dati", [ok("blocco")]), " Salvato anche un blocco modificato.");
assert.equal(riepilogo("dati", [ok("blocco"), ok("blocco"), ok("blocco")]), " Salvati anche 3 blocchi modificati.");

// Quelli ancora in attesa non si contano.
assert.equal(riepilogo("dati", [ok("blocco"), { tipo: "blocco", stato: "attesa" }]), " Salvato anche un blocco modificato.");

// Errori e campi vuoti.
assert.equal(
  riepilogo("blocco", [{ tipo: "dati", stato: "errore" }]),
  " I dati del progetto non sono stati salvati per un errore: lo trovi in cima alla pagina.",
);
assert.equal(
  riepilogo("dati", [{ tipo: "blocco", stato: "errore" }]),
  " Un blocco modificato non è stato salvato per un errore: l'ho aperto.",
);
assert.equal(
  riepilogo("blocco", [ok("blocco"), { tipo: "blocco", stato: "vuoto" }, { tipo: "blocco", stato: "vuoto" }]),
  " Salvato anche un altro blocco modificato. Altri 2 blocchi modificati non sono stati salvati perché hanno un campo obbligatorio vuoto: li ho aperti.",
);

console.log("riepilogo: ok");
