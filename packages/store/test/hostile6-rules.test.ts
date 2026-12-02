// Hostile round 6, fixer "rules": B276, B284–B294, B297, B298. The attackers' repros (scratchpad hunt6/review R1–R9 and
// hunt6/chaos2 F2–F9), here asserting the FIXED behaviour. Invented names only. Real PBKDF2.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { twoMacs, trialMac, folder, msg, now, clock, Door, MemoryBackend, RegisterStore, PIN_L, PIN_M } from "./hostile2Helpers";
import { fold } from "../src";
import { FORMAT } from "../src/incoming";
import type { Change } from "@md/core";

const T = 120_000;
const append = (f: { files: Map<string, string> }, file: string, lines: unknown[]) => f.files.set(file, (f.files.get(file) ?? "") + lines.map(l => JSON.stringify(l)).join("\n") + "\n");
const forged = (p: Record<string, unknown>, dev = "mac-ffffffffff", id = "f" + Math.random().toString(36).slice(2)) => ({ ...msg(p as any), device: dev, messageId: `${dev}~${id}`, seen: {}, format: FORMAT });
const managers = (d: Door) => d.records("person").filter(p => p.state === "Active" && p.level === "Manage").map(p => p.id);
const v143 = () => JSON.parse(readFileSync(new URL("./hostile5-v143.json", import.meta.url), "utf8"));

describe("B284 a second create of a frozen record is decided in the rules, the same on every Mac", () => {
  it("R1 a forged earlier create of A's register line id: both Macs end with the same register and shelf", async () => {
    const { A, B, f } = await twoMacs();
    const cdId = await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case 7", how: "self", myPin: PIN_L });
    const real = A.d.get("cdline", cdId)!;
    append(f, "mac-ffffffffff.changes", [forged({ recordType: "cdline", recordId: cdId, op: "create", by: A.drL, at: Number(real.createdAt) - 1,
      data: { itemId: A.morphine, kind: "out", qty: 3, lineId: A.mLine, witness: A.anna, reason: "forged", how: "self", doctor: A.drL } })]);
    for (let i = 0; i < 3; i++) { await A.d.sync(); await B.sync(); }
    expect(A.d.get("cdline", cdId)!.reason).toBe(B.get("cdline", cdId)!.reason);
    expect(A.d.get("line", A.mLine)!.qty).toBe(B.get("line", A.mLine)!.qty);
    expect(new RegisterStore(A.d).balance(A.morphine)).toBe(new RegisterStore(B).balance(A.morphine));
  }, T);
});

