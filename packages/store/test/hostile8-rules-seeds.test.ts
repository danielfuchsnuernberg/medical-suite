// hunt8 chaos4: shrunk fuzzer repros on the permanent chaos3 lib (normal use: no forged step is kept). Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { runSeed, genSteps } from "./hostile5-chaos3-lib";
const C = (macs: number, chaos: boolean, forge: boolean, legacy = false, jitter = false, fmt2 = false) => ({ macs, chaos, forge, legacy, jitter, fmt2, steps: 60 });
const cases: { name: string; seed: number; cfg: any; keep: number[]; bad: RegExp }[] = [
  { name: "B335 lock-out race, restore, lock-out race: the acceptance counts and the Macs agree", seed: 2271638, cfg: C(3, true, true), keep: [1, 4, 38, 49], bad: /^1-diverged/ },
  { name: "B335 3-Manager lock-out race while a restore waits: nothing refused alone", seed: 2260135, cfg: C(3, false, false), keep: [9, 37, 42, 46], bad: /^3-refused-alone/ },
  { name: "B340 clock ahead + mark controlled + restore: the nurse's count stays", seed: 2260234, cfg: C(3, true, false), keep: [6, 13, 30, 44], bad: /^3-refused-alone/ },
  { name: "B339 two Macs confirm the same waiting import row: the earlier is kept, the later refused as already decided", seed: 2250267, cfg: C(2, true, true, true, true, true), keep: [14, 30, 36, 56], bad: /^3-refused-alone/ },
];
for (const k of cases) it(k.name, async () => {
  const steps = genSteps(k.seed, 60, k.cfg); const keep = new Set(k.keep);
  expect(k.keep.every(i => !/^forge/.test(steps[i].k))).toBe(true);   // no forged line in the repro
  const { problems, w } = await runSeed(k.seed, { ...k.cfg, stepsList: steps, keep: (i: number) => keep.has(i) });
  const hit = problems.filter((p: any) => k.bad.test(p.inv));
  if (hit.length) console.log(k.name, "\n  ", hit.map((p: any) => `${p.inv}: ${p.what} :: ${String(p.detail).slice(0, 300)}`).join("\n   "), "\n  log:", w.log.join(" / ").slice(0, 1500));
  expect(hit).toEqual([]);
  if (k.seed === 2250267) for (const m of w.macs) expect(m.d.refused().some((r: any) => /already been decided/.test(r.why))).toBe(true);   // B339: the plain reason
  if (k.seed === 2271638) for (const m of w.macs) expect(m.d.waitingRestores()).toEqual([]);   // B335: the acceptance really counted
}, 120_000);
