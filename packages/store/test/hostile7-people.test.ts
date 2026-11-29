// Hostile round 7, fixer "people": B304 (confirm a waiting import row as "not a controlled drug"), B311 (an empty password or
// PIN is never a wrong try), B312 (one item waiting for the Head Doctor no longer blocks a whole count), B315 (a backup without
// stock restores on a computer without stock), B325 (a crash while setting a PIN after a reset never clears the red notice).
// Invented names and DEMO-style data only.
import { describe, it, expect } from "vitest";
import { trialMac, twoMacs, now, PIN_L, PIN_M, Door, MemoryBackend, Accounts, RegisterStore, BackupStore, MemoryFiles, SettingsStore } from "./hostile2Helpers";

const T = 120_000;
type Mac = Awaited<ReturnType<typeof trialMac>>;
const err = (p: Promise<unknown>) => p.then(() => "", e => String((e as Error)?.message ?? e));

/** A stock list row that waits for the Head Doctor. */
function waitingPlan(A: Mac, item: string, qty: number, extra: Record<string, unknown> = {}) {
  return { sheets: [{ name: "Sheet", target: { kind: "place", id: A.store }, rows: [
    { key: "Y#0", sheet: "Sheet", row: 2, item, itemId: null, unit: "amp", qty, month: "May", lot: "M-9", expiry: "2027-07-01", required: null, blocking: false, ...extra }] }],
    load: 0, waiting: 1, newItems: 0, newBags: [], skipped: 0 } as any;
}

describe("B304 the Head Doctor confirms a waiting import row as 'not a controlled drug'", () => {
  it("a near name ('Morphine sulfate (example)' next to the controlled 'Morphine (example)') loads as ordinary stock, answered once", async () => {
    const A = await trialMac();
    await A.inv.loadImport(A.P(A.danny), waitingPlan(A, "Morphine sulfate (example)", 6, { waits: "near a controlled drug", near: "Morphine (example)" }), "list.xlsx", 0);
    const w = A.reg.waitingImports()[0]; expect(w).toBeTruthy();
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, false, undefined, PIN_L))).toBe("");
    expect(A.reg.waitingImports().length).toBe(0);
    const it = A.d.records("item").find(i => i.name === "Morphine sulfate (example)" && i.state === "Active")!;
    expect(it.controlled).toBe(false);
    expect(it.notSameDrug).toEqual([A.morphine]);                         // the Head Doctor's answer, as decideSameDrug writes it
    const l = A.d.records("line").find(x => x.itemId === it.id && x.state === "Active")!;
    expect(l.qty).toBe(6);
    expect(A.reg.sameDrugOpen().some(x => x.item.id === it.id)).toBe(false);   // not asked again on the Controlled drugs page
    expect(A.inv.sameDrugWait(it.id)).toBeNull();                         // ordinary stock: it can be counted
    await A.inv.saveCounts(A.P(A.anna), { [l.id]: "5" });
    expect(A.d.get("line", l.id)!.qty).toBe(5);
  }, T);

  it("a row for an existing ordinary item that waits for the Head Doctor: her 'not controlled' answers it in the same save", async () => {
    const A = await trialMac();
    const near = await A.inv.addItem(A.P(A.anna), { name: "Morphine sulfate (example)", locationId: A.store, qty: 2 });
    expect(A.inv.sameDrugWait(near)).toBeTruthy();                       // frozen until she answers
    await A.inv.loadImport(A.P(A.danny), waitingPlan(A, "Morphine sulfate (example)", 4, { itemId: near, waits: "near a controlled drug", near: "Morphine (example)" }), "list.xlsx", 0);
    const w = A.reg.waitingImports()[0]; expect(w).toBeTruthy();
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, false, undefined, PIN_L))).toBe("");
    expect(A.d.get("item", near)!.notSameDrug).toEqual([A.morphine]);
    const total = A.d.records("line").filter(x => x.itemId === near && x.state === "Active").reduce((s, x) => s + Number(x.qty), 0);
    expect(total).toBe(6);
    expect(A.reg.waitingImports().length).toBe(0);
  }, T);

  it("(chaos3 F7) a row named like an active controlled drug gets the store's plain refusal, never the rules' 'Refused: part of one save'", async () => {
    const A = await trialMac();
    await A.inv.loadImport(A.P(A.danny), waitingPlan(A, "Morphine (example)", 7, { waits: "suggested as controlled" }), "list.xlsx", 0);
    const w = A.reg.waitingImports()[0]; expect(w).toBeTruthy();
    const e = await err(A.reg.confirmImport(A.P(A.drL), w.id, false, A.anna, PIN_L));
    expect(e).toMatch(/^Morphine \(example\) is the controlled drug Morphine \(example\): its stock comes in through the register/);
    expect(e).not.toMatch(/part of one save/);
    expect(A.d.records("item").filter(i => i.name === "Morphine (example)" && i.state === "Active").map(i => i.controlled)).toEqual([true]);
    expect(A.reg.waitingImports().length).toBe(1);                        // still waits: confirming it as controlled works
    expect(await err(A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L))).toBe("");
  }, T);
});

