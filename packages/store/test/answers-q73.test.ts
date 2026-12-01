// Q73 = A (B253): printing or saving the controlled-drug register is recorded in the Activity log. Invented names only.
import { describe, it, expect } from "vitest";
import { fold } from "../src/fold";
import { trialMac, msg } from "./hostile2Helpers";
import type { Change } from "@md/core";

describe("Q73 = A: who printed the register is recorded", () => {
  it("any active person records her own printing; a forged note by someone else about another person is refused", async () => {
    const A = await trialMac();
    await A.reg.notePrinted(A.P(A.anna), { itemIds: [A.morphine], from: "2026-11-01", to: "2026-11-30", how: "pdf", lines: 7 });
    const e = A.d.records("event").find(x => x.what === "printed the controlled-drug register")!;
    expect(e).toMatchObject({ personId: A.anna, createdBy: A.anna, itemIds: [A.morphine], from: "2026-11-01", to: "2026-11-30", how: "pdf", lines: 7 });
    const data = { what: "printed the controlled-drug register", personId: A.drL, itemIds: [A.morphine], from: null, to: null, how: "csv", lines: 3 };
    const forged = msg({ recordType: "event", recordId: "ev-print-f", op: "create", data, by: A.anna, device: "mac-ffffffffff" });
    const own = msg({ recordType: "event", recordId: "ev-print-o", op: "create", data, by: A.drL, device: "mac-ffffffffff" });
    const r = fold([...A.d.messages(), forged, own] as Change[], undefined, { rules: true });
    expect(r.refused.find(x => x.change.messageId === forged.messageId)!.why).toBe("a note about printing the register that only its printer writes, about herself");
    expect(r.refused.some(x => x.change.messageId === own.messageId)).toBe(false);
    const bad = msg({ recordType: "event", recordId: "ev-print-b", op: "create", data: { ...data, personId: A.drL, how: "fax" }, by: A.drL, device: "mac-ffffffffff" });
    expect(fold([...A.d.messages(), bad] as Change[], undefined, { rules: true }).refused.some(x => x.change.messageId === bad.messageId)).toBe(true);
  });
});