describe("B285 the old-program boundary is this Mac's own; no arriving line moves it", () => {
  it("R2 a 'signed in' note by the program, format 1, dated 1970: the 143d8e6 history still opens unchanged", async () => {
    const j = v143();
    const early = forged({ recordType: "event", recordId: "ev-early", op: "create", by: "system", at: 1, data: { what: "signed in" } });
    const b = new MemoryBackend(); for (const c of j.messages) b.changes.set(c.messageId, c); b.changes.set(early.messageId, early as any);
    const d = await Door.open({ backend: b, device: "mac-0123456789", real: true, now: () => Date.UTC(2026, 10, 29) });
    expect(d.refused().filter(r => r.messageId !== early.messageId)).toEqual([]);
    expect(new RegisterStore(d).balance(j.ids.morph)).toBe(j.before.balance);
  });
  it("R2b a rule-abiding formatted note by an old person, dated right after she was added, arriving from the folder: nothing old refused", async () => {
    const j = v143();
    const b = new MemoryBackend(); for (const c of j.messages) b.changes.set(c.messageId, c);
    const f = folder();
    const d = await Door.open({ backend: b, device: "mac-0123456789", real: true, now: () => Date.UTC(2026, 10, 29), transport: f.transport("mac-0123456789") });
    await d.sync();
    const made = j.messages.find((c: any) => c.recordType === "person" && c.op === "create" && c.recordId === j.ids.mara);
    f.forge([{ messageId: "mac-ffffffffff~early", at: made.at + 1, by: j.ids.mara, app: "MD", recordType: "event", recordId: "ev-early2", op: "create", data: { what: "signed in", personId: j.ids.mara }, device: "mac-ffffffffff", seen: {}, format: 1 }]);
    await d.sync();
    expect(d.refused().filter(r => j.messages.some((c: any) => c.messageId === r.messageId))).toEqual([]);
    expect(new RegisterStore(d).balance(j.ids.morph)).toBe(j.before.balance);
  }, T);
  it("an old-program action whose times run backwards inside one millisecond pair (controlled mark, opening line, shelf line): nothing refused", () => {
    const j = JSON.parse(readFileSync(new URL("./hostile6-v143-real.json", import.meta.url), "utf8"));
    const r = fold(j.changes, undefined, { rules: true });
    expect(r.refused.map(x => x.why)).toEqual([]);
    const item = [...r.records.get("item")!.values()].find(i => i.name === "Morphine 10 mg (test)")!;
    expect(item.controlled).toBe(true);
    expect([...r.records.get("cdline")!.values()].filter(l => l.itemId === item.id).length).toBe(1);
  });
  it("F7 a line in the repair's name dated a year before: nothing of the old history is refused, the Head Doctor stays", async () => {
    const j = v143();
    const b = new MemoryBackend(); for (const c of j.messages) b.changes.set(c.messageId, c);
    const f = folder();
    const d = await Door.open({ backend: b, device: "mac-0123456789", real: true, now: () => Date.UTC(2026, 10, 29), transport: f.transport("mac-0123456789") });
    await d.sync();
    const headBefore = d.records("person").find(p => p.headDoctor === true)!.id;
    f.forge([{ messageId: "repair~early-0", at: Date.UTC(2025, 10, 1), by: "system", app: "MD", recordType: "person", recordId: "anyone", op: "restore", data: {}, device: "repair", format: 1 }]);
    await d.sync();
    expect(d.refused().some(r => r.messageId === "repair~early-0")).toBe(true);
    expect(d.refused().filter(r => j.messages.some((c: any) => c.messageId === r.messageId))).toEqual([]);
    expect(d.records("person").find(p => p.headDoctor === true)?.id).toBe(headBefore);
  }, T);
  it("F7b a 'wrong password' note in the program's name dated a year back: refused, nothing old refused", async () => {
    const j = v143();
    const b = new MemoryBackend(); for (const c of j.messages) b.changes.set(c.messageId, c);
    const f = folder();
    const d = await Door.open({ backend: b, device: "mac-0123456789", real: true, now: () => Date.UTC(2026, 10, 29), transport: f.transport("mac-0123456789") });
    await d.sync();
    f.forge([{ messageId: "mac-ffffffffff~w1", at: Date.UTC(2025, 10, 28), by: "system", app: "MD", recordType: "event", recordId: "ev-w1", op: "create", data: { what: "wrong password", personId: j.ids.mara, tries: 1 }, device: "mac-ffffffffff", seen: {}, format: 1 }]);
    await d.sync();
    expect(d.refused().some(r => r.messageId === "mac-ffffffffff~w1")).toBe(true);
    expect(d.refused().filter(r => j.messages.some((c: any) => c.messageId === r.messageId))).toEqual([]);
  }, T);
  it("the boundary is fixed by this Mac's first own change and kept across opening again", async () => {
    const j = v143();
    const b = new MemoryBackend(); for (const c of j.messages) b.changes.set(c.messageId, c);
    let t = Date.UTC(2026, 10, 29);
    const d = await Door.open({ backend: b, device: "mac-0123456789", real: true, now: () => (t += 1000) });
    const mara = d.get("person", j.ids.mara)!;
    await d.apply({ recordType: "event", op: "create", data: { what: "signed in", personId: mara.id }, by: mara.id });
    const lb = b.meta.legacyBefore as number;
    expect(lb).toBeGreaterThan(Date.UTC(2026, 10, 28));
    // an old-form line dated after it is judged by today's rules; one dated before keeps the old rules
    const self = j.messages.find((c: any) => c.recordType === "person" && c.op === "set" && c.data.profession === "Nurse" && c.recordId === c.by);
    b.changes.set("late-old", { ...self, messageId: "late-old", at: lb + 5000 });
    const d2 = await Door.open({ backend: b, device: "mac-0123456789", real: true, now: () => (t += 1000) });
    expect(b.meta.legacyBefore).toBe(lb);
    expect(d2.refused().map(r => r.messageId)).toEqual(["late-old"]);
  });
});

