// Hostile round 5, B261: one rule for “may be the same drug as a controlled one” (same AND near names, lookalike letters
// folded), shared by the Controlled drugs page and the stock freeze. Invented DEMO names only.
import { describe, it, expect } from "vitest";
import { sameOrNearDrugOf, sameOrNearItemsOf, sameOrNearOpen } from "@md/core";

const A = "Active";
const cd = { id: "cd", name: "Morphine 10 mg/ml (demo)", controlled: true, state: A };
const items = [
  cd,
  { id: "same", name: "Morphine 10mg/ml (demo)", controlled: false, state: A },
  { id: "near", name: "Morphine sulfate 5 mg (demo)", controlled: false, state: A },
  { id: "nearCyr", name: "Morphine sulfate 2 mg (dеmo)", controlled: false, state: A },        // Cyrillic е in “demo”
  { id: "other", name: "Morphine oral solution 1 mg/ml (demo)", controlled: false, state: A },  // other drug words: not near
  { id: "para", name: "Paracetamol 500 mg (demo)", controlled: false, state: A },
  { id: "old", name: "Morphine 5 mg (demo)", controlled: false, state: "Archived" },
];

describe("B261 same-or-near rule", () => {
  it("an ordinary item with a near name waits for the controlled drug, like one with the same name", () => {
    expect(sameOrNearDrugOf(items[1], items)).toEqual({ drug: cd, how: "same" });
    expect(sameOrNearDrugOf(items[2], items)).toEqual({ drug: cd, how: "near" });
    expect(sameOrNearDrugOf(items[3], items)).toEqual({ drug: cd, how: "near" });   // lookalike letters folded
    expect(sameOrNearDrugOf(items[4], items)).toBe(null);
    expect(sameOrNearDrugOf(items[5], items)).toBe(null);
    expect(sameOrNearDrugOf(items[6], items)).toBe(null);                           // archived: not listed, not frozen
    expect(sameOrNearDrugOf(cd, items)).toBe(null);
  });
  it("the page's list and the freeze are the same list", () => {
    expect(sameOrNearItemsOf(cd, items).map(x => [x.item.id, x.how])).toEqual([["same", "same"], ["nearCyr", "near"], ["near", "near"]]);
    const open = sameOrNearOpen(items).map(x => x.item.id).sort();
    const frozen = items.filter(i => sameOrNearDrugOf(i, items)).map(i => i.id).sort();
    expect(frozen).toEqual(open);
  });
  it("an answer “not the same drug” frees it, also when given for a controlled drug written the same way", () => {
    const twin = { id: "cd2", name: "MORPHINE 10MG/ML (demo)", controlled: true, state: A };
    const freed = { ...items[2], notSameDrug: ["cd2"] };
    expect(sameOrNearDrugOf(freed, [...items, twin])).toBe(null);
    expect(sameOrNearDrugOf({ ...items[2], notSameDrug: ["para"] }, items)?.drug.id).toBe("cd");
  });
  it("an archived controlled drug freezes nothing (the page can't list it)", () => {
    const arch = items.map(i => i.id === "cd" ? { ...i, state: "Archived" } : i);
    expect(sameOrNearDrugOf(arch[2], arch)).toBe(null);
  });
});
