// F13.6 — the medics' Excel stock lists, checked before anything is loaded (B6).
// Each sheet is one place (the Store sheet, or a bag). Columns are found by their header, whatever each sheet calls them.
// Problems are listed per row; a blocking one has to be fixed in the spreadsheet itself, so the medics' file stays the truth.

import type { Sheet } from "./xlsx";
import { excelDate } from "./xlsx";
import { isCalendarDate } from "../reachCore/dates";
import { nameKey, cleanItemName, hasInvisible, mixedScript, foldLookalikes } from "./names";

export type Col = "item" | "unit" | "lot" | "expiry" | "required" | "section";
export interface Columns { item: number; unit?: number; lot?: number; expiry?: number; required?: number; section?: number; counts: { index: number; label: string }[] }
export interface Flag { text: string; blocking: boolean; check?: boolean }
/** `skip`: the trial leaves the row out (its count can't be read). `check`: what the trial read differently from the sheet. */
export interface CheckedRow { sheet: string; row: number; item: string; tidied: string; unit: string; lot: string; expiry: string; required: number | null; counts: (number | null)[]; flags: Flag[]; skip?: boolean; check?: string[]; /** B102: amounts of the same item's other rows, added */ add?: number; /** B140: the newest count column among the rows added */ addAt?: number; /** B140: the row this one was added to (so it isn't “left out”) */ joined?: number }
/** B76 (A7, Q33 = A): the real-data trial on this Mac only. Rows that must be fixed are read where it is safe, each guess
 *  marked “to check”; the nurses' program keeps the strict rule (nothing loads while a row must be fixed). */
export interface CheckOptions { trial?: boolean }
export interface CheckedSheet { name: string; header: number; columns: Columns | null; rows: CheckedRow[]; note?: string }
/** B342: `nothing` is set when no row in the file can be loaded at all, with the plain reason (no Load is offered then). */
export interface Checked { sheets: CheckedSheet[]; rows: number; blocking: number; notes: number; nothing?: string }
/** B342: the plain words when no sheet has a column for the item names. */
export const NOTHING_NO_ITEM_COLUMN = "Nothing in this file can be loaded: no sheet has a column for the item names";
/** B342: the plain words when sheets have an item column but no row names an item. */
export const NOTHING_NO_ROWS = "Nothing in this file can be loaded: no row has an item name";

const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const HEAD: Record<Col, RegExp> = {
  // B341: “Consumables” spelled right (and the real files' “Consuables”), “Consumable(s)”, “Medication(s)”, “Medicine(s)”, “Drug(s)”, “Item name”
  item: /^(medication.*consumables|.*consu?m?ables?.*|list items|items?( list)?|item list|list|consuable & medication list|list of consuables|items?( names?|\(s\))|(medications?|medicines?|drugs?)(\(s\))?( names?| list)?)$/,
  unit: /^unit(e)?s?$/,
  lot: /^(batch( number)?|lot( number)?)$/,
  expiry: /^(exp(iry)?( date)?)$/,
  required: /^(required( qty| quantity)?|sta[nr]dard( quantity)?|par)$/,
  section: /^(sections?|bag compartment)$/,
};
/** B341: generic words (“Name”, “Description”, “Product”) are the item column only when the same row has another known column
 *  (a unit, lot, expiry, required amount, section or a count), so a “Name / Signature / Date” block above the table isn't taken. */