describe("B311 an empty password or PIN is refused first and never counted", () => {
  it("sign-in and 'change my password' with nothing typed: plain words, no wrong-password count or alert", async () => {
    const A = await trialMac();
    for (let i = 0; i < 6; i++) expect(await A.acc.signIn(A.danny, i % 2 ? "" : "   ")).toEqual({ ok: false, why: "Type your password." });
    for (let i = 0; i < 6; i++) expect(await err(A.acc.setOwnPassword(A.danny, "", "danny-new-pass-456", "danny-new-pass-456"))).toBe("Type your current password. Nothing was changed.");
    expect(A.acc.wrongPasswordAlerts(A.danny).length).toBe(0);
    expect(A.acc.signInLocked(A.danny)).toBe(0);
    expect(A.d.local("pwtries:" + A.danny) ?? null).toBeNull();
    expect((await A.acc.signIn(A.danny, "danny-pass-123")).ok).toBe(true);
    // a wrong one still counts
    expect((await A.acc.signIn(A.danny, "not-it-at-all")).ok).toBe(false);
    expect(A.acc.wrongPasswordAlerts(A.danny).length).toBe(1);
  }, T);

  it("every PIN check: an empty box is 'Type your PIN.', never a wrong PIN, never a pause", async () => {
    const A = await trialMac();
    // a reset made on another computer: Dr L. still has her PIN here and confirms the notice with it (Home)
    await A.d.apply({ recordType: "event", op: "create", data: { what: "PIN reset", personId: A.drL }, by: A.drM });
    expect(A.reg.pinNotice(A.drL)).toBeTruthy();
    for (let i = 0; i < 6; i++) expect(await err(A.reg.confirmPinNotice(A.P(A.drL), ""))).toBe("Type your PIN.");
    expect(await err(A.reg.confirmPinNotice(A.P(A.drL), "  "))).toBe("Type your PIN.");
    // changing a PIN: an old PIN of spaces
    expect(await err(A.reg.setPin(A.P(A.drL), "135792", "135792", "   "))).toBe("Type your PIN.");
    // a controlled-drug action with the own PIN box holding only spaces
    expect(await err(A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "Case 1", how: "self", myPin: "  " }))).toBe("Type your PIN.");
    // a nurse with a doctor in the room who types nothing
    expect(await err(A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drM, reason: "Case 1", how: "pin", doctor: A.drL, pin: "" }))).toBe("Type Dr L. Example's PIN.");
    expect(A.reg.wrongPinAlerts(A.drL).length).toBe(0);
    expect(A.reg.pinTries(A.drL)).toBe(0);
    expect(A.reg.pinLocked(A.drL)).toBe(0);
    expect(A.reg.pinNotice(A.drL)).toBeTruthy();                          // nothing confirmed by an empty press
    await A.reg.confirmPinNotice(A.P(A.drL), PIN_L);
    expect(A.reg.pinNotice(A.drL)).toBeNull();
    // a wrong PIN still counts
    expect(await err(A.reg.setPin(A.P(A.drM), "135792", "135792", "999999"))).toMatch(/That isn't Dr M\. Second's PIN/);
    expect(A.reg.pinTries(A.drM)).toBe(1);
    void PIN_M;
  }, T);
});

