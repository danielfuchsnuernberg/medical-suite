// Q74 = A (B254): what the register says about the witness. Invented names only.
import { describe, it, expect } from "vitest";
import { ledger, witnessWords, type CdLine } from "../src";

const line = (id: string, witnessed?: "confirmed" | "to confirm"): CdLine => ({ id, createdAt: 1, createdBy: "p1", itemId: "m", kind: "in", qty: 1, lineId: "s", witness: "p2", ...(witnessed ? { witnessed } : {}) });

describe("Q74 = A: witnessed and confirmed / witness to confirm", () => {
  it("confirmed in the same save, to confirm, confirmed later by the witness, or a line from before (nothing said)", () => {
    const rows = ledger([line("a", "confirmed"), line("b", "to confirm"), line("c", "to confirm"), line("d")], [], "m", { witnessConfirmed: id => (id === "c" ? 42 : null) });
    const by = Object.fromEntries(rows.map(r => [r.line.id, r]));
    expect(witnessWords(by.a)).toBe("witnessed and confirmed");
    expect(witnessWords(by.b)).toBe("witness to confirm");
    expect(by.c).toMatchObject({ witnessed: "confirmed", witnessConfirmedAt: 42 });
    expect(by.d.witnessed).toBeNull();
    expect(witnessWords(by.d)).toBeNull();
  });
});
