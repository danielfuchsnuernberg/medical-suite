// F13.6 — loading the medics' Excel lists, after the check (Q26 = A, A, A; Head Doctor rule, 28 Nov).
// 1. For each row, the newest month that has a number is the amount on hand; the preview shows which month.
// 2. Each sheet is a place: the bag with the same name, the Store for the stock-take sheet, or else a new bag named after
//    the sheet. The person importing can change it in the preview, or skip a sheet.
// 3. Controlled drugs never come in as ordinary stock: rows of an item that is already a controlled drug, and rows the
//    importer marks as a suspected one, wait for the Head Doctor; everything else loads at once.
// B133/B136/B137: names are compared with names.ts, the same rule everywhere (decimal points count).

import type { Checked, CheckedRow } from "./stockList";
import { nameKey, controlledKey, nearKey, foldLookalikes, mixedScript, sameDrugKey } from "./names";
export { nameKey, controlledKey, nearKey, looseName, cleanItemName, hasInvisible, mixedScript, foldLookalikes, sameDrugKey, sameDrugOf, sameOrNearItemsOf, sameOrNearDrugOf, sameOrNearOpen, activeDrugs, type DrugItem, type DrugHow, SAME_DRUG_ANSWERS, sameDrugDone, sameDrugNote, type SameDrugAnswer, cdItemId, waitAnswers, waitAnswerDone } from "./names";

export interface PlacePick { kind: "place"; id: string }
export type Target = PlacePick | { kind: "new"; name: string } | { kind: "skip" };
export interface KnownPlace { id: string; name: string; kind?: unknown; state?: unknown }
export interface KnownItem { id: string; name: string; unit?: unknown; controlled?: unknown; state?: unknown }
/** `near`: B133, the row's name is close to a controlled drug's but not the same (another strength, a salt word): it waits
 *  for the Head Doctor with this note and never joins that drug. */
/** `like`: B358, the row is the same drug (core sameDrugKey) as a row that waits for the Head Doctor as a suspected controlled drug
 *  (from another load, or ticked in this one): it waits too, by itself ("suggested", so the Head Doctor may still say it isn't one). */
export interface PlanRow { key: string; sheet: string; row: number; item: string; itemId: string | null; unit: string; qty: number; month: string | null; lot: string; expiry: string | null; required: number | null; waits: "controlled" | "suggested" | null; blocking: boolean; check?: string | null; near?: string | null; like?: string | null }
export interface PlanSheet { name: string; target: Target; rows: PlanRow[] }
/** `skipped`: rows not loaded (skipped sheets and left-out rows), for the preview. `leftOut`: B140, only the rows the trial
 *  left out of sheets that are loaded. `samePlace`: B104/B136, sheets that would go to one place. `nameTaken`: B136, new
 *  bags whose name is already a place's. */
export interface Plan { sheets: PlanSheet[]; load: number; waiting: number; newItems: number; newBags: string[]; skipped: number; leftOut?: number; samePlace?: string[]; nameTaken?: string[] }

export const rowKey = (r: { sheet: string; row: number }) => `${r.sheet}#${r.row}`;
const isActive = (x: { state?: unknown }) => x.state === undefined || x.state === "Active";

/** Where a sheet goes unless the importer changes it (Q26 part 2 = A). B404 (final normal-use round 7): a sheet without a column for
 *  the required amount (`bagColumns` false: a stock take or a delivery list, never a bag's check list) whose name is no place goes to
 *  the Store, never to a new bag named after the sheet ("Delivery Dec"); a new bag is then only made when the person picks it. */
