// MD5 Medical Library, hostile round 3 (Stage 8): the germ list against real-looking patient names, the files a delete
// for good may wipe, and the words that say where a file is. Made-up names only. Each test states the CORRECT behaviour.
import { describe, it, expect } from "vitest";
import { looksLikePatientFile, deletedHashes } from "../src";

const H = (c: string) => c.repeat(64);

describe("ATTACK: can the germ list let a patient's name through? (B466)", () => {
  // a patient's initial and surname next to a clinical word, with a germ name somewhere in the same file name
  const patients = [
    "Wound swab S. aureus J. Smith day 3.jpg",
    "J. Smith wound S. aureus.jpg",
    "S. aureus J. Smith wound.jpg",
    "E. coli UTI - M. Kila referral.pdf",
    "K. Pneumoniae M. Kila xray.png",
    "P. falciparum B. Kua day 2.pdf",
    "C. diff stool A. Ipi day 4.pdf",
    "S.aureus_J.Smith_wound.jpg",
    "S. AUREUS J. SMITH WOUND.JPG",
    "s. aureus j. smith wound.jpg",
    "M. Tuberculosis T. Wari xray.pdf",
    "Dog bite P. multocida R. Agi day 1.jpg",
  ];
  it("HOLDS: a patient's name with a germ name beside it is still stopped (12)", () => {
    const passed = patients.filter(n => !looksLikePatientFile(n));
    expect(passed).toEqual([]);
  });
  it("HOLDS: germ names that look like an initial and a surname, alone with a clinical word, never stop a protocol (10)", () => {
    const protocols = ["S. Aureus wound care.pdf", "E. Coli day 3 antibiotics.pdf", "P. Vivax day 1 treatment.pdf", "C. Tetani wound.pdf", "B. Cereus burn.pdf",
      "M. Ulcerans wound (Buruli).pdf", "B. Pseudomallei wound.pdf", "V. Vulnificus wound.pdf", "S. Scabiei scan.pdf", "T. Pallidum ulcer referral.pdf"];
    expect(protocols.filter(n => looksLikePatientFile(n))).toEqual([]);
  });
});

describe("ATTACK: which files a delete for good may wipe (B463)", () => {
  const item = (id: string, o: any = {}) => ({ id, state: "Active", kind: "file", ...o });
  const ed = (id: string, itemId: string, hash: string) => ({ id, itemId, hash });
  it("HOLDS: never the file of an archived entry, of an older edition, or shared with a live entry or its PDF copy (5)", () => {
    const items = [item("live"), item("arch", { state: "Archived" })];
    const editions = [ed("e1", "live", H("a")), ed("e2", "live", H("b")), ed("e3", "arch", H("c")), ed("e4", "gone", H("a")), ed("e5", "gone", H("d")), ed("e6", "gone", H("e"))];
    const extras = [{ editionId: "e1", pdfHash: H("e"), textHash: "" }, { editionId: "e4", pdfHash: H("b"), textHash: H("f") }];
    expect(deletedHashes(items as any, editions as any, extras as any).sort()).toEqual([H("d"), H("f")]);
  });
  it("HOLDS: a PDF copy that arrives for an edition of a deleted entry is wiped with it (1)", () => {
    const extras = [{ editionId: "e1", pdfHash: H("p"), textHash: "" }];
    expect(deletedHashes([], [ed("e1", "gone", H("a"))] as any, extras as any).sort()).toEqual([H("a"), H("p")]);
  });
});

describe("ATTACK: “Checking…” and the other words for where a file is", () => {
  it("HOLDS: every state gets its own words; an unknown state is never “On this computer” (6)", async () => {
    const { hereWords } = await import("../../../apps/desktop/src/state/useLibrary.js");
    const row = (o: any = {}) => ({ kind: "PDF", item: { id: "i" }, edition: { hash: H("a"), ext: "pdf", size: 10 }, ...o });
    const kept = new Set<string>();
    expect([
      hereWords(row(), {}, kept), hereWords(row(), { [H("a")]: "here" }, kept), hereWords(row(), { [H("a")]: "shared" }, kept),
      hereWords(row(), { [H("a")]: "missing" }, kept), hereWords(row(), { [H("a")]: "nofolder" }, kept), hereWords(row(), { [H("a")]: "weird" }, kept),
    ]).toEqual(["Checking…", "On this computer", "Downloading…", "Not here yet", "Not here yet", "Not here yet"]);
  });
});
