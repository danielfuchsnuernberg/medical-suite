// F6 — stock levels and bag readiness (June J4; bugs B1, B10, B25).
// One place works these out; the Overview, the lists and later the item page all ask here.

import { expiryStatus, type CalendarDate } from "../reachCore/dates";

export interface StockLine { id: string; itemId: string; locationId: string; qty: number; required: number | null | undefined; expiry: CalendarDate | null | undefined }

/** "out": none left · "low": below its required amount (bag) or reorder level (Store) · "none": no amount set · "ok": at or above it. */
export type StockStatus = "out" | "low" | "none" | "ok";

/** B1: holding exactly the required amount is OK, not low. B25: no required amount is "none", never OK. B10: the Store uses the same rule with its reorder level. */
export function stockStatus(line: Pick<StockLine, "qty" | "required">, o: { store?: boolean } = {}): StockStatus {
  const qty = Number(line.qty);
  if (qty === 0 && !o.store && line.required !== null && line.required !== undefined && Number(line.required) === 0) return "ok";   // Q29 = A (B57)
  if (!(qty > 0)) return "out";
  const req = line.required;
  if (req === null || req === undefined || Number.isNaN(Number(req))) return "none";
  return qty < Number(req) ? "low" : "ok";
}

export const isExpired = (line: Pick<StockLine, "expiry">, today: CalendarDate) => expiryStatus(line.expiry ?? null, today).kind === "expired";
/** Expires today, tomorrow or within the "soon" window (60 days); not yet expired. */
export const isExpiringSoon = (line: Pick<StockLine, "expiry">, today: CalendarDate) => ["today", "tomorrow", "soon"].includes(expiryStatus(line.expiry ?? null, today).kind);

/**
 * B386 (final normal-use round 5): one item in one place is judged over ALL its lines. A bag restocked from the Store gets a second
 * line of the same item when the lot or expiry differ (lot and expiry stay tracked per line), without a required amount; judged per
 * line, a full bag read "Short / Not ready · 1 with no required amount". Now the place's amount of the item is the sum of its lines,
 * measured against the largest required amount (reorder level) set on any of them, and its expiry is the earliest of the lines that
 * hold stock (an emptied line's old date doesn't count while another line holds the item). One line alone is judged exactly as before.
 */
export function placeGroups<T extends StockLine>(lines: T[]): T[][] {
  const by = new Map<string, T[]>();
  for (const l of lines) { const k = String(l.itemId) + "|" + String(l.locationId); const g = by.get(k); if (g) g.push(l); else by.set(k, [l]); }
  return [...by.values()];
}
/** B386: the lines of one item in one place as one line (sum, largest amount set, earliest expiry of the lines holding stock). */
export function placeLine(g: StockLine[]): StockLine {
  if (g.length === 1) return g[0];
  const set = g.map(l => l.required).filter(r => r !== null && r !== undefined && !Number.isNaN(Number(r))).map(Number);
  const held = g.filter(l => Number(l.qty) > 0);
  const dates = (held.length ? held : g).map(l => l.expiry).filter(e => !!e).map(String).sort();
  return { id: g[0].id, itemId: g[0].itemId, locationId: g[0].locationId, qty: g.reduce((s, l) => s + Number(l.qty), 0),
    required: set.length ? Math.max(...set) : null, expiry: (dates[0] as CalendarDate | undefined) ?? null };
}
/** B386: each line's status as the status of its item in its place (so a line's badge, the lists and the bag card agree). */
export function placeStatus(lines: StockLine[], isStore?: (locationId: string) => boolean): Map<string, StockStatus> {
  const out = new Map<string, StockStatus>();
  for (const g of placeGroups(lines)) {
    const s = stockStatus(placeLine(g), isStore ? { store: isStore(String(g[0].locationId)) } : {});
    for (const l of g) out.set(l.id, s);
  }
  return out;
}

export type Verdict = "empty" | "notReady" | "short" | "notSetUp" | "ready";
export interface Readiness { total: number; ok: number; short: number; out: number; expired: number; none: number; verdict: Verdict }

