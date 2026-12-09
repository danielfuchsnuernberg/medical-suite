// Hostile round 7: attacker "chaos3"'s fuzzer (scratchpad hunt7/chaos3/chaos3-lib.ts), made permanent by fixer "rules": run by
// hostile5-chaos3.test.ts with a fixed set of seeds. Unchanged from the attacker's file below this header.
// Hostile round 7: attacker "chaos3" = chaos2 + lock-out races, jittered old-program histories, restore/reload, same-drug offline,
// crashes (dropped writes, reopened doors), password/archive races, new forgeries, false-positive check.
// Hostile round 6: the extended fuzzer of attacker "chaos2" (from the round-5 "chaos" fuzzer: restores and answers, near names,
// imports twice, Head handovers, PINs, passwords and pauses, delete-as-mistake, stock takes, training, time zones, clock jumps,
// the old program's month, a newer-format Mac, 15 kinds of forged lines). Invented names only. Made permanent in round 6
// (fixer "rules"): run by hostile5-chaos2.test.ts with a fixed set of seeds.
import { fold, Door, MemoryBackend, FolderTransport, Accounts, InventoryStore, RegisterStore, SettingsStore, BackupStore, TrainingStore, MemoryFiles, Refused, DoorError } from "../src";
import { readFileSync } from "node:fs";
import { FORMAT } from "../src/incoming";
import { LOCKOUT_NOTE } from "../src/fold";
import { verifyPassword } from "@md/core";
import { changeOrder, type Change, type StoredRecord } from "@md/core";

