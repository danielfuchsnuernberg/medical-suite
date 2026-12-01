// B373 (final normal-use round 3, 30 Nov 2026): a new change is dated after the newest change this Mac holds (any record, any
// author), as long as that change is at most FUTURE_MS (B383: 20 minutes; it was 10) ahead of this Mac's clock. Before: B365 did that only for an
// archive or lowering of a person after that person's own work, so on a Mac a few minutes behind other links were still dated by
// its clock alone, before work it had already seen, and the rules refused that earlier work on every Mac. Each shape: Mac B is 2 or
// 9 minutes behind Mac A; both synced; A acts, B sees it, B acts. Nothing refused, both Macs identical, register = shelves.
// B121 kept: a change more than FUTURE_MS (20 minutes) ahead never moves the clock. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot, PIN, type World } from "./hostile5-chaos3-lib";

const MIN = 60_000;
const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;
const item = (W: World, name: string) => W.macs[0].d.records("item").find(i => i.name === name)!.id;
const stockLine = (W: World, itemId: string) => W.macs[0].d.records("line").find(l => l.itemId === itemId && l.state === "Active" && Number(l.qty) > 0)!.id;

let emergencyLine = "";
type Shape = { name: string; before?: (W: World) => Promise<void>; onA: (W: World) => Promise<void>; onB: (W: World) => Promise<void>; check?: (W: World) => void };
const SHAPES: Shape[] = [
  { name: "Dr M approves an emergency take-out on A; on B, Dr L takes Dr M's doctors' right away",
    onA: async W => { const { anna, bob, drM } = W.people; const [A] = W.macs; const mo = item(W, "Morphine (example)");
      await A.reg.takeOut(P(W, 0, anna), { itemId: mo, lineId: stockLine(W, mo), qty: 1, witness: bob, reason: "case 1", how: "emergency" } as any);
      const row = A.reg.ledger(mo).find((x: any) => x.status === "emergency")!;
      await A.reg.decide(P(W, 0, drM), row.line.id, "approve", "ok", PIN("drM")); },
    onB: async W => { const { drL, drM } = W.people; await W.macs[1].reg.revoke(P(W, 1, drL), drM, PIN("drL"), PIN("drM")); },
    check: W => { for (const m of W.macs) expect(m.reg.ledger(item(W, "Morphine (example)")).some((x: any) => x.status === "approvedAfter")).toBe(true); } },
  { name: "Dr L (Head) marks Gauze controlled on A; on B, Danny takes the Head mark off her",
    onA: async W => { const { drL, anna } = W.people; await W.macs[0].reg.setControlled(P(W, 0, drL), item(W, "Gauze (example)"), true, { witness: anna, reason: "now controlled", myPin: PIN("drL") } as any); },
    onB: async W => { const { danny, drL } = W.people; await W.macs[1].reg.setHead(P(W, 1, danny), drL, false, undefined, PIN("drL")); },
    check: W => { for (const m of W.macs) expect(m.d.get("item", item(W, "Gauze (example)"))?.controlled).toBe(true); } },
  { name: "emergency take-out on B; Dr M queries it on A; Dr L approves on B",
    before: async W => { const { anna, bob } = W.people; const mo = item(W, "Morphine (example)");
      await W.macs[1].reg.takeOut(P(W, 1, anna), { itemId: mo, lineId: stockLine(W, mo), qty: 1, witness: bob, reason: "case 1", how: "emergency" } as any); },
    onA: async W => { const { drM } = W.people; const row = W.macs[0].reg.ledger(item(W, "Morphine (example)")).find((x: any) => x.status === "emergency")!;
      emergencyLine = row.line.id; await W.macs[0].reg.decide(P(W, 0, drM), emergencyLine, "query", "why?", PIN("drM")); },
    onB: async W => { const { drL } = W.people; await W.macs[1].reg.decide(P(W, 1, drL), emergencyLine, "approve", "ok", PIN("drL")); },
    check: W => { for (const m of W.macs) expect(m.reg.ledger(item(W, "Morphine (example)")).some((x: any) => x.status === "approvedAfter")).toBe(true); } },
  { name: "Bob counts Gauze on A; the Head Doctor marks Gauze controlled on B",
    onA: async W => { const { bob } = W.people; const g = item(W, "Gauze (example)"); const l = W.macs[0].d.records("line").find(x => x.itemId === g && x.state === "Active")!.id;
      await W.macs[0].inv.saveCounts(P(W, 0, bob), { [l]: "9" }); },
    onB: async W => { const { drL, anna } = W.people; await W.macs[1].reg.setControlled(P(W, 1, drL), item(W, "Gauze (example)"), true, { witness: anna, reason: "now controlled", myPin: PIN("drL") } as any); } },
  { name: "Danny archives Dr L (Head Doctor) on A, so Dr M is now the Head Doctor; on B, Dr M confirms a waiting import row",
    before: async W => { const { danny } = W.people; const B = W.macs[1]; const store = B.d.records("location").find(l => l.kind === "store")!.id;
      const rows = [{ key: "Y#0", sheet: "Sheet", row: 2, item: "Ketamine 50 mg", itemId: null, unit: "amp", qty: 4, month: "May", lot: "K-1", expiry: "2027-07-01", required: null, waits: "controlled", blocking: false }];
      await B.inv.loadImport(P(W, 1, danny), { sheets: [{ name: "Sheet", target: { kind: "place", id: store }, rows }], load: 1, waiting: 0, newItems: 0, newBags: [], skipped: 0 } as any, "cd-b373.xlsx", 0, { hash: "b373b373feedface" });
      expect(B.reg.waitingImports().length).toBe(1); },
    onA: async W => { const { danny, drL, drM } = W.people; await W.macs[0].acc.archive(P(W, 0, danny), drL); expect(W.macs[0].reg.isHead(drM)).toBe(true); },
    onB: async W => { const { drM, anna } = W.people; const B = W.macs[1]; await B.reg.confirmImport(P(W, 1, drM), B.reg.waitingImports()[0].id, true, anna, PIN("drM")); },
    check: W => { for (const m of W.macs) { expect(m.reg.waitingImports().length).toBe(0); expect(m.d.records("item").some(i => i.name === "Ketamine 50 mg" && i.controlled === true)).toBe(true); } } },
  { name: "Danny hands the Head mark from Dr L to Dr M on A; on B, Danny hands it back to Dr L",
    onA: async W => { const { danny, drM } = W.people; await W.macs[0].reg.setHead(P(W, 0, danny), drM, true, undefined, PIN("drL")); },
    onB: async W => { const { danny, drL } = W.people; await W.macs[1].reg.setHead(P(W, 1, danny), drL, true, undefined, PIN("drM")); },
    check: W => { for (const m of W.macs) expect(m.reg.namedHead()?.id).toBe(W.people.drL); } },
  { name: "Dr L (Manage) adds a category on A; on B, Dr L lowers herself to Work",
    onA: async W => { const { drL } = W.people; await W.macs[0].set.add(P(W, 0, drL), "category", "Splints (Dr L)"); },
    onB: async W => { const { drL } = W.people; await W.macs[1].acc.setLevel(P(W, 1, drL), drL, "Work"); },
    check: W => { for (const m of W.macs) { expect(m.d.records("category").some(c => c.name === "Splints (Dr L)" && c.state === "Active")).toBe(true); expect(m.d.get("person", W.people.drL)?.level).toBe("Work"); } } },
];

