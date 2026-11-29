// hunt8 chaos4: a refused junk line (by nobody, not a person) decides who wins a lock-out race. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync } from "./hostile5-chaos3-lib";

async function race(junk: null | ((w: any) => any)) {
  const w = await makeWorld(7, 2); const [A, B] = w.macs; const { danny, drL } = w.people;
  await fullSync(w);
  // the race: Danny archives Dr L on Mac A while Dr L lowers Danny to Work on Mac B (neither has seen the other's change)
  await A.acc.archive(A.d.get("person", danny)!, drL);
  await B.acc.setLevel(B.d.get("person", drL)!, danny, "Work");
  if (junk) { const c = junk(w); const f = c.device + ".changes"; w.files.set(f, [...(w.files.get(f) ?? []), JSON.stringify(c)]); }
  await fullSync(w);
  const d = A.d; const N = (id: string) => String(d.get("person", id)?.name ?? id);
  return { refused: d.refused().map(r => `${r.recordType}/${r.op} by ${N(r.by)}: ${r.why.slice(0, 70)}`), drL: d.get("person", drL)?.state, danny: d.get("person", danny)?.level,
    same: JSON.stringify(A.d.refused().map(r => r.messageId).sort()) === JSON.stringify(B.d.refused().map(r => r.messageId).sort()) };
}
const base = (w: any, o: any) => ({ app: "MD", seen: {}, format: 1, ...o });
it("B334 a refused junk line must not change who wins a lock-out race", async () => {
  const plain = await race(null);
  const variants: Record<string, (w: any) => any> = {
    "take-right by nobody, 9 min ahead": w => base(w, { messageId: "mac-ffffffffff~sa1", at: w.T.v + 9 * 60_000, by: "nobody-1", recordType: "person", recordId: w.people.drL, op: "set", data: { level: "View" }, device: "mac-ffffffffff" }),
    "take-right by nobody, dated now": w => base(w, { messageId: "mac-ffffffffff~sa2", at: w.T.v, by: "nobody-2", recordType: "person", recordId: w.people.drL, op: "set", data: { level: "View" }, device: "mac-ffffffffff" }),
    "about Bob (not in the race), 9 min ahead": w => base(w, { messageId: "mac-ffffffffff~sa3", at: w.T.v + 9 * 60_000, by: "nobody-3", recordType: "person", recordId: w.people.bob, op: "set", data: { level: "View" }, device: "mac-ffffffffff" }),
    "a category by nobody, 9 min ahead": w => base(w, { messageId: "mac-ffffffffff~sa4", at: w.T.v + 9 * 60_000, by: "nobody-4", recordType: "category", recordId: "cat-junk-4", op: "create", data: { name: "Junk" }, device: "mac-ffffffffff" }),
    "a category by Vic (View), dated now": w => base(w, { messageId: "mac-ffffffffff~sa5", at: w.T.v, by: w.people.vic, recordType: "category", recordId: "cat-junk-5", op: "create", data: { name: "Junk" }, device: "mac-ffffffffff" }),
    "a junk line in its own new file, dated a day back": w => base(w, { messageId: "mac-ffffffffff~sa6", at: w.T.v - 86_400_000, by: "nobody-6", recordType: "category", recordId: "cat-junk-6", op: "create", data: { name: "Junk" }, device: "mac-ffffffffff" }),
  };
  const out: string[] = [`no junk: Dr L ${plain.drL}, Danny ${plain.danny}; refused: ${plain.refused.join(" | ")}`];
  let flips = 0;
  for (const [k, f] of Object.entries(variants)) {
    const x = await race(f);
    const flip = x.drL !== plain.drL || x.danny !== plain.danny;
    if (flip) flips++;
    out.push(`${flip ? "FLIPPED" : "same   "} ${k}: Dr L ${x.drL}, Danny ${x.danny}; both Macs agree: ${x.same}; refused: ${x.refused.join(" | ")}`);
  }
  console.log(out.join("\n"));
  expect(flips).toBe(0);
}, 120_000);
