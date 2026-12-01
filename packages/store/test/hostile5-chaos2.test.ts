// Hostile round 6: the attacker "chaos2" fuzzer (hostile5-chaos2-lib.ts), made permanent with a fixed set of seeds: the round-6
// findings (B285, B288, B292, B293, B294 and the divergences they caused) and 80 plain seeds. Invented names only. PBKDF2 is replaced
// by a fast stand-in here only. More seeds: FUZZ_N=1000 FUZZ_START=1 npx vitest run packages/store/test/hostile5-chaos2.test.ts
// (FUZZ_MACS=2|3, FUZZ_MODE=chaos|serial, FUZZ_FORGE=0, FUZZ_OUT=<file> writes the problems).
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { runSeed, type Problem } from "./hostile5-chaos2-lib";
import { writeFileSync } from "node:fs";

const E = process.env;
/** Known and held on purpose (counted and printed, not hidden). Q72 = A (30 Nov 2026): register vs shelves is no longer allowed
 *  (one record: B250/B251/B299). Lines below 0 after two offline take-outs (by design), work refused because it arrived after a change taking the right
 *  (B116/B155/B177). Owned by other fixers in round 6 and printed: the same file loading twice after a restore (B295, inventory) and
 *  a password change racing an archive (B296, accounts). */
const KNOWN = new Set(["2-negative", "3-refused-concurrent"]);
const ELSEWHERE = new Set<string>();   // B295 and B296 fixed in round 6: no longer allowed (an archive arriving by sync after a password change is not counted: the harness checks the person is still active)
const cfg = (seed: number, macs?: number) => {
  const m = macs ?? (E.FUZZ_MACS === "2" ? 2 : E.FUZZ_MACS === "3" ? 3 : (seed % 2 ? 3 : 2));
  const chaos = E.FUZZ_MODE === "serial" ? false : E.FUZZ_MODE === "chaos" ? true : seed % 5 !== 0;
  return { macs: m, chaos, forge: E.FUZZ_FORGE !== "0", legacy: seed % 3 === 0, fmt2: Math.floor(seed / 3) % 4 === 1, steps: 60 };
};
const START = Number(E.FUZZ_START ?? 1), N = Number(E.FUZZ_N ?? 0);

it("chaos2 fuzzer: fixed seeds, every invariant except the known ones holds", async () => {
  const runs: { seed: number; macs?: number }[] = [];
  if (N) for (let s = START; s < START + N; s++) runs.push({ seed: s });
  else {
    for (let s = 1; s <= 80; s++) runs.push({ seed: s });
    // round 6 findings: F7 old-history boundary (663), F9 extra part (1758, 2734; 101680 with 2 Macs), F2 repair (200058), and the
    // restore divergences found while fixing (326, 861, 1096, 100589, 200405, 200734), a forged restore answer (740)
    for (const s of [663, 1758, 2734, 326, 861, 1096, 740]) runs.push({ seed: s });
    for (const s of [101680, 100589]) runs.push({ seed: s, macs: 2 });
    for (const s of [200058, 200405, 200734]) runs.push({ seed: s, macs: 3 });
  }
  const bad: string[] = []; const known: Record<string, number> = {};
  for (const r of runs) {
    let problems: Problem[];
    try { problems = (await runSeed(r.seed, cfg(r.seed, r.macs))).problems; }
    catch (e) { problems = [{ inv: "4-harness", what: "runSeed threw", detail: String((e as Error)?.stack).slice(0, 300) }]; }
    for (const p of problems) {
      if (KNOWN.has(p.inv) || ELSEWHERE.has(p.inv)) { known[p.inv] = (known[p.inv] ?? 0) + 1; continue; }
      bad.push(`seed ${r.seed} ${p.inv}: ${p.what} :: ${p.detail.slice(0, 300)}`);
    }
  }
  console.log(`[chaos2] ${runs.length} seeds; known (allowed, see above):`, JSON.stringify(known));
  if (E.FUZZ_OUT) writeFileSync(E.FUZZ_OUT, JSON.stringify({ known, bad }, null, 1));
  expect(bad).toEqual([]);
}, 3_600_000);
