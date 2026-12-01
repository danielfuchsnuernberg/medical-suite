// Q78 = A (1 Dec 2026, B399, B405): a delivery of an ordinary item the Store already holds is entered with Restock, which now has an
// optional "Lot (if it's a new lot)" and "Expiry". Empty or the line's own: added to that line, as before. A different lot or expiry: onto
// the item's line in that place with that lot and expiry, or a new line there (no required amount; readiness sums per item per place,
// B386/B394). The new line and its stock are one save. Same rights as Restock; controlled drugs still come in through Receive. Works on the
// DEMO side and the real side, and between two computers. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { demoSeedChanges, readiness } from "@md/core";
import { Door, MemoryBackend, InventoryStore, buildLog } from "../src";
import { saveOf } from "../src/incoming";
import { makeWorld, fullSync, snapshot, type World } from "./hostile5-chaos3-lib";
import { restockDone } from "../../../apps/desktop/src/state/words.js";

const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;
const linesOf = (d: Door, itemId: string, placeId: string) => d.records("line").filter(l => l.state === "Active" && l.itemId === itemId && l.locationId === placeId)
  .map(l => [String(l.lot), l.expiry ?? null, Number(l.qty), l.required ?? null]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));

async function gauze(seed: number) {
  const W = await makeWorld(seed, 2); const [A] = W.macs;
  const store = A.d.records("location").find(l => l.kind === "store")!.id;
  const gz = String(await A.inv.addItem(P(W, 0, W.people.drL), { name: "Gauze 10x10 (Q78)", locationId: store, qty: 0 }));
  const g1 = A.d.records("line").find(l => l.itemId === gz)!.id;
  await A.inv.editLine(P(W, 0, W.people.drL), g1, { qty: 30, required: 10, lot: "G-1", expiry: "2027-03-01" });
  await fullSync(W);
  return { W, A, B: W.macs[1], store, gz, g1 };
}

it("Q78 a new lot G-2 with its expiry: a second line in the Store, in one save; the G-1 line is unchanged; both computers the same", async () => {
  const { W, A, B, store, gz, g1 } = await gauze(78000);
  const bob = P(W, 0, W.people.bob);
  const r = await A.inv.restock(bob, g1, "30", { lot: "G-2", expiry: "2028-06-01" });
  expect(r).toMatchObject({ newLot: true, made: true, lot: "G-2", expiry: "2028-06-01", qty: 30, lines: 2 });
  expect(linesOf(A.d, gz, store)).toEqual([["G-1", "2027-03-01", 30, 10], ["G-2", "2028-06-01", 30, null]]);
  // one save: the new line and its 30 (logged 0 → 30, naming the lot it came as)
  const mine = A.d.messages().filter(c => c.recordId === r.lineId);
  expect(mine.map(c => c.op)).toEqual(["create", "delta"]);
  expect(new Set(mine.map(c => saveOf(c))).size).toBe(1);
  expect(mine[1].data).toMatchObject({ field: "qty", by: 30, kind: "restock", lot: "G-2", expiry: "2028-06-01", lotFrom: "G-1", expiryFrom: "2027-03-01" });
  const entry = buildLog(A.d.messages()).find(e => e.recordId === r.lineId && e.op === "delta")!;
  expect(entry.changes.find(c => c.field === "qty")).toMatchObject({ from: 0, to: 30 });
  // the Store holds 60 Gauze, each lot with its own expiry; it reads "ready" (30 + 30 over the reorder level 10)
  expect(readiness(A.d.records("line").filter(l => l.state === "Active" && l.itemId === gz && l.locationId === store) as any, "2026-12-01" as any).verdict).toBe("ready");
  expect(restockDone(r, { amount: "30", item: "Gauze 10x10 (Q78)", place: "Store (main)", wasLot: "G-1" })).toBe("Restocked 30 · New lot G-2: a second line in Store (main), now 30");
  await fullSync(W);
  expect(snapshot(A.d)).toBe(snapshot(B.d));
  for (const m of W.macs) { expect(m.d.refused()).toEqual([]); expect(linesOf(m.d, gz, store)).toEqual([["G-1", "2027-03-01", 30, 10], ["G-2", "2028-06-01", 30, null]]); }
  // the next delivery of G-2, pressed on the G-1 line again: it joins the G-2 line (no third line)
  const r2 = await B.inv.restock(P(W, 1, W.people.bob), g1, 5, { lot: "g-2", expiry: "2028-06-01" });
  expect(r2).toMatchObject({ newLot: true, made: false, lineId: r.lineId, qty: 35 });
  expect(restockDone(r2, { amount: "5", item: "Gauze", place: "Store (main)", wasLot: "G-1" })).toBe("Restocked 5 · New lot g-2: added to its line in Store (main), now 35");
  await fullSync(W);
  expect(snapshot(A.d)).toBe(snapshot(B.d));
  for (const m of W.macs) expect(linesOf(m.d, gz, store)).toEqual([["G-1", "2027-03-01", 30, 10], ["G-2", "2028-06-01", 35, null]]);
}, 120_000);

