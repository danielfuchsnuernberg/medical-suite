// B393 (final normal-use round 6, 1 Dec 2026): Mara opens Settings on Mac A and types a new day shift. Meanwhile Dr L (Manage) saves a
// new night shift on Mac B; it syncs to A while Mara's form is still open (her form still shows the old night shift). Mara saves: both
// Macs ended with the old night shift, and Activity credited Mara with changing it. Now the save sends only the fields she changed
// against what her form showed when it opened (`opened`), so Dr L's night shift survives and the log credits each with their own
// change. Both changed the same field: the later save wins, as for any record. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { programName } from "@md/core";
import { makeWorld, fullSync, snapshot } from "./hostile5-chaos3-lib";

// what the Settings form shows (BaseForm's fromStore)
const form = (cur: any) => ({ programName: programName(cur), baseName: String(cur?.baseName ?? ""), country: String(cur?.country ?? ""), timeZone: String(cur?.timeZone ?? ""), dateStyle: String(cur?.dateStyle ?? "long"), dayShift: String(cur?.dayShift ?? ""), nightShift: String(cur?.nightShift ?? "") });

async function world(seed: number) {
  const W = await makeWorld(seed, 2); const [A, B] = W.macs; const { danny, drL } = W.people;
  const P = (i: number, id: string) => W.macs[i].d.get("person", id)!;
  await A.set.saveBase(P(0, danny), { programName: "REACH Medical Suite", baseName: "Test base", country: "PG", timeZone: "Pacific/Port_Moresby", dateStyle: "long", dayShift: "07:00–19:00", nightShift: "19:00–07:00" } as any);
  await fullSync(W);
  return { W, A, B, P, danny, drL };
}
const settingsLog = (m: any) => m.d.log().filter((e: any) => e.recordType === "settings" && e.op === "set").map((e: any) => [e.by, e.changes.map((c: any) => `${c.field}: ${c.from} → ${c.to}`).sort()]);

it("B393 a setting another Manager changed while the form was open survives; Activity credits each only with their own change", async () => {
  const { W, A, B, P, danny, drL } = await world(39300);
  const opened = form(A.set.base());                           // Mara opens the form on A
  const typed = { ...opened, dayShift: "06:00-18:00" };          // and types a new day shift (not saved yet)
  await B.set.saveBase(P(1, drL), { ...form(B.set.base()), nightShift: "18:00–06:00" } as any);   // Dr L saves a night shift on B
  await fullSync(W);
  expect(A.set.base()!.nightShift).toBe("18:00–06:00");          // it reached A while Mara's form was open
  await A.set.saveBase(P(0, danny), typed as any, opened as any);
  await fullSync(W);
  expect(snapshot(A.d)).toBe(snapshot(B.d));
  for (const m of W.macs) {
    expect([m.set.base()!.dayShift, m.set.base()!.nightShift]).toEqual(["06:00–18:00", "18:00–06:00"]);
    const log = settingsLog(m);   // the two changes after the set-up, whatever order the log lists them in
    expect(log.length).toBe(2);
    expect(new Map(log as any)).toEqual(new Map([[drL, ["nightShift: 19:00–07:00 → 18:00–06:00"]], [danny, ["dayShift: 07:00–19:00 → 06:00–18:00"]]] as any));
  }
}, 120_000);

it("B393 both changed the same field: the later save wins; an unchanged form saves nothing; a bad typed value is still refused", async () => {
  const { W, A, B, P, danny, drL } = await world(39301);
  const opened = form(A.set.base());
  await B.set.saveBase(P(1, drL), { ...form(B.set.base()), nightShift: "18:00–06:00" } as any);
  await fullSync(W);
  await A.set.saveBase(P(0, danny), { ...opened, nightShift: "20:00-08:00" } as any, opened as any);
  await fullSync(W);
  for (const m of W.macs) expect(m.set.base()!.nightShift).toBe("20:00–08:00");
  const n = A.d.log().length;
  await A.set.saveBase(P(0, danny), opened as any, opened as any);   // nothing typed: nothing saved (the store's newer values stay)
  expect(A.d.log().length).toBe(n);
  expect(A.set.base()!.nightShift).toBe("20:00–08:00");
  await expect(A.set.saveBase(P(0, danny), { ...opened, dayShift: "7 till 7" } as any, opened as any)).rejects.toThrow(/Day shift: write it as 07:00–19:00/);
  // a country change in the form brings its time zone: both saved
  const o2 = form(A.set.base());
  await A.set.saveBase(P(0, danny), { ...o2, country: "PE", timeZone: "America/Lima" } as any, o2 as any);
  expect([A.set.base()!.country, A.set.base()!.timeZone]).toEqual(["PE", "America/Lima"]);
}, 120_000);
