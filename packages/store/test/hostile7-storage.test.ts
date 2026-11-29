// Hostile round 7, fixer "program": B320 (the old-program boundary never moves forward when the carry mark is written again),
// from attacker "crash2"'s repro. The program passes Door.open the earlier of the stored boundary and the carry time
// (apps/desktop/src/state/useDoor.js boundaryFor); main.cjs keeps the first carriedAt in the mark (program test hostile7).
// Also the backend's getMeta (used for it). Invented names only.
import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { Door, MemoryBackend } from "../src";
// @ts-expect-error: plain JavaScript screen module (apps/desktop), no types
import { boundaryFor } from "../../../apps/desktop/src/state/useDoor.js";

const v143 = () => JSON.parse(readFileSync(new URL("./hostile5-v143.json", import.meta.url), "utf8"));

it("B320 a later carry time never moves the stored boundary forward: an old-form line dated after the first carry stays refused", async () => {
  const j = v143();
  const b = new MemoryBackend(); for (const c of j.messages) b.changes.set(c.messageId, c);
  let t = Date.UTC(2026, 10, 29);
  const carry1 = t;
  const open = async (carriedAt: number) => Door.open({ backend: b, device: "mac-0123456789", real: true, now: () => (t += 1000), legacyBefore: await boundaryFor(b, carriedAt) } as any);
  const d = await open(carry1);
  const mara = d.get("person", j.ids.mara)!;
  await d.apply({ recordType: "event", op: "create", data: { what: "signed in", personId: mara.id }, by: mara.id });
  expect(b.meta.legacyBefore).toBe(carry1);
  // an old-form line (Management changing her own profession: allowed only by the old program) dated a minute after the carry
  const self = j.messages.find((c: any) => c.recordType === "person" && c.op === "set" && c.data.profession === "Nurse" && c.recordId === c.by);
  b.changes.set("late-old", { ...self, messageId: "late-old", at: carry1 + 60_000 });
  expect((await open(carry1)).refused().map(r => r.messageId)).toContain("late-old");
  // the carry mark written again a day later (the old version opened again, or the mark lost): the boundary stays
  const again = await open(carry1 + 86_400_000);
  expect(b.meta.legacyBefore).toBe(carry1);
  expect(again.refused().map(r => r.messageId)).toContain("late-old");
});

it("B320 boundaryFor: the earlier of the stored boundary and the carry time; the carry time when nothing is stored", async () => {
  const b = new MemoryBackend();
  expect(await boundaryFor(b, 5000)).toBe(5000);
  expect(await boundaryFor(b, undefined)).toBe(undefined);
  await b.setMeta({ legacyBefore: 3000 });
  expect(await b.getMeta("legacyBefore")).toBe(3000);
  expect(await boundaryFor(b, 5000)).toBe(3000);
  expect(await boundaryFor(b, 2000)).toBe(2000);
  expect(await boundaryFor(b, undefined)).toBe(3000);
  expect(await b.getMeta("nothing")).toBe(undefined);
});