SHAPES.forEach((s, k) => { for (const behind of [2, 9]) it(`B373 Mac B ${behind} min behind A: ${s.name}: nothing refused, Macs identical, register = shelves`, async () => {
  const W = await makeWorld(37300 + k * 10 + behind, 2); const [A, B] = W.macs;
  W.skew[1] = -behind * MIN; await fullSync(W);
  if (s.before) { await s.before(W); await fullSync(W); }
  const before = A.d.messages().length;
  await s.onA(W);
  const mineIds = A.d.messages().slice(before).map(c => c.messageId);
  W.T.v += MIN; await fullSync(W);   // a real minute later; B has seen A's work
  for (const id of mineIds) expect(B.d.messages().some(c => c.messageId === id)).toBe(true);
  await s.onB(W);
  await fullSync(W);
  for (const m of W.macs) expect(m.d.refused().map(r => `${r.recordType}/${r.op}: ${r.why}`)).toEqual([]);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) for (const it of m.d.records("item").filter(i => i.controlled === true)) expect(m.reg.onShelves(it.id)).toBe(m.reg.balance(it.id));
  s.check?.(W);
}, 120_000); });

// B383 (final round 4, deliberate change): the window is now 20 minutes (two clocks each up to 10 minutes off), so the far-ahead
// change here is 25 minutes ahead (it was 15, inside the new window)
it("B373 keeps B121: a change more than 20 minutes ahead of this Mac's clock never moves it", async () => {
  const W = await makeWorld(37399, 2); const [A, B] = W.macs; const { danny } = W.people;
  W.skew[0] = 25 * MIN; await fullSync(W);   // A runs 25 minutes fast (B made its earlier changes at the right time)
  await A.set.add(P(W, 0, danny), "category", "Far ahead (A)");
  const far = A.d.messages().slice(-1)[0];
  W.T.v += MIN; await fullSync(W);
  // B holds A's change aside or not: either way B's next change is dated by its own clock, not after a change 24 minutes ahead
  await B.set.add(P(W, 1, danny), "category", "Own clock (B)");
  const mine = B.d.messages().slice(-1)[0];
  expect(mine.at).toBeLessThan(far.at);
  expect(mine.at - B.d.now()).toBeLessThan(MIN);
}, 120_000);
