// Hostile round 5, fixer "people": B270 — the five fuzzer seeds where a Mac refused its own change after saving it (1066 addLine,
// 1183 count, 1824 count, 2279 addItem, 2470 setProf). Each now ends with no own-Mac refusal: the save is checked with the rules
// first (door `mustKeep`) and after storing, and the person is told instead. Fast PBKDF2 stand-in as in hostile5-chaos.test.ts.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { runSeed } from "./hostile5-chaos-lib";

for (const seed of [1066, 1183, 1824, 2279, 2470]) {
  it(`B270 fuzzer seed ${seed}: no Mac refuses its own change`, async () => {
    const { problems } = await runSeed(seed, { steps: 60, macs: 3, forge: true, chaos: true });
    expect(problems.filter(p => p.inv === "3a-own-refusal" || p.inv === "4-throws")).toEqual([]);
  }, 120_000);
}
