// B388 (final normal-use round 5, 30 Nov 2026): Dr L (Manage) is archived on Mac A while Mac B is offline; on B she gives Bob a one-time
// password. After the meet, Home's "To check" said "Dr L. Example · note in the log": nothing to act on. Now each entry
// says what was done and to whom: "gave Bob Nurse a one-time password". Every note kind has its own words; never
// "note in the log" when the note says more. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot } from "./hostile5-chaos3-lib";
import { toCheckList } from "../../../apps/desktop/src/state/lossChecks.js";
import { toCheckWords } from "../../../apps/desktop/src/state/words.js";

const MIN = 60_000;

it("B388 To check says what was done and to whom: a one-time password", async () => {
  const W = await makeWorld(38800, 2); const [A, B] = W.macs; const { danny, drL, bob } = W.people;
  const P = (i: number, id: string) => W.macs[i].d.get("person", id)!;
  await fullSync(W);
  A.t.off = true; B.t.off = true;
  await A.acc.archive(P(0, danny), drL); W.T.v += MIN;
  await B.acc.giveOneTime(P(1, drL), bob);
  A.t.off = false; B.t.off = false; await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) {
    const list = toCheckList(m.d, m.d.toCheckAfterLoss()).filter(x => x.by === drL);
    const words = list.map(x => toCheckWords(m.d, x));
    expect(words).toContain("gave Bob Nurse a one-time password");
    expect(words).toEqual(["gave Bob Nurse a one-time password"]);
    for (const w of words) expect(w).not.toMatch(/note in the log/);
  }
}, 120_000);

it("B388 every note kind the program writes has its own words (never 'note in the log')", () => {
  const kinds = ["one-time password given", "sign-in pause lifted", "sign-in paused", "wrong password", "signed in", "own password chosen", "this computer set up", "PIN set", "PIN changed",
    "PIN being set", "PIN reset seen", "PIN reset", "wrong PIN", "PIN approval paused", "Head Doctor named without handover", "Head Doctor's right removed with the Head Doctor's PIN",
    "nobody was left at Manage level", "imported a stock list", "restored a backup", "accepted a restore", "refused a restore", "archived each other: decided", "witness confirmed",
    "printed the controlled-drug register"];
  const people: Record<string, any> = { n: { id: "n", name: "Nora Testnurse" } };
  for (const what of kinds) {
    const door = { messages: () => [{ messageId: "m1", recordType: "event", op: "create", recordId: "e1", data: { what, personId: "n" } }], get: (t: string, id: string) => (t === "person" ? people[id] : undefined) };
    const w = toCheckWords(door, { messageIds: ["m1"], recordTypes: ["event"] });
    expect(w, what).not.toMatch(/note in the log|\bevent\b|undefined/);
  }
  const door = { messages: () => [{ messageId: "m1", recordType: "event", op: "create", recordId: "e1", data: { what: "one-time password given", personId: "n" } }], get: (t: string, id: string) => (t === "person" ? people[id] : undefined) };
  expect(toCheckWords(door, { messageIds: ["m1"], recordTypes: ["event"] })).toBe("gave Nora Testnurse a one-time password");
});
