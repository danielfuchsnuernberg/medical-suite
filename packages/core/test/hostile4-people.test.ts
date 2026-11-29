// Hostile round 4, fixer "people" (core): B191, B212, B216, B221. Invented names only.
import { describe, it, expect } from "vitest";
import { checkLevelChange, oneTimeOver, ONE_TIME_MS, CLOCK_SLACK_MS, numberTaken, isDemoPersonName, demoNameProblem } from "../src";

describe("B191 the Head Doctor is never lowered to View", () => {
  const mk = (id: string, o: Record<string, unknown> = {}) => ({ id, name: id, state: "Active", level: "Work", profession: "Doctor", medicalCode: "C-" + id, cdRight: true, ...o });
  it("refused for the named Head who may approve; fine for another doctor and for a Head mark that no longer counts", () => {
    const head = mk("L", { headDoctor: true, level: "Manage" }), m = mk("M"), boss = { id: "D", name: "D", state: "Active", level: "Manage" };
    const ppl = [head, m, boss] as any[];
    const r = checkLevelChange(ppl, boss as any, head as any, "View");
    expect(r.ok).toBe(false);
    expect((r as any).why).toMatch(/is the Head Doctor/);
    expect(checkLevelChange(ppl, boss as any, head as any, "Work").ok).toBe(true);
    expect(checkLevelChange(ppl, boss as any, m as any, "View").ok).toBe(true);
    const offList = mk("X", { headDoctor: true, cdRight: false });
    expect(checkLevelChange([...ppl, offList] as any, boss as any, offList as any, "View").ok).toBe(true);
  });
});

describe("B212 one-time passwords and the clock", () => {
  const t = 1_800_000_000_000;
  it("the latest time seen counts, a time in the future counts as run out, own passwords never run out", () => {
    const c = { mustChange: true, setAt: t };
    expect(oneTimeOver(c, t + 1000)).toBe(false);
    expect(oneTimeOver(c, t + ONE_TIME_MS + 1)).toBe(true);
    expect(oneTimeOver(c, t + 3600e3, t + ONE_TIME_MS + 1)).toBe(true);           // clock set back after it was seen run out
    expect(oneTimeOver(c, t - CLOCK_SLACK_MS - 1)).toBe(true);                    // given while the clock was ahead
    expect(oneTimeOver(c, t - 60e3)).toBe(false);                                 // a small clock difference is fine
    expect(oneTimeOver({ mustChange: false, setAt: t }, t + 10 * ONE_TIME_MS)).toBe(false);
  });
});

describe("B216 DEMO names", () => {
  it("exact DEMO people's names (tidied, any capitals) only", () => {
    expect(isDemoPersonName(" cara  DEMO ")).toBe(true);
    expect(isDemoPersonName("Dr Ben Sample")).toBe(true);
    expect(isDemoPersonName("Cara Demonte")).toBe(false);
    expect(demoNameProblem("Anna Example")).toMatch(/DEMO person/);
    expect(demoNameProblem("Anna Nurse")).toBeNull();
  });
});

describe("B221 numbers given twice", () => {
  it("the record made later has its number taken; the first keeps it; same answer whatever the order", () => {
    const rs = [{ id: "b", createdAt: 20, staffNo: "S-005" }, { id: "a", createdAt: 10, staffNo: "S-005" }, { id: "c", createdAt: 5, staffNo: "S-004" }];
    expect(numberTaken(rs, "staffNo", "b")).toBe(true);
    expect(numberTaken(rs, "staffNo", "a")).toBe(false);
    expect(numberTaken([...rs].reverse(), "staffNo", "b")).toBe(true);
    expect(numberTaken(rs, "staffNo", "c")).toBe(false);
    const tie = [{ id: "y", createdAt: 1, staffNo: "S-1" }, { id: "x", createdAt: 1, staffNo: "S-1" }];
    expect([numberTaken(tie, "staffNo", "x"), numberTaken(tie, "staffNo", "y")]).toEqual([false, true]);
  });
});