const WEAK_ITEM = /^(names?|descriptions?|products?( names?)?|item descriptions?)$/;
const MON = "jan(uary)?|feb(ruary)?|mar(ch)?|apri?l?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?";
// B39: "SOH FEB", "Feb", "February 2026", "Mar-26", "MARCH SOH", "2026-03", "03/2026", and a plain "Quantity" / "On hand" column
const MONTH = new RegExp(`^(soh\\b.*|order .*|(${MON})(\\s*soh)?([\\s\\-/'.]*\\d{2,4})?(\\s*soh)?|\\d{4}[-/.]\\d{1,2}|\\d{1,2}[-/.]\\d{4}|quantity|qty|on hand|stock on hand|count)$`);
/** B38: what counts as an empty count cell; anything else that isn't a whole number has to be fixed. */
const EMPTY_COUNT = /^(|-+|–|n\/?a|nil|none)$/i;
const normKey = nameKey;   // B41/B137: the same as loading (decimal points count)
/** B138: a lot or batch number written in the expiry cell (“05/2028 lot 1-12”) is not a date. */
const withoutLot = (s: string) => s.replace(/\b(?:lot|batch|b\/?n)\b\s*(?:no\.?|number|#)?\s*[:.]?\s*\S+/gi, " ");

/** Finds the header row (the first with an item column) and what each column holds. Counts are the SOH / month columns, left to right. */
export function findColumns(rows: Sheet["rows"]): { header: number; columns: Columns } | null {
  for (let h = 0; h < Math.min(rows.length, 10); h++) {
    const r = rows[h] ?? [];
    const cols: Partial<Columns> & { counts: Columns["counts"] } = { counts: [] };
    let weak: number | undefined;
    r.forEach((v, i) => {
      const c = clean(v);
      if (typeof v === "number" && v > 40000 && v < 60000) { cols.counts.push({ index: i, label: excelDate(v).slice(0, 7) }); return; }   // a month written as a date
      if (!c) return;
      for (const k of ["unit", "lot", "expiry", "required", "section"] as Col[]) if (HEAD[k].test(c) && (cols as any)[k] === undefined) { (cols as any)[k] = i; return; }
      if (MONTH.test(c)) { cols.counts.push({ index: i, label: String(v).replace(/\s+/g, " ").trim() }); return; }
      if (cols.item === undefined && HEAD.item.test(c)) cols.item = i;
      else if (weak === undefined && WEAK_ITEM.test(c)) weak = i;
    });
    if (cols.item === undefined && weak !== undefined && (cols.counts.length > 0 || (["unit", "lot", "expiry", "required", "section"] as Col[]).some(k => (cols as any)[k] !== undefined))) cols.item = weak;
    if (cols.item !== undefined) return { header: h, columns: cols as Columns };
  }
  return null;
}

/** An expiry cell as a calendar date, or the reason it isn't one. */
export function readExpiry(v: unknown): { date: string } | { bad: string } | null {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  if (typeof v === "string" && /^(n\/?a|nil|none|no expiry|-+|–)$/i.test(v.trim())) return null;   // “NA”: no expiry, not a problem
  if (typeof v === "string" && (withoutLot(v).replace(/\b\d{4}[./-]\d{1,2}[./-]\d{1,2}\b/g, "\u0002").match(/\d{1,2}[./-]\d{2,4}|\u0002/g) ?? []).length >= 2)
    return { bad: `two expiry dates in one cell (“${v.trim()}”): split it into two rows, one per lot` };
  let d: string | null = null;
  if (typeof v === "number") d = excelDate(v);
  else {
    const s = String(v).trim();
    let m = /^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})$/.exec(s);   // B138: “2027/03/15” is year first too
    if (m) d = `${m[1]}-${m[3].padStart(2, "0")}-${m[4].padStart(2, "0")}`;
    else if ((m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/.exec(s))) d = `${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;   // day first (PNG, Peru)
    else if ((m = /^(\d{1,2})[./-](\d{4})$/.exec(s))) d = `${m[2]}-${m[1].padStart(2, "0")}-01`;   // month/year on the box
    else return { bad: `“${s}” isn't a date` };
  }
  if (!isCalendarDate(d)) return { bad: `“${String(v).trim()}” isn't a date` };   // e.g. month 13 or 31 June
  const y = Number(d.slice(0, 4));
  if (y < 2000 || y > 2100) return { bad: `the date looks wrong (${y})` };
  return { date: d };
}
const looksLikeDate = (v: unknown) => typeof v === "number" ? v > 36500 && v < 73000 : /^(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[./]\d{1,2}[./]\d{2,4})$/.test(String(v ?? "").trim());

