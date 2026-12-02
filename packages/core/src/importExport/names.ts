// How item and place names are compared when a stock list is loaded (B133, B136, B137).
// One rule for every check, in the program and in the store, so the preview and the loading never disagree.
//
// - Capitals, accents, spaces and punctuation don't count (“Kétamine” = “Ketamine”, “Kit 9” = “Kit 9.”).
// - A decimal point between two digits always counts: “2.5 mg” ≠ “25 mg”, “1.0 mg/ml” ≠ “10 mg/ml”; “1.0” = “1” and “2.50” = “2.5”.
// - “×” is an x (“10×10 cm” ≠ “1010 cm”), and µ is never dropped (“100µg” ≠ “100g”).
// - Controlled drugs (B133) are compared more loosely for spaces (“10mg/ml” = “10 mg/ml”) and with the units unified
//   (µg = μg = ug = mcg = microgram(s); mg = milligram(s); ml = mL = millilitre(s)). A name that is only NEAR a controlled
//   drug's name (another strength, a salt word like “citrate”, “10mg/1ml”) never joins it: it waits for the Head Doctor
//   with a note to check.

/** Accents off, ×/µ/μ made plain, “1.0” → “1”, lower case. Shared start of every key. */
function base(s: string): string {
  return String(s ?? "")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")         // é → e
    .replace(/[µμ]/g, "u").replace(/×/g, "x")
    .toLowerCase()
    .replace(/(\d+)([.,])(\d+)/g, (_, a: string, sep: string, b: string) => {
      const f = sep === "." ? b.replace(/0+$/, "") : b;          // “1.0” = “1”, “2.50” = “2.5”; a comma stays a comma
      return f ? `${a}${sep === "." ? "." : ","}${f}` : a;
    });
}
/** B137: an ordinary item's or a place's name for comparing (same item = same key).
 *  B215 (hostile round 4): a unit written after a number is joined to it and unified (“10 mg/ml” = “10mg/ml” = “10 MG / ML”,
 *  “500 milligrams” = “500mg”), so the Store sheet and a bag sheet that write one drug with different spacing make ONE item.
 *  Strengths never merge: the decimal point still counts (“1.0 mg” ≠ “10 mg”, “2.5” ≠ “25”), and “10mg/1ml” stays another
 *  name (near, never the same). */
export function nameKey(s: string): string {
  return units(base(s).replace(/(?<!\d)[.,]|[.,](?!\d)/g, " ").replace(/[^a-z0-9., ]/g, " ").replace(/\s+/g, " ").trim());
}

const UNIT: [RegExp, string][] = [
  [/(\d)\s*(?:mcg|ug|micro\s*grams?|microgm?s?)\b/g, "$1mcg"],
  [/(\d)\s*(?:mg|milli\s*grams?|mgs)\b/g, "$1mg"],
  [/(\d)\s*(?:ml|mls|milli\s*lit(?:re|er)s?)\b/g, "$1ml"],
  [/(\d)\s*(?:g|gm|gms|grams?)\b/g, "$1g"],
  [/(\d)\s*(?:iu|units?|u)\b/g, "$1iu"],
];
function units(s: string): string { let t = s; for (const [re, to] of UNIT) t = t.replace(re, to); return t; }

/** B133: a controlled drug's name for an exact match: spaces and punctuation off, units unified, decimal points kept. */
export function controlledKey(s: string): string {
  return units(nameKey(s)).replace(/(\d) (?=\d)/g, "$1_").replace(/[^a-z0-9.,_]/g, "");   // “1 10mg” never becomes “110mg”
}

// salt and form words that don't change which drug it is, but may change the amount of drug: near, never the same
const SALT = new Set(["citrate", "sulfate", "sulphate", "hydrochloride", "hcl", "tartrate", "bitartrate", "maleate", "phosphate", "acetate", "sodium", "base", "anhydrous", "mesylate", "besylate", "bromide", "chloride"]);
const UNIT_WORD = new Set(["mcg", "mg", "ml", "g", "iu", "l", "in", "per", "x"]);
/** B133: the drug's words only (no numbers, units or salt words), for “near a controlled drug”. */
export function nearKey(s: string): string {
  return units(nameKey(s)).replace(/\d+(?:[.,]\d+)?/g, " ").split(/[^a-z]+/).filter(w => w && !SALT.has(w) && !UNIT_WORD.has(w)).join(" ");
}

