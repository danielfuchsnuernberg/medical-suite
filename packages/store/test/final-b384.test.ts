// B384 (final normal-use round 4, 30 Nov 2026): a lock-out race of three Managers on three Macs, none seeing the others: on Mac B Anna
// archives Dr L, on Mac C Danny lowers Anna to Work, on Mac A Dr L archives Danny. After the sync every Mac shows Dr L archived (Anna's
// archive came first) and Dr L's archive of Danny refused (made while archived). Then, on Mac B, Danny makes a backup and restores it at
// once. Before: the restore was not a no-op: it brought Dr L back and (in the random test) archived an item that was in the backup. The
// restore read the backup by folding it WITHOUT the changes refused here, but a refused change still took part in how the rules decided
// the others (here: without Dr L's refused archive, Anna's archive was refused instead), so the backup looked different from what the
// Mac showed. Now the refused changes stay in that fold and are refused in it (fold `refuse`), so a backup made now reads exactly as
// the Mac shows it, and restoring it changes nothing. Invented names only.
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

const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;
const view = (m: World["macs"][number]) => JSON.stringify(["person", "item", "line", "location"].map(t => m.d.records(t).map(r => [r.id, r.state, r.level ?? null, r.qty ?? null]).sort()));

it("B384 after a three-way lock-out race, restoring a backup made a moment ago changes nothing", async () => {
  const W = await makeWorld(38400, 3); const [A, B, C] = W.macs; const { danny, drL, anna } = W.people;
  await A.acc.setLevel(P(W, 0, danny), anna, "Manage"); await fullSync(W);
  for (const m of W.macs) for (const who of [danny, drL, anna]) expect(m.d.get("person", who)?.level).toBe("Manage");
  for (const m of W.macs) m.t.off = true;
  await B.acc.archive(P(W, 1, anna), drL);
  await C.acc.setLevel(P(W, 2, danny), anna, "Work");
  await A.acc.archive(P(W, 0, drL), danny);
  for (const m of W.macs) m.t.off = false;
  await fullSync(W);
  expect(snapshot(B.d)).toBe(snapshot(A.d)); expect(snapshot(C.d)).toBe(snapshot(A.d));
  expect(B.d.get("person", drL)?.state).toBe("Archived");
  expect(B.d.get("person", danny)?.state).toBe("Active");
  const before = view(B);
  const text = B.bs.exportFile(P(W, 1, danny)).text;
  await B.d.setTransport(null);
  const n = B.d.messages().length;
  await B.bs.restore(P(W, 1, danny), text, true);
  const made = B.d.messages().slice(n).filter(c => !(c.recordType === "event"));
  expect(made.map(c => `${c.recordType} ${c.op} ${c.recordId}`)).toEqual([]);   // nothing set back
  expect(view(B)).toBe(before);
  expect(B.d.get("person", drL)?.state).toBe("Archived");
}, 120_000);