export function defaultTarget(sheet: string, fileName: string, places: KnownPlace[], bagColumns?: boolean): Target {
  const active = places.filter(isActive);
  const same = active.find(p => nameKey(p.name) === nameKey(sheet));
  if (same) return { kind: "place", id: same.id };
  const store = active.find(p => p.kind === "store");
  if (store && (/store|stock ?take/i.test(sheet) || (/^sheet ?\d*$/i.test(sheet.trim()) && /store|stock ?take/i.test(fileName)))) return { kind: "place", id: store.id };
  if (store && bagColumns === false) return { kind: "place", id: store.id };   // B404
  return { kind: "new", name: sheet.trim().replace(/\s+/g, " ") };
}

const newestAt = (r: CheckedRow) => { for (let i = r.counts.length - 1; i >= 0; i--) { const v = r.counts[i]; if (typeof v === "number" && Number.isFinite(v)) return i; } return -1; };
/** The newest month with a number (Q26 part 1 = A); a row with no number anywhere comes in at 0. */
export function newestCount(r: CheckedRow, labels: string[]): { qty: number; month: string | null } {
  const i = newestAt(r);
  return i < 0 ? { qty: 0, month: null } : { qty: Math.max(0, Math.round(r.counts[i] as number)), month: labels[i] ?? null };
}

