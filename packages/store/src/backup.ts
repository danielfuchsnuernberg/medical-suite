// F13 — backup files in the REACH shape (R10), and the rules for restoring one (B15).
// A backup holds every change message of this program: the records, the register, stock takes and the activity log follow from them.
// What belongs to this computer only (password and PIN check values, "stay signed in") is never in a backup.
import { APP_CODE, demoSeedChanges, isDemoPersonName, DEMO_PERSON_NAME_COUNT, cleanPersonName, type Change } from "@md/core";
import { fold } from "./fold";
import { SCHEMA_VERSION } from "./door";

export interface BackupFile { app: string; kind: "backup"; dataVersion: number; exportedAt: string; exportedBy: string; side?: "demo" | "real"; data: { messages: Change[] } }
export interface Summary { people: number; items: number; lines: number; register: number; stockTakes: number; messages: number; baseName: string | null }

export function makeBackup(messages: Change[], exportedBy: string, at: number, side: "demo" | "real" = "demo"): BackupFile {
  return { app: APP_CODE, kind: "backup", dataVersion: SCHEMA_VERSION, exportedAt: new Date(at).toISOString(), exportedBy, side, data: { messages: [...messages].sort((a, b) => a.at - b.at) } };
}

export function summaryOf(messages: Change[]): Summary {
  const r = fold(messages).records;
  const active = (t: string) => [...(r.get(t)?.values() ?? [])].filter(x => x.state === "Active").length;
  return {
    people: active("person"), items: active("item"), lines: active("line"), register: r.get("cdline")?.size ?? 0, stockTakes: r.get("stocktake")?.size ?? 0,
    messages: messages.length, baseName: (r.get("settings")?.get("base")?.baseName as string) ?? null,
  };
}

export type BackupCheck = { ok: true; messages: Change[]; dataVersion: number; summary: Summary; exportedAt: string } | { ok: false; why: string };
/** B129, B162: what DEMO data looks like inside, whatever the file's side mark says. Only marks the real side never makes:
 *  the DEMO mark (`demo: true`), changes by the DEMO seed (`seed-` message ids, by "demo"), DEMO record ids (`demo-…`, and the
 *  seed's own ids except the ones the real side shares: the base settings record "base" and the category ids, which are worked
 *  out from the category's name), and the DEMO people's names (tidied, so a space or an invisible letter doesn't hide one).
 *  B216 (hostile round 4): names are typed text: one name (or a few) never makes real data DEMO data, even if the person was
 *  deleted again. Only a backup holding EVERY DEMO person's name counts (the DEMO data with its ids renamed); the real side
 *  refuses DEMO names for new people instead (Accounts.addPerson).
 *  A heuristic: restore is a Management power anyway. */
let demoIds: Set<string> | null = null;
const demoName = (s: unknown) => cleanPersonName(s).toLowerCase();
const SHARED_IDS = (id: string, type: string) => type === "settings" || type === "category" || type === "country";
export function looksLikeDemo(messages: any[]): boolean {
  if (!demoIds) { demoIds = new Set(); for (const c of demoSeedChanges()) { if (!SHARED_IDS(c.recordId, c.recordType)) demoIds.add(c.recordId); demoIds.add(c.messageId); if (c.by !== "demo") demoIds.add(c.by); } }
  if (messages.some((m: any) => m && (String(m.messageId).startsWith("seed-") || m.by === "demo" || demoIds!.has(String(m.recordId)) || demoIds!.has(String(m.messageId)) || demoIds!.has(String(m.by)) || /^demo-/.test(String(m.recordId)) || m.data?.demo === true))) return true;
  const names = new Set<string>();
  for (const m of messages) if (m && m.recordType === "person" && (m.op === "create" || m.op === "set") && m.data && "name" in m.data && isDemoPersonName(m.data.name)) names.add(demoName(m.data.name));
  return names.size >= DEMO_PERSON_NAME_COUNT;
}
const isChange = (c: any) => c && typeof c.messageId === "string" && typeof c.recordType === "string" && typeof c.recordId === "string" && typeof c.op === "string" && typeof c.at === "number" && typeof c.by === "string" && c.data && typeof c.data === "object";

/** Reads a backup file and checks it before anything changes (B15). */
export function checkBackup(textOrObject: string | unknown, current?: Summary, o2: { real?: boolean } = {}): BackupCheck {
  let o: any;
  try { o = typeof textOrObject === "string" ? JSON.parse(textOrObject) : textOrObject; }
  catch { return { ok: false, why: "This file can't be read as a backup. Refused: nothing was changed." }; }
  if (!o || o.app !== APP_CODE || o.kind !== "backup" || !o.data || !Array.isArray(o.data.messages))
    return { ok: false, why: "This isn't a REACH Medical Suite backup (for example a backup of the June app). Refused: nothing was changed." };
  if (typeof o.dataVersion === "number" && Number.isInteger(o.dataVersion) && o.dataVersion > SCHEMA_VERSION)
    return { ok: false, why: "This backup comes from a newer version of the program. Update this computer first. Refused: nothing was changed." };
  if (!Number.isInteger(o.dataVersion) || o.dataVersion < 0) return { ok: false, why: "This backup is damaged. Refused: nothing was changed." };   // B49
  if (!o.data.messages.every(isChange)) return { ok: false, why: "This backup is damaged. Refused: nothing was changed." };
  // B89 (Q48 = A): DEMO and real data never mix through a backup
  const demo = o.side === "demo" || looksLikeDemo(o.data.messages);   // B129: the contents count, not only the mark
  if (o2.real && demo) return { ok: false, why: "This is a backup of the DEMO data. It can't be restored on the real side. Refused: nothing was changed." };
  if (o2.real === false && o.side === "real") return { ok: false, why: "This is a backup of the real data. It can't be restored on the DEMO side. Refused: nothing was changed." };
  const s = summaryOf(o.data.messages);
  // B315 (hostile round 7): a backup without stock is refused only when there is stock here to lose: on a computer with people
  // but no stock yet (no items, lines, stock takes or register) it restores, as the recovery screen allows. Never "all 0".
  const nothingHere = !!current && current.lines === 0 && current.items === 0 && current.register === 0 && current.stockTakes === 0;
  if (s.lines === 0 && !nothingHere) {
    const what = !current ? "all stock lines, " : current.lines > 0 ? `all ${current.lines} stock line${current.lines === 1 ? "" : "s"}, ` : current.items > 0 ? "the items, " : "";
    return { ok: false, why: `This backup has no stock in it. Restoring it would delete ${what}the stock takes and the register. Refused: nothing was changed.` };
  }
  if (s.people === 0)
    return { ok: false, why: "This backup has no people in it. Nobody could sign in afterwards. Refused: nothing was changed." };
  return { ok: true, messages: o.data.messages, dataVersion: o.dataVersion, summary: s, exportedAt: String(o.exportedAt ?? "") };
}
