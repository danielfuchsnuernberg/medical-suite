// Hostile round 5, fixer "people": the ledger keeps names and places as they were (B255, B257), marks late lines and keeps one
// order on every computer (B256). Invented names only.
import { describe, it, expect } from "vitest";
import { ledger, type CdLine, type CdDecision } from "../src";

const lines: CdLine[] = [
  { id: "a", createdAt: 100, createdBy: "n1", itemId: "m", kind: "opening", qty: 5, witness: "w1", doctor: "d1", how: "self", names: { by: "Dr One", witness: "Wendy Then", doctor: "Dr One" }, place: "Store 5" },
  { id: "b", createdAt: 200, createdBy: "n1", itemId: "m", kind: "out", qty: 1, lineId: "s1", witness: "w1", how: "request", askedDoctor: "d2", names: { by: "Nina Then", witness: "Wendy Then", askedDoctor: "Dr Two Then" }, place: "Bag 1", lot: "L-1", expiry: "2027-01-01" },
  { id: "c", createdAt: 150, createdBy: "n1", itemId: "m", kind: "out", qty: 2, lineId: "s1", witness: "w1", how: "emergency" },   // an old line: no names kept
];
const decisions: CdDecision[] = [{ id: "x", createdAt: 300, createdBy: "d2", cdlineId: "b", decision: "approve", names: { by: "Dr Two Then" } }];
const nameOf = (id: string) => ({ n1: "Nina Now", w1: "Wendy Now", d1: "Dr One Now", d2: "Dr Two Now" } as Record<string, string>)[id];

describe("hostile round 5 ledger", () => {
  it("B255 names as they were; names now only for a line without them", () => {
    const rows = ledger(lines, decisions, "m", { nameOf });
    expect(rows.find(r => r.line.id === "b")!.names).toEqual({ by: "Nina Then", witness: "Wendy Then", doctor: "Dr Two Then", askedDoctor: "Dr Two Then" });
    expect(rows.find(r => r.line.id === "c")!.names).toEqual({ by: "Nina Now", witness: "Wendy Now", doctor: null, askedDoctor: null });
  });
  it("B257 place, lot and expiry as they were; the stock line now only for a line without them", () => {
    const rows = ledger(lines, decisions, "m", { placeOf: () => ({ place: "Bag 1 now", lot: "L-now", expiry: null }) });
    expect(rows.find(r => r.line.id === "b")).toMatchObject({ place: "Bag 1", lot: "L-1", expiry: "2027-01-01", toPlace: null });
    expect(rows.find(r => r.line.id === "c")).toMatchObject({ place: "Bag 1 now", lot: "L-now", expiry: null });
  });
  it("B256 the same order and balances whatever order the lines arrived in; late lines marked", () => {
    const one = ledger(lines, decisions, "m"), two = ledger([...lines].reverse(), [...decisions].reverse(), "m");
    expect(two.map(r => [r.line.id, r.balance])).toEqual(one.map(r => [r.line.id, r.balance]));
    expect(one.map(r => r.line.id)).toEqual(["a", "c", "b"]);        // b counts from its approval (300)
    const late = ledger(lines, decisions, "m", { arrivedLate: (t, id) => (t === "cdline" && id === "c" ? 9_999 : t === "cddecision" && id === "x" ? 8_888 : null) });
    expect(late.map(r => r.late)).toEqual([null, 9_999, 8_888]);
    expect(late.map(r => r.balance)).toEqual(one.map(r => r.balance));
  });
});