export function planImport(c: Checked, fileName: string, places: KnownPlace[], items: KnownItem[], choices: { targets?: Record<string, Target>; suggested?: Set<string>; waiting?: { item?: unknown; state?: unknown }[] } = {}): Plan {
  const byName = new Map(items.filter(isActive).map(i => [nameKey(i.name), i]));
  // B35/B135: an archived controlled drug is still a controlled drug: its rows wait and are confirmed into it (an active one first)
  const controlled = items.filter(i => i.controlled === true).sort((a, b) => Number(isActive(a)) - Number(isActive(b)));
  const controlledBy = new Map(controlled.map(i => [controlledKey(i.name), i]));
  const nearBy = new Map<string, string[]>();
  for (const i of controlled) { const k = nearKey(i.name); if (k) nearBy.set(k, [...(nearBy.get(k) ?? []), i.name]); }
  // B358: the drugs that wait for the Head Doctor already (another load's rows still waiting, and rows ticked in this list):
  // a row of the same drug waits too, never ordinary stock
  const waitingKeys = new Map<string, string>();
  for (const w of choices.waiting ?? []) { if (w.state !== undefined && w.state !== "Active") continue; const k = sameDrugKey(String(w.item ?? "")); if (k && !waitingKeys.has(k)) waitingKeys.set(k, String(w.item)); }
  for (const s of c.sheets) {
    const t = choices.targets?.[s.name]; if (t?.kind === "skip") continue;
    for (const r of s.rows) if (!r.skip && choices.suggested?.has(rowKey(r))) { const k = sameDrugKey(r.tidied); if (k && !waitingKeys.has(k)) waitingKeys.set(k, r.tidied); }
  }
  const placeKind = (t: Target) => t.kind === "new" ? "bag" : t.kind === "place" ? places.find(p => p.id === t.id)?.kind : null;
  const sheets: PlanSheet[] = [];
  const newItems = new Set<string>(), newBags = new Set<string>();
  let load = 0, waiting = 0, skipped = 0, leftOut = 0;
  for (const s of c.sheets) {
    if (!s.columns || !s.rows.length) continue;
    const target = choices.targets?.[s.name] ?? defaultTarget(s.name, fileName, places, s.columns ? s.columns.required !== undefined : undefined);   // B404
    const labels = s.columns.counts.map(k => k.label);
    const bag = placeKind(target) !== "store";
    const left = s.rows.filter(r => r.skip).length;                          // B76: the trial leaves out rows it can't read
    if (left && target.kind !== "skip") { skipped += left; leftOut += s.rows.filter(r => r.skip && r.joined === undefined).length; }   // B140: a row added to another isn't left out
    const rows: PlanRow[] = s.rows.filter(r => !r.skip).map(r => {
      // B161: lookalike letters from other alphabets (“Мorphine”) are read as the Latin ones for the controlled-drug check;
      // such a name never joins the drug, it waits for the Head Doctor with a note
      const folded = foldLookalikes(r.tidied);
      const lookalike = folded !== r.tidied && (mixedScript(r.tidied) || nameKey(folded) !== nameKey(r.tidied));
      const cdF: { name: unknown } | undefined = !lookalike ? undefined
        : controlledBy.get(controlledKey(folded)) ?? (nearKey(folded) && nearBy.has(nearKey(folded)) ? { name: nearBy.get(nearKey(folded))![0] } : undefined);
      const cd = lookalike ? undefined : controlledBy.get(controlledKey(r.tidied));
      const it = lookalike ? undefined : cd ?? byName.get(nameKey(r.tidied));
      const nk = nearKey(r.tidied);
      const nearOf = !cd && !cdF && it?.controlled !== true && nk ? nearBy.get(nk) : undefined;
      const near = cdF ? `the name “${r.tidied}” uses letters from another alphabet that look like Latin ones; read as “${folded}” it is the controlled drug “${String(cdF.name)}” or close to it: check which drug this is`
        : nearOf ? `the name is close to the controlled drug ${nearOf.map(n => `“${n}”`).join(" / ")} but not the same (strength, unit or salt): check which drug this is` : null;
      const nc = newestCount(r, labels);
      const qty = nc.qty + Math.max(0, Math.round(r.add ?? 0));                   // B102: the same item's other rows added
      const month = labels[Math.max(newestAt(r), r.addAt ?? -1)] ?? nc.month;           // B140: the newest month of all the rows added
      const key = rowKey(r);
      const like = cd || it?.controlled === true || near || choices.suggested?.has(key) ? undefined : waitingKeys.get(sameDrugKey(r.tidied));
      const waits = cd || it?.controlled === true || near ? "controlled" as const : choices.suggested?.has(key) || like ? "suggested" as const : null;
      return { key, sheet: s.name, row: r.row, item: r.tidied, itemId: it?.id ?? null, unit: r.unit, qty, month, lot: r.lot, expiry: r.expiry || null, required: bag ? r.required ?? null : null, waits, blocking: (r.flags ?? []).some(fl => fl.blocking), check: r.check?.length ? r.check.join("; ") : null, ...(near ? { near } : {}), ...(like ? { like } : {}) };   // B64: the store checks this itself
    });
    if (target.kind === "skip") { skipped += rows.length; }
    else {
      if (target.kind === "new") newBags.add(target.name);
      for (const r of rows) { if (r.waits) waiting++; else load++; if (!r.itemId) newItems.add(nameKey(r.item)); }
    }
    sheets.push({ name: s.name, target, rows });
  }
  // B104/B136: two sheets going to the same place would overwrite each other's counts: never loaded like that. A new bag
  // named like a place that is there goes to that place, so it counts as that place; it is also listed as a taken name.
  const activePlaces = places.filter(isActive);
  const placeOf = (name: string) => activePlaces.find(p => nameKey(p.name) === nameKey(name));
  const byPlace = new Map<string, string[]>();
  const nameTaken: string[] = [];
  for (const sh of sheets) if (sh.target.kind !== "skip") {
    const taken = sh.target.kind === "new" ? placeOf(sh.target.name) : undefined;
    if (taken) nameTaken.push(sh.name);
    const k = sh.target.kind === "place" ? "p:" + sh.target.id : taken ? "p:" + taken.id : "n:" + nameKey(sh.target.name);
    byPlace.set(k, [...(byPlace.get(k) ?? []), sh.name]);
  }
  const samePlace = [...byPlace.values()].filter(v => v.length > 1).flat();
  return { sheets, load, waiting, newItems: newItems.size, newBags: [...newBags], skipped, leftOut, ...(samePlace.length ? { samePlace } : {}), ...(nameTaken.length ? { nameTaken } : {}) };
}
export { findDuplicates, personKey, loadUndoneBy, type Duplicate } from "./duplicates";   // B221, B295
