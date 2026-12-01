// B376 (final normal-use round 4, 30 Nov 2026): the Macs are apart; on Mac A Danny archives Dr L; on Mac B Dr L signs in and only looks.
// After the sync, Home › To check listed "Dr L · event · … made after Dr L lost the right": a raw program word, and nothing to check (a
// sign-in isn't work). Now Home leaves out a save made only of log notes (sign-in, password, PIN notes: apps/desktop/src/state/lossChecks.js
// toCheckList); the store still keeps it, marked, as before. Every kind on the list has plain words (words.js toCheckWhat). Real work
// made after the lost right (a count) is still listed. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot, type World } from "./hostile5-chaos3-lib";
import { makeWorld, fullSync, snapshot, type World } from "./hostile5-chaos3-lib";
import { toCheckWhat } from "../../../apps/desktop/src/state/words.js";
import { toCheckList } from "../../../apps/desktop/src/state/lossChecks.js";

const MIN = 60_000;
const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;

for (const work of [false, true])
it(`B376 apart: A archives Dr L; on B Dr L signs in${work ? " and counts Gauze" : " and only looks"}: To check ${work ? "lists the count" : "stays empty"}`, async () => {
  const W = await makeWorld(37600 + (work ? 1 : 0), 2); const [A, B] = W.macs; const { danny, drL } = W.people;
  await fullSync(W);
  const g = B.d.records("item").find(i => i.name === "Gauze (example)")!.id;
  const line = B.d.records("line").find(l => l.itemId === g && l.state === "Active")!.id;
  A.t.off = true; B.t.off = true;
  await A.acc.archive(P(W, 0, danny), drL); W.T.v += MIN;
  const s = await B.acc.signIn(drL, "pass-word-1"); expect(s.ok).toBe(true);
  expect(B.d.messages().some(c => c.recordType === "event" && c.data?.what === "signed in" && c.by === drL)).toBe(true);
  if (work) await B.inv.saveCounts(P(W, 1, drL), { [line]: "7" });
  A.t.off = false; B.t.off = false; await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d));
  for (const m of W.macs) {
    expect(m.d.refused()).toEqual([]);   // the sign-in note is kept, as before
    const list = toCheckList(m.d, m.d.toCheckAfterLoss());   // what Home lists
    if (!work) { expect(list).toEqual([]); expect(m.d.toCheckAfterLoss().length).toBe(1); }   // the store still marks it (Activity)
    else { expect(list.map(x => [x.by, x.recordTypes])).toEqual([[drL, ["line"]]]); expect(toCheckWhat(list[0].recordTypes)).toBe("stock"); }
  }
}, 120_000);

it("B376 every kind on the To-check list has plain words, never the program's record word", () => {
  expect(toCheckWhat(["line"])).toBe("stock");
  expect(toCheckWhat(["cdline", "cddecision"])).toBe("controlled-drug register, doctor's decision");
  expect(toCheckWhat(["location"])).toBe("new bag (stock was put in it)");
  expect(toCheckWhat(["event"])).toBe("note in the log");
  expect(toCheckWhat(["stocktake", "item"])).toBe("stock take, item");
  for (const k of ["event", "cddecision", "importwait", "somethingnew"]) expect(toCheckWhat([k])).not.toMatch(new RegExp(`\\b${k}\\b`));
});
