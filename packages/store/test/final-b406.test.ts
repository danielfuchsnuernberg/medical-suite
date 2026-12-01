// B406 (final normal-use round 7, N14; seeds 15003115, 15003902, 17101250, 17301592, 17400144, 17300517, 18600169): a restore made on
// Mac B waits on Mac A; newer work from B reaches A; the Head Doctor on A marks an item made after the backup controlled; a doctor takes
// 1 out through the register. A accepts. Before: the mark was passed over (B400), the witnessed take-out refused, the item archived at
// 4 with the dose on no register line. Now the mark and the take-out count on both Macs, like without the newer work.
// B407 (N13): while apart, Mac B archives the alike item "Pethidine 50mg"; on A the Head Doctor marks "Pethidine 50 mg" controlled and
// answers "the same drug" for it. Before: her mark was gone on both Macs without a word. Now it counts (with its register); the answer
// for the archived alike item is left out and listed as refused in plain words. Invented names only.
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

for (const byHead of [false, true]) for (const newer of [false, true]) for (const v of ["markTake", "markOnly"]) {
  it(`B406 restore waits on A (by Head ${byHead}, newer work ${newer}), Head marks, ${v}, A accepts: the mark and the register work count`, async () => {
    const W = await makeWorld(86000 + v.length, 2); const [A, B] = W.macs; const { drL, drM, danny, anna } = W.people; await fullSync(W);
    const store = A.d.records("location").find(l => l.kind === "store")!;
    const text = B.bs.exportFile(P(W, 1, byHead ? drL : danny)).text;
    W.T.v += MIN; const x = String(await A.inv.addItem(P(W, 0, anna), { name: "Tramadol N14", locationId: store.id, qty: 4 }));
    await fullSync(W);
    W.T.v += MIN; await B.d.setTransport(null); await B.bs.restore(P(W, 1, byHead ? drL : danny), text, true); await B.d.setTransport(B.t, { all: true }); await fullSync(W);
    expect(A.d.waitingRestores().length).toBe(1);
    if (newer) { const g = B.d.records("line").find(l => l.state === "Active" && l.itemId !== x && B.d.get("item", String(l.itemId))?.controlled !== true)!; W.T.v += MIN; await B.inv.adjust(P(W, 1, anna), g.id, "restock", 1); await fullSync(W); }
    const wit = A.reg.witnesses(A.d.get("person", drL)!).map(p => p.id)[0];
    W.T.v += MIN; await A.reg.setControlled(P(W, 0, drL), x, true, { witness: wit, myPin: W.pins[drL] }); await fullSync(W);
    if (v === "markTake") { const ln = A.d.records("line").find(l => l.itemId === x && l.state === "Active")!;
      W.T.v += MIN; await A.reg.takeOut(P(W, 0, drM), { itemId: x, lineId: ln.id, qty: 1, witness: anna, reason: "case", how: "self", doctor: drM, pin: W.pins[drM], myPin: W.pins[drM] } as any); await fullSync(W); }
    const h = A.d.waitingRestores()[0];
    const setBack = A.d.restoreSetsBackHere(h.save, danny).filter(e => e.recordId === x || A.d.get("line", e.recordId)?.itemId === x);
    W.T.v += MIN; await A.d.acceptRestore(P(W, 0, danny), h.save); await fullSync(W);
    const want = v === "markTake" ? 3 : 4;
    for (const m of W.macs) {
      expect(m.d.get("item", x)?.state).toBe("Active");
      expect(m.d.get("item", x)?.controlled).toBe(true);
      expect(m.d.records("line").filter(l => l.itemId === x).map(l => `${l.state}:${l.qty}`)).toEqual([`Active:${want}`]);
      expect(m.d.refused().filter(r => r.recordType === "cdline" || /isn.t a controlled drug/.test(r.why)).map(r => r.why)).toEqual([]);
      expect(m.d.records("cdline" as any).filter((c: any) => c.itemId === x).length).toBe(v === "markTake" ? 2 : 1);
    }
    expect(setBack).toEqual([]);   // the box never says the item is set back when it stays
    expect(snapshot(A.d)).toBe(snapshot(B.d));
  }, 120_000);
}

