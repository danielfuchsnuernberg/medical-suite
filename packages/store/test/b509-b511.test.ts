// B509 and B511 (Danny, 11 Dec 2026): a delete that meets a booking on another computer is named; a restore names the controlled drugs it leaves alone.
import { describe, it, expect } from "vitest";
import { twoMacs, trialMac, PIN_L, BackupStore, MemoryFiles } from "./hostile2Helpers";

const T = 60_000;
const sync = async (a: any, b: any) => { for (let i = 0; i < 3; i++) { await a.sync(); await b.sync(); } };
async function clash(book: "take" | "receive") {
  const { A, B, regB, PB } = await twoMacs();
  const m = A.morphine; await sync(A.d, B);
  await regB.setPin(PB(A.drL), PIN_L, PIN_L); await sync(A.d, B);
  const lineB = B.records("line").find((l: any) => l.itemId === m && l.state === "Active")!;
  await A.reg.deleteDrug(A.P(A.drL), m, { reason: "expired", myPin: PIN_L });
  if (book === "take") await regB.takeOut(PB(A.drL), { itemId: m, lineId: lineB.id, qty: 1, witness: "", reason: "x", how: "self", doctor: A.drL, myPin: PIN_L });
  else await regB.receive(PB(A.drL), { itemId: m, locationId: String(lineB.locationId), qty: 1, witness: "", reason: "x", myPin: PIN_L });
  await sync(A.d, B);
  return { A, B, regB, m };
}
describe("B509 a delete and a booking meet on two computers", () => {
  it("nothing to name after a plain delete, or a delete and a bring back", async () => {
    const { A } = await twoMacs();
    expect(A.reg.deleteClashes()).toEqual([]);
    await A.reg.deleteDrug(A.P(A.drL), A.morphine, { reason: "expired", myPin: PIN_L });
    expect(A.reg.deleteClashes()).toEqual([]);
    await A.inv.bringBack(A.P(A.drL), A.morphine);
    expect(A.reg.deleteClashes()).toEqual([]);
  }, T);
  it("deleted while another computer took one out: both computers name it (stock at −1)", async () => {
    const { A, regB, m } = await clash("take");
    for (const r of [A.reg, regB]) { const c = r.deleteClashes(); expect(c.length).toBe(1); expect(c[0].itemId).toBe(m); expect(c[0].text).toContain("−1".replace("−", "-")); }
  }, T);
  it("deleted while another computer received one: both computers name it (the drug stayed)", async () => {
    const { A, regB, m } = await clash("receive");
    for (const r of [A.reg, regB]) { const c = r.deleteClashes(); expect(c.length).toBe(1); expect(c[0].itemId).toBe(m); expect(c[0].text).toContain("kept it"); }
  }, T);
});
describe("B511 a restore names the controlled drugs it leaves alone", () => {
  it("a drug deleted after the backup stays deleted, and the preview says so", async () => {
    const A = await trialMac();
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    const p0 = await bs.restorePreview(A.P(A.danny), text);
    expect(p0.ok && p0.keptControlled).toEqual([]);
    await A.reg.deleteDrug(A.P(A.drL), A.morphine, { reason: "expired", myPin: PIN_L });
    const p = await bs.restorePreview(A.P(A.danny), text);
    expect(p.ok).toBe(true);
    if (p.ok) { expect(p.keptControlled.length).toBe(1); expect(p.keptControlled[0].text).toMatch(/stays deleted/); }
    await bs.restore(A.P(A.danny), text, true);
    expect(A.d.get("item", A.morphine)!.state).toBe("Archived");
  }, T);
});