describe("B312 one item waiting for the Head Doctor doesn't block a whole count", () => {
  it("the other counts are saved; the waiting line is left out with its reason", async () => {
    const A = await trialMac();
    const near = await A.inv.addItem(A.P(A.anna), { name: "Morphine sulfate (example)", locationId: A.store, qty: 2 });
    const nl = A.d.records("line").find(l => l.itemId === near)!.id;
    const r = await A.inv.saveCounts(A.P(A.anna), { [A.gauze]: "36", [nl]: "5" });
    expect(r.saved).toBe(1);
    expect(r.changed).toBe(1);
    expect(r.skipped.map(s => s.lineId)).toEqual([nl]);
    expect(r.skipped[0].why).toMatch(/Head Doctor decides/);
    expect(A.d.get("line", A.gauze)!.qty).toBe(36);
    expect(A.d.get("line", nl)!.qty).toBe(2);
    // only the waiting line typed: nothing to save, refused with the reason (as before)
    await expect(A.inv.saveCounts(A.P(A.anna), { [nl]: "5" })).rejects.toThrow(/Head Doctor decides/);
  }, T);
});

describe("B315 a backup with people and no stock, on a computer with no stock either", () => {
  it("restores (nothing can be lost); with stock here it is still refused, never 'all 0'", async () => {
    const d = await Door.open({ backend: new MemoryBackend(), device: "mac-aaaaaaaaaa", now, real: true });
    const acc = new Accounts(d), set = new SettingsStore(d), bs = new BackupStore(d, new MemoryFiles());
    const danny = (await acc.setUp({ name: "Danny Example", job: "Pilot", office: "Management" }, "danny-pass-123", "danny-pass-123")).id;
    const text = bs.text(danny);
    const dep = await set.add(d.get("person", danny)!, "department", "Wrong department");
    const c = bs.check(d.get("person", danny)!, text);
    expect(c.ok).toBe(true);
    const r = await bs.restore(d.get("person", danny)!, text, true);
    expect(r.records).toBeGreaterThan(0);
    expect(d.get("department", dep)?.state ?? "gone").not.toBe("Active");
    // with stock here, the same backup is refused with a real number
    const A = await trialMac();
    const bA = new BackupStore(A.d, new MemoryFiles());
    const lines = A.d.records("line").filter(l => l.state === "Active").length;
    const noStock = JSON.parse(bA.text(A.danny)); noStock.data.messages = noStock.data.messages.filter((m: any) => m.recordType !== "line");
    const c2 = bA.check(A.P(A.danny), JSON.stringify(noStock));
    expect(c2).toMatchObject({ ok: false, why: `This backup has no stock in it. Restoring it would delete all ${lines} stock lines, the stock takes and the register. Refused: nothing was changed.` });
  }, T);
});

/** Makes write number `k` (commits and per-computer values) fail, as a crash or a full disk would. */
function failWrite(d: Door, k: number) {
  const b = (d as any).o.backend as MemoryBackend;
  const orig = { commit: b.commit.bind(b), setMeta: b.setMeta.bind(b) };
  let n = 0;
  const hit = () => ++n === k;
  b.commit = async (cs, o) => { if (hit()) throw new Error("disk full (test)"); return orig.commit(cs, o); };
  b.setMeta = async (e) => { if (hit()) throw new Error("disk full (test)"); return orig.setMeta(e); };
  return { writes: () => n, restore: () => { b.commit = orig.commit; b.setMeta = orig.setMeta; }, backend: b };
}

