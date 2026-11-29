// B178 (stock part): a stock line or item the controlled-drug register names is never deleted.
import { describe, it, expect } from "vitest";
import { trialMac, PIN_L } from "./hostile2Helpers";
const T = 30000;
describe("B178 stock the register names is never deleted", () => {
  it("an emptied morphine line the register names can't be deleted as a mistake", async () => {
    const A = await trialMac();
    await A.reg.takeOut(A.P(A.drL), { itemId: A.morphine, lineId: A.mLine, qty: 5, witness: A.anna, reason: "case", how: "self", myPin: PIN_L });
    expect(Number(A.d.get("line", A.mLine)!.qty)).toBe(0);
    expect(A.inv.deleteProblem(A.P(A.drL), "line", A.mLine)).toMatch(/register names this line/);
    await expect(A.inv.deleteMistake(A.P(A.drL), "line", A.mLine)).rejects.toThrow(/Archive it instead/);
    expect(A.d.get("line", A.mLine)).toBeTruthy();
  }, T);
});
