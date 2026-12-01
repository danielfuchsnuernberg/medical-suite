// Hostile round 2, the parts of other groups' fixes that live in the door and the register (B127 size at save; B133/B135 at the
// Head Doctor's confirm). DEMO data only.
import { describe, it, expect } from "vitest";
import { Door, MemoryBackend, RegisterStore, DEMO_PIN } from "../src";
import { demoSeedChanges } from "@md/core";

let clock = Date.UTC(2026, 10, 28, 9, 0);
const now = () => (clock += 1000);
const open = async () => { const door = await Door.open({ backend: new MemoryBackend(), seed: demoSeedChanges, now }); return { door, reg: new RegisterStore(door) }; };
const P = (d: Door, id: string) => d.get("person", id)!;
const wait = (d: Door, data: Record<string, unknown>) => d.apply({ recordType: "importwait", op: "create", data: { unit: "amp", locationId: "demo-l0", qty: 4, lot: "", expiry: null, required: null, file: "list.xlsx", sheet: "Store", row: 9, why: "controlled", ...data }, by: "demo-p3" });

describe("B127 a change too big for the shared folder is refused when it is made", () => {
  it("a stock take of 600 long lot numbers: refused with the reason, nothing stored", async () => {
    const { door } = await open();
    const n = door.messages().length;
    const lines = Array.from({ length: 600 }, (_, i) => ({ item: "Gauze " + i, place: "Store", qty: 1, lot: "L".repeat(1900) + i }));
    await expect(door.apply({ recordType: "stocktake", op: "create", data: { name: "Big", lines }, by: "demo-p1" })).rejects.toThrow(/Too big to share.*Nothing was saved/s);
    expect(door.messages().length).toBe(n);
  });
});

describe("B133, B135 at the Head Doctor's confirm", () => {
  it("“Morphine 1.0 mg/ml (demo)” never lands in “Morphine 10 mg/ml (demo)”'s register (decimal point kept; a near name joins nothing)", async () => {
    const { door, reg } = await open();
    const before = reg.ledger("demo-i5").length;
    await wait(door, { item: "Morphine 1.0 mg/ml (demo)", itemId: null });
    // B355 (30 Nov 2026, deliberate change): a close name is no longer made its own register by "controlled" alone; the Head
    // Doctor says "another strength" (its own register)
    await expect(reg.confirmImport(P(door, "demo-p2"), reg.waitingImports()[0].id, true, "demo-p4", DEMO_PIN)).rejects.toThrow(/has a name close to the controlled drug Morphine 10 mg\/ml \(demo\)/);
    await reg.confirmImport(P(door, "demo-p2"), reg.waitingImports()[0].id, "strength", "demo-p4", DEMO_PIN);
    expect(reg.ledger("demo-i5").length).toBe(before);
    expect(door.records("item").filter(i => i.name === "Morphine 1.0 mg/ml (demo)").length).toBe(1);
    await wait(door, { item: "Morphine 10 mg/ml (demo)", itemId: null, near: "close to Morphine 10 mg/ml (demo)" });
    // B355 (deliberate change): a row flagged as only close is never joined by name nor made its own register quietly: refused, asked
    await expect(reg.confirmImport(P(door, "demo-p2"), reg.waitingImports()[0].id, true, "demo-p4", DEMO_PIN)).rejects.toThrow(/Say which it is/);
    expect(reg.ledger("demo-i5").length).toBe(before);                         // near: never joined by name
    expect(door.records("item").filter(i => String(i.name).startsWith("Morphine 10 mg/ml")).length).toBe(1);
  });
  it("a row marked controlled can only be confirmed as controlled", async () => {
    const { door, reg } = await open();
    await wait(door, { item: "Ketamine 50 mg (demo)", itemId: null });
    await expect(reg.confirmImport(P(door, "demo-p2"), reg.waitingImports()[0].id, false, undefined, DEMO_PIN)).rejects.toThrow("can only be confirmed as one");
  });
  it("an archived controlled drug is used again (restored in the same save), not made twice; the note travels to the line it joins", async () => {
    const { door, reg } = await open();
    await door.apply({ recordType: "item", recordId: "demo-i5", op: "archive", by: "demo-p3" });
    await wait(door, { item: "Morphine 10 mg/ml (demo)", itemId: "demo-i5", lot: "M-3", expiry: "2027-07-24", qty: 5, toCheck: "count “5 amp” read as 5" });
    await door.apply({ recordType: "line", recordId: "demo-s7", op: "set", data: { toCheck: "old note" }, by: "demo-p3" });
    await reg.confirmImport(P(door, "demo-p2"), reg.waitingImports()[0].id, true, "demo-p4", DEMO_PIN);
    expect(door.get("item", "demo-i5")!.state).toBe("Active");
    expect(door.records("item").filter(i => String(i.name).startsWith("Morphine 10")).length).toBe(1);
    expect(door.get("line", "demo-s7")!.toCheck).toBe("old note; count “5 amp” read as 5");
  });
});