it("Q78 empty or the line's own lot and expiry: added to that line, as Restock did before; only the expiry new: a line of its own", async () => {
  const { W, A, store, gz, g1 } = await gauze(78001);
  const bob = P(W, 0, W.people.bob);
  expect(await A.inv.restock(bob, g1, 5)).toMatchObject({ newLot: false, lineId: g1, qty: 35 });
  expect(await A.inv.restock(bob, g1, 5, { lot: " g-1 ", expiry: "2027-03-01" })).toMatchObject({ newLot: false, lineId: g1, qty: 40 });
  expect(await A.inv.restock(bob, g1, 1, { lot: "", expiry: "" })).toMatchObject({ newLot: false, qty: 41 });
  expect(restockDone({ newLot: false, qty: 41 }, { amount: "1", item: "Gauze", place: "Store" })).toBe("Restocked 1 · Gauze now 41");
  expect(A.d.messages().filter(c => c.recordId === g1 && c.op === "delta").every(c => !("lotFrom" in c.data))).toBe(true);   // logged as before
  const r = await A.inv.restock(bob, g1, 4, { expiry: "2027-09-01" });
  expect(r).toMatchObject({ newLot: true, made: true, lot: "G-1", expiry: "2027-09-01" });
  expect(restockDone(r, { amount: "4", item: "Gauze", place: "Store (main)", wasLot: "G-1", date: () => "1 September 2027" })).toBe("Restocked 4 · New expiry 1 September 2027: a second line in Store (main), now 4");
  expect(linesOf(A.d, gz, store)).toEqual([["G-1", "2027-03-01", 41, 10], ["G-1", "2027-09-01", 4, null]]);
}, 120_000);

it("Q78 refused as Restock is: a controlled drug (Receive in the register), View level, a bad date, a bad amount; nothing saved", async () => {
  const { W, A, g1 } = await gauze(78002);
  const bob = P(W, 0, W.people.bob), vic = P(W, 0, W.people.vic);
  const n = A.d.messages().length;
  const mo = A.d.records("item").find(i => i.controlled === true)!;
  const moLine = A.d.records("line").find(l => l.itemId === mo.id && l.state === "Active")!.id;
  await expect(A.inv.restock(bob, moLine, 2, { lot: "M-9", expiry: "2028-01-01" })).rejects.toThrow(InventoryStore.CD_REGISTER);
  await expect(A.inv.restock(vic, g1, 2, { lot: "G-3" })).rejects.toThrow(/View level/);
  await expect(A.inv.restock(bob, g1, 2, { lot: "G-3", expiry: "31/12/2028" })).rejects.toThrow(/isn't a date/);
  await expect(A.inv.restock(bob, g1, 2, { lot: "G-3", expiry: "2028-02-30" })).rejects.toThrow(/isn't a date/);
  await expect(A.inv.restock(bob, g1, "0", { lot: "G-3" })).rejects.toThrow(/at least 1/);
  await expect(A.inv.restock(bob, g1, "2.5", { lot: "G-3" })).rejects.toThrow(/Whole numbers only/);
  await expect(A.inv.restock(bob, g1, 2, { lot: "x".repeat(201) })).rejects.toThrow(/at most 200/);
  expect(A.d.messages().length).toBe(n);
}, 120_000);

it("Q78 two computers apart: each enters the same delivery's lot: two G-2 lines, every unit counted on both, nothing refused", async () => {
  const { W, A, B, store, gz, g1 } = await gauze(78003);
  await A.inv.restock(P(W, 0, W.people.bob), g1, 10, { lot: "G-2", expiry: "2028-06-01" });
  await B.inv.restock(P(W, 1, W.people.anna), g1, 7, { lot: "G-2", expiry: "2028-06-01" });
  await B.inv.adjust(P(W, 1, W.people.anna), g1, "dispense", 3);
  await fullSync(W);
  expect(snapshot(A.d)).toBe(snapshot(B.d));
  for (const m of W.macs) {
    expect(m.d.refused()).toEqual([]);
    const ls = linesOf(m.d, gz, store);
    expect(ls.reduce((s, l) => s + Number(l[2]), 0)).toBe(30 + 10 + 7 - 3);
    expect(ls.filter(l => l[0] === "G-2").map(l => l[2]).sort()).toEqual([10, 7]);
  }
}, 120_000);

it("Q78 the DEMO side: the same Restock with a lot makes a line of its own", async () => {
  let clock = Date.UTC(2026, 10, 28, 1, 0);
  const door = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, now: () => (clock += 1000) });
  const inv = new InventoryStore(door);
  const anna = door.get("person", "demo-p1")!;
  const l = door.get("line", "demo-s1")!;
  const r = await inv.restock(anna, "demo-s1", 6, { lot: "G-9999", expiry: "2029-01-01" });
  expect(r).toMatchObject({ newLot: true, made: true, qty: 6 });
  expect(door.get("line", r.lineId)).toMatchObject({ itemId: l.itemId, locationId: l.locationId, qty: 6, required: null, lot: "G-9999", expiry: "2029-01-01", state: "Active" });
  expect(door.get("line", "demo-s1")!.qty).toBe(l.qty);
});
