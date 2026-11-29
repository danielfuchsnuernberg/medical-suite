// B221 (hostile round 4): two Macs working offline can each load the same stock list or June file, or each add the same
// bag, item or person. Each Mac checks names only against what it has, so after they meet there can be two of one thing.
// Nothing is merged or deleted by the program (that would guess); every such pair is listed "to check" for a person.
//
// The smallest safe approach:
// - on one Mac, a stock list with the same content (hash of the file's bytes) as one loaded before is refused (inventoryStore);
// - after Macs meet, findDuplicates lists active places, items and people with the same name, the same staff or item number
//   twice, and the same file loaded on two Macs. The import screen shows the list; a person archives the extra one.

import { nameKey } from "./names";

export interface DupRecord { id: string; name?: unknown; state?: unknown; staffNo?: unknown; itemNo?: unknown; kind?: unknown; locationId?: unknown; itemId?: unknown; lot?: unknown; expiry?: unknown }
export interface DupEvent { id: string; what?: unknown; hash?: unknown; file?: unknown; by?: unknown; createdBy?: unknown; createdAt?: unknown; device?: unknown; loads?: unknown }

/** B295 (hostile round 6): did this "restored a backup" note undo this "imported a stock list" note? Only a restore made after the
 *  load, of a backup that did NOT hold the load (the restore names the loads its backup held, `loads`). An older restore note
 *  without that list may have taken it out (as before). */
export function loadUndoneBy(restore: DupEvent, load: DupEvent): boolean {
  if (restore.what !== "restored a backup" || !(Number(restore.createdAt) > Number(load.createdAt))) return false;
  return !(Array.isArray(restore.loads) && restore.loads.includes(load.id));
}
export interface Duplicate { kind: "place" | "item" | "person" | "staffNo" | "itemNo" | "file"; label: string; ids: string[]; text: string }

const active = (r: { state?: unknown }) => r.state === undefined || r.state === "Active";
/** A person's name for comparing: capitals, dots and spacing don't count (“Dr. Nora  Example” = “dr nora example”). */
export const personKey = (s: unknown) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();

function groups<T extends { id: string }>(rows: T[], key: (r: T) => string): T[][] {
  const by = new Map<string, T[]>();
  for (const r of rows) { const k = key(r); if (!k) continue; by.set(k, [...(by.get(k) ?? []), r]); }
  return [...by.values()].filter(g => g.length > 1);
}

/** Every pair (or more) that looks like one thing made twice, for a person to check. Pure: reads records, changes nothing. */
export function findDuplicates(t: { location?: DupRecord[]; item?: DupRecord[]; person?: DupRecord[]; event?: DupEvent[] }): Duplicate[] {
  const out: Duplicate[] = [];
  const places = (t.location ?? []).filter(active), items = (t.item ?? []).filter(active), people = (t.person ?? []).filter(active);
  for (const g of groups(places, p => nameKey(String(p.name ?? ""))))
    out.push({ kind: "place", label: String(g[0].name), ids: g.map(x => x.id), text: `${g.length} places called “${String(g[0].name)}”: the same bag loaded or added on two computers? Move what is in one into the other, then archive it.` });
  for (const g of groups(items, i => nameKey(String(i.name ?? ""))))
    out.push({ kind: "item", label: String(g[0].name), ids: g.map(x => x.id), text: `${g.length} items called “${String(g[0].name)}”${g.map(x => x.itemNo).filter(Boolean).length ? ` (${g.map(x => String(x.itemNo ?? "?")).join(", ")})` : ""}: the same item made on two computers? Move the stock to one and archive the other.` });
  for (const g of groups(people, p => personKey(p.name)))
    out.push({ kind: "person", label: String(g[0].name), ids: g.map(x => x.id), text: `${g.length} people called “${String(g[0].name)}”${g.map(x => x.staffNo).filter(Boolean).length ? ` (${g.map(x => String(x.staffNo ?? "?")).join(", ")})` : ""}: the same person added on two computers? Archive the extra one.` });
  for (const g of groups(people, p => String(p.staffNo ?? "")))
    out.push({ kind: "staffNo", label: String(g[0].staffNo), ids: g.map(x => x.id), text: `Staff number ${String(g[0].staffNo)} is used twice (${g.map(x => String(x.name)).join(", ")}): two computers numbered a person while apart.` });
  for (const g of groups(items, i => String(i.itemNo ?? "")))
    if (new Set(g.map(i => nameKey(String(i.name ?? "")))).size > 1)                     // the same name is listed above already
      out.push({ kind: "itemNo", label: String(g[0].itemNo), ids: g.map(x => x.id), text: `Item number ${String(g[0].itemNo)} is used twice (${g.map(x => String(x.name)).join(", ")}): two computers numbered an item while apart.` });
  const loads = (t.event ?? []).filter(e => e.what === "imported a stock list" && typeof e.hash === "string" && e.hash);
  const restores = (t.event ?? []).filter(e => e.what === "restored a backup");
  // loads of one file with a restore between them are not doubles (the restore may have taken the first one out; B295: not when
  // the backup it restored held the first one)
  const apart = (g: DupEvent[]) => { const s = [...g].sort((a, b) => Number(a.createdAt) - Number(b.createdAt)); return s.some((e, i) => i > 0 && !restores.some(r => Number(r.createdAt) < Number(e.createdAt) && loadUndoneBy(r, s[i - 1]))); };
  for (const g of groups(loads, e => String(e.hash)).filter(apart))
    out.push({ kind: "file", label: String(g[0].file ?? ""), ids: g.map(x => x.id), text: `The same stock list (“${String(g[0].file ?? "")}”${new Set(g.map(e => String(e.file ?? ""))).size > 1 ? ` / “${[...new Set(g.map(e => String(e.file ?? "")))].slice(1).join("” / “")}”` : ""}) was loaded ${g.length} times, on computers that were apart: check its bags and items for doubles.` });
  return out;
}