describe("B325 setting a PIN after a reset: a crash at any write never leaves no PIN and no red notice", () => {
  // after a reset (no PIN: "PIN set") and with a PIN still here (reset on another computer: "PIN changed")
  for (const how of ["set", "change"] as const) {
    it(`${how}: every write point, live and after a restart: never no PIN without the notice, never a "PIN set/changed" line without a stored PIN`, async () => {
      const ready = async () => {
        const A = await trialMac();
        if (how === "set") await A.reg.resetPin(A.P(A.drM), A.drL);
        else await A.d.apply({ recordType: "event", op: "create", data: { what: "PIN reset", personId: A.drL }, by: A.drM });   // reset elsewhere
        return A;
      };
      const run = (A: Mac) => A.reg.setPin(A.P(A.drL), "135792", "135792", how === "change" ? PIN_L : undefined);
      const probe = await ready();
      const p = failWrite(probe.d, -1);
      await run(probe);
      const total = p.writes();
      expect(total).toBeGreaterThan(3);
      expect(probe.reg.pinNotice(probe.drL)).toBeNull();                  // when nothing fails, the notice goes
      const what = how === "set" ? "PIN set" : "PIN changed";
      expect(probe.d.records("event").filter(e => e.personId === probe.drL && ["PIN being set", what, "PIN reset seen"].includes(String(e.what))).sort((a, b) => Number(a.createdAt) - Number(b.createdAt)).map(e => e.what).slice(-3))
        .toEqual(["PIN being set", what, "PIN reset seen"]);
      let lost = 0, saidSetWithout = 0, cleared = 0, checked = 0;
      for (let k = 1; k <= total; k++) {
        const A = await ready();
        const evBefore = A.d.records("event").filter(e => e.what === what && e.personId === A.drL).length;
        const f = failWrite(A.d, k);
        await run(A).catch(() => undefined);
        f.restore();
        const again = await Door.open({ backend: f.backend, device: "mac-aaaaaaaaaa", now, real: true });
        for (const d of [A.d, again]) {
          const reg = new RegisterStore(d);
          if (reg.hasPin(A.drL) === "none" && !reg.pinNotice(A.drL)) lost++;
          const saysSet = d.records("event").filter(e => e.what === what && e.personId === A.drL).length > evBefore;
          // "PIN set/changed" only once the new PIN is stored (it checks with the new PIN)
          if (saysSet && !(await (reg as any).pinOk(A.drL, "135792"))) saidSetWithout++;
          if (!reg.pinNotice(A.drL) && !(await (reg as any).pinOk(A.drL, "135792"))) cleared++;
          checked++;
        }
      }
      expect(checked).toBe(total * 2);
      expect({ lost, saidSetWithout, cleared }).toEqual({ lost: 0, saidSetWithout: 0, cleared: 0 });
    }, T);
  }

  it("a \"PIN being set\" note never clears a reset (even one naming it)", async () => {
    const A = await trialMac();
    await A.reg.resetPin(A.P(A.drM), A.drL);
    const reset = A.reg.pinNotice(A.drL)!;
    await A.d.apply({ recordType: "event", op: "create", data: { what: "PIN being set", personId: A.drL, seen: [reset.id] }, by: A.drL });
    expect(A.reg.pinNotice(A.drL)?.id).toBe(reset.id);
  }, T);
});

describe("restore preview (rules fixer's previewCopy): what the box says is what the restore does", () => {
  /** B restores an old backup (gauze 30, the department Active again); it waits on A; `accept`: A takes it. */
  async function setup(accept: boolean) {
    const { A, B, PB } = await twoMacs();
    const bsA = new BackupStore(A.d, new MemoryFiles());
    const oldA = bsA.exportFile(A.P(A.danny)).text;                       // gauze 40, no department "Wards"
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 10);             // 30
    const dep = await A.set.add(A.P(A.danny), "department", "Wards (example)");
    await A.d.sync(); await B.sync();
    const bsB = new BackupStore(B, new MemoryFiles());
    const oldB = bsB.exportFile(PB(A.drL)).text;                           // 30, Wards Active
    await A.inv.adjust(A.P(A.anna), A.gauze, "dispense", 5);              // 25
    await A.set.archive(A.P(A.danny), "department", dep);
    await A.d.sync(); await B.sync();
    const tB = B.transport(); await B.setTransport(null);
    await bsB.restore(PB(A.drL), oldB, true);                              // B: 30, Wards Active again
    await B.setTransport(tB, { all: true }); await A.d.sync();
    expect(A.d.waitingRestores().length).toBe(1);
    if (accept) { await A.d.acceptRestore(A.P(A.danny), A.d.waitingRestores()[0].save); expect(A.d.get("department", dep)!.state).toBe("Active"); }
    else expect(A.d.get("department", dep)!.state).toBe("Archived");
    await A.d.setTransport(null);
    return { A, bsA, oldA, dep };
  }
  for (const accept of [false, true]) {
    it(`another Mac's restore ${accept ? "taken here" : "waiting here"}: the preview equals the real restore`, async () => {
      const { A, bsA, oldA, dep } = await setup(accept);
      const pv = await bsA.restorePreview(A.P(A.danny), oldA);
      if (!pv.ok) throw new Error(pv.why);
      const res = await bsA.restore(A.P(A.danny), oldA, true);
      expect(pv.records).toBe(res.records);
      expect(pv.after).toEqual(bsA.current());
      expect(pv.changes.some(c => c.recordType === "line" && c.recordId === A.gauze)).toBe(true);
      // the department: archived by the restore only if it is Active here (B's restore taken); the preview says the same
      expect(pv.changes.some(c => c.recordId === dep && c.what === "archives")).toBe(accept);
      expect(A.d.get("department", dep)!.state).toBe("Archived");
    }, T);
  }
});