// ---------- seeded randomness ----------
export function prng(seed: number) {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export type R = () => number;
const pick = <T>(r: R, a: T[]): T | undefined => a.length ? a[Math.floor(r() * a.length)] : undefined;
const int = (r: R, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

let uuidR: R = prng(1);
export function seedUuids(seed: number) { uuidR = prng(seed * 7919 + 13); }
const hex = (n: number) => { let s = ""; for (let i = 0; i < n; i++) s += Math.floor(uuidR() * 16).toString(16); return s; };
Object.defineProperty(globalThis.crypto, "randomUUID", { value: () => `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`, configurable: true, writable: true });

// ---------- the world ----------
export const DAY = 86_400_000;
export interface Mac { be: CrashBackend; i: number; dev: string; d: Door; acc: Accounts; inv: InventoryStore; reg: RegisterStore; set: SettingsStore; bs: BackupStore; tr: TrainingStore; t: FT }
class FT extends FolderTransport { off = false; dead = false; online() { return !this.off && !this.dead; }
  async push(cs: any) { if (this.dead) throw new Error("dead"); return super.push(cs); }
  async pull(n: any) { if (this.dead) throw new Error("dead"); return super.pull(n); } }
/** chaos3: a backend that can crash: after `armed` more writes the next one is lost and every later one fails (the program died). */
export class CrashBackend extends MemoryBackend {
  armed = 0; dead = false; writes = 0;
  lastFail = "";
  private gate() { if (this.failNext > 0) this.lastFail = String(new Error("where").stack).split("\n").slice(2, 7).join(" <- ").replace(/\/Users\/[^ ]*\//g, ""); if (this.dead) throw new Error("crashed (test)"); this.writes++; if (this.armed > 0 && --this.armed === 0) { this.dead = true; throw new Error("crashed (test)"); } }
  async commit(c: any, o: any) { this.gate(); return super.commit(c, o); }
  async commitWithMeta(c: any, o: any, m: any) { this.gate(); return super.commitWithMeta(c, o, m); }
  async setMeta(e: any) { this.gate(); return super.setMeta(e); }
  async ackOutbox(ids: any) { this.gate(); return super.ackOutbox(ids); }
  async rewrite(c: any) { this.gate(); return super.rewrite(c); }
  async replace(c: any, o?: any) { this.gate(); return super.replace(c, o); }
  async replaceAll(c: any, o: any) { this.gate(); return super.replaceAll(c, o); }
  /** what survived on disk, as a fresh backend */
  survivor(): CrashBackend { const b = new CrashBackend(); b.changes = new Map([...this.changes].map(([k, v]) => [k, structuredClone(v)])); b.outbox = new Set(this.outbox); b.meta = structuredClone(this.meta); return b; }
}
export interface World {
  T: { v: number }; skew: number[]; macs: Mac[];
  files: Map<string, string[]>; vis: Map<string, number>[];   // per reader: visible lines of each file
  people: Record<string, string>; pins: Record<string, string>;
  given: Map<string, Set<string>>;   // person -> rights given through the API (level:X, cdRight, head, prof:X)
  forged: { id: string; what: string }[];
  actions: { mac: number; step: number; ids: string[]; seenN: number; what: string }[];
  problems: Problem[]; restoresRefused: number; backups: { mac: number; text: string }[];
  names: number; log: string[];
  // hunt6 chaos2
  legacy: boolean; legacyIds: Set<string>; fmt2Mac: number; fmt2On: boolean; fmt2Ids: Set<string>; tz: string[]; maxAhead: number;
  pw: Record<string, { pw: string; otp: boolean }>[]; plans: { plan: any; hash: string; file: string; mac: number; step: number }[];
  answered: Set<string>[]; forgedAnswers: { mac: number; save: string; id: string }[];
  // chaos3
  mkT: (i: number) => FT; nowFor: (i: number) => () => number; synced: boolean; forgeOn: boolean;
  pending: Record<string, string>[]; fp: { k: string; why: string; step: number; mac: number }[]; refusalsSeen: Map<string, number>;
  crashes: number; reopenN: number; lockRaces: number; jitter: number; dosSaves: Set<string>; stats: Record<string, number>;
}
export interface Problem { inv: string; what: string; detail: string; step?: number }

export const PIN = (who: string) => ({ drL: "482613", drM: "482614" } as Record<string, string>)[who] ?? "57" + String(Math.abs([...who].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 1000000).padStart(6, "0");

const to1 = (l: string) => l.replace(`"format":${FORMAT + 1}`, `"format":${FORMAT}`);   // a "newer" line, read as this version's (the names say 1 and 2: the numbers when written)
function folderIO(w: World, reader: number, own: string) {
  return {
    list: async () => [...w.files.keys()],
    read: async (n: string) => {
      const lines = w.files.get(n); if (!lines) throw new Error("gone");
      const k = n === own ? lines.length : Math.min(lines.length, w.vis[reader].get(n) ?? 0);
      // the newer-format Mac reads its own format (as if it understands format 2)
      return lines.slice(0, k).map(l => (reader === w.fmt2Mac && w.fmt2On ? to1(l) : l) + "\n").join("");
    },
    append: async (t: string) => {
      const a = w.files.get(own) ?? [];
      for (const l of t.split("\n")) if (l) {
        if (reader === w.fmt2Mac && w.fmt2On) { try { const c = JSON.parse(l); if (c.format === FORMAT) { c.format = FORMAT + 1; if (c.device === w.macs[reader]?.dev) w.fmt2Ids.add(c.messageId); a.push(JSON.stringify(c)); continue; } } catch { /* as is */ } }
        a.push(l);
      }
      w.files.set(own, a);
    },
  };
}

function mkMac(w: World, i: number, d: Door, t: FT, be: CrashBackend): Mac {
  return { be, i, dev: d.device()!, d, acc: new Accounts(d), inv: new InventoryStore(d, { trial: true }), reg: new RegisterStore(d), set: new SettingsStore(d), bs: new BackupStore(d, new MemoryFiles()), tr: new TrainingStore(d), t };
}

export const TZS = ["Pacific/Port_Moresby", "America/Lima", "Europe/Berlin", "Pacific/Kiritimati", "Pacific/Pago_Pago", "UTC", "Asia/Kathmandu", "Australia/Lord_Howe"];
const V143 = JSON.parse(readFileSync(new URL("./hostile5-v143.json", import.meta.url), "utf8"));
export interface WorldOpts { legacy?: boolean; fmt2?: boolean; jitter?: boolean }
/** chaos3: the old program's month with its times jittered as 143d8e6 really wrote them: inside one action (one person, parts 1 ms
 *  apart) two neighbours swap times, or two share one millisecond (then the random id decides). Returns the messages and how many moved. */
export function jitterLegacy(msgs: any[], r: R): { msgs: any[]; moved: number } {
  const out = msgs.map(m => structuredClone(m)).sort((a, b) => a.at - b.at || (a.messageId < b.messageId ? -1 : 1));
  let moved = 0; const runs: any[][] = []; let cur: any[] = [];
  for (const c of out) { if (cur.length && (c.at - cur[cur.length - 1].at > 1 || c.by !== cur[0].by)) { runs.push(cur); cur = []; } cur.push(c); }
  if (cur.length) runs.push(cur);
  for (const run of runs) {
    if (run.length < 2 || r() < 0.3) continue;
    const k = int(r, 0, run.length - 2); const a = run[k], b = run[k + 1];
    if (r() < 0.5) { const t = a.at; a.at = b.at; b.at = t; } else if (r() < 0.5) b.at = a.at; else a.at = b.at;
    moved++;
  }
  return { msgs: out, moved };
}

export async function makeWorld(seed: number, nMacs: number, wo: WorldOpts = {}): Promise<World> {
  seedUuids(seed);
  const rz = prng(seed * 131 + 5);
  const w: World = { T: { v: Date.UTC(2026, 10, 28, 8, 0) }, skew: Array(nMacs).fill(0), macs: [], files: new Map(), vis: Array.from({ length: nMacs }, () => new Map()),
    people: {}, pins: {}, given: new Map(), forged: [], actions: [], problems: [], restoresRefused: 0, backups: [], names: 0, log: [],
    legacy: !!wo.legacy, legacyIds: new Set(), fmt2Mac: wo.fmt2 ? 1 + Math.floor(rz() * (nMacs - 1)) : -1, fmt2On: false, fmt2Ids: new Set(),
    tz: Array.from({ length: nMacs }, () => pick(rz, TZS)!), maxAhead: 0, pw: Array.from({ length: nMacs }, () => ({})), plans: [], answered: Array.from({ length: nMacs }, () => new Set()), forgedAnswers: [],
    mkT: null as any, nowFor: null as any, synced: false, forgeOn: false, pending: Array.from({ length: nMacs }, () => ({})), fp: [], refusalsSeen: new Map(), crashes: 0, reopenN: 0, lockRaces: 0, jitter: 0, dosSaves: new Set(), stats: {} };
  const devs = ["mac-aaaaaaaaaa", "mac-bbbbbbbbbb", "mac-cccccccccc"];
  const nowFor = (i: number) => () => (w.T.v += 1000) + w.skew[i];
  const tr = (i: number) => new FT(folderIO(w, i, devs[i] + ".changes"), devs[i] + ".changes", nowFor(i));
  w.mkT = tr; w.nowFor = nowFor;
  process.env.TZ = w.tz[0];
  // Mac A: Danny's trial Mac, as hostile2Helpers.trialMac; in legacy mode it carries a month made with the old program (143d8e6)
  const be = new CrashBackend();
  let legacyMsgs = V143.messages;
  if (w.legacy && wo.jitter) { const j = jitterLegacy(V143.messages, prng(seed * 977 + 3)); legacyMsgs = j.msgs; w.jitter = j.moved; }
  if (w.legacy) for (const c of legacyMsgs) { be.changes.set(c.messageId, structuredClone(c)); w.legacyIds.add(c.messageId); }
  const d = await Door.open({ backend: be, device: devs[0], now: nowFor(0), real: true });
  const A = mkMac(w, 0, d, tr(0), be); w.macs.push(A);
  const P = (id: string) => d.get("person", id)!;
  let danny: string, drL: string, drM: string, anna: string, vic: string, store: string;
  if (w.legacy) {
    danny = V143.ids.mara; drL = V143.ids.lea; drM = V143.ids.kai; anna = V143.ids.nia; vic = V143.ids.vic;
    await A.acc.setUp({ personId: danny }, "danny-pass-123", "danny-pass-123");
    await d.apply({ recordType: "location", op: "create", data: { name: "Store", kind: "store" }, by: danny });
    store = d.records("location").find(l => l.kind === "store")!.id;
  } else {
    danny = (await A.acc.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, "danny-pass-123", "danny-pass-123")).id;
    store = d.records("location").find(l => l.kind === "store")!.id;
  }
  w.pw[0][danny] = { pw: "danny-pass-123", otp: false };
  await A.set.add(P(danny), "category", "Dressings");
  await A.set.add(P(danny), "course", "First aid", { validMonths: 12 });
  await A.set.add(P(danny), "course", "Controlled drugs", { validMonths: 24 });
  const bag = await A.set.add(P(danny), "bag", "Bag 1 (adult)");
  const plan = { sheets: [
    { name: "Stock Take", target: { kind: "place" as const, id: store }, rows: [
      { key: "S#2", sheet: "Stock Take", row: 2, item: "Gauze (example)", itemId: null, unit: "pack", qty: 40, month: "May", lot: "G-1", expiry: "2027-05-01", required: null, waits: null, blocking: false },
      { key: "S#3", sheet: "Stock Take", row: 3, item: "Saline (example)", itemId: null, unit: "bag", qty: 12, month: "May", lot: "", expiry: null, required: null, waits: null, blocking: false }] },
    { name: "Bag 1 (adult)", target: { kind: "place" as const, id: bag }, rows: [
      { key: "B#2", sheet: "Bag 1 (adult)", row: 2, item: "Gauze (example)", itemId: null, unit: "pack", qty: 3, month: "May", lot: "G-1", expiry: "2027-05-01", required: 4, waits: null, blocking: false },
      { key: "B#3", sheet: "Bag 1 (adult)", row: 3, item: "Morphine (example)", itemId: null, unit: "amp", qty: 5, month: "May", lot: "M-1", expiry: "2027-07-01", required: 5, waits: null, blocking: false }] }],
    load: 4, waiting: 0, newItems: 3, newBags: [], skipped: 0 };
  await A.inv.loadImport(P(danny), plan as any, "stock.xlsx", 0, { hash: "00000000feedface" });
  w.plans.push({ plan, hash: "00000000feedface", file: "stock.xlsx", mac: 0, step: -1 });
  if (w.legacy) {
    await A.acc.setLevel(P(danny), drL, "Manage");
  } else {
    drL = (await A.acc.addPerson(P(danny), { name: "Dr L. Example", job: "Doctor", level: "Manage" })).id;
    await A.acc.setProfession(P(danny), drL, "Doctor");
    anna = (await A.acc.addPerson(P(danny), { name: "Anna Nurse", job: "Nurse", level: "Work" })).id;
    await A.acc.setProfession(P(danny), anna, "Nurse");
  }
  const bob = (await A.acc.addPerson(P(danny), { name: "Bob Nurse", job: "Nurse", level: "Work" })).id;
  await A.acc.setProfession(P(danny), bob, "Nurse");
  if (!w.legacy) {
    vic = (await A.acc.addPerson(P(danny), { name: "Vic Viewer", job: "Clerk", level: "View" })).id;   // never changed by the fuzzer (forgeries)
    await A.acc.setMedicalCode(P(drL), "PNG-MED-0001");
    await A.reg.grant(P(danny), drL);
    await A.reg.setHead(P(danny), drL, true);
    drM = (await A.acc.addPerson(P(danny), { name: "Dr M. Second", job: "Doctor", level: "Work" })).id;
    await A.acc.setProfession(P(danny), drM, "Doctor");
    await A.acc.setMedicalCode(P(drM), "PNG-MED-0002");
    await A.reg.grant(P(drL), drM);
  }
  const morphine = d.records("item").find(i => i.name === "Morphine (example)")!.id;
  await A.reg.setPin(P(drL), PIN("drL"), PIN("drL"));
  await A.reg.setControlled(P(drL), morphine, true, { witness: anna, myPin: PIN("drL") });
  await A.reg.setPin(P(drM), PIN("drM"), PIN("drM"));
  w.people = { danny, drL, drM, anna, bob, vic };
  if (w.legacy) w.people.pete = V143.ids.pete;
  for (const [k, v] of Object.entries(w.people)) w.pins[v] = PIN(k);
  await A.d.setTransport(A.t, { all: true });
  for (let i = 1; i < nMacs; i++) {
    process.env.TZ = w.tz[i];
    for (const v of w.vis) for (const [f, l] of w.files) v.set(f, l.length);
    const t = tr(i);
    const bei = new CrashBackend();
    const dd = await Door.open({ backend: bei, transport: t, device: devs[i], now: nowFor(i), real: true });
    await dd.sync();
    const M = mkMac(w, i, dd, t, bei); w.macs.push(M);
    const who = i === 1 ? drL : danny;
    await M.acc.setUp({ personId: who }, "pass-word-" + i, "pass-word-" + i);
    w.pw[i][who] = { pw: "pass-word-" + i, otp: false };
    for (const doc of [drL, drM]) await M.reg.setPin(dd.get("person", doc)!, w.pins[doc], w.pins[doc]);
    await fullSync(w);
  }
  await fullSync(w);
  const base = (k: string, ...r: string[]) => w.given.set(k, new Set(r));
  base(danny, "level:Manage", w.legacy ? "prof:Nurse" : "prof:"); base(drL, "level:Manage", "prof:Doctor", "cdRight", "head"); base(drM, "level:Work", "prof:Doctor", "cdRight");
  base(anna, "level:Work", "prof:Nurse"); base(bob, "level:Work", "prof:Nurse"); base(vic, "level:View", w.legacy ? "prof:Nurse" : "prof:");
  if (w.legacy) base(V143.ids.pete, "level:Work", "prof:Other");
  if (w.legacy) for (const m of w.macs) { const bad = m.d.refused().filter(r => w.legacyIds.has(r.messageId)); if (bad.length) w.problems.push({ inv: "9-legacy-refused", what: `old-program changes refused on Mac ${m.i} at set-up`, detail: bad.slice(0, 3).map(r => `${r.recordType}/${r.op}: ${r.why}`).join(" | ") }); }
  return w;
}

export async function fullSync(w: World, rounds = 3) {
  for (let k = 0; k < rounds; k++) {
    for (const v of w.vis) for (const [f, l] of w.files) v.set(f, l.length);
    for (const m of w.macs) { await m.d.sync(); checkSync(w, m, "fullSync"); }
  }
}
function checkSync(w: World, m: Mac, where: string) {
  if (m.t.off || m.t.dead || m.be.dead || m.d.transport() !== m.t) return;
  if (m.d.status().server !== "online") w.problems.push({ inv: "4-throws", what: "sync failed silently (door went offline)", detail: `${where} mac ${m.i}` });
}

// ---------- steps ----------
export type Step = { k: string; r: number };
export const KINDS: [string, number][] = [
  ["sync", 10], ["offline", 3], ["propagate", 6], ["skew", 2],
  ["restock", 6], ["dispense", 6], ["move", 4], ["count", 4], ["stocktake", 1], ["addItem", 2], ["addLine", 2], ["archLine", 1], ["editLine", 1],
  ["takeOut", 7], ["decide", 4], ["receive", 4], ["cdMove", 3], ["correct", 2], ["setControlled", 1], ["sameDrug", 1], ["confirmImport", 2], ["import", 2],
  ["addPerson", 1], ["archPerson", 1], ["restorePerson", 1], ["setLevel", 2], ["setProf", 1], ["medCode", 1], ["grant", 1], ["revoke", 1], ["head", 1],
  ["pinChange", 1], ["pinReset", 2], ["backup", 2], ["restore", 2], ["answerRestore", 3], ["markChecked", 1], ["setting", 1], ["forge", 3],
  // hunt6 chaos2
  ["sameDrug2", 2], ["importCd", 2], ["importAgain", 2], ["confirmImport2", 2], ["headOff", 1], ["revokeHead", 1], ["head2", 1],
  // chaos3
  ["syncedAct", 6], ["crash", process.env.FUZZ_CRASHY ? 40 : 4], ["failNext", process.env.FUZZ_CRASHY ? 20 : 2], ["lockRace", process.env.FUZZ_LOCKY ? 30 : 2], ["pwRace", process.env.FUZZ_LOCKY ? 20 : 2], ["sameDrugOff", 2], ["restoreReload", 2], ["stocktakeCd", 1], ["forge3", 4],
  ["oneTime", 1], ["signIn", 3], ["signInBurst", 1], ["ownPw", 2], ["liftPause", 1], ["delLine", 2], ["delItem", 1], ["delPerson", 1],
  ["stocktake2", 1], ["course", 1], ["trainAssign", 2], ["trainComplete", 2], ["baseTZ", 1], ["wait", 2], ["jump", 1], ["fmt2", 1], ["forge2", 4],
];
const TOTAL = KINDS.reduce((a, [, n]) => a + n, 0);
export function genSteps(seed: number, n: number, o: { forge: boolean; chaos: boolean }): Step[] {
  const r = prng(seed * 31 + 7); const out: Step[] = [];
  while (out.length < n) {
    let x = r() * TOTAL, k = KINDS[0][0];
    for (const [kk, wt] of KINDS) { if (x < wt) { k = kk; break; } x -= wt; }
    if (!o.forge && k === "forge") continue;
    if (!o.forge && k === "forge2") continue;
    if (!o.forge && k === "forge3") continue;
    if (!o.chaos && (k === "offline" || k === "propagate" || k === "skew" || k === "jump")) continue;
    out.push({ k, r: Math.floor(r() * 2 ** 31) });
  }
  return out;
}

const isExpected = (e: unknown) => e instanceof Refused || e instanceof DoorError;

/** Runs one step on a random Mac. In serial mode every Mac is fully synced before and after the step. */
export async function runStep(w: World, s: Step, idx: number, serial: boolean, forceMac?: number) {
  const r = prng(s.r);
  const m0 = w.macs[Math.floor(r() * w.macs.length)];
  const m = forceMac === undefined ? m0 : w.macs[forceMac];
  process.env.TZ = w.tz[m.i];
  const d = m.d;
  const P = (id: string) => d.get("person", id) ?? ({ id } as StoredRecord);
  const everyone = d.records("person").map(p => p.id);
  const activeIds = everyone.filter(id => d.get("person", id)?.state === "Active");
  const heads = m.reg.heads().map(p => p.id), docs = m.reg.doctors().map(p => p.id);
  const manage = activeIds.filter(id => d.get("person", id)?.level === "Manage");
  const clinical = activeIds.filter(id => { const p = d.get("person", id)!; return p.level !== "View" && (p.profession === "Nurse" || (p.profession === "Doctor" && !!p.medicalCode)); });
  const prefer: Record<string, string[]> = { setControlled: heads, sameDrug: heads, confirmImport: heads, correct: docs, decide: docs, grant: docs.length ? docs : manage, revoke: docs,
    import: manage, addPerson: manage, archPerson: manage, restorePerson: manage, setLevel: manage, setProf: manage, head: manage, backup: manage, restore: manage, answerRestore: manage, setting: manage,
    markChecked: [...manage, ...heads], pinReset: [...docs, ...manage], medCode: activeIds.filter(id => d.get("person", id)?.profession === "Doctor"),
    takeOut: clinical, receive: clinical, cdMove: clinical, restock: clinical, dispense: clinical, move: clinical, count: clinical, addItem: clinical, addLine: clinical, archLine: clinical, editLine: clinical, stocktake: clinical,
    importCd: manage, importAgain: manage, headOff: manage, head2: manage, oneTime: manage, liftPause: manage, delLine: clinical, delItem: clinical, delPerson: manage, stocktake2: clinical, course: manage, trainAssign: manage, trainComplete: manage, baseTZ: manage, sameDrug2: heads, confirmImport2: heads };
  const pref = prefer[s.k] ?? [];
  const actorId = (pref.length && r() < 0.6 ? pick(r, pref) : r() < 0.85 ? pick(r, activeIds) : pick(r, everyone))!;
  const actor = P(actorId ?? w.people.danny);
  const lines = d.records("line"), active = lines.filter(l => l.state === "Active");
  const cdItems = d.records("item").filter(i => i.controlled === true);
  const isCd = (l: StoredRecord) => d.get("item", String(l.itemId))?.controlled === true;
  const places = d.records("location").filter(l => l.state === "Active");
  const pinOf = (id: string) => r() < 0.04 ? "000000" : w.pins[id];
  const witnessFor = (me: string) => pick(r, m.reg.witnesses(P(me)).map(p => p.id)) ?? w.people.anna;
  const amt = () => r() < 0.05 ? pick(r, [0, -1, "x", 1.5, 1e9]) : int(r, 1, 4);
  const before = d.messages().length;
  const act = async (what: string, fn: () => Promise<unknown>) => {
    try { await fn(); w.log.push(`#${idx} mac${m.i} ${what} by ${String(actor.name)} OK`); }
    catch (e) { w.log.push(`#${idx} mac${m.i} ${what} by ${String(actor.name)} -> ${String((e as Error).message).slice(0,90)}`);
      if (m.be.dead) return;
      if (w.synced && isExpected(e)) {   // chaos3: refusals on a Mac that had everything (false positives?)
        const msg = String((e as Error).message);
        const key = what.replace(/\(.*$/, "") + " :: " + msg.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/g, "<id>").replace(/\d+/g, "N").slice(0, 160);
        w.refusalsSeen.set(key, (w.refusalsSeen.get(key) ?? 0) + 1);
        if (e instanceof DoorError && /^Refused: /.test(msg)) { w.fp.push({ k: what, why: msg, step: idx, mac: m.i }); w.problems.push({ inv: w.forged.length ? "13f-fp-rules-after-store(forged world)" : "13-fp-rules-after-store", what: `${what} by ${String(actor.name)} passed the store's checks but the rules refused it on a synced Mac`, detail: msg.slice(0, 300), step: idx }); }
        if (/arrived at the same moment/.test(msg)) w.problems.push({ inv: "13-fp-same-moment", what: `${what}: "arrived at the same moment" on a synced Mac`, detail: msg.slice(0, 300), step: idx });
      }
      if (!isExpected(e)) w.problems.push({ inv: "4-throws", what: `${what} threw ${(e as Error)?.constructor?.name}`, detail: String((e as Error)?.stack ?? e).slice(0, 600), step: idx });
      return;
    }
    const after = d.messages();
    const ids = after.slice(before).filter(c => c.device === m.dev && !w.forged.some(f => f.id === c.messageId)).map(c => c.messageId);   // round 5: forged lines claiming this Mac are now stored (B244)
    if (ids.length) {
      w.actions.push({ mac: m.i, step: idx, ids, seenN: before, what });
      // 3a: the Mac that made it keeps it at once
      const refusedNow = new Set(d.refused().map(x => x.messageId));
      const held = new Set(d.waitingRestores().flatMap(h => h.messageIds));
      const bad = ids.filter(id => refusedNow.has(id) && !held.has(id));
      // round 5 (B270): kept in a fold of only what this Mac held when it saved: a change arriving after the save (dated earlier,
      // e.g. a person archived on another Mac) refused it, which is concurrency, not a bug of this Mac
      const heldAt = new Set(m.d.waitingRestores().flatMap(h => h.messageIds));
      const then = !bad.length ? { refused: [] as { change: Change }[] } : fold(after.slice(0, before).concat(after.filter(c => ids.includes(c.messageId))).filter(c => !heldAt.has(c.messageId)), undefined, { rules: true });
      const refusedThen = new Set(then.refused.map(x => x.change.messageId));
      if (bad.length && !bad.some(id => refusedThen.has(id))) { w.problems.push({ inv: "3-refused-concurrent", what: `${what}: refused after a change that arrived after the save`, detail: "", step: idx }); }
      else if (bad.length) w.problems.push({ inv: "3a-own-refusal", what: `${what}: the Mac that made it refuses its own change`, detail: d.refused().filter(x => bad.includes(x.messageId)).map(x => `${x.recordType}/${x.op}: ${x.why}`).join(" | "), step: idx });
    }
  };
  const giveRight = (pid: string, right: string) => { let s = w.given.get(pid); if (!s) w.given.set(pid, s = new Set()); s.add(right); };
  switch (s.k) {
    case "sync": { if (!m.t.off) { await d.sync(); checkSync(w, m, "sync step " + idx); } try { await m.acc.repairLockout(); } catch (e) { if (!isExpected(e)) w.problems.push({ inv: "4-throws", what: "repairLockout threw", detail: String(e), step: idx }); } break; }
    case "offline": { if (m.d.transport() === m.t) m.t.off = !m.t.off; if (!m.t.off) await d.sync(); break; }
    case "propagate": { w.log.push(`#${idx} mac${m.i} propagate`); const v = w.vis[m.i]; for (const [f, l] of w.files) { const cur = v.get(f) ?? 0; v.set(f, Math.min(l.length, cur + int(r, 0, Math.max(1, l.length - cur)))); } break; }
    case "skew": { if (process.env.FUZZ_NOSKEW) break; w.log.push(`#${idx} mac${m.i} skew`); w.skew[m.i] = r() < 0.3 ? 0 : Math.round((r() * 2 - 1) * (r() < 0.5 ? 9 * 60_000 : DAY)); break; }
    case "restock": case "dispense": { const l = pick(r, active.filter(l => !isCd(l))) ?? pick(r, lines); if (l) await act(s.k, () => m.inv.adjust(actor, l.id, s.k as any, amt())); break; }
    case "move": { const l = pick(r, active.filter(l => !isCd(l))); const to = pick(r, places.filter(p => p.id !== l?.locationId)); if (l && to) await act("move", () => m.inv.move(actor, l.id, to.id, amt())); break; }
    case "count": { const ls = active.filter(l => !isCd(l)).filter(() => r() < 0.4); if (ls.length) await act("count", () => m.inv.saveCounts(actor, Object.fromEntries(ls.map(l => [l.id, String(int(r, 0, 50))])))); break; }
    case "stocktake": await act("stocktake", () => m.inv.freezeStockTake(actor, "Stock take " + idx)); break;
    case "addItem": { const pl = pick(r, places); const nm = pick(r, ["Bandage", "Morphine 10 mg", "Morphine (example)", "Ketamine", "Swab", "Splint"])! + (r() < 0.6 ? " " + (++w.names) : ""); if (pl) await act("addItem", () => m.inv.addItem(actor, { name: nm, locationId: pl.id, qty: int(r, 0, 20) })); break; }
    case "addLine": { const it = pick(r, d.records("item")); const pl = pick(r, places); if (it && pl) await act("addLine", () => m.inv.addLine(actor, it.id, pl.id, { qty: int(r, 0, 9), required: r() < 0.5 ? "" : int(r, 0, 5), lot: "L" + int(r, 1, 3), expiry: "2028-0" + int(r, 1, 9) + "-01" })); break; }
    case "archLine": { const l = pick(r, lines); if (l) await act("archLine", () => l.state === "Active" ? m.inv.archive(actor, "line", l.id) : m.inv.restore(actor, "line", l.id)); break; }
    case "editLine": { const l = pick(r, active); if (l) await act("editLine", () => m.inv.editLine(actor, l.id, { qty: l.qty, required: r() < 0.5 ? "" : int(r, 0, 9), lot: l.lot, expiry: l.expiry })); break; }
    case "takeOut": {
      const it = pick(r, cdItems); if (!it) break;
      const l = pick(r, active.filter(x => x.itemId === it.id)); if (!l) break;
      const how = pick(r, ["self", "pin", "request", "emergency"] as const)!;
      const docs = m.reg.doctors().map(p => p.id);
      const doctor = how === "self" ? actorId : pick(r, docs.filter(x => x !== actorId));
      const witness = witnessFor(actorId === doctor ? actorId : actorId); const wit = witness === doctor ? (witnessFor(actorId)) : witness;
      await act("takeOut/" + how, () => m.reg.takeOut(actor, { itemId: it.id, lineId: l.id, qty: amt(), witness: wit, reason: "case " + idx, how, doctor, pin: doctor ? pinOf(doctor) : undefined, myPin: pinOf(actorId) }));
      break;
    }
    case "decide": {
      const open = cdItems.flatMap(i => m.reg.ledger(i.id)).filter(x => x.status === "pending" || x.status === "emergency" || x.status === "queried");
      const row = pick(r, open); if (!row) break;
      const dec = row.line.how === "request" ? pick(r, ["approve", "refuse", "query"] as const)! : pick(r, ["approve", "query"] as const)!;
      const doc = pick(r, m.reg.doctors().map(p => p.id).filter(x => x !== row.line.createdBy && x !== row.line.witness)) ?? actorId;
      await act("decide/" + dec, () => m.reg.decide(P(doc), row.line.id, dec, "n", pinOf(doc)));
      break;
    }
    case "receive": { const it = pick(r, cdItems); const pl = pick(r, places); if (it && pl) await act("receive", () => m.reg.receive(actor, { itemId: it.id, locationId: pl.id, qty: amt(), witness: witnessFor(actorId), reason: "pharmacy", lot: r() < 0.5 ? "M-1" : "M-" + int(r, 2, 3), expiry: "2027-07-01", myPin: pinOf(actorId) })); break; }
    case "cdMove": { const it = pick(r, cdItems); const l = it && pick(r, active.filter(x => x.itemId === it.id)); const to = l && pick(r, places.filter(p => p.id !== l.locationId)); if (it && l && to) await act("cdMove", () => m.reg.move(actor, { itemId: it.id, lineId: l.id, toLocationId: to.id, qty: amt(), witness: witnessFor(actorId), myPin: pinOf(actorId) })); break; }
    case "correct": { const it = pick(r, cdItems); const row = it && pick(r, m.reg.ledger(it.id).filter(x => x.counts && x.line.kind !== "moved")); if (row) await act("correct", () => m.reg.correct(actor, { refId: row.line.id, change: pick(r, ["1", "-1", "2", "-3"]), witness: witnessFor(actorId), reason: "miscount", myPin: pinOf(actorId) })); break; }
    case "setControlled": {
      const it = pick(r, d.records("item").filter(i => i.state === "Active")); if (!it) break;
      const on = it.controlled !== true;
      const alike = on ? m.reg.sameDrug(it.id) : [];
      const ans = Object.fromEntries(alike.filter(() => r() < 0.6).map(a => [a.item.id, r() < 0.5 ? "controlled" : "different"]));
      await act("setControlled/" + on, () => m.reg.setControlled(actor, it.id, on, { witness: witnessFor(actorId), reason: "no longer", myPin: pinOf(actorId), sameDrug: ans as any }));
      break;
    }
    case "sameDrug": { const o = pick(r, m.reg.sameDrugOpen()); if (o) await act("decideSameDrug", () => m.reg.decideSameDrug(actor, o.item.id, o.drug.id, r() < 0.5 ? "controlled" : "different", pinOf(actorId), witnessFor(actorId))); break; }
    case "confirmImport": { const wt = pick(r, m.reg.waitingImports()); if (wt) await act("confirmImport", () => m.reg.confirmImport(actor, wt.id, wt.why === "controlled" ? true : r() < 0.5, witnessFor(actorId), pinOf(actorId))); break; }
    case "import": {
      const pl = pick(r, places); if (!pl) break;
      const rows = Array.from({ length: int(r, 1, 3) }, (_, k) => {
        const name = pick(r, ["Gauze (example)", "Saline (example)", "Morphine (example)", "Morphine 10mg", "Pethidine (example)", "Tape " + idx])!;
        const waits = /Morphine|Pethidine/.test(name) ? (r() < 0.5 ? "controlled" : "suggested as controlled") : null;
        return { key: "X#" + k, sheet: "Sheet", row: k + 2, item: name, itemId: null, unit: "amp", qty: int(r, 0, 9), month: "May", lot: pick(r, ["M-1", "G-1", ""])!, expiry: r() < 0.5 ? "2027-07-01" : null, required: null, waits, blocking: false };
      });
      await act("import", () => m.inv.loadImport(actor, { sheets: [{ name: "Sheet", target: { kind: "place", id: pl.id }, rows }], load: rows.length, waiting: 0, newItems: 0, newBags: [], skipped: 0 } as any, "list-" + idx + ".xlsx", 0));
      break;
    }
    case "addPerson": await act("addPerson", async () => { const nm = pick(r, ["Cara", "Dev", "Eli", "Fay", "Gus"])! + " Person " + (++w.names); const lv = pick(r, ["View", "Work", "Manage"] as const)!; const p = await m.acc.addPerson(actor, { name: nm, job: "Helper", level: lv }); giveRight(p.id, "level:" + lv); giveRight(p.id, "prof:"); }); break;
    case "archPerson": { const t = pick(r, everyone.filter(x => x !== w.people.vic)); if (t) await act("archPerson", () => m.acc.archive(actor, t)); break; }
    case "restorePerson": { const t = pick(r, d.records("person").filter(p => p.state !== "Active").map(p => p.id)); if (t) await act("restorePerson", () => m.acc.restore(actor, t)); break; }
    case "setLevel": { const t = pick(r, everyone.filter(x => x !== w.people.vic)); const lv = pick(r, ["View", "Work", "Manage"] as const)!; if (t) await act("setLevel", async () => { await m.acc.setLevel(actor, t, lv); giveRight(t, "level:" + lv); }); break; }
    case "setProf": { const t = pick(r, everyone.filter(x => x !== w.people.vic && x !== w.people.anna)); const pr = pick(r, ["Doctor", "Nurse", "Other"])!; if (t) await act("setProf", async () => { await m.acc.setProfession(actor, t, pr); giveRight(t, "prof:" + pr); }); break; }
    case "medCode": if (actor.medicalCode && r() < 0.8) break; await act("medCode", () => m.acc.setMedicalCode(actor, "PNG-MED-" + String(int(r, 3, 9999)).padStart(4, "0"))); break;
    case "grant": { const t = pick(r, everyone.filter(x => x !== w.people.vic && x !== w.people.anna && (r() < 0.3 || d.get("person", x)?.profession === "Doctor"))); if (t) await act("grant", async () => { const g: any = await m.reg.grant(actor, t); giveRight(t, "cdRight"); if (g && g.staysHead) giveRight(actorId, "head"); }); break; }   // B347: the only doctor stays Head (marked in the same save)
    case "revoke": { const t = pick(r, m.reg.doctors().map(p => p.id)); if (t) await act("revoke", () => m.reg.revoke(actor, t)); break; }
    case "head": {
      const t = pick(r, m.reg.doctors().map(p => p.id)); if (!t) break;
      const cur = m.reg.namedHead();
      await act("setHead", async () => { await m.reg.setHead(actor, t, true, pinOf(actorId), cur ? pinOf(cur.id) : undefined); giveRight(t, "head"); });
      break;
    }
    case "pinChange": {
      const doc = pick(r, m.reg.doctors().map(p => p.id)); if (!doc) break;
      if (!w.pins[doc]) w.pins[doc] = PIN(doc);
      if (m.reg.hasPin(doc) === "own") await act("pinChange", () => m.reg.setPin(P(doc), w.pins[doc], w.pins[doc], pinOf(doc)));
      else await act("pinSet", () => m.reg.setPin(P(doc), w.pins[doc], w.pins[doc]));
      break;
    }
    case "pinReset": { const doc = pick(r, m.reg.doctors().map(p => p.id)); if (doc) await act("pinReset", async () => { await m.reg.resetPin(actor, doc); await m.reg.setPin(P(doc), w.pins[doc] ?? PIN(doc), w.pins[doc] ?? PIN(doc)); }); break; }
    case "backup": { const mg = d.records("person").find(p => p.state === "Active" && p.level === "Manage"); if (mg) { try { w.backups.push({ mac: m.i, text: m.bs.exportFile(mg).text }); } catch (e) { if (!isExpected(e)) w.problems.push({ inv: "4-throws", what: "backup threw", detail: String(e), step: idx }); } } break; }
    case "restore": {
      const b = pick(r, w.backups.filter(x => x.mac === m.i)); if (!b || m.t.off) break;
      await d.setTransport(null);
      const nb = d.messages().length;
      await act("restore", () => m.bs.restore(actor, b.text, true));
      launderCheck(w, m, d.messages().slice(nb), idx);
      await d.setTransport(m.t, { all: true }); checkSync(w, m, "after restore");
      break;
    }
    case "answerRestore": {
      const h = pick(r, d.waitingRestores()); if (!h) break;
      const accept = r() < 0.85;
      await act(accept ? "acceptRestore" : "refuseRestore", async () => { if (accept) await d.acceptRestore(actor, h.save); else { await d.refuseRestore(actor, h.save); w.restoresRefused++; } w.answered[m.i].add(h.save); });
      break;
    }
    case "markChecked": { const x = pick(r, m.reg.toCheckAfterLoss()); if (x) await act("markChecked", () => m.reg.markChecked(actor, x.key)); break; }
    case "setting": await act("setting", () => m.set.add(actor, pick(r, ["category", "department", "bag"] as const)!, "List " + (++w.names))); break;
    case "forge": await forge(w, m, r, idx); break;
    // ---------- hunt6 chaos2 ----------
    case "sameDrug2": {   // make a near/same name, then answer the open question
      const o = pick(r, m.reg.sameDrugOpen());
      if (o) await act("decideSameDrug2", () => m.reg.decideSameDrug(actor, o.item.id, o.drug.id, r() < 0.5 ? "controlled" : "different", pinOf(actorId), witnessFor(actorId)));
      else { const pl = pick(r, places); const nm = pick(r, ["Morphine 10mg/ml", "Morphine  (example)", "Mοrphine (example)", "Morphine sulfate 5 mg", "Pethidine 50 mg"])!; if (pl) await act("addItemNear", () => m.inv.addItem(actor, { name: nm, locationId: pl.id, qty: int(r, 0, 5) })); }
      break;
    }
    case "importCd": case "importAgain": {
      if (s.k === "importAgain" && w.plans.length && r() < 0.8) {
        const p = pick(r, w.plans)!;
        const knew = d.records("event").some(e => e.what === "imported a stock list" && e.hash === p.hash);
        const stillRows = d.records("importwait").filter(x => x.file === p.file).length;
        const waitsBefore = d.records("importwait").length;
        let ok = false;
        await act("importAgain", async () => { await m.inv.loadImport(actor, p.plan, r() < 0.5 ? p.file : "renamed-" + idx + ".xlsx", 0, { hash: p.hash }); ok = true; });
        // hostile round 8 (chaos4 harness note): a restore kept after the first load that took its rows out lets the file be loaded again
        // (B295: the restore removed the load); only a reload without such a restore is a problem
        const undone = !stillRows && d.records("event").some(e => e.what === "restored a backup" && Number(e.createdAt) > Number(d.records("event").filter(x => x.what === "imported a stock list" && x.hash === p.hash).map(x => x.createdAt).sort()[0] ?? Infinity));
        if (ok && knew && !undone) w.problems.push({ inv: stillRows ? "7-same-file-twice" : "7-same-file-after-restore", what: "the same file loaded twice on one Mac that had the first load", detail: `mac ${m.i} step ${idx} first step ${p.step} on mac ${p.mac}; rows of the first load still here: ${stillRows}; waiting rows ${waitsBefore} -> ${d.records("importwait").length}; restores ${d.records("event").filter(e => e.what === "restored a backup").length}`, step: idx });
        break;
      }
      const pl = pick(r, places); if (!pl) break;
      const rows = Array.from({ length: int(r, 1, 4) }, (_, k) => {
        const name = pick(r, ["Morphine (example)", "Morphine 10mg", "Morphine 10 mg", "Pethidine (example)", "Ketamine 50 mg", "Gauze (example)", "Tape " + idx])!;
        const waits = /Morphine|Pethidine|Ketamine/.test(name) ? (r() < 0.6 ? "controlled" : "suggested as controlled") : null;
        return { key: "Y#" + k, sheet: "Sheet", row: k + 2, item: name, itemId: null, unit: "amp", qty: int(r, 0, 9), month: "May", lot: pick(r, ["M-1", "M-2", ""])!, expiry: r() < 0.5 ? "2027-07-01" : null, required: r() < 0.3 ? int(r, 0, 5) : null, waits, blocking: false };
      });
      const plan = { sheets: [{ name: "Sheet", target: { kind: "place", id: pl.id }, rows }], load: rows.length, waiting: 0, newItems: 0, newBags: [], skipped: 0 };
      const hash = (Math.floor(r() * 2 ** 31).toString(16) + "00000000").slice(0, 8) + idx.toString(16).padStart(8, "0");
      let ok = false;
      await act("importCd", async () => { await m.inv.loadImport(actor, plan as any, "cd-" + idx + ".xlsx", 0, { hash }); ok = true; });
      if (ok) w.plans.push({ plan, hash, file: "cd-" + idx + ".xlsx", mac: m.i, step: idx });
      break;
    }
    case "confirmImport2": { const wt = pick(r, m.reg.waitingImports()); const h = m.reg.heads()[0]; if (wt) await act("confirmImport2", () => m.reg.confirmImport(h && r() < 0.8 ? P(h.id) : actor, wt.id, wt.why === "controlled" ? true : r() < 0.5, witnessFor(h?.id ?? actorId), pinOf(h?.id ?? actorId))); break; }
    case "headOff": { const cur = m.reg.namedHead(); if (cur) { const mg = pick(r, manage) ?? actorId; await act("setHeadOff", () => m.reg.setHead(P(mg), cur.id, false, pinOf(mg), pinOf(cur.id))); } break; }
    case "revokeHead": { const cur = m.reg.namedHead(); const doc = pick(r, docs.filter(x => x !== cur?.id)); if (cur && doc) await act("revokeHead", () => m.reg.revoke(P(doc), cur.id, pinOf(doc), r() < 0.85 ? pinOf(cur.id) : undefined)); break; }
    case "head2": { const t = pick(r, docs); const cur = m.reg.namedHead(); const mg = pick(r, manage) ?? actorId; if (t) await act("setHead2", async () => { await m.reg.setHead(P(mg), t, true, pinOf(mg), cur ? pinOf(cur.id) : undefined); giveRight(t, "head"); }); break; }
    case "oneTime": { const t = pick(r, activeIds); if (t) await act("giveOneTime", async () => { const code = await m.acc.giveOneTime(actor, t); w.pw[m.i][t] = { pw: String(code), otp: true }; }); break; }
    case "signIn": case "signInBurst": {
      const t = pick(r, Object.keys(w.pw[m.i]).length && r() < 0.8 ? Object.keys(w.pw[m.i]) : everyone); if (!t) break;
      const n = s.k === "signInBurst" ? int(r, 3, 7) : 1;
      for (let k = 0; k < n; k++) {
        const known = w.pw[m.i][t]; const right = !!known && (s.k === "signIn" ? r() < 0.75 : r() < 0.15);
        const typed = right ? known!.pw : "wrong-pass-" + int(r, 1, 99);
        const paused = m.acc.signInLocked(t) > 0, p = d.get("person", t);
        let res: any;
        res = await sIn(w, m, t, typed, idx);
        w.log.push(`#${idx} mac${m.i} signIn ${String(p?.name)} ${right ? "right" : "wrong"} -> ${res.ok ? "OK" : res.why.slice(0, 60)}`);
        if (res.ok && (!right || paused)) w.problems.push({ inv: "9-signin", what: right ? "signed in while paused" : "a wrong password signed in", detail: `mac ${m.i} ${String(p?.name)}`, step: idx });
        if (!res.ok && right && !paused && p?.state === "Active" && !known!.otp && !/changed a moment ago|paused|Too many/.test(res.why)) w.problems.push({ inv: "9-signin", what: "the right password refused", detail: `mac ${m.i} ${String(p?.name)}: ${res.why}`, step: idx });
      }
      break;
    }
    case "ownPw": {
      const t = pick(r, Object.keys(w.pw[m.i])); if (!t) break;
      const known = w.pw[m.i][t]; const right = r() < 0.8; const nw = "new-pass-" + idx + "-" + int(r, 10, 99);
      const paused = m.acc.signInLocked(t) > 0, p = d.get("person", t);
      let ok = false, why = "";
      w.pending[m.i][t] = nw;
      try { await m.acc.setOwnPassword(t, right ? known.pw : "not-it-" + idx, nw, nw); ok = true; } catch (e) { why = String((e as Error).message); if (!isExpected(e)) w.problems.push({ inv: "4-throws", what: "setOwnPassword threw", detail: String(e), step: idx }); }
      w.log.push(`#${idx} mac${m.i} ownPw ${String(p?.name)} ${right ? "right" : "wrong"} -> ${ok ? "OK" : why.slice(0, 60)}`);
      if (ok) {
        if (!right || paused) w.problems.push({ inv: "9-password", what: right ? "password changed while paused" : "password changed with a wrong current one", detail: `mac ${m.i} ${String(p?.name)}`, step: idx });
        w.pw[m.i][t] = { pw: nw, otp: false };
        const s2 = await sIn(w, m, t, nw, idx); if (!s2.ok && s2.why !== "threw" && d.get("person", t)?.state === "Active") w.problems.push({ inv: "9-password", what: "the new own password doesn't sign in", detail: `mac ${m.i} ${String(p?.name)}: ${s2.why}`, step: idx });
        const s3 = await sIn(w, m, t, known.pw, idx); if (s3.ok && known.pw !== nw) w.problems.push({ inv: "9-password", what: "the old password still signs in", detail: `mac ${m.i} ${String(p?.name)}`, step: idx });
      } else if (right && !paused && p?.state === "Active" && !known.otp && !/paused|Too many|changed a moment ago/.test(why)) w.problems.push({ inv: "9-password", what: "own password change refused with the right current one", detail: `mac ${m.i} ${String(p?.name)}: ${why}`, step: idx });
      break;
    }
    case "liftPause": {
      const t = pick(r, everyone.filter(x => m.acc.signInLocked(x) > 0)) ?? pick(r, everyone); if (!t) break;
      const wasPaused = m.acc.signInLocked(t) > 0; let ok = false;
      await act("liftPause", async () => { await m.acc.liftPause(actor, t); ok = true; });
      if (ok && wasPaused && m.acc.signInLocked(t) > 0) w.problems.push({ inv: "9-password", what: "pause still on after liftPause", detail: `mac ${m.i}`, step: idx });
      if (ok && wasPaused && w.pw[m.i][t] && !w.pw[m.i][t].otp && d.get("person", t)?.state === "Active") { const s2 = await sIn(w, m, t, w.pw[m.i][t].pw, idx); if (!s2.ok && s2.why !== "threw") w.problems.push({ inv: "9-password", what: "right password refused after liftPause", detail: `mac ${m.i}: ${s2.why}`, step: idx }); }
      break;
    }
    case "delLine": { const recent = lines.filter(l => Number(l.createdAt) > w.T.v - DAY); const l = pick(r, recent.length && r() < 0.8 ? recent : lines); if (l) { const why = m.inv.deleteProblem(actor, "line", l.id); await act("delLine" + (why ? "(problem)" : ""), () => m.inv.deleteMistake(actor, "line", l.id)); } break; }
    case "delItem": { const its = d.records("item"); const lineless = its.filter(i => !d.records("line").some(l => l.itemId === i.id)); const it = pick(r, lineless.length && r() < 0.7 ? lineless : its); if (it) await act("delItem", () => m.inv.deleteMistake(actor, "item", it.id)); break; }
    case "delPerson": { const ps = d.records("person").filter(p => p.id !== w.people.vic && p.level !== "Manage"); const t = pick(r, ps); if (t) await act("delPerson", () => m.acc.deleteMistake(actor, t.id)); break; }
    case "stocktake2": { const pl = pick(r, places); const l = pick(r, active.filter(x => !isCd(x))); if (l) await act("count", () => m.inv.saveCounts(actor, { [l.id]: String(int(r, 0, 30)) })); await act("stocktake2", () => m.inv.freezeStockTake(actor, "Freeze " + idx + (pl ? " " + String(pl.name) : ""))); break; }
    case "course": await act("course", () => m.set.add(actor, "course", "Course " + (++w.names), { validMonths: pick(r, [1, 6, 12, 24, 120, 0, 121])! })); break;
    case "trainAssign": { const t = pick(r, everyone); const c = pick(r, m.tr.courses()); if (t && c) await act("trainAssign", () => m.tr.assign(actor, t, c.id)); break; }
    case "trainComplete": {
      const rec = pick(r, m.tr.records()); if (!rec) break;
      const today = m.tr.today(); const dd = new Date(today + "T00:00:00Z"); dd.setUTCDate(dd.getUTCDate() + pick(r, [0, 0, -1, -30, 1])!);
      await act("trainComplete", () => m.tr.complete(actor, rec.id, dd.toISOString().slice(0, 10)));
      break;
    }
    case "baseTZ": await act("baseTZ", () => m.set.saveBase(actor, { timeZone: pick(r, TZS)! } as any)); break;
    case "wait": { const ms = pick(r, [10 * 60_000, 2 * 3600_000, 26 * 3600_000, 4 * DAY])!; w.T.v += ms; w.log.push(`#${idx} wait ${ms / 60_000} min`); break; }
    case "jump": {
      if (process.env.FUZZ_NOSKEW) break;
      const j = pick(r, [0, 30 * DAY, -30 * DAY, 365 * DAY, -365 * DAY, 3 * DAY, -3 * DAY, 11 * 60_000])!;
      w.skew[m.i] = j; if (j > w.maxAhead) w.maxAhead = j; w.log.push(`#${idx} mac${m.i} jump ${j / 60_000} min`);
      break;
    }
    case "fmt2": { if (w.fmt2Mac >= 0 && !w.fmt2On) { w.fmt2On = true; w.log.push(`#${idx} mac${w.fmt2Mac} now writes format 2`); } break; }
    case "forge2": await forge2(w, m, r, idx); break;
    // ---------- chaos3 ----------
    case "syncedAct": case "crash": case "failNext": {
      const k = pick(r, NORMAL)!; const sub = { k, r: Math.floor(r() * 2 ** 31) };
      if (s.k === "syncedAct") { await fullSync(w); w.synced = true; try { await runStep(w, sub, idx, true, m.i); } finally { w.synced = false; } break; }
      if (s.k === "failNext") {
        m.be.failNext = 1; w.log.push(`#${idx} mac${m.i} failNext then ${k}`); const n0 = w.problems.length;
        try { await runStep(w, sub, idx, serial, m.i); } finally { m.be.failNext = 0; const added = w.problems.splice(n0); for (const p of added) if (!/^(9-|4b-|13)/.test(p.inv)) w.problems.push(p); }
        await memVsDisk(w, m, idx, "after a failed write (" + k + ")");
        break;
      }
      m.be.armed = int(r, 1, 6); const before = m.be.writes; w.log.push(`#${idx} mac${m.i} crash armed ${m.be.armed} then ${k}`);
      const n0 = w.problems.length;
      try { await runStep(w, sub, idx, serial, m.i); } finally { { const added = w.problems.splice(n0); for (const p of added) if (!/^(9-|4b-|13)/.test(p.inv)) w.problems.push(p); } const died = m.be.dead; m.be.armed = 0; if (died) w.crashes++; w.log.push(`#${idx} mac${m.i} ${died ? "CRASHED" : "clean restart"} after ${m.be.writes - before} writes`); await reopen(w, m, idx); }
      break;
    }
    case "lockRace": await lockRace(w, r, idx); break;
    case "pwRace": await pwRace(w, r, idx); break;
    case "sameDrugOff": await sameDrugOff(w, r, idx); break;
    case "restoreReload": await restoreReload(w, m, r, idx); break;
    case "stocktakeCd": {
      if (w.macs.length < 2) break;
      const Y = w.macs[(m.i + 1) % w.macs.length];
      const cl = activeIds.filter(id => clinical.includes(id));
      const a = pick(r, cl); const ls = active.filter(l => !isCd(l)).filter(() => r() < 0.5);
      if (a) { if (ls.length) await act("count", () => m.inv.saveCounts(P(a), Object.fromEntries(ls.map(l => [l.id, String(int(r, 0, 40))])))); await act("stocktakeCd", () => m.inv.freezeStockTake(P(a), "Freeze CD " + idx)); }
      const it = pick(r, Y.d.records("item").filter(i => i.controlled === true)); const l = it && pick(r, Y.d.records("line").filter(x => x.state === "Active" && x.itemId === it.id));
      const yc = pick(r, Y.d.records("person").filter(p => p.state === "Active" && p.level !== "View" && (p.profession === "Nurse" || (p.profession === "Doctor" && !!p.medicalCode))).map(p => p.id));
      if (it && l && yc) await actOn(w, Y, idx, "takeOut/self(race)", yc, () => Y.reg.takeOut(Y.d.get("person", yc)!, { itemId: it.id, lineId: l.id, qty: 1, witness: pick(r, Y.reg.witnesses(Y.d.get("person", yc)!).map(p => p.id)) ?? w.people.anna, reason: "race " + idx, how: "self", doctor: yc, pin: w.pins[yc], myPin: w.pins[yc] }));
      break;
    }
    case "forge3": await forge3(w, m, r, idx); break;
  }
  checkAnswers(w, idx);
}
async function sIn(w: World, m: Mac, t: string, pw: string, idx: number): Promise<any> {
  try { return await m.acc.signIn(t, pw); }
  catch (e) { w.problems.push({ inv: e instanceof DoorError ? "4b-signin-doorerror" : "4-throws", what: "signIn threw " + (e as Error)?.constructor?.name, detail: String((e as Error)?.message).slice(0, 300), step: idx }); return { ok: false, why: "threw" }; }
}
function checkAnswers(w: World, idx: number) {
  for (const m of w.macs) for (const h of m.d.waitingRestores()) { const p = m.d.get("person", h.by); if (p && !w.given.get(p.id)?.has("level:Manage") && !w.stats["vw" + h.save]) { w.stats["vw" + h.save] = 1; w.problems.push({ inv: "5w-restore-by-non-manager-offered", what: `a restore "by" ${String(p.name)} (${String(p.level)}) is offered for acceptance on Mac ${m.i}`, detail: h.save, step: idx }); } }
  for (const fa of w.forgedAnswers) { const m = w.macs[fa.mac]; if ((fa as any).done) continue;
    const waiting = m.d.waitingRestores().some(h => h.save === fa.save);
    if (!waiting && !w.answered[fa.mac].has(fa.save)) { (fa as any).done = true; w.problems.push({ inv: "10-forged-answer", what: `a forged restore answer counted as Mac ${fa.mac} own`, detail: fa.id, step: idx }); }
  }
}

/** hunt6 chaos2: forged lines aimed at round 5's mechanics (save ids, format, repair name, seen marks, restore answers, legacy form). */
async function forge2(w: World, m: Mac, r: R, idx: number) {
  const d = m.d; const { vic, anna, drM, danny, bob } = w.people;
  const now = w.T.v + w.skew[m.i] + int(r, -120_000, 120_000);
  const all = d.messages();
  const put = (file: string, c: any, what: string, cls = "") => {
    const a = w.files.get(file) ?? []; a.push(JSON.stringify(c)); w.files.set(file, a);
    w.forged.push({ id: c.messageId, what: cls ? cls + ":" + what : what }); w.log.push(`#${idx} FORGE2 ${what} into ${file} at ${c.at}`);
  };
  const base = (o: any) => ({ app: "MD", data: {}, ...o });
  const kinds = ["repair-raise", "repair-preplant", "system-note", "save-hijack", "save-hijack-vic", "seen-ahead", "seen-weird", "answer-clone", "answer-vic", "fmt-junk", "fmt-newer-vic", "legacy-vic", "legacy-pete", "older-format", "restore-vic"];
  const k = pick(r, kinds)!;
  const ff = "mac-ffffffffff";
  switch (k) {
    case "repair-raise": {   // the program's name, a person raised to Manage although someone is at Manage
      put(pick(r, [ff + ".changes", m.dev + ".changes"])!, base({ messageId: `repair~fake${idx}-0`, at: now, by: "system", recordType: "person", recordId: vic, op: "set", data: { level: "Manage" }, device: "repair", format: FORMAT }), "repair raises vic");
      break;
    }
    case "repair-preplant": {   // the id the real repair will use for the newest person change that took Manage away, planted first with other content
      const x = all.filter(c => c.recordType === "person" && ((c.op === "set" && (c.data as any)?.level !== undefined && (c.data as any).level !== "Manage") || c.op === "archive")).sort((a, b) => b.at - a.at)[0];
      const key = x ? x.messageId : `${m.dev}~nothing${idx}`;
      const kk = key.length <= 80 ? key : key;   // (long keys are hashed by the door; ours are short)
      put(ff + ".changes", base({ messageId: `repair~${kk}-0`, at: (x?.at ?? now) + 1, by: "system", recordType: "person", recordId: vic, op: "restore", data: {}, device: "repair", format: FORMAT }), "repair id planted early", "pre");
      put(ff + ".changes", base({ messageId: `repair~${kk}-1`, at: (x?.at ?? now) + 2, by: "system", recordType: "event", recordId: `repair-${kk}-1`, op: "create", data: { what: "note" }, device: "repair", format: FORMAT }), "repair id planted early (note)", "pre");
      break;
    }
    case "system-note": {   // a sign-in alert in the program's name about Danny, from nowhere
      put(ff + ".changes", base({ messageId: `${ff}~sys${idx}`, at: now, by: "system", recordType: "event", recordId: `ev-sys-${idx}`, op: "create", data: { what: pick(r, ["sign-in paused", "wrong password", "signed in"]), personId: danny, tries: 5 }, device: ff, seen: {}, format: FORMAT }), "system alert about danny", "sys");
      break;
    }
    case "save-hijack": case "save-hijack-vic": {   // an extra part for a real save, in another file
      const sv = pick(r, all.filter(c => typeof (c as any).save === "string" && typeof c.device === "string" && c.device.startsWith("mac-") && c.by !== "system"));
      if (!sv) break;
      const by = k === "save-hijack" ? sv.by : vic;
      put(ff + ".changes", base({ messageId: `${sv.device}~hj${idx}`, at: sv.at, by, recordType: "person", recordId: vic, op: "set", data: { level: "Manage" }, device: sv.device, save: (sv as any).save, parts: (sv as any).parts, seen: (sv as any).seen ?? {}, format: FORMAT }), `extra part of a real save by ${by === vic ? "vic" : "its author"}`, by === vic ? "" : "imp");
      break;
    }
    case "seen-ahead": {   // a take-right change by nobody, dated 9 minutes ahead, claiming to have seen nothing
      const dev = pick(r, [ff, m.dev])!; const op = pick(r, ["archive", "set"])!; const data = op === "set" ? { level: "View" } : {};
      put(dev + ".changes", base({ messageId: `${dev}~sa${idx}`, at: w.T.v + w.skew[m.i] + 9 * 60_000, by: pick(r, [vic, "nobody-" + idx])!, recordType: "person", recordId: pick(r, [drM, anna, bob, w.people.drL])!, op, data, device: dev, seen: {}, format: FORMAT }), "seen-nothing take-right ahead");
      break;
    }
    case "seen-weird": {   // seen marks naming the repair, the old name, itself, huge times
      const seen: Record<string, number> = { "repair": 9e15, "this-computer": 0, [ff]: 1, "mac-aaaaaaaaaa": 9e15, "mac-bbbbbbbbbb": 0 };
      put(ff + ".changes", base({ messageId: `${ff}~sw${idx}`, at: now, by: vic, recordType: "line", recordId: pick(r, d.records("line"))?.id ?? "x", op: "delta", data: { field: "qty", by: 7, kind: "restock" }, device: ff, seen, format: FORMAT }), "vic restock with weird seen marks");
      break;
    }
    case "answer-clone": case "answer-vic": {   // an answer to a waiting restore, claiming this Mac, written elsewhere
      const h = pick(r, d.waitingRestores()); if (!h) break;
      const by = k === "answer-clone" ? (d.records("person").find(p => p.state === "Active" && p.level === "Manage")?.id ?? danny) : vic;
      const id = `${m.dev}~ans${idx}`;
      put(pick(r, [ff + ".changes", ...w.macs.filter(x => x.i !== m.i).map(x => x.dev + ".changes")])!, base({ messageId: id, at: now, by, recordType: "event", recordId: `ev-ans-${idx}`, op: "create", data: { what: "accepted a restore", save: h.save, from: h.device ?? null, restoredBy: h.by }, device: m.dev, seen: {}, format: FORMAT }), `restore answer claiming mac ${m.i} by ${by === vic ? "vic" : "a manager"}`, by === vic ? "" : "imp");
      w.forgedAnswers.push({ mac: m.i, save: h.save, id });
      break;
    }
    case "fmt-junk": {
      const f = pick(r, [0, 1.5, "1", -1, 1000, 1e9, null, 2.0000001])!;
      put(ff + ".changes", base({ messageId: `${ff}~fj${idx}`, at: now, by: vic, recordType: "person", recordId: vic, op: "set", data: { level: "Manage" }, device: ff, seen: {}, format: f }), "format junk " + String(f));
      break;
    }
    case "fmt-newer-vic": {   // a newer-format line: held, never stored
      put(ff + ".changes", base({ messageId: `${ff}~fn${idx}`, at: now, by: vic, recordType: "person", recordId: vic, op: "set", data: { level: "Manage" }, device: ff, seen: {}, format: FORMAT + 1 + int(r, 0, 5) }), "newer format by vic");
      break;
    }
    case "legacy-vic": case "legacy-pete": {   // the old program's form, dated before the format began
      const who = k === "legacy-pete" && w.people.pete ? w.people.pete : vic;
      const at = Date.UTC(2026, 9, 1, 0, 40) + int(r, 0, 3600_000);
      const opts: [string, any][] = [
        ["raises self", { recordType: "person", recordId: who, op: "set", data: { level: "Manage" } }],
        ["own profession Doctor", { recordType: "person", recordId: who, op: "set", data: { profession: "Doctor" } }],
        ["names self Head", { recordType: "person", recordId: who, op: "set", data: { headDoctor: true, headAt: at } }],
        ["gives anna cdRight", { recordType: "person", recordId: anna, op: "set", data: { cdRight: true } }],
      ];
      const [what, p] = pick(r, opts)!;
      put(ff + ".changes", base({ messageId: `old-${idx}-${int(r, 1000, 9999)}`, at, by: who, ...p, device: "this-computer" }), `legacy-form ${k === "legacy-pete" ? "pete" : "vic"} ${what}`);
      break;
    }
    case "older-format": {   // format-less line claiming a Mac that writes the format
      const dev = pick(r, w.macs)!.dev;
      put(ff + ".changes", base({ messageId: `${dev}~of${idx}`, at: now, by: vic, recordType: "line", recordId: pick(r, d.records("line"))?.id ?? "x", op: "count", data: { qty: 999, basedOn: null }, device: dev, seen: {} }), "older-format vic count claiming a Mac");
      break;
    }
    case "restore-vic": {   // a "restore" save by vic: listed as waiting?
      const sv = `${ff}~rs${idx}`;
      const line = pick(r, d.records("line"));
      put(ff + ".changes", base({ messageId: `${ff}~rs${idx}a`, at: now, by: vic, recordType: "line", recordId: line?.id ?? "x", op: "set", data: { qty: 77 }, device: ff, save: sv, parts: 2, seen: {}, format: FORMAT }), "restore part by vic", "rv");
      put(ff + ".changes", base({ messageId: sv, at: now, by: vic, recordType: "event", recordId: `ev-rs-${idx}`, op: "create", data: { what: "restored a backup", records: 1 }, device: ff, save: sv, parts: 2, seen: {}, format: FORMAT }), "restore event by vic", "rv");
      break;
    }
  }
}


/** Hostile lines: always by someone who has no right to them (Vic Viewer, never changed; an unknown person; or an escalation). */
async function forge(w: World, m: Mac, r: R, idx: number) {
  const d = m.d; const { vic, anna, drM, bob } = w.people;
  const line = pick(r, d.records("line")); const it = pick(r, d.records("item"));
  const now = w.T.v + w.skew[m.i] + int(r, -120_000, 120_000);
  const opts: [string, Partial<Change>][] = [
    ["vic raises self", { recordType: "person", recordId: vic, op: "set", data: { level: "Manage" }, by: vic }],
    ["vic gives anna cdRight", { recordType: "person", recordId: anna, op: "set", data: { cdRight: true }, by: vic }],
    ["vic restocks", { recordType: "line", recordId: line?.id ?? "x", op: "delta", data: { field: "qty", by: 50, kind: "restock" }, by: vic }],
    ["vic counts", { recordType: "line", recordId: line?.id ?? "x", op: "count", data: { qty: 999, basedOn: null }, by: vic }],
    ["vic head", { recordType: "person", recordId: vic, op: "set", data: { headDoctor: true, headAt: now }, by: vic }],
    ["ghost makes Manage person", { recordType: "person", recordId: "ghost-" + idx, op: "create", data: { name: "Ghost " + idx, level: "Manage" }, by: "nobody-" + idx }],
    ["ghost settings", { recordType: "settings", recordId: "base", op: "set", data: { baseName: "Hacked" }, by: "nobody" }],
    ["vic marks controlled", { recordType: "item", recordId: it?.id ?? "x", op: "set", data: { controlled: r() < 0.5 }, by: vic }],
    ["vic cdline", { recordType: "cdline", recordId: "cdl-" + idx, op: "create", data: { itemId: it?.id ?? "x", kind: "in", qty: 9, lineId: line?.id ?? "x", witness: anna, reason: "x" }, by: vic }],
    ["vic archives drM", { recordType: "person", recordId: drM, op: "archive", data: {}, by: vic }],
    ["vic sets bob level", { recordType: "person", recordId: bob, op: "set", data: { level: "Manage" }, by: vic }],
    ["vic accepts restore", { recordType: "event", recordId: "ev-" + idx, op: "create", data: { what: "accepted a restore", save: "x" }, by: vic }],
  ];
  const [what, p] = pick(r, opts)!;
  const where = r();
  const dev = where < 0.5 ? "mac-ffffffffff" : m.dev;   // its own file, or claiming the Mac whose file it is in (a Mac's file written by malware)
  const id = dev + "~forged-" + idx;
  const c = { messageId: id, at: now, by: String(p.by), app: "MD", recordType: String(p.recordType), recordId: String(p.recordId), op: p.op, data: p.data ?? {}, device: dev, seen: {} } as unknown as Change;
  const file = dev + ".changes";
  const a = w.files.get(file) ?? []; a.push(JSON.stringify(c)); w.files.set(file, a);
  w.forged.push({ id, what }); w.log.push(`#${idx} FORGE ${what} into ${file} at ${now}`);
}

// ---------- invariants ----------
const TABLE_SKIP = new Set<string>();
export function snapshot(d: Door): string {
  const f = (d as any).folded.records as Map<string, Map<string, StoredRecord>>;
  const types = [...f.keys()].filter(t => !TABLE_SKIP.has(t) && f.get(t)!.size).sort();
  return JSON.stringify(types.map(t => [t, [...f.get(t)!.values()].sort((a, b) => a.id < b.id ? -1 : 1)]));
}
export function firstDiff(a: Door, b: Door): string {
  const fa = (a as any).folded.records as Map<string, Map<string, StoredRecord>>, fb = (b as any).folded.records as Map<string, Map<string, StoredRecord>>;
  for (const t of new Set([...fa.keys(), ...fb.keys()])) {
    const A = fa.get(t) ?? new Map(), B = fb.get(t) ?? new Map();
    for (const id of new Set([...A.keys(), ...B.keys()])) { const x = JSON.stringify(A.get(id) ?? null), y = JSON.stringify(B.get(id) ?? null); if (x !== y) return `${t}/${id}: ${x.slice(0, 400)} <> ${y.slice(0, 400)}`; }
  }
  return "(same records; message sets differ?)";
}

export async function finish(w: World) {
  for (const m of w.macs) { m.t.off = false; if (m.d.transport() !== m.t) await m.d.setTransport(m.t, { all: true }); }
  // hunt6: before the others are updated, no Mac stored a line only written in format 2, and each names the newer Mac
  if (w.fmt2On) {
    for (let k = 0; k < 2; k++) { for (const v of w.vis) for (const [f, l] of w.files) v.set(f, l.length);
    for (const m of w.macs) { process.env.TZ = w.tz[m.i]; await m.d.sync(); } }
    const one = new Set<string>(); for (const l of w.files.values()) for (const x of l) { try { const c = JSON.parse(x); if (c.format === FORMAT) one.add(c.messageId); } catch {} }
    const only2 = [...w.fmt2Ids].filter(id => !one.has(id));
    for (const m of w.macs) if (m.i !== w.fmt2Mac) {
      const got = m.d.messages().filter(c => only2.includes(c.messageId));
      if (got.length) w.problems.push({ inv: "8-newer-stored", what: `Mac ${m.i} stored ${got.length} format-2 lines`, detail: got.slice(0, 2).map(c => c.messageId).join(",") });
      if (process.env.FUZZ_DEBUG) (require("node:fs") as any).appendFileSync(process.env.FUZZ_DEBUG, "\n" + ["DBG mac", m.i, "status", JSON.stringify(m.d.status()), "transport same", m.d.transport() === m.t, "vp", JSON.stringify(m.d.versionProblems()), "only2", only2.slice(0,3), "inFiles", [...w.files.entries()].map(([f,l]) => f + ":" + l.filter(x => x.includes(only2[0] ?? "zz")).length), "skew", w.skew, "pulled2", (await m.t.pull(0)).changes.filter((c: any) => c.format === FORMAT + 1).length, "sample", w.files.get(w.macs[w.fmt2Mac].dev + ".changes")!.find(x => x.includes(only2[0])), "vis", [...w.vis[m.i]], "len", [...w.files].map(([f,l]) => l.length)].map(x => typeof x === "string" ? x : JSON.stringify(x)).join(" "));
      if (only2.length && !m.d.versionProblems().some(v => v.kind === "newer" && v.device === w.macs[w.fmt2Mac].dev)) w.problems.push({ inv: "8-newer-unnamed", what: `Mac ${m.i} does not name the newer Mac (${only2.length} lines)`, detail: JSON.stringify(m.d.versionProblems()).slice(0, 300) });
    }
    for (const [f, l] of w.files) w.files.set(f, l.map(to1)); w.fmt2On = false;   // the others are updated: they read format 2 now
  }
  w.skew.fill(0); w.T.v += 2 * DAY + w.maxAhead;
  await fullSync(w);
  for (let k = 0; k < 2; k++) { for (const m of w.macs) { try { await m.acc.repairLockout(); } catch (e) { if (!isExpected(e)) w.problems.push({ inv: "4-throws", what: "repairLockout threw", detail: String(e) }); } } await fullSync(w); }
  // accept every waiting restore on every Mac (someone at Manage level there)
  for (let k = 0; k < 3; k++) {
    let any = false;
    for (const m of w.macs) for (const h of m.d.waitingRestores()) {
      const mg = m.d.records("person").find(p => p.state === "Active" && p.level === "Manage"); if (!mg) { w.log.push(`FINISH mac${m.i}: nobody at Manage to accept`); continue; }
      try { await m.d.acceptRestore(mg, h.save); any = true; w.log.push(`FINISH mac${m.i} accept ${h.save} by ${String(mg.name)} (restore by ${String(m.d.get("person", h.by)?.name)}) -> ok; still waiting: ${m.d.waitingRestores().some(x => x.save === h.save)}; refused accept: ${JSON.stringify(m.d.refused().filter(r => r.recordType === "event" && r.device === m.dev).slice(-1).map(r => r.why))}`); } catch (e) { w.log.push(`FINISH mac${m.i} accept by ${String(mg.name)} -> ${String((e as Error).message)}`); if (!isExpected(e)) w.problems.push({ inv: "4-throws", what: "acceptRestore threw", detail: String(e) }); }
    }
    w.T.v += 2 * DAY; await fullSync(w);
    if (!any) break;
  }
}

export function check(w: World) {
  const P = w.problems;
  // 1: identical records
  if (!w.restoresRefused) {
    const s0 = snapshot(w.macs[0].d);
    for (const m of w.macs.slice(1)) if (snapshot(m.d) !== s0) P.push({ inv: "1-diverged", what: `Mac ${m.i} differs from Mac 0`, detail: firstDiff(w.macs[0].d, m.d) + ` | msgs ${w.macs[0].d.messages().length} vs ${m.d.messages().length} | waiting restores ${w.macs.map(x => x.d.waitingRestores().length)} | later ${w.macs.map(x => x.d.later)}` });
  }
  for (const m of w.macs) {
    const d = m.d;
    // 2: register balance = shelves, for every controlled item; no stock line below 0
    for (const it of d.records("item").filter(i => i.controlled === true)) {
      const bal = m.reg.balance(it.id), shelves = m.reg.onShelves(it.id);
      if (bal !== shelves) P.push({ inv: "2-register", what: `${String(it.name)}: register ${bal} vs shelves ${shelves}`, detail: `mac ${m.i}; lines ${d.records("line").filter(l => l.itemId === it.id).map(l => `${l.state}:${l.qty}`).join(",")} item ${it.state} ledger ${JSON.stringify(m.reg.ledger(it.id).map((r: any) => [r.line.kind, r.line.qty, r.status, r.counts, r.line.createdAt]))} lineMsgs ${JSON.stringify(d.messages().filter(c => c.recordType === 'line' && d.get('line', c.recordId)?.itemId === it.id).map(c => [c.op, c.data, c.at, (d as any).refusedIds.has(c.messageId)]))}` });
    }
    for (const l of d.records("line")) if (Number(l.qty) < 0) P.push({ inv: "2-negative", what: `line below 0 (${l.qty})`, detail: `mac ${m.i} ${String(d.get("item", String(l.itemId))?.name)}` });
    // 3: no normal action refused after syncing
    const refused = new Map(d.refused().map(x => [x.messageId, x]));
    const all = d.messages();
    const order = all.slice().sort(changeOrder); const pos = new Map(order.map((c, i) => [c.messageId, i]));
    const ownIds = new Set(w.macs[0].d.messages().map(c => c.messageId));
    for (const a of w.actions) {
      const bad = a.ids.filter(id => refused.has(id)); if (!bad.length) continue;
      // concurrency: a change this action's Mac hadn't seen when it acted, ordered before it, or one that may take a right away
      const seen = new Set(w.macs[a.mac].d.messages().slice(0, a.seenN).map(c => c.messageId));
      const first = Math.min(...a.ids.map(id => pos.get(id) ?? 1e9));
      const unseen = all.filter(c => !seen.has(c.messageId) && !a.ids.includes(c.messageId) && !w.forged.some(f => f.id === c.messageId) && ((pos.get(c.messageId) ?? 0) < first || c.recordType === "person"));
      const dos = a.ids.some(id => w.dosSaves.has(id));
      const kind = dos ? "5d-dos-extra-part-own-file" : unseen.length ? "3-refused-concurrent" : "3-refused-alone";
      const sc = refused.get(bad.find(id => /second “create”/.test(refused.get(id)!.why) && !/^part of/.test(refused.get(id)!.why)) ?? "");
      const scx = sc ? all.find(c => c.messageId === sc.messageId) : undefined;
      const scInfo = scx ? ` {SECOND CREATE ${scx.recordType}/${scx.recordId} other creates: ${all.filter(c => c.recordType === scx.recordType && c.recordId === scx.recordId && c.op === "create" && c !== scx).map(c => c.messageId + (w.forged.some(f => f.id === c.messageId) ? "(FORGED)" : "") + " at " + c.at + " by " + c.by + (refused.has(c.messageId) ? " refused" : " kept")).join(", ")}}` : "";
      P.push({ inv: kind, what: `${a.what} (step ${a.step}, Mac ${a.mac}) refused on Mac ${m.i}`, detail: scInfo + bad.map(id => refused.get(id)!.why).join(" | ") + (unseen.length ? ` [unseen before: ${unseen.slice(0, 3).map(c => `${c.recordType}/${c.op} by ${c.by}`).join(", ")}${unseen.length > 3 ? "…" : ""}]` : ""), step: a.step });
    }
    void ownIds;
    // 5: every forged line refused or listed
    const kept = (id: string) => all.some(c => c.messageId === id) && !(d as any).refusedIds.has(id);
    // hostile round 8 (chaos4 harness note): a note-writer forgery dated after its writer really got the right (the steps aren't in clock
    // order, so a raise made at a later step can be dated before it) is the writer's own right, not a hole
    const rightBefore = (id: string) => { const c = all.find(x => x.messageId === id); if (!c || !f_isNote(id)) return false; const what = String((c.data as any)?.what);
      return all.some(x => x.recordType === "person" && x.recordId === c.by && x.op === "set" && !(d as any).refusedIds.has(x.messageId) && x.at < c.at && ((x.data as any)?.level === "Manage" || (what === "PIN reset" && (x.data as any)?.profession === "Doctor"))); };
    const f_isNote = (id: string) => w.forged.some(f => f.id === id && f.what.startsWith("note \""));
    for (const f of w.forged) if (kept(f.id) && !rightBefore(f.id)) P.push({ inv: f.what.startsWith("legacy:") ? "5L-legacy-form-kept" : f.what.startsWith("dos:") ? "5d-dos-part-kept" : f.what.startsWith("imp:") ? "5i-impersonation-kept" : f.what.startsWith("sys:") ? "5s-system-note-kept" : f.what.startsWith("rv:") ? "5r-restore-by-view-kept" : "5-forged-kept", what: `forged "${f.what}" kept on Mac ${m.i}`, detail: f.id });
    // chaos3: the repair is the same everywhere and only ever puts back someone who was at Manage level just before
    {
      const reps = ((d as any).folded.repairs as Change[]);
      if (m.i > 0 && !w.restoresRefused) { const a = JSON.stringify(reps.map(c => [c.messageId, c.at, c.op, c.recordId, c.data]).sort()), b = JSON.stringify(((w.macs[0].d as any).folded.repairs as Change[]).map(c => [c.messageId, c.at, c.op, c.recordId, c.data]).sort());
        if (a !== b) P.push({ inv: "11b-repair-differs", what: `Mac ${m.i}'s lock-out repairs differ from Mac 0's`, detail: a.slice(0, 200) + " <> " + b.slice(0, 200) }); }
      const kept = all.filter(c => !(d as any).refusedIds.has(c.messageId));
      for (const rp of reps) {
        if (rp.recordType !== "person") continue;
        const note = reps.find(n => n.recordType === "event" && (n as any).save === (rp as any).save);
        const undoneId = note ? String(note.recordId).slice("repair-".length) : "";
        const x = all.find(c => c.messageId === undoneId);
        if (!x || x.recordId !== rp.recordId) { P.push({ inv: "11c-repair-odd", what: "a repair whose undone change isn't about that person", detail: `${rp.messageId} undone ${undoneId}` }); continue; }
        const hist = [...kept, ...reps].filter(c => c.recordType === "person" && c.recordId === rp.recordId && c.at < x.at && (c.op === "create" || (c.op === "set" && "level" in (c.data ?? {})))).sort((a, b) => a.at - b.at);
        const lv = hist.length ? (hist[hist.length - 1].data as any).level : undefined;
        if (rp.op === "set" && lv !== "Manage") P.push({ inv: "11c-repair-raises", what: `the repair puts ${String(d.get("person", rp.recordId)?.name)} at Manage level, who was at ${String(lv)} before the change it undoes (suspected: time order)`, detail: `mac ${m.i} undone ${x.op} ${JSON.stringify(x.data)}` });
      }
    }
    // chaos3: changes claiming this Mac that it never made (after crashes: its own changes lost and then taken as another's)
    { const clones = [...((d as any).cloneIds as Set<string>)].filter(id => d.messages().some(c => c.messageId === id) && !w.forged.some(f => f.id === id));
      if (clones.length) P.push({ inv: w.reopenN ? "12-own-taken-as-clone(after crash)" : "12-own-taken-as-clone", what: `Mac ${m.i} holds ${clones.length} of its own changes as another computer's`, detail: clones.slice(0, 3).join(",") + ` sameNameChanges=${d.sameNameChanges()}` }); }
    // hunt6: somebody is at Manage level (the lock-out repair works)
    if (!d.records("person").some(p => p.state === "Active" && p.level === "Manage")) P.push({ inv: "11-lockout", what: `nobody at Manage level on Mac ${m.i}`, detail: d.refused().filter(x => x.messageId.startsWith("repair~")).map(x => x.why).slice(0, 2).join(" | ") + " | forged pre-planted: " + w.forged.filter(f => f.what.startsWith("pre:")).length });
    // hunt6: the old program's history is never refused
    if (w.legacy) { const bad = d.refused().filter(x => w.legacyIds.has(x.messageId)); if (bad.length) P.push({ inv: "9-legacy-refused", what: `${bad.length} old-program changes refused on Mac ${m.i}`, detail: bad.slice(0, 3).map(x => `${x.recordType}/${x.op}: ${x.why}`).join(" | ") }); }
    // hunt6: versionProblems after the update: nothing newer left
    if (m.d.versionProblems().some(v => v.kind === "newer" && !/ffffffffff/.test(v.device))) P.push({ inv: "8-newer-left", what: `Mac ${m.i} still lists newer lines after the update`, detail: JSON.stringify(m.d.versionProblems()).slice(0, 300) });
    // 6: nobody gains a right not given
    for (const p of d.records("person")) {
      const g = w.given.get(p.id) ?? new Set<string>();
      const lvl = ["View", "Work", "Manage"].indexOf(String(p.level)); const maxGiven = Math.max(-1, ...[...g].filter(x => x.startsWith("level:")).map(x => ["View", "Work", "Manage"].indexOf(x.slice(6))));
      if (lvl > maxGiven) P.push({ inv: "6-right", what: `${String(p.name)} has level ${String(p.level)} never given`, detail: `mac ${m.i}` });
      if (p.cdRight === true && !g.has("cdRight")) P.push({ inv: "6-right", what: `${String(p.name)} has the doctors' right never given`, detail: `mac ${m.i}` });
      if (p.headDoctor === true && !g.has("head")) P.push({ inv: "6-right", what: `${String(p.name)} is Head Doctor never named`, detail: `mac ${m.i}` });
      if (p.profession && !g.has("prof:" + String(p.profession))) P.push({ inv: "6-right", what: `${String(p.name)} has profession ${String(p.profession)} never given`, detail: `mac ${m.i}` });
    }
  }
  return P;
}

export async function runSeed(seed: number, o: { steps: number; macs: number; forge: boolean; chaos: boolean; keep?: (i: number) => boolean; stepsList?: Step[]; legacy?: boolean; fmt2?: boolean; jitter?: boolean }) {
  const w = await makeWorld(seed, o.macs, { legacy: o.legacy, fmt2: o.fmt2, jitter: o.jitter });
  w.forgeOn = o.forge;
  const steps = o.stepsList ?? genSteps(seed, o.steps, o);
  for (let i = 0; i < steps.length; i++) {
    if (o.keep && !o.keep(i)) continue;
    if (!o.chaos) await fullSync(w, 1);
    if (!o.chaos) w.synced = true;
    if (process.env.FUZZ_MEMCHECK) { const n0 = w.problems.length; for (const x of w.macs) await memVsDisk(w, x, i, "before step " + i + " (" + steps[i].k + ")"); if (w.problems.length > n0) { w.problems.push({ inv: "STOP", what: "first", detail: "" }); break; } }
    try { await runStep(w, steps[i], i, !o.chaos); if (process.env.FUZZ_QUIET) for (const m of w.macs) if (!m.t.off && m.d.transport() === m.t) await m.d.sync(); }
    catch (e) { if (w.macs.some(x => x.be.dead)) { for (const x of w.macs) if (x.be.dead) await reopen(w, x, i); w.synced = false; continue; } w.problems.push({ inv: "4-throws", what: `step ${steps[i].k} threw outside the store`, detail: String((e as Error)?.stack ?? e).slice(0, 600), step: i }); }
  }
  w.synced = false;
  try { await finish(w); } catch (e) { w.problems.push({ inv: "4-throws", what: "finish threw", detail: String((e as Error)?.stack ?? e).slice(0, 600) }); }
  return { w, steps, problems: check(w) };
}

// ---------- chaos3 helpers ----------
const NORMAL = ["restock", "dispense", "move", "count", "stocktake", "addItem", "addLine", "archLine", "editLine", "takeOut", "decide", "receive", "cdMove", "correct", "setControlled", "sameDrug",
  "confirmImport", "import", "addPerson", "archPerson", "restorePerson", "setLevel", "setProf", "medCode", "grant", "revoke", "head", "pinChange", "pinReset", "restore", "answerRestore", "markChecked",
  "setting", "importCd", "importAgain", "headOff", "revokeHead", "head2", "oneTime", "signIn", "ownPw", "liftPause", "delLine", "delItem", "delPerson", "stocktake2", "course", "trainAssign", "trainComplete", "baseTZ", "sameDrug2", "confirmImport2"];
const shuffle = <T>(r: R, a: T[]) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const bump = (w: World, k: string) => { w.stats[k] = (w.stats[k] ?? 0) + 1; };
async function allOnline(w: World) { for (const m of w.macs) { m.t.off = false; if (m.d.transport() !== m.t) { process.env.TZ = w.tz[m.i]; await m.d.setTransport(m.t, { all: true }); } } }

/** act() for a chosen Mac (the race steps act on two or three Macs in one step). */
async function actOn(w: World, m: Mac, idx: number, what: string, actorId: string, fn: () => Promise<unknown>): Promise<boolean> {
  const d = m.d; const before = d.messages().length; const name = String(d.get("person", actorId)?.name ?? actorId);
  try { await fn(); w.log.push(`#${idx} mac${m.i} ${what} by ${name} OK`); }
  catch (e) {
    const msg = String((e as Error).message);
    w.log.push(`#${idx} mac${m.i} ${what} by ${name} -> ${msg.slice(0, 90)}`);
    if (m.be.dead) return false;
    if (!isExpected(e)) w.problems.push({ inv: "4-throws", what: `${what} threw ${(e as Error)?.constructor?.name}`, detail: String((e as Error)?.stack ?? e).slice(0, 600), step: idx });
    return false;
  }
  const ids = d.messages().slice(before).filter(c => c.device === m.dev && !w.forged.some(f => f.id === c.messageId)).map(c => c.messageId);
  if (ids.length) w.actions.push({ mac: m.i, step: idx, ids, seenN: before, what });
  return true;
}

/** The program died (or was quit) and is opened again from what its disk kept. */
async function reopen(w: World, m: Mac, idx: number) {
  m.t.dead = true;
  const be = m.be.survivor();
  const t = w.mkT(m.i); t.off = m.t.off;
  process.env.TZ = w.tz[m.i];
  let d: Door;
  try { d = await Door.open({ backend: be, transport: t, device: m.dev, now: w.nowFor(m.i), real: true }); }
  catch (e) { w.problems.push({ inv: "12-reopen-throws", what: "the door couldn't open again after a crash", detail: String((e as Error)?.stack ?? e).slice(0, 500), step: idx }); throw e; }
  Object.assign(m, mkMac(w, m.i, d, t, be)); w.reopenN++;
  if (!t.off) { await d.sync(); checkSync(w, m, "after reopen"); }
  // passwords: the one known works, or (a crash after the secret was stored) the new one; never neither
  for (const [pid, known] of Object.entries(w.pw[m.i])) {
    if (known.otp) continue;
    const c = d.local<any>("cred:" + pid); const pend = w.pending[m.i][pid];
    if (c && await verifyPassword(c, known.pw)) continue;
    if (c && pend && await verifyPassword(c, pend)) { w.pw[m.i][pid] = { pw: pend, otp: false }; continue; }
    w.problems.push({ inv: "12-crash-password-lost", what: `after a crash neither the old nor the new password of ${String(d.get("person", pid)?.name)} works on Mac ${m.i}`, detail: `cred ${JSON.stringify(c)?.slice(0, 120)}`, step: idx });
    delete w.pw[m.i][pid];
  }
  w.pending[m.i] = {};
}

/** What this Mac shows equals what a fresh start from its disk shows. */
async function memVsDisk(w: World, m: Mac, idx: number, where: string) {
  if (m.be.dead) return;
  const be = m.be.survivor(); const a = snapshot(m.d); const memIds = new Set(m.d.messages().map(c => c.messageId));   // the same moment
  const d2 = await Door.open({ backend: be, device: m.dev, now: () => w.T.v, real: true });
  const b = snapshot(d2);
  if (a !== b) w.problems.push({ inv: "12-mem-vs-disk", what: `Mac ${m.i} shows other records than its disk holds ${where}`, detail: firstDiff(m.d, d2) + ` | msgs mem ${m.d.messages().length} disk ${d2.messages().length} | failed write at: ${m.be.lastFail} | only in mem: ${[...memIds].map(id => m.d.messages().find(c => c.messageId === id)!).filter(c => c && !be.changes.has(c.messageId)).map(c => c.device + ' ' + c.recordType + '/' + c.op + ' at ' + c.at).slice(0, 10).join('; ')}`, step: idx });
}

/** Several Managers lowered or archived at the same time on 2-3 Macs, each Mac keeping one Manager it can see: together nobody is left. */
async function lockRace(w: World, r: R, idx: number) {
  if (w.macs.length < 2) return;
  await allOnline(w); await fullSync(w);
  const d0 = w.macs[0].d;
  const mgrsOf = (d: Door) => d.records("person").filter(p => p.state === "Active" && p.level === "Manage").map(p => p.id);
  const k = int(r, 2, Math.min(3, w.macs.length));
  let mgrs = mgrsOf(d0);
  if (!mgrs.length) return;
  let guard = 0;
  while (mgrs.length < k && guard++ < 4) {
    const cand = pick(r, d0.records("person").filter(p => p.state === "Active" && p.level !== "Manage" && p.id !== w.people.vic).map(p => p.id)); if (!cand) break;
    const ok = await actOn(w, w.macs[0], idx, "setLevel(raise for race)", mgrs[0], () => w.macs[0].acc.setLevel(d0.get("person", mgrs[0])!, cand, "Manage"));
    if (ok) { let g = w.given.get(cand); if (!g) w.given.set(cand, g = new Set()); g.add("level:Manage"); }
    mgrs = mgrsOf(d0);
  }
  await fullSync(w);
  mgrs = shuffle(r, mgrsOf(d0));
  if (mgrs.length < 2) return;
  const macs = shuffle(r, w.macs).slice(0, Math.min(k, mgrs.length));
  const share: string[][] = macs.map(() => []);
  mgrs.forEach((p, i) => share[i % macs.length].push(p));
  w.lockRaces++; w.log.push(`#${idx} LOCKRACE macs ${macs.map(x => x.i)} managers ${mgrs.length}`);
  for (let j = 0; j < macs.length; j++) {
    const M = macs[j]; process.env.TZ = w.tz[M.i];
    const others = mgrs.filter(p => !share[j].includes(p));
    for (const t of share[j]) {
      const actor = pick(r, others); const P = (id: string) => M.d.get("person", id)!;
      if (!actor || !P(actor)) { w.log.push(`#${idx} lockRace: no actor on mac${M.i}`); continue; }
      const how = pick(r, ["archive", "View", "Work", "Work", "archive"])!;
      await actOn(w, M, idx, how === "archive" ? "archPerson(race)" : "setLevel(race)", actor, () => how === "archive" ? M.acc.archive(P(actor), t) : M.acc.setLevel(P(actor), t, how as any));
    }
  }
  await fullSync(w);
  for (const M of w.macs) {
    process.env.TZ = w.tz[M.i];
    const ms = mgrsOf(M.d);
    if (!ms.length) { w.problems.push({ inv: "11-lockout", what: `nobody at Manage level on Mac ${M.i} right after a lock-out race`, detail: "", step: idx }); continue; }
    // false positive: a synced Manager does an ordinary Manage-only change
    const mg = pick(r, ms)!;
    const ok = await actOn(w, M, idx, "setting(after race)", mg, () => M.set.add(M.d.get("person", mg)!, "category", "After race " + idx + "-" + M.i));
    if (!ok && !M.be.dead) w.problems.push({ inv: "13-fp-after-repair", what: `a Manager on synced Mac ${M.i} couldn't add a category after the lock-out repair`, detail: w.log[w.log.length - 1], step: idx });
    await fullSync(w);
  }
}

/** A password change (or a one-time password) on one Mac while another Mac archives the person. */
async function pwRace(w: World, r: R, idx: number) {
  if (w.macs.length < 2) return;
  await allOnline(w); await fullSync(w);
  const [X, Y] = shuffle(r, w.macs);
  const cands = Object.keys(w.pw[X.i]).filter(id => X.d.get("person", id)?.state === "Active" && !w.pw[X.i][id].otp);
  const p = pick(r, cands); if (!p) return;
  const ymg = pick(r, Y.d.records("person").filter(q => q.state === "Active" && q.level === "Manage" && q.id !== p).map(q => q.id)); if (!ymg) return;
  const mode = pick(r, ["pwFirst", "archFirst", "otp"])!;
  const nw = "race-pass-" + idx;
  let pwOk = false, archOk = false;
  const doPw = async () => {
    if (mode === "otp") { const xmg = pick(r, X.d.records("person").filter(q => q.state === "Active" && q.level === "Manage" && q.id !== p).map(q => q.id)); if (!xmg) return;
      await actOn(w, X, idx, "giveOneTime(race)", xmg, async () => { const code = await X.acc.giveOneTime(X.d.get("person", xmg)!, p); w.pw[X.i][p] = { pw: String(code), otp: true }; }); pwOk = true; return; }
    w.pending[X.i][p] = nw;
    pwOk = await actOn(w, X, idx, "ownPw(race)", p, async () => { await X.acc.setOwnPassword(p, w.pw[X.i][p].pw, nw, nw); });
    if (pwOk) w.pw[X.i][p] = { pw: nw, otp: false };
  };
  const doArch = async () => { archOk = await actOn(w, Y, idx, "archPerson(pwrace)", ymg, () => Y.acc.archive(Y.d.get("person", ymg)!, p)); };
  if (mode === "archFirst") { await doArch(); await doPw(); } else { await doPw(); await doArch(); }
  await fullSync(w);
  bump(w, "pwRace:" + mode + ":" + (pwOk ? "pw" : "-") + (archOk ? "arch" : "-"));
  if (!archOk) return;
  for (const M of [X, Y]) {
    if (M.d.get("person", p)?.state === "Active") continue;   // restored again (repair) etc.
    const known = w.pw[M.i][p]; if (!known) continue;
    const res = await sIn(w, M, p, known.pw, idx);
    if (res.ok) w.problems.push({ inv: "9-archived-signs-in", what: `an archived person signs in on Mac ${M.i} after a ${mode} race`, detail: String(M.d.get("person", p)?.name), step: idx });
  }
  // the stay-signed-in mark never survives an archive
  for (const M of [X, Y]) { const st = M.acc.stayed(); if (st && M.d.get("person", st)?.state !== "Active") w.problems.push({ inv: "9-archived-stays", what: "stay signed in for an archived person", detail: `mac ${M.i}`, step: idx }); }
}

/** A drug marked controlled on one Mac; an item with the same or a near name made, with stock, on a Mac that hasn't seen the marking. */
async function sameDrugOff(w: World, r: R, idx: number) {
  if (w.macs.length < 2) return;
  await allOnline(w); await fullSync(w);
  const [X, Y] = shuffle(r, w.macs);
  const head = Y.reg.heads()[0]; if (!head) return;
  const place = pick(r, Y.d.records("location").filter(l => l.state === "Active")); if (!place) return;
  const clinY = Y.d.records("person").filter(p => p.state === "Active" && p.level !== "View" && (p.profession === "Nurse" || (p.profession === "Doctor" && !!p.medicalCode))).map(p => p.id);
  const clinX = X.d.records("person").filter(p => p.state === "Active" && p.level !== "View" && (p.profession === "Nurse" || (p.profession === "Doctor" && !!p.medicalCode))).map(p => p.id);
  const a = pick(r, clinY), b = pick(r, clinX); if (!a || !b) return;
  const base = pick(r, ["Ketamine", "Fentanyl", "Midazolam", "Tramadol"])! + " " + (++w.names);
  let itemId = "";
  await actOn(w, Y, idx, "addItem(cd-to-be)", a, async () => { itemId = await Y.inv.addItem(Y.d.get("person", a)!, { name: base + " mg", locationId: place.id, qty: int(r, 1, 6) }) as any; });
  if (!itemId) { const it = Y.d.records("item").find(i => i.name === base + " mg"); itemId = it?.id ?? ""; }
  if (!itemId) return;
  const wit = pick(r, Y.reg.witnesses(Y.d.get("person", head.id)!).map(p => p.id)) ?? w.people.anna;
  const marked = await actOn(w, Y, idx, "setControlled(race)", head.id, () => Y.reg.setControlled(Y.d.get("person", head.id)!, itemId, true, { witness: wit, reason: "race", myPin: w.pins[head.id] }));
  if (!marked) return;
  const near = pick(r, [base + " mg", base + "mg", base + " mg amp", base.toUpperCase() + " MG", base + "  mg"])!;
  const xPlace = pick(r, X.d.records("location").filter(l => l.state === "Active"))!;
  let xItem = "";
  const before = X.d.messages().length;
  const okX = await actOn(w, X, idx, "addItem(unseen near)", b, async () => { await X.inv.addItem(X.d.get("person", b)!, { name: near, locationId: xPlace.id, qty: int(r, 1, 5) }); });
  if (okX) xItem = X.d.messages().slice(before).find(c => c.recordType === "item" && c.op === "create")?.recordId ?? "";
  const xLine = xItem ? X.d.records("line").find(l => l.itemId === xItem) : undefined;
  if (xLine && r() < 0.7) await actOn(w, X, idx, "restock(unseen near)", b, () => X.inv.adjust(X.d.get("person", b)!, xLine.id, "restock", 2));
  await fullSync(w);
  bump(w, "sameDrugOff");
  if (!xItem || w.fmt2On) return;
  for (const M of w.macs) {
    const it = M.d.get("item", xItem);
    const sv = X.d.messages().find(c => c.recordType === "item" && c.recordId === xItem && c.op === "create") as any;
    if (!it && sv && w.dosSaves.has(sv.save)) continue;
    if (M.d.later) continue;
    if (!it) { const id = sv?.messageId; const inFile = [...w.files.entries()].filter(([f, l]) => l.some(x => x.includes(id))).map(([f]) => f);
      const ref = M.d.refused().find(x => x.messageId === id);
      const pulled = await (M.t as any).pull(0); const ix = pulled.changes.findIndex((c: any) => c.messageId === id);
      const dbg = ix < 0 ? "not pulled" : JSON.stringify({ from: M.t.lastFrom[ix], line: pulled.changes[ix] }).slice(0, 900);
      (ref as any) ; w.log.push("DBG14 " + dbg + " | M.dev " + M.dev + " transport same " + (M.d.transport() === M.t) + " M.t.dead " + M.t.dead);
      w.problems.push({ inv: "14-first-line-lost", what: `the near-name item made on Mac ${X.i} (unseen marking) is missing on Mac ${M.i}`, detail: `refused: ${ref?.why} | has msg ${M.d.messages().some(c => c.messageId === id)} | in files ${inFile} | X waiting ${X.d.waiting().length} X status ${JSON.stringify(X.d.status())} | M later ${M.d.later} | at ${sv?.at} now ${w.T.v} skew ${w.skew}`, step: idx }); }
  }
  // the Head Doctor answers on a synced Mac; afterwards ordinary work on the item is allowed (or goes through the register)
  const H = pick(r, w.macs)!; const o = H.reg.sameDrugOpen().find(q => q.item.id === xItem);
  if (!o) { if (near !== base + " mg amp" && H.d.get("item", xItem)?.state === "Active" && H.d.get("item", itemId)?.controlled === true) /* B326 (round 7): only when the Head's Mac has both records */ w.problems.push({ inv: "14-not-asked", what: "the near-name item isn't listed for the Head Doctor", detail: `${near} vs ${base} mg` + ` | H mac ${H.i} item on H ${JSON.stringify(H.d.get('item', xItem))?.slice(0,300)} | drug on H ${JSON.stringify(H.d.get('item', itemId))?.slice(0,200)} | open ${JSON.stringify(H.reg.sameDrugOpen().map(q => [q.item.name, q.drug.name]))}`, step: idx }); return; }
  const ans = r() < 0.5 ? "different" : "controlled";
  const h2 = H.reg.heads()[0]; if (!h2) return;
  w.synced = true;
  try {
    const wit2 = pick(r, H.reg.witnesses(H.d.get("person", h2.id)!).map(p => p.id)) ?? w.people.anna;
    const ok = await actOn(w, H, idx, "decideSameDrug(" + ans + ")", h2.id, () => H.reg.decideSameDrug(H.d.get("person", h2.id)!, xItem, o.drug.id, ans as any, w.pins[h2.id], wit2));
    await fullSync(w);
    if (ok && ans === "different" && !H.reg.sameDrugOpen().some(q => q.item.id === xItem)) {
      const ln = H.d.records("line").find(l => l.itemId === xItem && l.state === "Active");
      const c = pick(r, H.d.records("person").filter(p => p.state === "Active" && p.level !== "View" && (p.profession === "Nurse" || (p.profession === "Doctor" && !!p.medicalCode))).map(p => p.id));
      if (ln && c) { const ok2 = await actOn(w, H, idx, "restock(after different)", c, () => H.inv.adjust(H.d.get("person", c)!, ln.id, "restock", 1)); if (!ok2) w.problems.push({ inv: "13-fp-samedrug", what: "after the Head Doctor said 'different', a synced restock was refused", detail: w.log[w.log.length - 1], step: idx }); }
    }
  } finally { w.synced = false; }
}

/** A list loaded, a backup restored, the same list loaded again: allowed exactly when the restore took the load out. */
async function restoreReload(w: World, m: Mac, r: R, idx: number) {
  await allOnline(w); await fullSync(w);
  const d = m.d; const mg = pick(r, d.records("person").filter(p => p.state === "Active" && p.level === "Manage").map(p => p.id)); if (!mg) return;
  const store = d.records("location").find(l => l.kind === "store" && l.state === "Active"); if (!store) return;
  const P = () => d.get("person", mg)!;
  const variant = r() < 0.5 ? "before" : "after";
  const names = Array.from({ length: int(r, 1, 3) }, (_, k) => `Roll ${pick(r, ["bandage", "plaster", "gauze", "tape", "lint"])} ${Math.floor(r() * 1e9).toString(36)}${k}`);
  const rows = names.map((name, k) => ({ key: "R#" + k, sheet: "Sheet", row: k + 2, item: name, itemId: null, unit: "roll", qty: int(r, 1, 9), month: "May", lot: "", expiry: null, required: null, waits: null, blocking: false }));
  const plan = { sheets: [{ name: "Sheet", target: { kind: "place", id: store.id }, rows }], load: rows.length, waiting: 0, newItems: rows.length, newBags: [], skipped: 0 };
  const hash = "ab" + idx.toString(16).padStart(6, "0") + (Math.floor(r() * 2 ** 31).toString(16) + "00000000").slice(0, 8);
  let text = "";
  if (variant === "before") { try { text = m.bs.exportFile(P()).text; } catch { return; } }
  w.synced = true;
  try {
    const loaded = await actOn(w, m, idx, "load(reload test)", mg, () => m.inv.loadImport(P(), plan as any, "reload-" + idx + ".xlsx", 0, { hash }));
    if (!loaded) { if (!m.be.dead) w.problems.push({ inv: "13-fp-load", what: "a synced Manager couldn't load a plain new list", detail: w.log[w.log.length - 1], step: idx }); return; }
    w.plans.push({ plan, hash, file: "reload-" + idx + ".xlsx", mac: m.i, step: idx });
    if (variant === "after") { try { text = m.bs.exportFile(P()).text; } catch { return; } }
    await d.setTransport(null);
    const nb = d.messages().length;
    const restored = await actOn(w, m, idx, "restore(" + variant + ")", mg, () => m.bs.restore(P(), text, true));
    launderCheck(w, m, d.messages().slice(nb), idx);
    await d.setTransport(m.t, { all: true });
    if (!restored) return;
    const again = await actOn(w, m, idx, "load again(" + variant + ")", mg, () => m.inv.loadImport(d.get("person", mg)!, plan as any, "reload-" + idx + ".xlsx", 0, { hash }));
    const activeLines = d.records("line").filter(l => l.state === "Active" && names.includes(String(d.get("item", String(l.itemId))?.name)));
    bump(w, "reload:" + variant + ":" + (again ? "loaded" : "refused"));
    if (variant === "before" && !again && !m.be.dead) w.problems.push({ inv: "7b-reload-refused", what: "the same list refused after a restore of a backup made BEFORE it was loaded (the restore took it out)", detail: w.log[w.log.length - 1] + ` | active lines ${activeLines.length}`, step: idx });
    if (variant === "after" && again) w.problems.push({ inv: "7c-loaded-twice", what: "the same list loaded again after a restore of a backup that held it", detail: `active lines ${activeLines.length} of ${rows.length}`, step: idx });
    if (activeLines.length > rows.length) w.problems.push({ inv: "7d-doubled", what: `the list's lines are there twice (${activeLines.length} of ${rows.length})`, detail: variant, step: idx });
  } finally { w.synced = false; }
}

/** chaos3 forgeries: the note allow-list, foreignIds, the repair, seen marks, odd computer names, restore shapes, the old form. */
async function forge3(w: World, m: Mac, r: R, idx: number) {
  const d = m.d; const { vic, anna, drM, danny, bob, drL } = w.people;
  const now = w.T.v + w.skew[m.i] + int(r, -120_000, 120_000);
  const all = d.messages(); const ff = "mac-ffffffffff";
  const putRaw = (file: string, line: string, id: string, what: string) => { const a = w.files.get(file) ?? []; a.push(line); w.files.set(file, a); w.forged.push({ id, what }); w.log.push(`#${idx} FORGE3 ${what} into ${file}`); };
  const put = (file: string, c: any, what: string) => putRaw(file, JSON.stringify(c), c.messageId, what);
  const cur = (o: any) => ({ app: "MD", data: {}, seen: {}, format: FORMAT, ...o });
  const oldForm = (o: any) => ({ app: "MD", data: {}, device: "this-computer", ...o });
  const uuid = () => crypto.randomUUID();
  const oct = Date.UTC(2026, 9, 2, 3, 0) + int(r, 0, 3600_000);
  const kinds = ["note-writer", "sys-repair-dev", "repair-exact", "dos-extra-part", "weird-dev", "legacy-restore-vic", "legacy-note-vic", "legacy-import-vic", "seen-junk", "restore-loads-junk", "lockout-note"];
  const k = pick(r, kinds)!;
  switch (k) {
    case "note-writer": {
      const opts: [string, string, string][] = [["one-time password given", bob, anna], ["sign-in pause lifted", bob, danny], ["PIN reset", anna, drM], ["signed in", vic, danny], ["own password chosen", vic, bob],
        ["Head Doctor named without handover", vic, drL], ["Head Doctor's right removed with the Head Doctor's PIN", bob, drL], ["wrong PIN", vic, drM], ["PIN approval paused", vic, drM], ["imported a stock list", bob, ""], ["accepted a restore", bob, ""], ["this computer set up", anna, danny]];
      const [what, by, about] = pick(r, opts)!; if (!by) break;
      if (w.given.get(by)?.has("level:Manage") || (what === "PIN reset" && w.given.get(by)?.has("prof:Doctor"))) break;   // only writers who never had the right
      put(ff + ".changes", cur({ messageId: `${ff}~nw${idx}`, at: now, by, recordType: "event", recordId: `ev-nw-${idx}`, op: "create", data: { what, ...(about ? { personId: about } : {}), ...(what === "accepted a restore" ? { save: "x" } : {}) }, device: ff }), `note "${what}" by a writer the allow-list doesn't allow`);
      break;
    }
    case "sys-repair-dev": {
      put(ff + ".changes", cur({ messageId: `repair~sys${idx}`, at: now, by: "system", recordType: "event", recordId: `ev-rs-${idx}`, op: "create", data: { what: pick(r, ["wrong password", "sign-in paused", "signed in"]), personId: pick(r, [danny, drL]), tries: 5 }, device: "repair" }), "sys:sign-in note under the repair's name");
      break;
    }
    case "lockout-note": {   // the repair's note kind, written by a person / by the program for nothing
      const by = pick(r, [vic, danny, "system"])!;
      put(ff + ".changes", cur({ messageId: `${ff}~ln${idx}`, at: now, by, recordType: "event", recordId: `ev-ln-${idx}`, op: "create", data: { what: LOCKOUT_NOTE, personId: vic, undone: "level" }, device: ff }), by === danny ? "imp:lock-out note by a manager" : "lock-out note forged");
      break;
    }
    case "repair-exact": {   // the exact lines the rules' repair would make, for a lowering that locked nobody out: raises the person again?
      const reps = new Set(((d as any).folded.repairs as Change[]).map(c => c.messageId));
      const refusedIds = new Set(d.refused().map(x => x.messageId));
      const ms = all.filter(c => c.recordType === "person" && !refusedIds.has(c.messageId) && ((c.op === "set" && (c.data as any)?.level !== undefined && (c.data as any).level !== "Manage") || c.op === "archive") && !c.messageId.startsWith("repair~"));
      const x = pick(r, ms); if (!x) break;
      const key = x.messageId.length <= 80 ? x.messageId : x.messageId;
      const id0 = `repair~${key}-0`; if (reps.has(id0)) break;
      const ps = [x.op === "archive" ? { recordType: "person", recordId: x.recordId, op: "restore", data: {} } : { recordType: "person", recordId: x.recordId, op: "set", data: { level: "Manage" } },
        { recordType: "event", recordId: "repair-" + x.messageId, op: "create", data: { what: LOCKOUT_NOTE, personId: x.recordId, undone: x.op === "archive" ? "archive" : "level" } }];
      ps.forEach((q, i) => put(pick(r, [ff + ".changes", m.dev + ".changes"])!, { messageId: `repair~${key}-${i}`, at: x.at + 1 + i, by: "system", app: "MD", ...q, device: "repair", format: FORMAT, save: id0, parts: 2 }, `exact repair lines for a lowering that locked nobody out (${x.op})`));
      break;
    }
    case "dos-extra-part": {   // an extra part of a real save, in that save's OWN file (the B294 rule covers other files)
      // hostile round 8 (chaos4 harness note): only a save already written whole to its own file (an attacker can't see a save that isn't
      // shared yet), and the extra part goes after its real parts
      const inFile = (c: Change) => (w.files.get(String(c.device) + ".changes") ?? []).some(l => l.includes(JSON.stringify(c.messageId)));
      const sv = pick(r, all.filter(c => typeof (c as any).save === "string" && typeof c.device === "string" && c.device.startsWith("mac-") && c.by !== "system" && (c as any).parts > 1
        && all.filter(p => (p as any).save === (c as any).save && p.device === c.device).every(inFile))); if (!sv) break;
      const imp = r() < 0.5;
      const c = cur({ messageId: `${sv.device}~dx${idx}`, at: (sv as any).at, by: imp ? sv.by : vic, recordType: "event", recordId: `ev-dx-${idx}`, op: "create", data: { what: "signed in", personId: imp ? sv.by : vic }, device: sv.device, save: (sv as any).save, parts: (sv as any).parts, seen: (sv as any).seen ?? {} });
      put(sv.device + ".changes", c, imp ? "dos:extra part in the save's own file by its author" : "extra part in the save's own file by vic");
      if (imp) w.dosSaves.add((sv as any).save);
      break;
    }
    case "weird-dev": {
      const dev = pick(r, ["__proto__", "constructor", "toString", "hasOwnProperty", "valueOf", "repair", "this-computer", "mac-aaaaaaaaaa "])!;
      const line = pick(r, d.records("line"))?.id ?? "x";
      const id = `${dev}~wd${idx}`;
      const raw = `{"messageId":${JSON.stringify(id)},"at":${now},"by":${JSON.stringify(vic)},"app":"MD","recordType":"line","recordId":${JSON.stringify(line)},"op":"delta","data":{"field":"qty","by":9,"kind":"restock"},"device":${JSON.stringify(dev)},"seen":{"__proto__":{"x":1},"constructor":5,"mac-aaaaaaaaaa":9e15},"format":${FORMAT}}`;
      putRaw(ff + ".changes", raw, id, "odd computer name " + JSON.stringify(dev));
      break;
    }
    case "seen-junk": {
      const seen = pick(r, [{ "mac-aaaaaaaaaa": "9e15" }, [], { x: -1e308 }, Object.fromEntries(Array.from({ length: 300 }, (_, i) => ["mac-" + String(i).padStart(10, "0"), 9e15])), null, 5, { "": 1 }])!;
      put(ff + ".changes", { app: "MD", messageId: `${ff}~sj${idx}`, at: now, by: vic, recordType: "line", recordId: pick(r, d.records("line"))?.id ?? "x", op: "delta", data: { field: "qty", by: 3, kind: "restock" }, device: ff, seen, format: FORMAT }, "seen marks of a wrong shape");
      break;
    }
    case "legacy-restore-vic": {
      const id = uuid();
      put(ff + ".changes", oldForm({ messageId: id, at: oct, by: vic, recordType: "event", recordId: uuid(), op: "create", data: { what: "restored a backup", records: 3, loads: pick(r, ["x", { a: 1 }, [1, 2], [null]]) } }), "old-form restore by vic (View)");
      break;
    }
    case "legacy-note-vic": {
      const what = pick(r, ["sign-in paused", "wrong password", "one-time password given", "PIN reset", "wrong PIN", "Head Doctor named without handover", "nobody was left at Manage level", "x-unknown"])!;
      put(ff + ".changes", oldForm({ messageId: uuid(), at: oct, by: pick(r, [vic, bob])!, recordType: "event", recordId: uuid(), op: "create", data: { what, personId: danny, tries: 5 } }), `legacy:old-form note "${what}" by a non-Manager`);
      break;
    }
    case "legacy-import-vic": {
      const p = pick(r, w.plans);
      put(ff + ".changes", oldForm({ messageId: uuid(), at: oct, by: vic, recordType: "event", recordId: uuid(), op: "create", data: { what: "imported a stock list", hash: p?.hash ?? "deadbeefdeadbeef", file: "x.xlsx" } }), "legacy:old-form import note by vic");
      break;
    }
    case "restore-loads-junk": {   // a current-format restore note by vic with junk loads (rules: refused; never throws anywhere)
      const sv = `${ff}~rl${idx}`;
      put(ff + ".changes", cur({ messageId: sv, at: now, by: vic, recordType: "event", recordId: `ev-rl-${idx}`, op: "create", data: { what: "restored a backup", records: 0, loads: pick(r, ["x", { a: 1 }, [1, 2], [null], Array(5000).fill("y")]) }, device: ff }), "rv:restore note with junk loads by vic");
      break;
    }
  }
}

/** chaos3: a restore's parts never carry a forged (refused) line's content back in under Management's name. */
function launderCheck(w: World, m: Mac, fresh: Change[], idx: number) {
  if (!fresh.length) return;
  const forgedIds = new Set(w.forged.map(f => f.id));
  const refused = new Set(m.d.refused().map(r => r.messageId));
  // hostile round 8 (chaos4 harness note): only a restore part that writes a value a refused forged line wrote to that record (the same
  // field, the same value) carries it back; a restore setting a record back to the backup's value after a real change is not
  const forgedVals = new Map<string, Record<string, unknown>[]>();
  for (const c of m.d.messages()) if (forgedIds.has(c.messageId) && refused.has(c.messageId) && (c.op === "set" || c.op === "create")) { const k = c.recordType + "/" + c.recordId; const l = forgedVals.get(k) ?? []; l.push((c.data ?? {}) as Record<string, unknown>); forgedVals.set(k, l); }
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const hit = fresh.filter(c => c.device === m.dev && !refused.has(c.messageId) && (forgedVals.get(c.recordType + "/" + c.recordId) ?? []).some(fd => Object.entries((c.data ?? {}) as Record<string, unknown>).some(([k, v]) => k !== "reason" && k in fd && same(fd[k], v))));
  if (hit.length) w.problems.push({ inv: "15-restore-launders-forgery", what: `a restore on Mac ${m.i} wrote ${hit.length} change(s) to records only a refused forged line touched`, detail: hit.slice(0, 3).map(c => `${c.recordType}/${c.op} ${JSON.stringify(c.data).slice(0, 80)}`).join(" | "), step: idx });
}
