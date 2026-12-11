// Q74 = A (B254): the witness signs: her own password (doctors: her PIN) in the same save; or "witness to confirm" when no witness is
// at the computer (an emergency at night), confirmed later on her own sign-in. Invented names only.
import { describe, it, expect } from "vitest";
import { witnessWords } from "@md/core";
import { twoMacs, trialMac, PIN_L, PIN_M, nurse2 } from "./hostile2Helpers";
import type { Door } from "../src";

const T = 60_000;
const sync = async (...ds: Door[]) => { for (let i = 0; i < 3; i++) for (const d of ds) await d.sync(); };
async function annaWithPassword(A: Awaited<ReturnType<typeof trialMac>>) {
  const otp = await A.acc.giveOneTime(A.P(A.danny), A.anna);
  await A.acc.setOwnPassword(A.anna, otp, "anna-pass-123", "anna-pass-123");
  return "anna-pass-123";
}

describe("Q74 = A: the witness confirms with her own password", () => {
  it("the right password in the same save: 'witnessed and confirmed'; a wrong one saves nothing and counts as a wrong password", async () => {
    const A = await trialMac();
    const pw = await annaWithPassword(A);
    const bo = await nurse2(A);
    const before = A.d.messages().filter(c => c.recordType === "cdline").length;
    await expect(A.reg.takeOut(A.P(bo), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case 1", how: "pin", doctor: A.drL, pin: PIN_L, witnessPw: "not-hers" })).rejects.toThrow("That isn't Anna Nurse's password.");
    expect(A.d.messages().filter(c => c.recordType === "cdline").length).toBe(before);
    expect(A.acc.signInTries(A.anna)).toBe(1);
    expect(A.acc.wrongPasswordAlerts(A.anna).length).toBe(1);
    const id = await A.reg.takeOut(A.P(bo), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "case 1", how: "pin", doctor: A.drL, pin: PIN_L, witnessPw: pw });
    const row = A.reg.ledger(A.morphine).find(r => r.line.id === id)!;
    expect(row.witnessed).toBe("confirmed");
    expect(witnessWords(row)).toBe("witnessed and confirmed");
    expect(A.acc.signInTries(A.anna)).toBe(0);
  }, T);
  it("a doctor witness confirms with her PIN; a wrong PIN counts towards her PIN pause", async () => {
    const A = await trialMac();
    await expect(A.reg.receive(A.P(A.anna), { itemId: A.morphine, locationId: A.bag, qty: 2, witness: A.drM, reason: "pharmacy", lot: "M-1", expiry: "2027-07-01", witnessPw: "111111" })).rejects.toThrow("That isn't Dr M. Second's PIN.");
    expect(A.reg.pinTries(A.drM)).toBe(1);
    const id = await A.reg.receive(A.P(A.anna), { itemId: A.morphine, locationId: A.bag, qty: 2, witness: A.drM, reason: "pharmacy", lot: "M-1", expiry: "2027-07-01", witnessPw: PIN_M });
    expect(A.reg.ledger(A.morphine).find(r => r.line.id === id)!.witnessed).toBe("confirmed");
  }, T);
  it("no witness at the computer: saved as 'witness to confirm'; only the witness confirms it later, with her own password; every Mac then shows it confirmed", async () => {
    const { A, B, regB } = await twoMacs();
    const pw = await annaWithPassword(A);
    const bo = await nurse2(A);
    const id = await A.reg.takeOut(A.P(bo), { itemId: A.morphine, lineId: A.mLine, qty: 1, witness: A.anna, reason: "night case", how: "pin", doctor: A.drL, pin: PIN_L });
    const row = () => A.reg.ledger(A.morphine).find(r => r.line.id === id)!;
    expect(row().witnessed).toBe("to confirm");
    expect(witnessWords(row())).toBe("witness to confirm");
    expect(A.reg.witnessToConfirm(A.anna).map(r => r.line.id)).toContain(id);
    await expect(A.reg.confirmWitness(A.P(A.drM), id, PIN_M)).rejects.toThrow("Only the witness named on this line confirms it.");
    await expect(A.reg.confirmWitness(A.P(A.anna), id, "wrong-one")).rejects.toThrow("That isn't Anna Nurse's password.");
    expect(A.acc.signInTries(A.anna)).toBe(1);
    await A.reg.confirmWitness(A.P(A.anna), id, pw);
    expect(row().witnessed).toBe("confirmed");
    expect(typeof row().witnessConfirmedAt).toBe("number");
    expect(A.reg.witnessToConfirm(A.anna).map(r => r.line.id)).not.toContain(id);
    await expect(A.reg.confirmWitness(A.P(A.anna), id, pw)).rejects.toThrow("This line is already confirmed.");
    await sync(A.d, B);
    expect(regB.ledger(A.morphine).find(r => r.line.id === id)!.witnessed).toBe("confirmed");
  }, T);
});
