// MD5 Medical Library, hostile round 2 (Stage 8): new attacks on the round-1 fixes (patient-name normalising, hidden
// characters, folder rings, the Excel patterns, deletedHashes) and on search. Made-up names only. Each test states the
// CORRECT behaviour, so a failing test is an open bug; HOLDS tests stay as guards.
import { describe, it, expect } from "vitest";
import {
  looksLikePatientFile, libraryProblem, childFolders, folderPath, deletedHashes, searchLibrary, rowsOf, sameNameThere, officeWords,
  type LibraryLook, type LibraryChange,
} from "../src";

const T0 = Date.UTC(2026, 11, 9, 1, 0);
const rec = (o: any) => ({ state: "Active", createdAt: T0, createdBy: "w", changedAt: T0, changedBy: "w", ...o });
const H = (c: string) => c.repeat(64);
const w = rec({ id: "w", level: "Work", office: "Medics" });
function look(list: { t: string; r: any }[]): LibraryLook {
  return { get: (t, id) => list.find(x => x.t === t && x.r.id === id)?.r, all: t => list.filter(x => x.t === t).map(x => x.r) };
}
const create = (recordType: string, data: Record<string, unknown>): LibraryChange => ({ recordType, recordId: "new", op: "create", data, by: "w", at: T0 + 1000 });
const problem = (c: LibraryChange) => libraryProblem(look([{ t: "person", r: w }]), c, w);

describe("ATTACK on B449: ordinary protocol names must not be stopped as patient files", () => {
  // germs and drugs written as "P. falciparum", "S. aureus" are everyday words in medical files. Mixed case already passes;
  // the B449 change reads all-capitals and all-small names as "P. Falciparum", which then looks like a person's name.
  it("all capitals: “P. FALCIPARUM MALARIA DAY 3 DOSING”, “S. AUREUS WOUND INFECTION”", () => {
    expect(looksLikePatientFile("P. FALCIPARUM MALARIA DAY 3 DOSING.pdf")).toBe(false);
    expect(looksLikePatientFile("S. AUREUS WOUND INFECTION.pdf")).toBe(false);
  });
  it("all small letters: “s. aureus wound infection”, “c. diff day 1 isolation”", () => {
    expect(looksLikePatientFile("s. aureus wound infection.pdf")).toBe(false);
    expect(looksLikePatientFile("c. diff day 1 isolation.pdf")).toBe(false);
    expect(looksLikePatientFile("e.g. wound care.pdf")).toBe(false);   // holds today; kept as a guard
  });
  it("the same names are accepted as folders too (the folder check uses the same rule)", () => {
    expect(problem(create("libfolder", { name: "S. AUREUS WOUND INFECTION", parentId: "" }))).toBe(null);
  });
  it("HOLDS: words that only contain MRN/DOB are not stopped; real patient spellings still are (9)", () => {
    for (const n of ["mRNA vaccine cold chain.pdf", "Dobutamine infusion.pdf", "Dobbs splint.pdf", "Snake bite management.pdf", "Day 3 training.pdf"]) expect(looksLikePatientFile(n), n).toBe(false);
    for (const n of ["j. doe wound day 3.jpg", "J. DOE X-RAY.png", "MRN:4471.pdf", "J. Doe burn.jpg"]) expect(looksLikePatientFile(n), n).toBe(true);
  });
});

describe("ATTACK on B451: hidden characters", () => {
  it("other invisible format characters are refused too (Arabic letter mark U+061C, Mongolian vowel separator U+180E)", () => {
    expect(problem(create("libitem", { name: "Snake؜ bite", folderId: "", kind: "file" }))).toBeTruthy();
    expect(problem(create("libitem", { name: "Snake᠎bite", folderId: "", kind: "file" }))).toBeTruthy();
  });
  it("HOLDS: real names with accents, emoji, joiners and other scripts are accepted (6)", () => {
    for (const name of ["Guide clinique et thérapeutique", "Café protocol", "Pédiatrie", "Kids 👩‍⚕️ checklist", "हिंदी guide", "Tok Pisin: Sik malaria"]) expect(problem(create("libitem", { name, folderId: "", kind: "file" })), name).toBe(null);
  });
});

