// Final round (30 Nov 2026), B360: the sign-in pause note says which computer it happened on (the note's own log line names the
// computer; the folded note has no such field), so Home says "on this computer" or "on <name>'s computer". Invented names only.
import { describe, it, expect } from "vitest";
import { twoMacs } from "./hostile2Helpers";

const T = 120_000;

describe("B360 the sign-in pause note names its computer", () => {
  it("paused on Dr L.'s Mac (B): B sees its own device, A sees B's device", async () => {
    const { A, B, accB } = await twoMacs();
    for (let i = 0; i < 5; i++) await accB.signIn(A.drL, "wrong-pass-999");
    const onB = accB.signInAlerts(A.drL);
    expect(onB.length).toBe(1);
    expect(onB[0].device).toBe(B.device());                            // Home on B: "this computer"
    await B.sync(); await A.d.sync();
    const onA = A.acc.signInAlerts(A.drL);
    expect(onA.length).toBe(1);
    expect(onA[0].device).toBe("mac-bbbbbbbbbb");                      // Home on A: "Dr L. Example's computer"
    expect(onA[0].device).not.toBe(A.d.device());
    expect(onA[0]).toMatchObject({ what: "sign-in paused", personId: A.drL, tries: 5 });
  }, T);
});
