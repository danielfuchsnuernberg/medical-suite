// Final round (30 Nov 2026), B364 (from the fuzz repro, seed 9300343): Mac A adds an item with 12 in one line and syncs; apart,
// Mac B deletes that line as a mistake while Mac A's Head Doctor marks the drug controlled (opening 12). Before the fix: register
// 12, shelves 0, no stock line, on both Macs. Now the delete counts as an archive (as B209 does for people): the line stays, the
// opening lands on it, register = shelves = 12 on both Macs. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, PIN } from "./hostile5-chaos3-lib";

for (const how of ["delete", "archive"] as const) it(`B364 a line ${how === "delete" ? "deleted (mistake)" : "archived"} on Mac B while Mac A, apart, marks its drug controlled: register = shelves on both`, async () => {
  const W = await makeWorld(4242, 2);
  const [A, B] = W.macs; const { drL, anna } = W.people;
  const place = A.d.records("location").find(l => l.state === "Active")!;
  const itemId = await A.inv.addItem(A.d.get("person", drL)!, { name: "Zincolin 5 mg", locationId: place.id, qty: 12 }) as any as string;
  await fullSync(W);
  const lineId = B.d.records("line").find(l => l.itemId === itemId)!.id;
  A.t.off = true; B.t.off = true;
  if (how === "archive") await B.inv.archive(B.d.get("person", drL)!, "line", lineId); else await B.inv.deleteMistake(B.d.get("person", drL)!, "line", lineId);
  expect(B.d.get("line", lineId)?.state ?? "gone").toBe(how === "delete" ? "gone" : "Archived");
  await A.reg.setControlled(A.d.get("person", drL)!, itemId, true, { witness: anna, myPin: PIN("drL") });
  A.t.off = false; B.t.off = false; await fullSync(W);
  const out = W.macs.map(m => ({ register: m.reg.balance(itemId), shelves: m.reg.onShelves(itemId), line: m.d.get("line", lineId)?.state ?? "gone", qty: Number(m.d.get("line", lineId)?.qty ?? -1) }));
  expect(out).toEqual([{ register: 12, shelves: 12, line: "Active", qty: 12 }, { register: 12, shelves: 12, line: "Active", qty: 12 }]);
}, 120_000);

it("B364 a delete made AFTER seeing the drug controlled is not turned into an archive (only changes made apart)", async () => {
  const W = await makeWorld(4243, 2);
  const [A, B] = W.macs; const { drL, anna } = W.people;
  const place = A.d.records("location").find(l => l.state === "Active")!;
  const itemId = await A.inv.addItem(A.d.get("person", drL)!, { name: "Zincolin 5 mg", locationId: place.id, qty: 0 }) as any as string;
  await A.reg.setControlled(A.d.get("person", drL)!, itemId, true, { witness: anna, myPin: PIN("drL") });
  await fullSync(W);
  const lineId = B.d.records("line").find(l => l.itemId === itemId)!.id;
  const r = await B.inv.deleteMistake(B.d.get("person", drL)!, "line", lineId).then(() => "deleted", e => "refused: " + String(e?.message ?? e));
  await fullSync(W);
  // whatever the rules say about it, both Macs agree and the register equals the shelves (0)
  for (const m of W.macs) { expect(m.reg.balance(itemId)).toBe(0); expect(m.reg.onShelves(itemId)).toBe(0); expect(m.d.get("line", lineId)?.state ?? "gone").toBe(r === "deleted" ? "gone" : "Active"); }
}, 120_000);
