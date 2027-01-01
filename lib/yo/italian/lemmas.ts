import type { LemmaRegister } from "../lexicalAudit";

// The pilot has no approved Italian frequency edition or reviewed lemma bank yet.
// Keep absent classifications observable; adding a surface form is not a frequency lookup.
export const italianLemmas: LemmaRegister = { reference: null, reviewed: false, entries: [] };
