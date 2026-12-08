// B444 (Q99 = B) and B445 (Q101 = A), Danny 8 Dec 2026. Invented names only, real PBKDF2.
import { describe, it, expect } from "vitest";
import { trialMac, PIN_L, PIN_M } from "./hostile2Helpers";
const T = 120_000;

describe("B444 (Q99 = B): any doctor gives the right; nobody removes the Head Doctor", () => {
  it("Dr M. (not Head) gives the right to a third doctor, and can remove it again; the Head Doctor's right stays", async () => {
    const A = await trialMac();
    const drN = (await A.acc.addPerson(A.P(A.danny), { name: "Dr N. Third", job: "Doctor", level: "Work" })).id;
    await A.acc.setProfession(A.P(A.danny), drN, "Doctor");
    await A.acc.setMedicalCode(A.P(drN), "PNG-MED-0003");
    await A.reg.grant(A.P(A.drM), drN);
    expect(A.d.get("person", drN)!.cdRight).toBe(true);
    await A.reg.revoke(A.P(A.drM), drN);
    expect(A.d.get("person", drN)!.cdRight).toBe(false);
    await expect(A.reg.revoke(A.P(A.drM), A.drL, PIN_M, PIN_L)).rejects.toThrow(/Nobody removes the Head Doctor's right/);
    expect(A.reg.heads().map(h => h.id)).toEqual([A.drL]);
  }, T);
});

describe("B445 (Q101 = A): a doctor with no PIN chooses it in the same box", () => {
  async function noPinDoctor() {
    const A = await trialMac();
    const drN = (await A.acc.addPerson(A.P(A.danny), { name: "Dr N. Third", job: "Doctor", level: "Work" })).id;
    await A.acc.setProfession(A.P(A.danny), drN, "Doctor");
    await A.acc.setMedicalCode(A.P(drN), "PNG-MED-0003");
    await A.reg.grant(A.P(A.drL), drN);
    expect(A.reg.hasPin(drN)).toBe("none");
    return { A, drN };
  }
  it("makes saline controlled with a new PIN typed twice: the PIN is stored and logged, the drug is controlled, the PIN then works", async () => {
    const { A, drN } = await noPinDoctor();
    await A.reg.setControlled(A.P(drN), A.saline, true, { myPin: { newPin: "604812", repeat: "604812" } as any });
    expect(A.d.get("item", A.saline)!.controlled).toBe(true);
    expect(A.reg.hasPin(drN)).toBe("own");
    expect(A.d.records("event").some(e => e.what === "PIN set" && e.personId === drN)).toBe(true);
    expect(JSON.stringify(A.d.messages())).not.toContain("604812");          // never the PIN itself
    await A.reg.setControlled(A.P(drN), A.saline, false, { reason: "test", myPin: "604812" });
    expect(A.d.get("item", A.saline)!.controlled).toBe(false);
  }, T);
  it("two different PINs, or a short one: refused, nothing stored, nothing changed", async () => {
    const { A, drN } = await noPinDoctor();
    await expect(A.reg.setControlled(A.P(drN), A.saline, true, { myPin: { newPin: "604812", repeat: "604813" } as any })).rejects.toThrow();
    await expect(A.reg.setControlled(A.P(drN), A.saline, true, { myPin: { newPin: "12", repeat: "12" } as any })).rejects.toThrow();
    expect(A.reg.hasPin(drN)).toBe("none");
    expect(A.d.get("item", A.saline)!.controlled).not.toBe(true);
  }, T);
  it("a doctor who has a PIN can't replace it this way", async () => {
    const A = await trialMac();
    await expect(A.reg.setControlled(A.P(A.drM), A.saline, true, { myPin: { newPin: "111999", repeat: "111999" } as any })).rejects.toThrow(/You have a PIN on this computer now/);
    await A.reg.setControlled(A.P(A.drM), A.saline, true, { myPin: PIN_M });   // her own PIN still works
    expect(A.d.get("item", A.saline)!.controlled).toBe(true);
  }, T);
});
