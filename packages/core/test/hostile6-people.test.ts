// Hostile round 6, fixer "people": the 24-hour delete window with wrong clocks (B283), and a restore that held a load (B295).
// Invented names only.
import { describe, it, expect } from "vitest";
import { checkDelete, findDuplicates, loadUndoneBy, DAY_MS, type StoredRecord } from "../src";

const rec = (createdAt: number) => ({ id: "x", createdAt, createdBy: "m", changedAt: createdAt, changedBy: "m", country: "PG", state: "Active", name: "Cy Example" }) as StoredRecord;
const manager = { id: "m", level: "Manage", state: "Active" } as any;
const NOW = Date.UTC(2026, 10, 29, 8, 0);

describe("B283 checkDelete with wrong clocks", () => {
  it("a create dated 20 days in the future (its clock was ahead) is never inside the 24 hours", () => {
    const r = checkDelete("person", rec(NOW + 20 * DAY_MS), manager, NOW);
    expect(r.ok).toBe(false);
    expect((r as any).why).toMatch(/dated later than now/);
  });
  it("a create dated 2 days ago that arrived here 5 minutes ago counts from its arrival", () => {
    expect(checkDelete("person", rec(NOW - 2 * DAY_MS), manager, NOW, () => NOW - 5 * 60_000).ok).toBe(true);
    expect(checkDelete("person", rec(NOW - 2 * DAY_MS), manager, NOW, () => NOW - DAY_MS - 60_000).ok).toBe(false);
    expect(checkDelete("person", rec(NOW - 2 * DAY_MS), manager, NOW).ok).toBe(false);
  });
  it("an arrival time later than now never counts; an ordinary record keeps the plain 24 hours", () => {
    expect(checkDelete("person", rec(NOW - 2 * DAY_MS), manager, NOW, () => NOW + 30 * DAY_MS).ok).toBe(false);
    expect(checkDelete("person", rec(NOW - 60_000), manager, NOW).ok).toBe(true);
    expect(checkDelete("person", rec(NOW - DAY_MS - 1), manager, NOW).ok).toBe(false);
  });
});

describe("B295 a restore undoes a load only when its backup did not hold it", () => {
  const load = (id: string, at: number) => ({ id, what: "imported a stock list", hash: "0123456789abcdef", file: "list.xlsx", createdAt: at });
  it("loadUndoneBy", () => {
    const l = load("ev-1", 100);
    expect(loadUndoneBy({ id: "r", what: "restored a backup", createdAt: 200, loads: ["ev-1"] }, l)).toBe(false);   // the backup held it
    expect(loadUndoneBy({ id: "r", what: "restored a backup", createdAt: 200, loads: [] }, l)).toBe(true);          // made before it
    expect(loadUndoneBy({ id: "r", what: "restored a backup", createdAt: 200 }, l)).toBe(true);                     // an older restore note
    expect(loadUndoneBy({ id: "r", what: "restored a backup", createdAt: 50, loads: [] }, l)).toBe(false);          // before the load
  });
  it("findDuplicates: the same file loaded twice around a restore that held the first load is listed as a double", () => {
    const ev = [load("ev-1", 100), { id: "r", what: "restored a backup", createdAt: 200, loads: ["ev-1"] }, load("ev-2", 300)];
    expect(findDuplicates({ event: ev }).some(d => d.kind === "file")).toBe(true);
    const ev2 = [load("ev-1", 100), { id: "r", what: "restored a backup", createdAt: 200, loads: [] }, load("ev-2", 300)];
    expect(findDuplicates({ event: ev2 }).some(d => d.kind === "file")).toBe(false);
  });
});