// B103: the unit words the medics write after a count (seen in the real files and the usual ones); anything else is left out
const UNITS = ["pack", "packs", "pk", "pkt", "pkts", "box", "boxes", "roll", "rolls", "pair", "pairs", "set", "sets", "dose", "doses", "pc", "pcs", "piece", "pieces", "tube", "tubes", "bag", "bags", "bottle", "bottles", "vial", "vials", "amp", "amps", "ampoule", "ampoules", "tab", "tabs", "tablet", "tablets", "cap", "caps", "sachet", "sachets", "unit", "units", "x", "ea", "each"];
const LIMIT = 1_000_000;
const NOTES_MAX = 5;   // B140: at most this many “added to this one” notes per row, then one line with the rest
// B223 (hostile round 4): unit words that mean the same thing (amp = amps = ampoule); generic words (x, each, unit) say nothing
const UNIT_FAMILY: [RegExp, string][] = [[/^amp(?:oule)?s?$/, "amp"], [/^tab(?:let)?s?$/, "tab"], [/^cap(?:sule)?s?$/, "cap"], [/^(?:pc|pcs|piece|pieces)$/, "pc"],
  [/^(?:pk|pks|pkt|pkts|pack|packs|packet|packets)$/, "pack"], [/^vials?$/, "vial"], [/^box(?:es)?$/, "box"], [/^rolls?$/, "roll"], [/^pairs?$/, "pair"], [/^sets?$/, "set"],
  [/^doses?$/, "dose"], [/^tubes?$/, "tube"], [/^bags?$/, "bag"], [/^bottles?$/, "bottle"], [/^sachets?$/, "sachet"]];
const GENERIC_UNIT = /^(?:x|ea|each|units?|)$/;
/** B223: a unit word as its family (“ampoules” → “amp”), "" for a generic word or none; an unknown word stays as written. */
export function unitFamily(w: string): string {
  const t = String(w ?? "").toLowerCase().replace(/\(s\)$/, "s").replace(/[^a-z]/g, "");
  if (GENERIC_UNIT.test(t)) return "";
  for (const [re, f] of UNIT_FAMILY) if (re.test(t)) return f;
  for (const u of UNITS) if (u.length >= 3 && t.startsWith(u) && t.length - u.length <= 1) { for (const [re, f] of UNIT_FAMILY) if (re.test(u)) return f; }   // “pairsa”
  return t.replace(/s$/, "");
}
/** B223: the unit a count is written in differs from the Unit column (“2 boxes” against “amp”): the words, or null. */
export function unitDiffers(count: string, unitColumn: string): { said: string; column: string } | null {
  const m = /^\s*\d+\s*(?:x\s*)?([a-z()]+)\.?\s*$/i.exec(String(count ?? ""));
  if (!m) return null;
  const said = unitFamily(m[1]);
  const colWord = (String(unitColumn ?? "").toLowerCase().match(/[a-z()]+/g) ?? []).find(w => !/^(?:per|of|a|an|the|x)$/.test(w)) ?? "";
  const column = unitFamily(colWord);
  if (!said || !column || said === column) return null;
  return { said: m[1], column: String(unitColumn).trim() };
}