/**
 * A bag is Ready only when every item in it is at or above its required amount and in date (B1); B386: an item is judged over all
 * its lines in the bag (placeLine).
 * One line with no required amount makes it "Not set up", never Ready (B25).
 * Out of stock or expired → Not ready; below required → Short.
 */
export function readiness(lines: StockLine[], today: CalendarDate): Readiness {
  const gs = placeGroups(lines).map(placeLine);   // B386
  const r = { total: gs.length, ok: 0, short: 0, out: 0, expired: 0, none: 0 };
  for (const l of gs) {
    if (isExpired(l, today)) r.expired++;
    const s = stockStatus(l);
    if (s === "out") r.out++; else if (s === "low") r.short++; else if (s === "none") r.none++; else r.ok++;
  }
  const verdict: Verdict = r.total === 0 ? "empty" : (r.out || r.expired) ? "notReady" : r.short ? "short" : r.none ? "notSetUp" : "ready";
  return { ...r, verdict };
}

/** The words on a readiness card. The Store says "Reorder" and "Stocked" where a bag says "Short" and "Ready" (B10). */
export function verdictWord(v: Verdict, store: boolean): string {
  return { empty: "Empty", notReady: "Not ready", short: store ? "Reorder" : "Short", notSetUp: "Not set up", ready: store ? "Stocked" : "Ready" }[v];
}

/** "2 of 3 at or above required · 1 short · …" */
export function readinessLine(r: Readiness, store: boolean): string {
  if (r.total === 0) return "no lines";
  const bits = [`${r.ok} of ${r.total} ${store ? "at or above reorder level" : "at or above required"}`];
  if (r.short) bits.push(`${r.short} ${store ? "below reorder level" : "short"}`);
  if (r.out) bits.push(`${r.out} out`);
  if (r.expired) bits.push(`${r.expired} expired`);
  if (r.none) bits.push(`${r.none} with no ${store ? "reorder level" : "required amount"}`);
  return bits.join(" · ");
}

/** What a card or warning on the Overview opens: the lines it means (F6.1). */
export interface LineFilter { locationId?: string; stock?: StockStatus | "below"; expiry?: "expired" | "expiredOrSoon" }
export function matches(line: StockLine, f: LineFilter, today: CalendarDate): boolean {
  if (f.locationId && line.locationId !== f.locationId) return false;
  if (f.stock === "below") { if (!(Number(line.qty) < 0)) return false; }   // B68: only the lines below zero
  else if (f.stock && stockStatus(line) !== f.stock) return false;
  if (f.expiry === "expired" && !isExpired(line, today)) return false;
  if (f.expiry === "expiredOrSoon" && !(isExpired(line, today) || isExpiringSoon(line, today))) return false;
  return true;
}

/** The Overview's numbers, from the active lines. */
export function overview(lines: StockLine[], today: CalendarDate) {
  const count = (f: LineFilter) => lines.filter(l => matches(l, f, today)).length;
  const expired = count({ expiry: "expired" });
  const gs = placeGroups(lines).map(g => stockStatus(placeLine(g)));   // B386: stock is judged per item per place
  const st = (s: StockStatus) => gs.filter(x => x === s).length;
  return {
    itemTypes: new Set(lines.map(l => l.itemId)).size,
    units: lines.reduce((s, l) => s + (Number(l.qty) > 0 ? Number(l.qty) : 0), 0),
    out: st("out"),
    below: lines.filter(l => Number(l.qty) < 0).length,   // Q27 = A (B31): two computers took the same stock; count it
    low: st("low"),
    none: st("none"),
    expired,
    soon: count({ expiry: "expiredOrSoon" }) - expired,
    // B394 (final normal-use round 6): an emptied line holds nothing that can expire (it stays only as what the place must carry)
    soonest: lines.filter(l => Number(l.qty) > 0 && l.expiry && (isExpired(l, today) || isExpiringSoon(l, today))).sort((a, b) => String(a.expiry).localeCompare(String(b.expiry))).slice(0, 6),
  };
}

// ---- F7: Store and bags — filters, sort, CSV (June J5) ----

