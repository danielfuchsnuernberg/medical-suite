// Hostile round 7, fixer "people": B326 (reported: "Fentanyl 4mg" vs "Fentanyl 4 mg", double spaces and ALL CAPITALS not seen as
// the same drug). Guard: the core's same-drug rule already treats spacing and capitals as the same name, while strengths never
// merge (they are "near", asked of the Head Doctor, never "same"). Invented names only.
import { describe, it, expect } from "vitest";
import { sameOrNearDrugOf, sameOrNearOpen, sameDrugKey } from "../src/importExport/names";

const drug = (name: string) => ({ id: "d-" + name, name, controlled: true, state: "Active" });
const item = (name: string) => ({ id: "o-" + name, name, controlled: false, state: "Active" });
const how = (d: string, o: string) => sameOrNearDrugOf(item(o), [drug(d), item(o)])?.how ?? null;

describe("B326 spacing and capitals never hide a controlled drug; strengths never merge", () => {
  const SAME: [string, string][] = [
    ["Fentanyl 4 mg", "Fentanyl 4mg"], ["Fentanyl 4mg", "Fentanyl 4 mg"], ["Ketamine 1 mg", "Ketamine 1  mg"], ["Ketamine 1 mg", "  Ketamine   1 mg "],
    ["Midazolam 2 mg", "MIDAZOLAM 2 MG"], ["Midazolam 2 mg", "midazolam 2MG"], ["Morphine 10 mg/ml", "MORPHINE 10MG / ML"], ["Fentanyl 4 mg", "Fentanyl\t4 mg"],
  ];
  for (const [d, o] of SAME) it(`"${o}" is the same drug as "${d}"`, () => {
    expect(sameDrugKey(o)).toBe(sameDrugKey(d));
    expect(how(d, o)).toBe("same");
    expect(sameOrNearOpen([drug(d), item(o)]).map(x => x.item.name)).toEqual([o]);   // listed for the Head Doctor
  });
  const OTHER_STRENGTH: [string, string][] = [["Morphine 1.0 mg", "Morphine 10 mg"], ["Morphine 2.5 mg", "Morphine 25 mg"], ["Fentanyl 4 mg", "FENTANYL 40 MG"], ["Ketamine 1 mg", "Ketamine 1  0 mg"]];
  for (const [d, o] of OTHER_STRENGTH) it(`"${o}" never merges with "${d}" (near: still asked, never the same)`, () => {
    expect(sameDrugKey(o)).not.toBe(sameDrugKey(d));
    expect(how(d, o)).toBe("near");
  });
});