describe("B286 one register line moves the shelf exactly once", () => {
  it("R3 a register line 'out 1' with three stock changes of −1 in one save is refused", async () => {
    const A = await trialMac();
    const before = Number(A.d.get("line", A.mLine)!.qty);
    const cd = "cd-double-1";
    const parts = [
      { recordType: "cdline", recordId: cd, op: "create" as const, data: { itemId: A.morphine, kind: "out", qty: 1, lineId: A.mLine, witness: A.drM, reason: "emergency", how: "emergency" }, by: A.anna },
      ...[1, 2, 3].map(() => ({ recordType: "line", recordId: A.mLine, op: "delta" as const, data: { field: "qty", by: -1, cdline: cd }, by: A.anna }))];
    await expect(A.d.applyAll(parts, { mustKeep: true })).rejects.toThrow(/register/);
    await A.d.applyAll(parts.slice(0, 2), { mustKeep: true });   // the line with its one stock change is kept
    expect(Number(A.d.get("line", A.mLine)!.qty)).toBe(before - 1);
    // and no later save can name it again
    await expect(A.d.apply({ recordType: "line", recordId: A.mLine, op: "delta", data: { field: "qty", by: -1, cdline: cd }, by: A.anna }, { mustKeep: true })).rejects.toThrow(/register/);
  });
});

describe("B287 the same-drug freeze is in the rules", () => {
  it("R4a a nurse's look-alike item born with 'not the same drug' is refused", async () => {
    const A = await trialMac();
    const drug = A.d.get("item", A.morphine)!;
    await expect(A.d.applyAll([
      { recordType: "item", recordId: "it-twin", op: "create", data: { name: String(drug.name).replace(" ", "  ").toLowerCase(), unit: "amp", controlled: false, notSameDrug: [A.morphine] }, by: A.anna },
      { recordType: "line", recordId: "ln-twin", op: "create", data: { itemId: "it-twin", locationId: A.store, qty: 0, required: null, lot: "", expiry: null }, by: A.anna }], { mustKeep: true })).rejects.toThrow(/only a doctor marks/);   // Q80: was "only the Head Doctor"
  });
  it("R4b a look-alike item changes no stock by any direct change until a doctor answers (Q80: any doctor)", async () => {
    const A = await trialMac();
    const drug = A.d.get("item", A.morphine)!;
    // made with its first line in one save (as on a Mac that hadn't seen the marking): taken, and frozen from then on
    await A.d.applyAll([
      { recordType: "item", recordId: "it-twin2", op: "create", data: { name: String(drug.name).toLowerCase(), unit: "amp", controlled: false }, by: A.anna },
      { recordType: "line", recordId: "ln-twin2", op: "create", data: { itemId: "it-twin2", locationId: A.store, qty: 0, required: null, lot: "", expiry: null }, by: A.anna }], { mustKeep: true });
    expect(A.inv.sameDrugWait("it-twin2")).not.toBeNull();
    await expect(A.d.apply({ recordType: "line", recordId: "ln-twin3", op: "create", data: { itemId: "it-twin2", locationId: A.bag, qty: 4, required: null, lot: "", expiry: null }, by: A.anna }, { mustKeep: true })).rejects.toThrow(/a doctor decides/);
    for (const p of [{ op: "delta", data: { field: "qty", by: 5 } }, { op: "count", data: { qty: 5, basedOn: null } }, { op: "set", data: { qty: 5 } }] as const)
      await expect(A.d.apply({ recordType: "line", recordId: "ln-twin2", ...p, by: A.anna } as any, { mustKeep: true })).rejects.toThrow(/a doctor decides/);
    expect(A.d.get("line", "ln-twin2")!.qty).toBe(0);
  });
});