/** B103: a count written with a unit, a sum, or “Full”; anything else can't be read (left out). */
export function readTrialCount(t: string, required: number | null): { ok: true; n: number; how: string } | { ok: false } {
  const sum = /^\s*(\d+(?:\s*\+\s*\d+)+)\s*=\s*(\d+)\s*$/.exec(t);
  if (sum) { const n = Number(sum[2]); return n <= LIMIT ? { ok: true, n, how: String(n) } : { ok: false }; }
  const unit = /^(\d+)\s*(?:x\s*)?([a-z]+)\.?$/i.exec(t.trim());
  if (unit) {
    const w = unit[2].toLowerCase(), n = Number(unit[1]);
    const known = UNITS.includes(w) || UNITS.some(u => u.length >= 3 && w.startsWith(u) && w.length - u.length <= 1);   // “pairsa” (a typo of pairs)
    if (known && n <= LIMIT) return { ok: true, n, how: String(n) };
    return { ok: false };
  }
  if (/^full$/i.test(t.trim()) && required !== null && Number.isInteger(required) && required >= 1 && required <= LIMIT) return { ok: true, n: required, how: `the required amount, ${required}` };
  return { ok: false };
}
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
/** B100: every readable date in a cell (ISO first, then day/month/year, month/year, “Mar 2027”), earliest first. */
export function readAnyDates(raw: string): string[] {
  let rest = withoutLot(raw);                                               // B138: a lot number is never a date
  const out: string[] = [];
  const keep = (d: string | null) => { if (d && isCalendarDate(d) && Number(d.slice(0, 4)) >= 2000 && Number(d.slice(0, 4)) <= 2100) out.push(d); };
  rest = rest.replace(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g, (_, y, m, d) => { keep(`${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`); return " "; });
  rest = rest.replace(/\b(\d{4})[-/](\d{1,2})\b/g, (_, y, m) => { keep(`${y}-${m.padStart(2, "0")}-01`); return " "; });
  rest = rest.replace(/\b(\d{1,2})[./-](\d{1,2})[./-]\s?(\d{4}|\d{2})\b/g, (_, d, m, y) => { keep(`${y.length === 2 ? "20" + y : y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`); return " "; });
  rest = rest.replace(/\b(\d{1,2})[./-](\d{4}|\d{2})\b/g, (_, m, y) => { keep(`${y.length === 2 ? "20" + y : y}-${m.padStart(2, "0")}-01`); return " "; });
  rest.replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(?:uary|ruary|r?uary|ch|il|e|y|ust|t|tember|ober|ember)?\b\.?\s*(\d{4})\b/gi,   // B138: “Marked 2027” is no month
    (_, m, y) => { keep(`${y}-${String(MONTHS[m.toLowerCase()]).padStart(2, "0")}-01`); return " "; });
  return [...new Set(out)].sort();
}