/** B215: the key that says two names are the SAME drug: the controlled key of the name with lookalike letters read as Latin
 *  (B161). Equal nameKeys always give equal sameDrugKeys. Used to keep an ordinary item that has a controlled drug's name out
 *  of ordinary stock changes until the Head Doctor decides (also when the drug was marked controlled after the item was loaded). */
export function sameDrugKey(s: string): string { return controlledKey(foldLookalikes(String(s ?? ""))); }
export interface DrugItem { id: string; name?: unknown; controlled?: unknown; state?: unknown; notSameDrug?: unknown }
/** B215: the controlled drug (active or archived) whose name is the same drug as this ordinary item's, or null. An item the
 *  Head Doctor answered “not the same drug” for lists that drug's id in `notSameDrug` (an array of item ids) and is free of it. */
export function sameDrugOf<T extends DrugItem>(item: DrugItem, items: T[]): T | null {
  if (!item || item.controlled === true) return null;
  const k = sameDrugKey(String(item.name ?? "")); if (!k) return null;
  const not = new Set(Array.isArray(item.notSameDrug) ? item.notSameDrug.map(String) : []);
  return items.find(i => i.id !== item.id && i.controlled === true && !not.has(i.id) && sameDrugKey(String(i.name ?? "")) === k) ?? null;
}

/** B261 (hostile round 5): ONE rule for “may be the same drug as a controlled one”, used by the Controlled drugs page (the
 *  Head Doctor's list, registerStore.sameDrug / sameDrugOpen) and by the stock freeze (inventoryStore), so what the page says is
 *  frozen is exactly what is frozen. An ordinary active item is listed for an active controlled drug when its name is the SAME
 *  drug (sameDrugKey: spacing, units, lookalike letters folded: how “same”) or NEAR it (the same drug words with another
 *  strength, salt or form, lookalike letters folded: how “near”), unless the Head Doctor answered “not the same drug” for that
 *  drug or for a controlled drug written the same way as it (its `notSameDrug` lists one of them). */
export type DrugHow = "same" | "near";
function nearDrugKey(s: string): string { return nearKey(foldLookalikes(String(s ?? ""))); }
function alikeTest<T extends DrugItem>(drug: DrugItem, items: T[]): (o: DrugItem) => DrugHow | null {
  const k = sameDrugKey(String(drug.name ?? "")), nk = nearDrugKey(String(drug.name ?? ""));
  const twins = new Set([drug.id, ...items.filter(i => i.controlled === true && k && sameDrugKey(String(i.name ?? "")) === k).map(i => i.id)]);
  return (o: DrugItem) => {
    if (!o || o.id === drug.id || o.state !== "Active" || o.controlled === true) return null;
    if (Array.isArray(o.notSameDrug) && o.notSameDrug.map(String).some(id => twins.has(id))) return null;
    const name = String(o.name ?? "");
    if (k && sameDrugKey(name) === k) return "same";
    if (nk && nearDrugKey(name) === nk) return "near";
    return null;
  };
}
/** B261: the ordinary items that may be the same drug as this one (same first, then by name). */
export function sameOrNearItemsOf<T extends DrugItem>(drug: DrugItem, items: T[]): { item: T; how: DrugHow }[] {
  if (!drug) return [];
  const test = alikeTest(drug, items), out: { item: T; how: DrugHow }[] = [];
  for (const o of items) { const how = test(o); if (how) out.push({ item: o, how }); }
  return out.sort((a, b) => (a.how === b.how ? 0 : a.how === "same" ? -1 : 1) || String(a.item.name).localeCompare(String(b.item.name)));
}
/** B261: the active controlled drugs, by name (the order the Controlled drugs page lists them in). */
export function activeDrugs<T extends DrugItem>(items: T[]): T[] {
  return items.filter(i => i.controlled === true && i.state === "Active").sort((a, b) => String(a.name).localeCompare(String(b.name)));
}
/** B261: the controlled drug this ordinary item waits for (the first by name, as the page lists it), and how, or null. While
 *  it waits, its stock can't change until the Head Doctor decides. */
export function sameOrNearDrugOf<T extends DrugItem>(item: DrugItem, items: T[]): { drug: T; how: DrugHow } | null {
  if (!item || item.controlled === true || item.state !== "Active") return null;
  for (const d of activeDrugs(items)) { const how = alikeTest(d, items)(item); if (how) return { drug: d, how }; }
  return null;
}
/** B261: every ordinary item waiting for the Head Doctor, each once, under the first drug (by name) it looks like. */
export function sameOrNearOpen<T extends DrugItem>(items: T[]): { drug: T; item: T; how: DrugHow }[] {
  const seen = new Set<string>();
  return activeDrugs(items).flatMap(d => sameOrNearItemsOf(d, items).map(a => ({ drug: d, ...a }))).filter(x => !seen.has(x.item.id) && !!seen.add(x.item.id));
}