describe("B288 a restore save counts only from Manage level and only as a restore", () => {
  it("R5 a save with a 'restored a backup' note and a stock change by an amount gives no stock right", async () => {
    const A = await trialMac();
    await expect(A.d.applyAll([
      { recordType: "line", recordId: A.gauze, op: "delta", data: { field: "qty", by: -10 }, by: A.danny },
      { recordType: "line", recordId: A.gauze, op: "set", data: { qty: -7 }, by: A.danny },
      { recordType: "event", op: "create", data: { what: "restored a backup", records: 0 }, by: A.danny }], { mustKeep: true })).rejects.toThrow(/Refused/);
  });
  it("F5 a View person's 'restore' is never offered to Management, and counts for nothing", async () => {
    const { A, B, f } = await twoMacs();
    const vic = (await A.acc.addPerson(A.P(A.danny), { name: "Vic Viewer", job: "Clerk", level: "View" })).id;
    await A.d.sync(); await B.sync();
    const sv = "mac-ffffffffff~rs1";
    f.forge([{ messageId: sv, at: now() + 5000, by: vic, app: "MD", recordType: "event", recordId: "ev-rs1", op: "create", data: { what: "restored a backup", records: 1 }, device: "mac-ffffffffff", seen: {}, format: 1 }]);
    await A.d.sync();
    expect(A.d.waitingRestores().some(x => x.save === sv)).toBe(false);
    expect(A.d.refused().some(r => r.messageId === sv)).toBe(true);
    await expect(A.d.acceptRestore(A.P(A.danny), sv)).rejects.toThrow(/isn't waiting/);
  }, T);
  it("a real restore (rollBackTo) by Management is still kept", async () => {
    const A = await trialMac();
    const { BackupStore, MemoryFiles } = await import("../src");
    const bs = new BackupStore(A.d, new MemoryFiles());
    const text = bs.exportFile(A.P(A.danny)).text;
    await A.set.add(A.P(A.danny), "category", "Made after the backup");
    await bs.restore(A.P(A.danny), text, true);
    expect(A.d.refused()).toEqual([]);
    expect(A.d.records("category").find(c => c.name === "Made after the backup")!.state).toBe("Archived");
  });
});

describe("B289 seen marks can't vouch for work dated before what they claim to have seen", () => {
  it("R6 work dated before an archive that claims to have seen it is refused as impossible; work that didn't see it is listed to check", async () => {
    const A = await trialMac();
    const all = A.d.messages();
    const t = clock + 3_600_000;
    const x = { ...forged({ recordType: "person", recordId: A.anna, op: "archive", by: A.danny, at: t }, "mac-xxxxxxxxxx", "arch"), seen: {} };
    const work = (seen: Record<string, number>, id: string) => ({ ...forged({ recordType: "line", recordId: A.gauze, op: "count", by: A.anna, at: t - 60_000, data: { qty: 1, basedOn: null } }, "mac-yyyyyyyyyy", id), seen });
    const sawIt = fold([...all, x, work({ "mac-xxxxxxxxxx": t }, "saw")], undefined, { rules: true });
    const didnt = fold([...all, x, work({}, "didnt")], undefined, { rules: true });
    expect(didnt.toCheck.length).toBe(1);
    expect(sawIt.toCheck.length).toBe(0);
    expect(sawIt.refused.map(r => r.change.messageId)).toEqual(["mac-yyyyyyyyyy~saw"]);
    expect(sawIt.refused[0].why).toMatch(/claims to have seen/);
  });
  it("S1 a line under another computer's name whose id doesn't name it can't raise what that computer had seen", () => {
    const base = [
      { ...msg({ recordType: "person", recordId: "m", op: "create", by: "setup", at: 1000, data: { name: "M Example", level: "Manage" } }), messageId: "s1" },
      { ...msg({ recordType: "person", recordId: "n", op: "create", by: "m", at: 2000, data: { name: "N Example", level: "Work" } }), messageId: "s2" }];
    const x = { ...forged({ recordType: "person", recordId: "n", op: "archive", by: "m", at: 100_000 }, "mac-xxxxxxxxxx", "arch"), seen: {} };
    const plant = { ...msg({ recordType: "event", recordId: "pl", op: "create", by: "m", at: 90_000, data: { what: "signed in", personId: "m" } }), messageId: "plain-1", device: "mac-xxxxxxxxxx", seen: { "mac-yyyyyyyyyy": 9e12 } };
    const work = { ...forged({ recordType: "event", recordId: "w", op: "create", by: "n", at: 95_000, data: { what: "signed in", personId: "n" } }, "mac-yyyyyyyyyy", "w"), seen: {} };
    const r = fold([...base, x, plant, work] as Change[], undefined, { rules: true });
    // checked after the archive it never saw (kept to check, B116), never silently before it
    expect(r.toCheck.map(t => t.messageIds).flat()).toContain(work.messageId);
  });
});

describe("B290 the old run-based loading right is only for old lines", () => {
  it("R7 two unmarked lines by Management ending in 'imported a stock list' give no stock right", async () => {
    const { A, B, f } = await twoMacs();
    const t = clock + 1_000;
    const before = A.d.get("line", A.gauze)!.qty;
    const line = (p: Record<string, unknown>, id: string) => ({ ...msg(p as any), device: "mac-ffffffffff", messageId: `mac-ffffffffff~${id}`, seen: {}, format: FORMAT });
    append(f, "mac-ffffffffff.changes", [
      line({ recordType: "line", recordId: A.gauze, op: "set", by: A.danny, at: t, data: { qty: 999 } }, "r1"),
      line({ recordType: "event", recordId: "ev-imp2", op: "create", by: A.danny, at: t + 1, data: { what: "imported a stock list", file: "x.xlsx", lines: 1 } }, "r2")]);
    await B.sync(); await A.d.sync();
    expect(B.get("line", A.gauze)!.qty).toBe(before);
    expect(A.d.get("line", A.gauze)!.qty).toBe(before);
  }, T);
});

describe("B291 a medical code only on a doctor", () => {
  it("R8 a nurse's own medical code is refused by the rules too", async () => {
    const A = await trialMac();
    await expect(A.d.apply({ recordType: "person", recordId: A.anna, op: "set", data: { medicalCode: "PNG-MED-0777" }, by: A.anna }, { mustKeep: true })).rejects.toThrow(/only a doctor/);
  });
});

describe("B292 the lock-out repair is made by the rules; no line can fake or block it", () => {
  it("F2 a line in the repair's name raising a View person is refused; the real lowering is undone", async () => {
    const { A, B, f, PB, accB } = await twoMacs();
    const vic = (await A.acc.addPerson(A.P(A.danny), { name: "Vic Viewer", job: "Clerk", level: "View" })).id;
    await A.d.sync(); await B.sync();
    await A.acc.setLevel(A.P(A.danny), A.danny, "Work");
    await accB.setLevel(PB(A.drL), A.drL, "Work");
    append(f, "mac-ffffffffff.changes", [{ messageId: "repair~x-0", at: now(), by: "system", app: "MD", recordType: "person", recordId: vic, op: "set", data: { level: "Manage" }, device: "repair", format: 1 }]);
    for (let k = 0; k < 3; k++) { await A.d.sync(); await B.sync(); await A.acc.repairLockout(); await accB.repairLockout(); }
    for (const d of [A.d, B]) { expect(d.get("person", vic)!.level).toBe("View"); expect(managers(d).length).toBe(1); }
    expect(managers(A.d)).toEqual(managers(B));
    expect(A.d.refused().some(r => r.messageId === "repair~x-0")).toBe(true);
  }, T);
  it("F3 a line planted under the repair's id doesn't block the repair", async () => {
    const { A, B, f, PB, accB } = await twoMacs();
    await A.acc.setLevel(A.P(A.danny), A.danny, "Work");
    await accB.setLevel(PB(A.drL), A.drL, "Work");
    const lows = [...A.d.messages(), ...B.messages()].filter(c => c.recordType === "person" && c.op === "set" && (c.data as any).level === "Work");
    const x = lows.sort((a, b) => b.at - a.at)[0];
    append(f, "mac-ffffffffff.changes", [{ messageId: `repair~${x.messageId}-0`, at: x.at + 1, by: "system", app: "MD", recordType: "event", recordId: "planted", op: "create", data: { what: "wrong password", personId: A.danny }, device: "repair", format: 1 }]);
    for (let k = 0; k < 4; k++) { await A.d.sync(); await B.sync(); await A.acc.repairLockout(); await accB.repairLockout(); }
    for (const d of [A.d, B]) {
      expect(managers(d)).toEqual([x.recordId]);
      expect(d.records("event").filter(e => e.what === "nobody was left at Manage level").length).toBe(1);
      expect(d.log().some(e => e.messageId === `repair~${x.messageId}-1`)).toBe(true);   // the repair's note is in the log
    }
  }, T);
  it("R9 an extra part with the repair's save id changes nothing", async () => {
    const { A, B, f, PB, accB } = await twoMacs();
    await A.acc.setLevel(A.P(A.danny), A.danny, "Work");
    await accB.setLevel(PB(A.drL), A.drL, "Work");
    await A.d.sync(); await B.sync(); await A.d.sync();
    const who = managers(A.d);
    expect(who.length).toBe(1);
    expect(managers(B)).toEqual(who);
    const rep = A.d.log().filter(e => e.messageId.startsWith("repair~"));
    expect(rep.length).toBe(2);
    const save = rep[0].messageId.replace(/-\d+$/, "-0");
    append(f, "mac-ffffffffff.changes", [{ ...msg({ recordType: "event", recordId: "x-extra", op: "create", by: "system", at: clock + 5, data: { what: "signed in" } }), device: "repair", messageId: "repair~extra-9", save, parts: 2, format: FORMAT }]);
    for (let i = 0; i < 2; i++) { await A.d.sync(); await B.sync(); }
    expect(managers(A.d)).toEqual(who);
    expect(managers(B)).toEqual(who);
  }, T);
});

describe("B293 notes only of the kinds the program writes, by whoever writes them", () => {
  it("F4 a 'sign-in paused' from a computer where nobody has a password, and a View person's 'PIN reset' and Head notice, are refused", async () => {
    const { A, B, f } = await twoMacs();
    const vic = (await A.acc.addPerson(A.P(A.danny), { name: "Vic Viewer", job: "Clerk", level: "View" })).id;
    await A.d.sync(); await B.sync();
    const t = now();
    f.forge([
      { messageId: "mac-ffffffffff~a1", at: t, by: "system", app: "MD", recordType: "event", recordId: "ev-a1", op: "create", data: { what: "sign-in paused", personId: A.danny, tries: 5, failedAt: [t] }, device: "mac-ffffffffff", seen: {}, format: 1 },
      { messageId: "mac-ffffffffff~a2", at: t + 1, by: vic, app: "MD", recordType: "event", recordId: "ev-a2", op: "create", data: { what: "PIN reset", personId: A.drL, computer: "mac-bbbbbbbbbb" }, device: "mac-ffffffffff", seen: {}, format: 1 },
      { messageId: "mac-ffffffffff~a3", at: t + 2, by: vic, app: "MD", recordType: "event", recordId: "ev-a3", op: "create", data: { what: "Head Doctor named without handover", personId: A.drM }, device: "mac-ffffffffff", seen: {}, format: 1 },
      { messageId: "mac-ffffffffff~a4", at: t + 3, by: A.danny, app: "MD", recordType: "event", recordId: "ev-a4", op: "create", data: { what: "anything at all" }, device: "mac-ffffffffff", seen: {}, format: 1 }]);
    await A.d.sync(); await B.sync();
    expect(A.acc.signInAlerts(A.danny).map(e => e.id)).not.toContain("ev-a1");
    expect(A.reg.pinNotice(A.drL)).toBeNull();
    expect(A.reg.headNotices().map(e => e.id)).not.toContain("ev-a3");
    expect(A.d.refused().filter(r => /mac-ffffffffff~a/.test(r.messageId)).length).toBe(4);
  }, T);
  it("real wrong passwords on a Mac where the person has a password are still kept and shown on the other Mac", async () => {
    const { A, B, accB } = await twoMacs();
    for (let i = 0; i < 5; i++) await accB.signIn(A.drL, "wrong-pass-999");
    await B.sync(); await A.d.sync();
    expect(A.acc.wrongPasswordAlerts(A.drL).length).toBe(5);
    expect(A.acc.signInAlerts(A.drL).length).toBe(1);
    expect(A.d.refused()).toEqual([]);
  }, T);
  it("a program note copied into another computer's file is ignored", async () => {
    const { A, B, f, accB } = await twoMacs();
    await accB.signIn(A.drL, "wrong-pass-999"); await B.sync();
    const real = B.messages().find(c => c.data?.what === "wrong password")!;
    append(f, "mac-ffffffffff.changes", [{ ...real, messageId: "mac-bbbbbbbbbb~copy1" }]);
    await A.d.sync();
    expect(A.d.refused().find(r => r.messageId === "mac-bbbbbbbbbb~copy1")?.why).toMatch(/isn't in the file of the computer it names/);
  }, T);
});

describe("B294 an extra part in another file never refuses a real save", () => {
  it("F9 read while the save's own file looked newer: both Macs keep the real move", async () => {
    const { A, B, f } = await twoMacs();
    const vic = (await A.acc.addPerson(A.P(A.danny), { name: "Vic Viewer", job: "Clerk", level: "View" })).id;
    await A.d.sync(); await B.sync();
    const t0 = now();
    f.files.set("mac-aaaaaaaaaa.changes", f.files.get("mac-aaaaaaaaaa.changes")! + JSON.stringify({ messageId: "mac-aaaaaaaaaa~z1", at: t0 + 120_000, by: vic, app: "MD", recordType: "person", recordId: vic, op: "set", data: { level: "Manage" }, device: "mac-aaaaaaaaaa", seen: {}, format: 1 }) + "\n");
    const t = (A.d as any).o.transport; await A.d.setTransport(null);
    await A.inv.move(A.P(A.drL), A.gauze, A.bag, 5);
    const part = A.d.messages().filter(c => (c as any).save).slice(-1)[0] as any;
    f.forge([{ messageId: "mac-aaaaaaaaaa~hj1", at: part.at, by: part.by, app: "MD", recordType: "person", recordId: vic, op: "set", data: { level: "Manage" }, device: "mac-aaaaaaaaaa", save: part.save, parts: part.parts, seen: part.seen, format: 1 }]);
    await B.sync();
    await A.d.setTransport(t, { all: true }); await A.d.sync();
    for (let k = 0; k < 3; k++) { await B.sync(); await A.d.sync(); }
    expect(B.get("line", A.gauze)!.qty).toBe(A.d.get("line", A.gauze)!.qty);
    expect(B.refused().some(r => r.messageId === part.messageId)).toBe(false);
    expect(B.refused().find(r => r.messageId === "mac-aaaaaaaaaa~hj1")?.why).toMatch(/extra part/);
    expect(B.get("person", vic)!.level).toBe("View");
  }, T);
});

describe("B297, B298", () => {
  it("B297 an empty set is refused", async () => {
    const A = await trialMac();
    await expect(A.d.apply({ recordType: "person", recordId: A.anna, op: "set", data: {}, by: A.danny }, { mustKeep: true })).rejects.toThrow(/changes nothing/);
  });
  it("S4 a lone approval of a request (without taking it off the shelf) is refused, so it can't block the real one", async () => {
    const A = await trialMac();
    const cdId = await A.reg.takeOut(A.P(A.anna), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.drL, reason: "case 9", how: "request", doctor: A.drM });
    await expect(A.d.apply({ recordType: "cddecision", op: "create", data: { cdlineId: cdId, decision: "approve", note: "" }, by: A.drM }, { mustKeep: true })).rejects.toThrow(/same save/);
    const shelf = Number(A.d.get("line", A.mLine)!.qty);
    await A.reg.decide(A.P(A.drM), cdId, "approve", "", PIN_M);
    expect(Number(A.d.get("line", A.mLine)!.qty)).toBe(shelf - 1);
    await expect(A.d.apply({ recordType: "cddecision", op: "create", data: { cdlineId: cdId, decision: "refuse", note: "" }, by: A.drM }, { mustKeep: true })).rejects.toThrow(/already been answered/);
  });
  it("S2 a line without a mark from a computer that already writes marks, dated before an archive it never saw, is checked after it", () => {
    const base = [
      { ...msg({ recordType: "person", recordId: "m", op: "create", by: "setup", at: 1000, data: { name: "M Example", level: "Manage" } }), messageId: "s1" },
      { ...msg({ recordType: "person", recordId: "n", op: "create", by: "m", at: 2000, data: { name: "N Example", level: "Work" } }), messageId: "s2" },
      { ...forged({ recordType: "event", recordId: "e0", op: "create", by: "m", at: 3000, data: { what: "signed in", personId: "m" } }, "mac-yyyyyyyyyy", "first") }];
    const x = { ...forged({ recordType: "person", recordId: "n", op: "archive", by: "m", at: 100_000 }, "mac-xxxxxxxxxx", "arch"), seen: { "mac-yyyyyyyyyy": 3000 } };
    const bare = { ...msg({ recordType: "event", recordId: "w", op: "create", by: "n", at: 95_000, data: { what: "signed in", personId: "n" } }), messageId: "bare-1", device: "mac-yyyyyyyyyy" };
    const r = fold([...base, x, bare] as Change[], undefined, { rules: true });
    expect(r.toCheck.map(t => t.messageIds).flat()).toContain("bare-1");
  });
  it("S5 the Head Doctor's import confirmation moves the shelf once, naming the register line it makes", async () => {
    const A = await trialMac();
    const plan = { sheets: [{ name: "Sheet", target: { kind: "place", id: A.store }, rows: [
      { key: "Y#0", sheet: "Sheet", row: 2, item: "Ketamine 50 mg", itemId: null, unit: "amp", qty: 6, month: "May", lot: "K-1", expiry: "2027-07-01", required: null, waits: "suggested as controlled", blocking: false }] }],
      load: 1, waiting: 0, newItems: 0, newBags: [], skipped: 0 };
    await A.inv.loadImport(A.P(A.danny), plan as any, "cd-list.xlsx", 0);
    const w = A.d.records("importwait").find(x => x.state === "Active")!;
    const orig = A.d.applyAll.bind(A.d);
    (A.d as any).applyAll = (ps: any[], o: any) => { const d = ps.find(p => p.recordType === "line" && p.op === "delta"); return orig(d ? ps.flatMap(p => p === d ? [p, { ...d, data: { ...d.data, by: 0 } }] : [p]) : ps, o); };
    await expect(A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L)).rejects.toThrow(/register/);
    (A.d as any).applyAll = orig;
    await A.reg.confirmImport(A.P(A.drL), w.id, true, A.anna, PIN_L);
  });
  it("S6 a stock take that isn't a label and a list of lines is refused", async () => {
    const A = await trialMac();
    await expect(A.d.apply({ recordType: "stocktake", op: "create", data: { name: "x", lines: [{ lineId: A.gauze, qty: "lots" }] }, by: A.anna }, { mustKeep: true })).rejects.toThrow(/stock take/);
    await A.inv.freezeStockTake(A.P(A.anna), "Stock take, November 2026");
  });
});
