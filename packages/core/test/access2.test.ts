// Hostile round 2 and security gate 3, in the core rules: PBKDF2 rounds (gate 3), people without a level (B124), the only doctor (B124).
import { describe, it, expect } from "vitest";
import { makeCredential, verifyPassword, needsRehash, PASSWORD_ITERATIONS, mayApprove, checkArchivePerson } from "../src";

describe("gate 3: PBKDF2-SHA256 at 600,000 rounds", () => {
  it("new check values use 600,000; an older one (210,000) still verifies and is marked to be made again", async () => {
    const c = await makeCredential("long-enough-1", { mustChange: false, setBy: "x", at: 1 });
    expect(PASSWORD_ITERATIONS).toBe(600_000);
    expect(c.iterations).toBe(600_000);
    expect(needsRehash(c)).toBe(false);
    const old = await makeCredential("long-enough-1", { mustChange: false, setBy: "x", at: 1, iterations: 210_000 });
    expect(await verifyPassword(old, "long-enough-1")).toBe(true);
    expect(await verifyPassword(old, "long-enough-2")).toBe(false);
    expect(needsRehash(old)).toBe(true);
  });
});

describe("B124", () => {
  const doc = (id: string, o: Record<string, unknown> = {}) => ({ id, name: id, state: "Active", profession: "Doctor", medicalCode: "C-" + id, cdRight: true, level: "Work", ...o }) as any;
  it("someone without a level never counts as a doctor", () => {
    expect(mayApprove(doc("a"))).toBe(true);
    expect(mayApprove(doc("a", { level: undefined }))).toBe(false);
  });
  it("the only doctor can't be archived; with a second one, they can", () => {
    const boss = { id: "m", name: "Manager", state: "Active", level: "Manage" } as any;
    expect(checkArchivePerson([boss, doc("a")], boss, doc("a")).ok).toBe(false);
    expect(checkArchivePerson([boss, doc("a"), doc("b")], boss, doc("a")).ok).toBe(true);
  });
});

import { stockRefusal, itemRows } from "../src";
describe("B94 wording: someone at Manage level is sent to another Manage-level person", () => {
  it("a Manage-level person without a profession isn't told “Management sets it”", () => {
    expect(stockRefusal({ level: "Manage", state: "Active" })).toMatch("Another person at Manage level sets it (nobody sets their own)");
    expect(stockRefusal({ level: "Work", state: "Active", profession: "Other" })).toMatch("Management sets it in Settings › People and access");
  });
});
describe("B147: an item with one lot expired isn't plain “In stock”", () => {
  it("partly expired → partExpired; all expired → expired", () => {
    const line = (id: string, expiry: string) => ({ id, itemId: "i", locationId: "s", qty: 3, required: null, expiry }) as any;
    const it = [{ id: "i", name: "Gauze (example)", state: "Active" }];
    expect(itemRows(it, [line("a", "2026-01-01"), line("b", "2028-01-01")], () => true, "2026-11-28")[0].status).toBe("partExpired");
    expect(itemRows(it, [line("a", "2026-01-01")], () => true, "2026-11-28")[0].status).toBe("expired");
    expect(itemRows(it, [line("b", "2028-01-01")], () => true, "2026-11-28")[0].status).not.toBe("partExpired");
  });
});