/** The pre-B107 name, kept for old tests and callers: now the controlled key. */
export const looseName = controlledKey;

// B161 (hostile round 3): names from files and typed names are cleaned, and lookalike letters from other alphabets are caught.
// - Invisible characters (zero-width spaces and joiners, left-to-right / right-to-left marks and overrides, soft hyphen,
//   control characters) are taken out: they make two names look the same, or a name show differently from what it is.
// - A name that mixes alphabets (“Мorphine” with a Cyrillic М, “Morphіne” with a Cyrillic і) or uses a Latin letter that
//   only looks like an ordinary one (dotless ı) is never treated as an ordinary name without a person looking at it.

/** Invisible format and control characters out (a tab or line break becomes a space). */
export function cleanItemName(s: string): string {
  return String(s ?? "").replace(/[\p{Cf}\p{Cc}\u2028\u2029]/gu, c => /[\t\n\r\v\f\u2028\u2029]/.test(c) ? " " : "");
}
/** True when the name had invisible characters in it. */
export const hasInvisible = (s: string) => cleanItemName(s) !== String(s ?? "").replace(/[\t\n\r\v\f\u2028\u2029]/g, " ");

// Latin letters that look like another ordinary Latin letter (dotless i, long s, Latin alpha, script g, …)
const LATIN_LOOKALIKE: Record<string, string> = { "ı": "i", "ȷ": "j", "ſ": "s", "ɑ": "a", "ɡ": "g", "ɩ": "i", "ʟ": "L", "ɪ": "I", "ʀ": "R", "ᴍ": "M", "ɴ": "N", "ᴏ": "o", "ᴄ": "c", "ʙ": "B", "ᴇ": "E", "ᴋ": "K", "ᴛ": "T", "ᴜ": "u", "ᴠ": "v", "ᴡ": "w", "ᴢ": "z", "ꜱ": "s" };
// letters of other alphabets that look like Latin ones (Cyrillic, Greek, Armenian), the usual confusables
const OTHER_LOOKALIKE: Record<string, string> = {
  "А": "A", "а": "a", "В": "B", "Е": "E", "е": "e", "Ё": "E", "ё": "e", "К": "K", "к": "k", "М": "M", "м": "m", "Н": "H", "О": "O", "о": "o",
  "Р": "P", "р": "p", "С": "C", "с": "c", "Т": "T", "Х": "X", "х": "x", "У": "Y", "у": "y", "Ѕ": "S", "ѕ": "s", "І": "I", "і": "i", "Ї": "I", "ї": "i",
  "Ј": "J", "ј": "j", "Ԛ": "Q", "ԛ": "q", "Ԝ": "W", "ԝ": "w", "һ": "h", "Һ": "H", "ӏ": "l", "Ӏ": "I", "ԁ": "d", "Ԁ": "D", "п": "n", "г": "r", "ь": "b", "Ь": "b", "т": "t", "ѵ": "v", "Ѵ": "V", "Ү": "Y", "ү": "y", "Ғ": "F",
  "Α": "A", "Β": "B", "Ε": "E", "Ζ": "Z", "Η": "H", "Ι": "I", "Κ": "K", "Μ": "M", "Ν": "N", "Ο": "O", "Ρ": "P", "Τ": "T", "Υ": "Y", "Χ": "X",
  "α": "a", "ε": "e", "ι": "i", "κ": "k", "ν": "v", "ο": "o", "ρ": "p", "τ": "t", "υ": "u", "χ": "x", "ϲ": "c", "ϳ": "j", "Ϲ": "C", "Ϻ": "M",
  "օ": "o", "ս": "u", "հ": "h", "ո": "n", "ց": "g", "Տ": "S", "Օ": "O", "Լ": "L",
};
/** Micro and ohm signs are units here, never another alphabet (µg, μg). */
const prep = (s: string) => cleanItemName(s).replace(/[µμ]/g, "u").replace(/Ω/g, "O").normalize("NFKC");

/** The name with every lookalike letter turned into the Latin letter it looks like (“Мorphine” → “Morphine”). */
export function foldLookalikes(s: string): string {
  let out = "";
  for (const ch of prep(s)) out += LATIN_LOOKALIKE[ch] ?? OTHER_LOOKALIKE[ch] ?? ch;
  return out;
}