describe("ATTACK: names spelled the same in two Unicode forms (a Mac file name vs a typed one)", () => {
  const nfd = "Guide clinique et thérapeutique";      // é as e + accent, as some Mac and zip file names come
  it("search finds a file whose name came decomposed when the word is typed normally", () => {
    const row = rowsOf([rec({ id: "1", name: nfd, kind: "file", folderId: "" })], [rec({ id: "e", itemId: "1", ext: "pdf", size: 1 })])[0];
    expect(searchLibrary([{ row, text: "" }], "thérapeutique", { today: "2026-12-09", timeZone: "Pacific/Port_Moresby", dateStyle: "long" })).toHaveLength(1);
  });
  it("search finds a word inside a file when the file's words are decomposed", () => {
    const row = rowsOf([rec({ id: "1", name: "Guide", kind: "file", folderId: "" })], [rec({ id: "e", itemId: "1", ext: "pdf", size: 1 })])[0];
    expect(searchLibrary([{ row, text: "Paludisme: traitement de préférence" }], "préférence", { today: "2026-12-09", timeZone: "Pacific/Port_Moresby", dateStyle: "long" })).toHaveLength(1);
  });
  it("two files whose names look identical are one name (never two “Guide clinique et thérapeutique” in a folder)", () => {
    const L = look([{ t: "libitem", r: rec({ id: "1", name: nfd, kind: "file", folderId: "" }) }]);
    expect(sameNameThere(L, "", "Guide clinique et thérapeutique", "libitem")).toBe(true);
  });
});

describe("ATTACK on B452: folders whose parent is gone, or rings", () => {
  const f = (id: string, parentId: string, state = "Active") => rec({ id, name: id.toUpperCase(), parentId, state });
  it("HOLDS: orphan and ring folders all show exactly once in the tree, and every path is finite (4)", () => {
    const folders = [f("a", "b"), f("b", "c"), f("c", "a"), f("d", "gone"), f("e", "x"), f("x", "", "Archived"), f("k", "b")];
    const seen: string[] = [];
    const walk = (id: string, depth: number) => { expect(depth).toBeLessThan(10); for (const c of childFolders(folders, id)) { seen.push(c.id); walk(c.id, depth + 1); } };
    walk("", 0);
    expect(seen.sort()).toEqual(["a", "b", "c", "d", "e", "k"]);
    for (const x of folders) expect(folderPath(folders, x.id).length).toBeLessThanOrEqual(4);
  });
});

describe("ATTACK on B463: deletedHashes never names a file still in use", () => {
  it("HOLDS: a file used by an archived entry, a PDF copy, words, or brought back, is kept (4)", () => {
    const items = [rec({ id: "alive", state: "Archived" }), rec({ id: "other" })];
    const eds = [rec({ id: "e-dead", itemId: "deleted", hash: H("a") }), rec({ id: "e-alive", itemId: "alive", hash: H("a") }),
      rec({ id: "e-dead2", itemId: "deleted", hash: H("b") }), rec({ id: "e-o", itemId: "other", hash: H("c") }), rec({ id: "e-dead3", itemId: "deleted", hash: H("d") })];
    const extras = [rec({ id: "x1", editionId: "e-o", pdfHash: H("b"), textHash: "" }), rec({ id: "x2", editionId: "e-dead3", pdfHash: "", textHash: H("e") }), rec({ id: "x3", editionId: "e-o", pdfHash: "", textHash: H("e") })];
    expect(deletedHashes(items, eds, extras)).toEqual([H("d")]);
  });
});

describe("HOLDS: the new Excel patterns stay linear on hostile sheets (3)", () => {
  // stored zip with one part
  function zip1(name: string, text: string) {
    const enc = new TextEncoder(), n = enc.encode(name), body = enc.encode(text);
    const u16 = (x: number) => [x & 255, (x >> 8) & 255], u32 = (x: number) => [...u16(x & 65535), ...u16(x >>> 16)];
    let crc = ~0; for (const b of body) { crc ^= b; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); } crc = ~crc >>> 0;
    const head = [...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u32(0), ...u32(crc), ...u32(body.length), ...u32(body.length), ...u16(n.length), ...u16(0), ...n];
    const central = [...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u32(0), ...u32(crc), ...u32(body.length), ...u32(body.length), ...u16(n.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(0), ...n];
    const local = head.length + body.length;
    const end = [...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(1), ...u16(1), ...u32(central.length), ...u32(local), ...u16(0)];
    const out = new Uint8Array(local + central.length + end.length); out.set(head, 0); out.set(body, head.length); out.set(central, local); out.set(end, local + central.length); return out;
  }
  for (const [what, xml] of [
    ["cells that never close", '<c t="s">'.repeat(300_000)],
    ["formulas that never close", "<f>1".repeat(300_000)],
    ["one huge tag", "<c " + ' t="x"'.repeat(300_000) + ">"],
  ] as const) it(what, async () => {
    const t = Date.now();
    await officeWords(zip1("xl/worksheets/sheet1.xml", `<worksheet>${xml}</worksheet>`), "xlsx");
    expect(Date.now() - t).toBeLessThan(1500);
  }, 120_000);
});
