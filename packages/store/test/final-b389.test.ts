// B389 (final normal-use round 5, N9, 30 Nov 2026): Danny makes a backup on Mac B; on Mac A Anna adds a new Gauze line with 5; Danny
// restores the backup on B (the new line didn't exist then, so on B it is archived; on A the restore waits, Q60 = A); on B Anna empties
// every Gauze line she sees and archives the item. Before: on A the item was archived while the new line was in use with 5 (in no total,
// not in the item list), and it stayed so for good when A refused the restore. B375 didn't catch it: the item archive HAD seen the line
// being made; it only saw it archived by a restore that A hasn't taken.
// Now: an item archive (with a seen mark) doesn't count where, at its turn, a line of that item is in use with stock that the same save
// doesn't archive. So on A the item stays in use with its 5 while the restore waits or after A refuses (Q67 = A: the Macs are visibly
// apart, but nothing is hidden); once A accepts, the restore archives the line first and the item archive counts: both Macs identical.
// Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot, type World } from "./hostile5-chaos3-lib";

const MIN = 60_000;
const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;
/** no archived item anywhere holds a line in use with stock (stock in no total) */
const noHidden = (W: World) => { for (const m of W.macs) for (const it of m.d.records("item").filter(i => i.state !== "Active"))
  expect(m.d.records("line").filter(l => l.itemId === it.id && l.state === "Active" && Number(l.qty) !== 0).map(l => `Mac ${m.i} ${String(it.name)}: ${String(l.qty)}`)).toEqual([]); };

for (const answer of ["accept", "refuse", "none", "no restore"] as const)
it(`B389 a restore waits on A; on B the item Gauze is emptied and archived; A's answer: ${answer}`, async () => {
  const W = await makeWorld(38900 + answer.length, 2); const [A, B] = W.macs; const { danny, anna } = W.people;
  await fullSync(W);
  const text = B.bs.exportFile(P(W, 1, danny)).text;
  const g = A.d.records("item").find(i => i.name === "Gauze (example)")!.id;
  const used = new Set(A.d.records("line").filter(l => l.itemId === g && l.state === "Active").map(l => l.locationId));
  const places = A.d.records("location").filter(l => l.state === "Active");
  const pl = places.find(p => !used.has(p.id)) ?? places[0];
  W.T.v += MIN; const newLine = String(await A.inv.addLine(P(W, 0, anna), g, pl.id, { qty: 5, required: "", lot: "F1", expiry: "2028-01-01" } as any));
  await fullSync(W);
  if (answer !== "no restore") {
    await B.d.setTransport(null); await B.bs.restore(P(W, 1, danny), text, true); await B.d.setTransport(B.t, { all: true }); await fullSync(W);
    expect(A.d.waitingRestores().length).toBe(1);
    expect(B.d.get("line", newLine)?.state).toBe("Archived");
  }
  W.T.v += MIN;
  for (const l of B.d.records("line").filter(l => l.itemId === g && l.state === "Active")) { if (Number(l.qty) > 0) await B.inv.adjust(P(W, 1, anna), l.id, "dispense", Number(l.qty)); if (B.d.get("line", l.id)?.state === "Active") await B.inv.archive(P(W, 1, anna), "line", l.id); }
  await B.inv.archive(P(W, 1, anna), "item", g);
  await fullSync(W);
  noHidden(W);
  if (answer !== "no restore") {
    // while the restore waits on A: the item stays in use there with the new line's 5, listed with the item
    expect(A.d.get("item", g)?.state).toBe("Active");
    expect([A.d.get("line", newLine)?.state, Number(A.d.get("line", newLine)?.qty)]).toEqual(["Active", 5]);
    expect(B.d.get("item", g)?.state).toBe("Archived");
  }
  const h = A.d.waitingRestores()[0];
  if (h && answer === "accept") await A.d.acceptRestore(P(W, 0, danny), h.save);
  if (h && answer === "refuse") await A.d.refuseRestore(P(W, 0, danny), h.save);
  await fullSync(W);
  noHidden(W);
  for (const m of W.macs) expect(m.d.refused().filter(r => r.recordType === "item" || r.recordType === "line")).toEqual([]);
  const st = (m: typeof A) => [m.d.get("item", g)?.state, m.d.get("line", newLine)?.state, Number(m.d.get("line", newLine)?.qty)];
  if (answer === "accept") {
    // the restore's own set-back (B366r, B377 lists it), the same on both Macs
    expect(snapshot(A.d)).toBe(snapshot(B.d));
    expect(st(A)).toEqual(["Archived", "Archived", 5]); expect(st(B)).toEqual(["Archived", "Archived", 5]);
  } else if (answer === "no restore") {
    expect(snapshot(A.d)).toBe(snapshot(B.d));
    expect(st(A)).toEqual(["Archived", "Archived", 0]);
  } else {
    // refused or still waiting: the Macs are apart about the restore (Q67 = A), but A shows the 5 under an item in use
    expect(st(A)).toEqual(["Active", "Active", 5]);
    expect(st(B)).toEqual(["Archived", "Archived", 5]);
    expect(A.d.waitingRestores().length).toBe(answer === "none" ? 1 : 0);
    // taking it over later (Q67) brings A to exactly B's data
    if (answer === "refuse") {
      const r = A.d.refusedRestores()[0]; expect(r).toBeTruthy();
      await A.d.acceptRestore(P(W, 0, danny), r.save); await fullSync(W);
      expect(snapshot(A.d)).toBe(snapshot(B.d));
      expect(st(A)).toEqual(["Archived", "Archived", 5]);
      noHidden(W);
    }
  }
}, 120_000);