for (const v of ["apartArchFirst", "apartArchFirstDifferent", "apartMarkFirst"]) {
  it(`B407 ${v}: the Head's mark of the item in use counts; an answer for the alike item archived meanwhile is left out in plain words`, async () => {
    const W = await makeWorld(85000 + v.length, 2); const [A, B] = W.macs; const { drL, anna, bob } = W.people; await fullSync(W);
    const store = A.d.records("location").find(l => l.kind === "store")!;
    W.T.v += MIN; const x = String(await A.inv.addItem(P(W, 0, anna), { name: "Pethidine 50 mg", locationId: store.id, qty: 3 }));
    W.T.v += MIN; const y = String(await A.inv.addItem(P(W, 0, anna), { name: "Pethidine 50mg", locationId: store.id, qty: 0 }));
    await fullSync(W);
    const yl = B.d.records("line").find(l => l.itemId === y)!; A.t.off = true; B.t.off = true;
    const wit = A.reg.witnesses(A.d.get("person", drL)!).map(p => p.id)[0];
    const arch = async () => { W.T.v += MIN; await B.inv.archive(P(W, 1, bob), "line", yl.id); W.T.v += MIN; await B.inv.archive(P(W, 1, bob), "item", y); };
    const mark = async () => { W.T.v += MIN; await A.reg.setControlled(P(W, 0, drL), x, true, { witness: wit, myPin: W.pins[drL], sameDrug: { [y]: v.endsWith("Different") ? "different" : "controlled" } as any }); };
    if (v === "apartMarkFirst") { await mark(); await arch(); } else { await arch(); await mark(); }
    A.t.off = false; B.t.off = false; await fullSync(W);
    for (const m of W.macs) {
      expect(m.d.get("item", x)?.controlled).toBe(true);
      expect(m.d.get("item", x)?.state).toBe("Active");
      const cd = m.d.records("cdline" as any).filter((c: any) => c.itemId === x);
      expect(cd.map((c: any) => `${c.kind}:${c.qty}`)).toEqual(["opening:3"]);
      expect(m.d.records("line").filter(l => l.itemId === x).map(l => `${l.state}:${l.qty}`)).toEqual(["Active:3"]);
    }
    if (v === "apartArchFirst") {
      for (const m of W.macs) {
        expect(m.d.get("item", y)?.state).toBe("Archived");
        expect(m.d.get("item", y)?.controlled).not.toBe(true);
        const ref = m.d.refused().filter(r => r.recordType === "item");
        expect(ref.length).toBe(1);
        expect(ref[0].why).toMatch(/the same drug.*Pethidine 50mg.*archived on another computer meanwhile/);
      }
    }
    expect(snapshot(A.d)).toBe(snapshot(B.d));
  }, 120_000);
}

it("B406/B407: the Head Doctor's own item archived by hand on the other Mac while apart: her mark is refused in plain words, never lost without a word", async () => {
  const W = await makeWorld(85100, 2); const [A, B] = W.macs; const { drL, anna, bob } = W.people; await fullSync(W);
  const store = A.d.records("location").find(l => l.kind === "store")!;
  W.T.v += MIN; const x = String(await A.inv.addItem(P(W, 0, anna), { name: "Ketamine apart", locationId: store.id, qty: 0 }));
  await fullSync(W);
  const xl = B.d.records("line").find(l => l.itemId === x)!; A.t.off = true; B.t.off = true;
  W.T.v += MIN; await B.inv.archive(P(W, 1, bob), "line", xl.id); W.T.v += MIN; await B.inv.archive(P(W, 1, bob), "item", x);
  const wit = A.reg.witnesses(A.d.get("person", drL)!).map(p => p.id)[0];
  W.T.v += MIN; await A.reg.setControlled(P(W, 0, drL), x, true, { witness: wit, myPin: W.pins[drL] });
  A.t.off = false; B.t.off = false; await fullSync(W);
  for (const m of W.macs) {
    expect(m.d.get("item", x)?.state).toBe("Archived");
    expect(m.d.get("item", x)?.controlled).not.toBe(true);
    expect(m.d.refused().filter(r => r.recordType === "item").map(r => r.why)).toEqual(["Ketamine apart was archived on another computer meanwhile, so it wasn't made a controlled drug: put it back and mark it again"]);
  }
  expect(snapshot(A.d)).toBe(snapshot(B.d));
}, 120_000);