export interface ListFilter extends Omit<LineFilter, "expiry"> {
  categoryId?: string;
  expiry?: "expired" | "soon" | "expiredOrSoon" | "inDate";
  sort?: "name" | "nameZ" | "stock" | "expiry" | "qtyLow";
  archived?: boolean;                       // show archived lines too
}
export interface ListItem { name: string; categoryId?: string | null; unit?: string | null }

/** The lines the Store and bags table shows, filtered and sorted. `active` and `archived` are the two sets of lines. */
export function listLines(active: StockLine[], archived: StockLine[], f: ListFilter, today: CalendarDate, itemOf: (id: string) => ListItem | undefined): StockLine[] {
  const pool = f.archived ? [...active, ...archived] : active;
  const ps = placeStatus(active);   // B386
  const status = (l: StockLine) => ps.get(l.id) ?? stockStatus(l);
  const out = pool.filter(l => {
    if (f.locationId && l.locationId !== f.locationId) return false;
    if (f.categoryId && itemOf(l.itemId)?.categoryId !== f.categoryId) return false;
    if (f.stock === "below") { if (!(Number(l.qty) < 0)) return false; }   // B68
    else if (f.stock && status(l) !== f.stock) return false;
    const ex = isExpired(l, today), soon = isExpiringSoon(l, today);
    if (f.expiry === "expired" && !ex) return false;
    if (f.expiry === "soon" && !soon) return false;
    if (f.expiry === "expiredOrSoon" && !(ex || soon)) return false;
    if (f.expiry === "inDate" && (ex || soon)) return false;
    return true;
  });
  const name = (l: StockLine) => String(itemOf(l.itemId)?.name ?? "");
  const byName = (a: StockLine, b: StockLine) => name(a).localeCompare(name(b), undefined, { sensitivity: "base" });
  const rank: Record<StockStatus, number> = { out: 0, low: 1, none: 2, ok: 3 };
  const exp = (l: StockLine) => l.expiry ? String(l.expiry) : "9999-99-99";
  const cmp: Record<string, (a: StockLine, b: StockLine) => number> = {
    name: byName,
    nameZ: (a, b) => byName(b, a),
    stock: (a, b) => rank[status(a)] - rank[status(b)] || byName(a, b),
    expiry: (a, b) => exp(a).localeCompare(exp(b)) || byName(a, b),
    qtyLow: (a, b) => Number(a.qty) - Number(b.qty) || byName(a, b),
  };
  return out.sort(cmp[f.sort ?? "name"] ?? byName);
}

/** One CSV cell: quoted when needed; text starting with = + - @ gets a ' so a spreadsheet never runs it as a formula. Numbers stay numbers (−2 is −2). */
export function csvCell(v: unknown): string {
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const CSV_HEADER = ["Item", "Category", "Place", "On hand", "Unit", "Required / reorder at", "Stock", "Lot", "Expiry", "Archived"];

/** The CSV of exactly the lines given, in that order. Expiry is the plain calendar date (YYYY-MM-DD), so it can't slip a day (B13). */
export function linesCsv(lines: StockLine[], look: { item: (id: string) => ListItem | undefined; category: (id: string) => string; place: (id: string) => string; archived: (l: StockLine) => boolean; stockWord: (l: StockLine) => string }): string {
  const rows = [CSV_HEADER.map(csvCell).join(",")];
  for (const l of lines) {
    const it = look.item(l.itemId);
    rows.push([it?.name ?? "?", it?.categoryId ? look.category(it.categoryId) : "", look.place(l.locationId), Number(l.qty), it?.unit ?? "",
      l.required === null || l.required === undefined ? "" : Number(l.required), look.stockWord(l), (l as { lot?: string }).lot ?? "", l.expiry ?? "", look.archived(l) ? "yes" : ""].map(csvCell).join(","));
  }
  return "﻿" + rows.join("\r\n") + "\r\n";      // the mark at the start lets Excel read × and – correctly
}

/** "inventory-bag-1-adult-2026-11-28.csv" — the date is today at the base. */
export function csvFileName(label: string, today: CalendarDate): string {
  const s = label.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "lines";
  return `inventory-${s}-${today}.csv`;
}