/** Checks every sheet. Nothing is loaded; the result lists what is wrong where. */
export function checkStockList(sheets: Sheet[], opts: CheckOptions = {}): Checked {
  const trial = opts.trial === true;
  const out: CheckedSheet[] = [];
  for (const s of sheets) {
    const found = findColumns(s.rows);
    if (!found) { out.push({ name: s.name.trim(), header: -1, columns: null, rows: [], note: s.rows.some(r => r.some(x => x !== null && x !== "")) ? "No item column found: this sheet is skipped." : "Empty sheet." }); continue; }
    const { header, columns: c } = found;
    const rows: CheckedRow[] = [];
    const seen = new Map<string, { row: number; name: string }>();
    const joinedTo = new Map<number, number>();                                     // B140: how many rows were added to a row
    for (let i = header + 1; i < s.rows.length; i++) {
      const r = s.rows[i] ?? [];
      const raw = String(r[c.item] ?? "");
      const tidied = cleanItemName(raw).replace(/\s+/g, " ").trim();                // B161: invisible characters out
      if (!tidied) continue;
      const flags: Flag[] = [];
      if (hasInvisible(raw)) flags.push({ text: `invisible characters (zero-width or right-to-left marks) taken out of the name, read as “${tidied}”`, blocking: false });
      if (/\s{2,}/.test(raw.trim())) flags.push({ text: `double spaces in the name, tidied to “${tidied}”`, blocking: false });
      const unit = c.unit !== undefined ? String(r[c.unit] ?? "").trim() : "";
      if (c.unit !== undefined && !unit) flags.push({ text: "no unit", blocking: false });
      const lotRaw = c.lot !== undefined ? r[c.lot] : null;
      const isDateCell = (col: number | undefined) => col === undefined ? undefined : s.dates ? s.dates[i]?.[col] === true : undefined;
      let exp = c.expiry !== undefined ? readExpiry(r[c.expiry]) : null;
      const check: string[] = [];
      // B161: a name mixing alphabets (“Мorphine” with a Cyrillic М, a dotless ı) is never loaded as ordinary stock unseen
      if (mixedScript(tidied)) {
        const why = `the name “${tidied}” mixes alphabets: some letters only look like ordinary ones (it reads as “${foldLookalikes(tidied)}”)`;
        if (!trial) flags.push({ text: `${why}: type the name again in the spreadsheet`, blocking: true });
        else check.push(why);
      }
      if (exp && "bad" in exp) {
        if (!trial) flags.push({ text: exp.bad, blocking: true });
        else {
          const raw = typeof r[c.expiry!] === "number" ? excelDate(r[c.expiry!] as number) : String(r[c.expiry!] ?? "").trim();
          const dates = typeof r[c.expiry!] === "number" ? [] : readAnyDates(raw);          // B100: every readable date in the cell
          if (dates.length >= 2) { exp = { date: dates[0] }; check.push(`two expiry dates (“${raw}”): loaded with the earlier one, ${dates[0]}; split it into two lots`); }
          else if (dates.length === 1) { exp = { date: dates[0] }; check.push(`expiry read as ${dates[0]} from “${raw}”`); }
          else { exp = null; check.push(`expiry “${raw}” looked wrong: loaded without an expiry`); }
        }
      }
      // B99: a number in the batch column is a date only when Excel shows it as one (the cell's format); otherwise it is the lot
      const lotIsDate = typeof lotRaw === "number" ? (isDateCell(c.lot) ?? looksLikeDate(lotRaw)) : lotRaw !== null && lotRaw !== undefined && looksLikeDate(lotRaw);
      let lot = lotRaw === null || lotRaw === undefined ? "" : typeof lotRaw === "number" && lotIsDate ? excelDate(lotRaw) : String(lotRaw).trim();
      if (lotIsDate) {
        if (!trial) flags.push({ text: "the lot number looks like a date: is it the expiry?", blocking: true });
        else {
          const asDate = readExpiry(lotRaw);
          if (!exp && asDate && "date" in asDate) { exp = { date: asDate.date }; check.push(`the batch cell holds a date (${lot}): loaded as the expiry, no lot`); lot = ""; }
          else check.push(`the batch cell holds a date (${lot}): kept as the lot`);
        }
      }
      // B38: a count typed as text ("5") counts; text that isn't a whole number has to be fixed
      let skip = false;
      // B159: a required amount is a whole number from 0 to 1,000,000; anything else must be fixed (the trial: loaded without it, to check)
      let req: number | null = null;
      if (c.required !== undefined && typeof r[c.required] === "number") {
        const rv = r[c.required] as number;
        if (Number.isFinite(rv) && rv > -1e-9 && Math.abs(rv - Math.round(rv)) < 1e-9 && rv <= LIMIT) req = Math.max(0, Math.round(rv));
        else if (!trial) flags.push({ text: `the required amount ${String(rv)} isn't a whole number from 0 to ${LIMIT.toLocaleString("en")}: type the right amount`, blocking: true });
        else check.push(`the required amount ${String(rv)} isn't a whole number from 0 to ${LIMIT.toLocaleString("en")}: loaded without a required amount`);
      }
      const counts = c.counts.map(k => {
        const v = r[k.index];
        if (typeof v === "number") {                                                  // B139: a number is a count only when it is a whole number, 0 or more, and not a date
          const dateCell = isDateCell(k.index) === true;
          if (!dateCell && Number.isFinite(v) && v > -1e-9 && Math.abs(v - Math.round(v)) < 1e-9 && v <= LIMIT) return Math.round(v);
          const why = dateCell ? `the count in ${k.label} is a date (${excelDate(v)})` : v > LIMIT ? `the count ${String(v)} in ${k.label} is more than ${LIMIT.toLocaleString("en")}` : `the count ${String(v)} in ${k.label} isn't a whole number of 0 or more`;
          if (!trial) { flags.push({ text: `${why}: type the amount on hand`, blocking: true }); return null; }
          check.push(`not loaded: ${why}`); skip = true; return null;
        }
        const t = String(v ?? "").trim();
        if (/^\d+$/.test(t) && Number(t) <= LIMIT) return Number(t);                   // B159: a typed count over 1,000,000 must be fixed
        if (EMPTY_COUNT.test(t)) return null;
        if (!trial) { flags.push({ text: `the count “${t}” in ${k.label} isn't a whole number`, blocking: true }); return null; }
        const n = readTrialCount(t, c.required !== undefined && typeof r[c.required] === "number" ? (r[c.required] as number) : null);   // B103
        if (n.ok) { const ud = unitDiffers(t, unit); check.push(`count “${t}” in ${k.label} read as ${n.how}${ud ? `; the units differ: the count says “${ud.said}”, the Unit column says “${ud.column}”: check the amount` : ""}`); return n.n; }   // B223
        check.push(`not loaded: the count “${t}” in ${k.label} can't be read`); skip = true; return null;
      });
      if (!c.counts.length) flags.push({ text: "no month or SOH column found in this sheet, so the amount can't be read: put the month (for example SOH FEB) in the header row", blocking: true });   // B39
      const key = `${normKey(tidied)}|${lot.toLowerCase()}|${exp && "date" in exp ? exp.date : ""}`;
      const twin = seen.get(key);
      if (twin && !trial) flags.push({ text: `the same item twice in this place, same lot and expiry (also row ${twin.row}${twin.name !== tidied ? `, written “${twin.name}”` : ""})`, blocking: true });
      else if (!twin && !skip) seen.set(key, { row: i + 1, name: tidied });          // B102: a left-out row is never the one others join
      const row: CheckedRow = { sheet: s.name.trim(), row: i + 1, item: raw, tidied, unit, lot, expiry: exp && "date" in exp ? exp.date : "", required: req, counts, flags };
      if (trial && twin && !skip) {                                                 // the same item twice: its own newest amount is added to the first row (B102)
        const first = rows.find(x => x.row === twin.row);
        if (first) {
          let at = -1; for (let j = counts.length - 1; j >= 0; j--) if (typeof counts[j] === "number") { at = j; break; }
          const mine = at >= 0 ? counts[at] as number : 0;
          first.add = (first.add ?? 0) + mine;
          if (at > (first.addAt ?? -1)) first.addAt = at;                              // B140: the month label follows the newest row
          const n = (joinedTo.get(twin.row) ?? 0) + 1; joinedTo.set(twin.row, n);
          const note = n <= NOTES_MAX ? `row ${i + 1} (the same item, lot and expiry, ${mine}) added to this one${check.length ? `; row ${i + 1}: ${check.join("; ")}` : ""}`
            : `${n - NOTES_MAX} more ${n - NOTES_MAX === 1 ? "row" : "rows"} of the same item, lot and expiry added to this one`;   // B140: notes kept short
          first.check ??= [];
          const flag = { text: `to check: ${note}`, blocking: false, check: true };
          if (n <= NOTES_MAX + 1) { first.check.push(note); first.flags.push(flag); }
          else { first.check[first.check.length - 1] = note; const fi = first.flags.map(x => x.check === true).lastIndexOf(true); if (fi >= 0) first.flags[fi] = flag; }
          skip = true; row.joined = twin.row; check.push(`added to row ${twin.row} (the same item, lot and expiry)`);
        }
      }
      if (check.length) { row.check = check; for (const t of check) flags.push({ text: `to check: ${t}`, blocking: false, check: true }); }
      if (skip) row.skip = true;
      rows.push(row);
    }
    out.push({ name: s.name.trim(), header, columns: c, rows });
  }
  const all = out.flatMap(s => s.rows);
  const nothing = all.length ? undefined : out.some(x => x.columns) ? NOTHING_NO_ROWS : NOTHING_NO_ITEM_COLUMN;   // B342
  return { sheets: out, rows: all.length, blocking: all.filter(r => r.flags.some(f => f.blocking)).length, notes: all.filter(r => r.flags.length && !r.flags.some(f => f.blocking)).length, ...(nothing ? { nothing } : {}) };
}

/** The problem list as plain text, to copy for the medics. */
export function problemsText(c: Checked, file: string): string {
  const lines = [`Problems found in ${file}`, ""];
  for (const s of c.sheets) {
    const bad = s.rows.filter(r => r.flags.length);
    if (s.note) lines.push(`${s.name}: ${s.note}`);
    if (!bad.length) continue;
    lines.push(`${s.name}:`);
    for (const r of bad) lines.push(`  row ${r.row}, ${r.tidied}: ${r.flags.map(f => (f.blocking ? "MUST FIX: " : "") + f.text).join("; ")}`);
  }
  if (lines.length === 2) lines.push("No problems found.");
  return lines.join("\n");
}