/** True when a name mixes alphabets (Latin with Cyrillic, Greek, …) or uses a Latin letter that only looks like an ordinary one. */
export function mixedScript(s: string): boolean {
  const t = prep(s);
  const scripts = new Set<string>();
  for (const ch of t) {
    if (LATIN_LOOKALIKE[ch]) return true;
    if (!/\p{L}/u.test(ch)) continue;
    if (/\p{Script=Latin}/u.test(ch)) scripts.add("Latin");
    else if (/\p{Script=Cyrillic}/u.test(ch)) scripts.add("Cyrillic");
    else if (/\p{Script=Greek}/u.test(ch)) scripts.add("Greek");
    else if (/\p{Script=Armenian}/u.test(ch)) scripts.add("Armenian");
    else scripts.add("other");
    if (scripts.size > 1) return true;
  }
  return false;
}

/** B343/B344 (hostile round 8): the Head Doctor's answers for an ordinary item that may be the same drug as a controlled one,
 *  with the exact words the screens show, so what they say is what the store does.
 *  - "controlled": the same drug (the same strength, written another way or with a salt word). The item becomes a controlled
 *    drug itself, WITH ITS OWN REGISTER (its own card on the Controlled drugs page, opened at what its shelves hold). It is NOT
 *    added to the other drug's register or balance.
 *  - "strength": the same drug in another strength or form. A controlled drug too, with its own register (witness and PIN, as
 *    "controlled"); never ordinary stock.
 *  - "different": really a different drug: ordinary stock, free to move. */
export type SameDrugAnswer = "controlled" | "strength" | "different";
export const SAME_DRUG_ANSWERS: { value: SameDrugAnswer; label: string; witness: boolean }[] = [
  { value: "controlled", label: "The same drug: a controlled drug too, its own register", witness: true },
  { value: "strength", label: "A controlled drug too, another strength: its own register", witness: true },
  { value: "different", label: "A different drug (ordinary stock)", witness: false },
];
/** B343/B344: the line the screens show after an answer (the toast), and the note on the item's card. */
export function sameDrugDone(answer: SameDrugAnswer, itemName: string, drugName: string): string {
  if (answer === "controlled") return `${itemName}: a controlled drug now, with its own register (the same drug as ${drugName}; ${drugName}'s balance doesn't include it).`;
  if (answer === "strength") return `${itemName}: a controlled drug now, another strength of ${drugName}, with its own register.`;
  return `${itemName}: a different drug, ordinary stock.`;
}
export function sameDrugNote(answer: "controlled" | "strength", drugName: string): string {
  return answer === "strength" ? `Another strength of ${drugName}: its own register (a doctor's answer)` : `The same drug as ${drugName}, kept in its own register (a doctor's answer)`;
}

/** B354 (30 Nov 2026): the id of a controlled drug made from a waiting import row: worked out from its same-drug key, so two
 *  computers that confirm rows of the same new drug while apart make ONE drug (one register), never two. */
export function cdItemId(key: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `cdk-${key.slice(0, 60)}-${h.toString(16).padStart(8, "0")}`;
}
/** B355 (30 Nov 2026): the Head Doctor's answers for a waiting import row whose name is only CLOSE to a controlled drug: the
 *  same three as the same-drug panel (SAME_DRUG_ANSWERS), worded for a row that has no item yet. “The same drug” puts the row's
 *  stock into that drug's own register (one drug, one register); “another strength” makes it a controlled drug with its own
 *  register; “a different drug” loads it as ordinary stock (not a controlled drug). */
export function waitAnswers(drugName: string): { value: SameDrugAnswer; label: string; witness: boolean }[] {
  return SAME_DRUG_ANSWERS.map(a => a.value === "controlled" ? { ...a, label: `The same drug: into the register of ${drugName}` }
    : a.value === "different" ? { ...a, label: "A different drug: not a controlled drug (ordinary stock)" } : a);
}
/** B355: the line the screen shows after one of those answers. */
export function waitAnswerDone(answer: SameDrugAnswer, itemName: string, drugName: string): string {
  if (answer === "controlled") return `${itemName}: in the register of ${drugName} now (the same drug).`;
  if (answer === "strength") return `${itemName}: a controlled drug now, another strength of ${drugName}, with its own register.`;
  return `${itemName} loaded as ordinary stock (a different drug).`;
}
