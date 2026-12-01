// B401 (final normal-use round 6, N11, 1 Dec 2026): Splint has 5 in the Store; while the Macs are apart A dispenses 5 and B 3, so the
// line is at −3. The Head Doctor marks it controlled: "Refused: part of one save with a refused change (a register line without a whole
// number)". Nothing was lost, but the words didn't say what to do. Now the store says it first, plainly: "Splint (B401) has a line
// below zero in Store (-3): count it first, then mark it controlled." After the count, the mark works. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot } from "./hostile5-chaos3-lib";

it("B401 marking an item with a line below zero controlled says plainly to count it first; after the count it works", async () => {
  const W = await makeWorld(40100, 2); const [A, B] = W.macs; const { anna, bob } = W.people;
  const P = (i: number, id: string) => W.macs[i].d.get("person", id)!;
  await fullSync(W);
  const store = A.d.records("location").find(l => l.kind === "store")!;
  const id = String(await A.inv.addItem(P(0, anna), { name: "Splint (B401)", locationId: store.id, qty: 5 })); await fullSync(W);
  const ln = A.d.records("line").find(l => l.itemId === id)!;
  A.t.off = true; B.t.off = true;
  await A.inv.adjust(P(0, anna), ln.id, "dispense", 5); await B.inv.adjust(P(1, bob), ln.id, "dispense", 3);
  A.t.off = false; B.t.off = false; await fullSync(W);
  expect(Number(A.d.get("line", ln.id)!.qty)).toBe(-3);
  const head = A.reg.heads()[0]; const wit = A.reg.witnesses(A.d.get("person", head.id)!).map(p => p.id)[0];
  const mark = () => A.reg.setControlled(A.d.get("person", head.id)!, id, true, { witness: wit, reason: "test", myPin: W.pins[head.id] });
  const n = A.d.messages().length;
  await expect(mark()).rejects.toThrow("Splint (B401) has a line below zero in Store (-3): count it first, then mark it controlled.");
  expect(A.d.messages().length).toBe(n);
  expect(A.reg.belowZeroProblem(id)).toMatch(/below zero in Store/);
  await A.inv.saveCounts(P(0, anna), { [ln.id]: 0 });
  expect(A.reg.belowZeroProblem(id)).toBeNull();
  await mark();
  await fullSync(W);
  expect(snapshot(A.d)).toBe(snapshot(B.d));
  for (const m of W.macs) { expect(m.d.refused()).toEqual([]); expect(m.d.get("item", id)!.controlled).toBe(true); expect(m.reg.balance(id)).toBe(0); }
}, 120_000);
