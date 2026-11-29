// Hostile round 5: the attacker "chaos" random-operation fuzzer, made permanent with a small fixed set of seeds (2 or 3 real-side
// Macs, one shared folder, clocks off, offline, half-read files, forged lines; then everything synced, the lock-out repair run and
// every waiting restore accepted). Invented names only. PBKDF2 is replaced by a fast stand-in here only (thousands of sign-ins);
// the real one is used by every other test. More seeds: FUZZ_N=2000 FUZZ_START=1 npx vitest run packages/store/test/hostile5-chaos.test.ts
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { runSeed, type Problem } from "./hostile5-chaos-lib";

const E = process.env;
/** Known and held on purpose (not hidden): the register and the shelves can still disagree after concurrent work — B250 and
 *  B251, held for Danny's design answer Q72. Lines below 0 after two offline take-outs are by design (both happened). Refusals
 *  of work made on a Mac that hadn't yet seen a change taking the person's right (B116/B155/B177) are expected. */
const KNOWN = new Set(["2-register", "2-negative", "3-refused-concurrent"]);
const START = Number(E.FUZZ_START ?? 1), N = Number(E.FUZZ_N ?? 0);

it(`chaos fuzzer: fixed seeds, every invariant except the known ones holds`, async () => {
  const runs: { seed: number; macs: number; chaos: boolean; forge: boolean }[] = [];
  if (N) for (let s = START; s < START + N; s++) runs.push({ seed: s, macs: 3, chaos: true, forge: true });
  else {
    for (let s = 1; s <= 200; s++) runs.push({ seed: s, macs: s % 4 === 0 ? 2 : 3, chaos: s % 5 !== 0, forge: s % 3 !== 0 });
    for (const s of [1066, 1183, 1333, 1824, 2279, 2470]) runs.push({ seed: s, macs: 3, chaos: true, forge: true });   // round 5 findings (B247/B270, harness)
  }
  const bad: string[] = []; const known: Record<string, number> = {};
  for (const r of runs) {
    const { problems } = await runSeed(r.seed, { steps: Number(E.FUZZ_STEPS ?? 60), macs: r.macs, forge: r.forge, chaos: r.chaos });
    for (const p of problems as Problem[]) {
      if (KNOWN.has(p.inv)) { known[p.inv] = (known[p.inv] ?? 0) + 1; continue; }
      bad.push(`seed ${r.seed} (${r.macs} Macs, ${r.chaos ? "chaos" : "serial"}${r.forge ? ", forged lines" : ""}): ${p.inv} ${p.what} :: ${p.detail.slice(0, 300)}`);
    }
  }
  if (Object.keys(known).length) console.log("known (held for Q72 / by design):", JSON.stringify(known));
  if (E.FUZZ_OUT) (await import("node:fs")).writeFileSync(E.FUZZ_OUT, bad.join("\n"));
  expect(bad).toEqual([]);
}, 600_000);
