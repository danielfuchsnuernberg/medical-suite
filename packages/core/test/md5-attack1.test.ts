// MD5 Medical Library, hostile round 1 (Stage 8): attacks on the pure rules. Each test states the CORRECT behaviour, so a
// failing test is a bug that is still open. Made-up DEMO data only.
import { describe, it, expect } from "vitest";
import {
  looksLikePatientFile, libraryProblem, searchLibrary, rowsOf, officeWords, childFolders, canMoveFolder, folderPath, suggestedCheckBy,
  isCheckDue, editionsOf, linkProblem, type LibraryLook, type LibraryChange,
} from "../src";

const T0 = Date.UTC(2026, 11, 9, 1, 0);
const rec = (o: any) => ({ state: "Active", createdAt: T0, createdBy: "u1", changedAt: T0, changedBy: "u1", ...o });
const HASH = (c: string) => c.repeat(64);
const people = {
  boss: rec({ id: "boss", level: "Manage", office: "Medics" }),
  w: rec({ id: "w", level: "Work", office: "Medics" }),
  w2: rec({ id: "w2", level: "Work", office: "Medics" }),
  v: rec({ id: "v", level: "View", office: "Medics" }),
  mgt: rec({ id: "mgt", level: "Manage", office: "Management" }),
  pilot: rec({ id: "pilot", level: "Manage", office: "Pilots" }),
  gone: rec({ id: "gone", level: "Manage", office: "Medics", state: "Archived" }),
};
function world(extra: any[] = []) {
  const all = [
    ...Object.values(people).map(p => ({ t: "person", r: p })),
    { t: "libfolder", r: rec({ id: "f1", name: "Protocols", parentId: "", createdBy: "w" }) },
    { t: "libfolder", r: rec({ id: "f2", name: "Neonates", parentId: "f1", createdBy: "w" }) },
    { t: "libitem", r: rec({ id: "i1", name: "Snake bite", kind: "file", folderId: "f1", createdBy: "w", ownerId: "w" }) },
    { t: "libitem", r: rec({ id: "i2", name: "Burns", kind: "file", folderId: "", createdBy: "boss", ownerId: "boss" }) },
    { t: "libitem", r: rec({ id: "l1", name: "MSF guide", kind: "link", url: "https://medicalguidelines.msf.org/", folderId: "", createdBy: "w", ownerId: "w" }) },
    { t: "libedition", r: rec({ id: "e1", itemId: "i1", hash: HASH("a"), size: 10, ext: "pdf", mime: "application/pdf", createdBy: "w" }) },
    { t: "libstar", r: rec({ id: "s1", personId: "w", itemId: "i2", createdBy: "w" }) },
    ...extra,
  ];
  const look: LibraryLook = {
    get: (t, id) => all.find(x => x.t === t && x.r.id === id)?.r,
    all: t => all.filter(x => x.t === t).map(x => x.r),
  };
  return look;
}
const ch = (recordType: string, recordId: string, op: string, data: Record<string, unknown>, by: string, at = T0 + 60_000): LibraryChange => ({ recordType, recordId, op, data, by, at });
const check = (c: LibraryChange, look = world()) => libraryProblem(look, c, (people as any)[c.by]);

// ─────────────────────────────────────────────────────────────────────────────
describe("ATTACK gate 19 (privacy): the patient-file check is bypassed by spelling the same name differently", () => {
  it("a no-break space between initial and surname (looks the same on screen)", () => {
    expect(looksLikePatientFile("J. Doe wound day 3.jpg")).toBe(true);
  });
  it("a zero-width space inside the surname (invisible)", () => {
    expect(looksLikePatientFile("J. D​oe wound day 3.jpg")).toBe(true);
  });
  it("the same name in capitals", () => {
    expect(looksLikePatientFile("J. DOE WOUND DAY 3.jpg")).toBe(true);
  });
  it("a record number written without a space (MRN4471, DOB12-03-1980)", () => {
    expect(looksLikePatientFile("MRN4471 notes.pdf")).toBe(true);
    expect(looksLikePatientFile("Report DOB12-03-1980.docx")).toBe(true);
  });
  it("a folder name gets the same check as a file name (a folder called after a patient is just as visible)", () => {
    expect(String(check(ch("libfolder", "nf", "create", { name: "J. Doe wound day 3", parentId: "" }, "w")))).toMatch(/Patient/);
  });
  it("HOLDS: the plain spellings are stopped (6 names)", () => {
    for (const n of ["J. Doe wound day 3.jpg", "J.Doe x-ray.png", "MRN 4471 notes.pdf", "Report DOB 1.2.1980.docx", "Discharge summary Kila.pdf", "patient_record_Kila.pdf"]) expect(looksLikePatientFile(n), n).toBe(true);
  });
});

describe("ATTACK gate 4 (input): names that look different from what they are", () => {
  it("a right-to-left override in a name is refused (it reverses what the medics read: “dose 10‮gm 05”)", () => {
    expect(check(ch("libitem", "n1", "create", { name: "Paracetamol dose 10‮gm 05", folderId: "", kind: "file" }, "w"))).toBeTruthy();
  });
  it("invisible characters in a name are refused (zero-width space, word joiner)", () => {
    expect(check(ch("libitem", "n2", "create", { name: "Snake​ bite", folderId: "", kind: "file" }, "w"))).toBeTruthy();
    expect(check(ch("libfolder", "n3", "create", { name: "Proto⁠cols", parentId: "" }, "w"))).toBeTruthy();
  });
  it("HOLDS: control characters, empty, blank and over-long names are refused (5)", () => {
    for (const name of ["Snake\nbite", "Snake\u0000bite", "", "   ", "x".repeat(121)]) expect(check(ch("libitem", "n", "create", { name, folderId: "", kind: "file" }, "w")), JSON.stringify(name)).toBeTruthy();
  });
});

describe("ATTACK gate 1 (access): changes another computer could send", () => {
  it("a star can't be handed to another person (stars are personal)", () => {
    expect(check(ch("libstar", "s1", "set", { personId: "boss" }, "w"))).toBeTruthy();
  });
  it("a star can't be moved to another file by a “set” either (a star is switched on and off, never rewritten)", () => {
    expect(check(ch("libstar", "s1", "set", { itemId: "i1" }, "w"))).toBeTruthy();
  });
  it("a file item can't carry a web address of any kind (only a link has one; javascript: never)", () => {
    expect(check(ch("libitem", "n4", "create", { name: "Harmless", folderId: "", kind: "file", url: "javascript:alert(1)" }, "w"))).toBeTruthy();
    expect(check(ch("libitem", "i1", "set", { url: "x".repeat(5_000_000) }, "w"))).toBeTruthy();
  });
  it("HOLDS: rights (12 attacks)", () => {
    const L = world();
    expect(check(ch("libitem", "n", "create", { name: "A", folderId: "", kind: "file" }, "v"))).toMatch(/View level/);
    expect(check(ch("libitem", "n", "create", { name: "A", folderId: "", kind: "file" }, "mgt"))).toMatch(/View level|Management/);
    expect(check(ch("libitem", "n", "create", { name: "A", folderId: "", kind: "file" }, "pilot"))).toMatch(/medics and Management/);
    expect(check(ch("libitem", "n", "create", { name: "A", folderId: "", kind: "file" }, "gone"))).toMatch(/medics and Management/);
    expect(check(ch("libitem", "i2", "set", { name: "Mine now" }, "w"), L)).toMatch(/owner or a manager/);
    expect(check(ch("libitem", "i2", "set", { ownerId: "w" }, "w"), L)).toMatch(/owner or a manager/);
    expect(check(ch("libedition", "e9", "create", { itemId: "i2", hash: HASH("b"), size: 1, ext: "pdf", mime: "" }, "w"), L)).toMatch(/owner or a manager/);
    expect(check(ch("libitem", "i1", "set", { pinned: true, pinOrder: 1 }, "w"), L)).toMatch(/manager pins/);
    expect(check(ch("libitem", "i1", "delete", {}, "w"), L)).toMatch(/manager deletes/);
    expect(check(ch("libitem", "i1", "restore", {}, "w"), L)).toMatch(/manager brings/);
    expect(check(ch("libstar", "x", "create", { personId: "boss", itemId: "i1" }, "w"), L)).toMatch(/own/);
    expect(check(ch("libstar", "s1", "delete", {}, "w"), L)).toMatch(/never deleted/);
  });
  it("HOLDS: hostile values (14 attacks)", () => {
    const ed = (d: any) => check(ch("libedition", "e9", "create", { itemId: "i1", hash: HASH("b"), size: 1, ext: "pdf", mime: "", ...d }, "w"));
    expect(ed({ hash: "../../../etc/passwd" })).toBeTruthy();
    expect(ed({ hash: HASH("A") })).toBeTruthy();
    expect(ed({ hash: HASH("a") + "/" })).toBeTruthy();
    expect(ed({ ext: "exe" })).toBeTruthy();
    expect(ed({ ext: "pdf/../../x" })).toBeTruthy();
    expect(ed({ ext: "constructor" })).toBeTruthy();
    expect(ed({ size: -1 })).toBeTruthy();
    expect(ed({ size: 1.5 })).toBeTruthy();
    expect(ed({ size: 5e12 })).toBeTruthy();
    expect(ed({ note: "x".repeat(301) })).toBeTruthy();
    expect(check(ch("libedition", "e1", "set", { hash: HASH("f") }, "boss"))).toMatch(/never changes/);
    expect(check(ch("libextra", "x1", "create", { editionId: "e1", pdfHash: "../x" }, "w"))).toBeTruthy();
    expect(check(ch("libitem", "i1", "set", { checkBy: "2026-02-30" }, "w"))).toBeTruthy();
    expect(check(ch("libitem", "i1", "set", { anything: 1 }, "boss"))).toMatch(/isn't part/);
  });
  it("HOLDS: links and kinds (8 attacks)", () => {
    for (const url of ["javascript:alert(1)", "file:///etc/passwd", "http://a.org", "https://u:p@a.org", "data:text/html,<b>", "https://" + "a".repeat(2600)]) expect(linkProblem(url), url).toBeTruthy();
    expect(check(ch("libitem", "l1", "set", { kind: "file" }, "w"))).toMatch(/stays/);
    expect(check(ch("libitem", "n", "create", { name: "X", folderId: "", kind: "program" }, "w"))).toBeTruthy();
  });
  it("HOLDS: folders never go into themselves; delete is only within 24 h (5 attacks)", () => {
    expect(check(ch("libfolder", "f1", "set", { parentId: "f2" }, "w"))).toMatch(/itself/);
    expect(check(ch("libfolder", "f1", "set", { parentId: "f1" }, "w"))).toMatch(/itself/);
    expect(check(ch("libfolder", "f1", "delete", {}, "boss"))).toMatch(/never deleted/);
    expect(check(ch("libitem", "i1", "delete", {}, "boss", T0 + 25 * 3600_000))).toMatch(/24 hours/);
    expect(check(ch("libitem", "i1", "delete", {}, "boss", T0 - 3600_000))).toMatch(/24 hours/);   // a clock set back an hour
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// a stored (uncompressed) zip made by hand, as in library.test.ts
function zip(files: Record<string, string>): Uint8Array {
  const enc = new TextEncoder();
  const u16 = (n: number) => [n & 255, (n >> 8) & 255], u32 = (n: number) => [...u16(n & 65535), ...u16(n >>> 16)];
  const local: number[] = [], central: number[] = [];
  let count = 0;
  for (const [n, text] of Object.entries(files)) {
    const name = enc.encode(n), body = enc.encode(text);
    let crc = ~0; for (const b of body) { crc ^= b; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); } crc = ~crc >>> 0;
    const at = local.length;
    const head = [...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u32(0), ...u32(crc), ...u32(body.length), ...u32(body.length), ...u16(name.length), ...u16(0), ...name];
    for (const b of head) local.push(b);
    for (let i = 0; i < body.length; i++) local.push(body[i]);
    for (const b of [...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u32(0), ...u32(crc), ...u32(body.length), ...u32(body.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(at), ...name]) central.push(b);
    count++;
  }
  const end = [...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(count), ...u16(count), ...u32(central.length), ...u32(local.length), ...u16(0)];
  const out = new Uint8Array(local.length + central.length + end.length);
  out.set(local, 0); out.set(central, local.length); out.set(end, local.length + central.length);
  return out;
}

describe("ATTACK gate 4 / 11: crafted Excel files and the words reader", () => {
  it("a sheet with many shared formulas (<f …/>) is read in a moment, not minutes (the worker would hang for every later file)", async () => {
    // one full formula, then 60,000 cells that share it: an ordinary big stock sheet
    const cells = '<c r="A1"><f>1+1</f><v>2</v></c>' + '<c r="A2"><f t="shared" si="0"/><v>2</v></c>'.repeat(60_000);
    const x = zip({ "xl/worksheets/sheet1.xml": `<worksheet><sheetData><row r="1">${cells}</row></sheetData></worksheet>` });
    const t = Date.now();
    await officeWords(x, "xlsx");
    expect(Date.now() - t).toBeLessThan(1500);
  }, 600_000);
  it("words written straight into a cell after a shared formula are still found by search", async () => {
    const sheet = '<worksheet><sheetData><row r="1"><c r="A1"><f t="shared" ref="A1:A3" si="0">B1*2</f><v>2</v></c><c r="A2"><f t="shared" si="0"/><v>4</v></c>'
      + '<c r="B2" t="inlineStr"><is><t>Adrenaline</t></is></c><c r="A3"><f>SUM(A1:A2)</f><v>6</v></c></row></sheetData></worksheet>';
    expect(await officeWords(zip({ "xl/worksheets/sheet1.xml": sheet }), "xlsx")).toContain("Adrenaline");
  });
  it("HOLDS: a zip bomb in a Word file stops at the limit, other parts of the zip are not read (2)", async () => {
    const big = "<w:document><w:t>" + "a".repeat(1000) + "</w:t></w:document>";
    expect((await officeWords(zip({ "word/document.xml": big, "word/../../evil.xml": "<w:t>evil</w:t>" }), "docx")).includes("evil")).toBe(false);
    await expect(officeWords(new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3]), "docx")).rejects.toBeTruthy();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe("ATTACK gate 11 (traffic): search on a big Library stays quick", () => {
  const tz = "Pacific/Port_Moresby";
  it("400 files with about 250,000 letters of words each (a shelf of WHO guidelines): one keystroke under half a second", () => {
    const items = Array.from({ length: 400 }, (_, i) => rec({ id: "i" + i, name: "Guideline " + i, kind: "file", folderId: "" }));
    const eds = items.map((it, i) => rec({ id: "e" + i, itemId: it.id, ext: "pdf", size: 1e6, createdAt: T0 - i * 1000 }));
    const rows = rowsOf(items, eds);
    const page = "Give oxygen and fluids. Check the airway, breathing and circulation every five minutes.   ";
    const text = page.repeat(Math.ceil(250_000 / page.length));
    const docs = rows.map(row => ({ row, text }));
    searchLibrary(docs, "warm", { today: "2026-12-09", timeZone: tz, dateStyle: "long" });   // warm up
    const t = Date.now();
    searchLibrary(docs, "tourniquet", { today: "2026-12-09", timeZone: tz, dateStyle: "long" });
    expect(Date.now() - t).toBeLessThan(500);
  }, 120_000);
  it("the line shown with a result marks the word that was found, also after letters that grow when made small (İ)", () => {
    const row = rowsOf([rec({ id: "1", name: "Snake bite", kind: "file" })], [rec({ id: "e", itemId: "1", ext: "pdf", size: 1 })])[0];
    const hit = searchLibrary([{ row, text: "İSTANBUL İZMİR course notes: give antivenom early" }], "antivenom", { today: "2026-12-09", timeZone: tz, dateStyle: "long" })[0];
    expect(hit.snippet!.match).toBe("antivenom");
  });
  it("HOLDS: 5,000 files by name only, under half a second", () => {
    const items = Array.from({ length: 5000 }, (_, i) => rec({ id: "i" + i, name: "Protocol " + i, kind: "file", folderId: "" }));
    const eds = items.map((it, i) => rec({ id: "e" + i, itemId: it.id, ext: "pdf", size: 1, createdAt: T0 - i * 1000 }));
    const docs = rowsOf(items, eds).map(row => ({ row, text: "" }));
    const t = Date.now();
    searchLibrary(docs, "protocol 49", { today: "2026-12-09", timeZone: tz, dateStyle: "long" });
    expect(Date.now() - t).toBeLessThan(500);
  });
});

describe("ATTACK: folders, editions and dates (edges)", () => {
  it("HOLDS: a folder cycle made by two computers never loops (3)", () => {
    const loop = [rec({ id: "a", name: "A", parentId: "b" }), rec({ id: "b", name: "B", parentId: "a" })];
    expect(folderPath(loop, "a")).toHaveLength(2);
    expect(canMoveFolder(loop, "a", "b")).toBe(false);
    expect(childFolders(loop, "a").map(f => f.id)).toEqual(["b"]);
  });
  it("HOLDS: check-by edges: 29 Feb, end of year, a nonsense date (4)", () => {
    expect(suggestedCheckBy("2028-02-29")).toBe("2031-02-28");
    expect(suggestedCheckBy("2026-12-31")).toBe("2029-12-31");
    expect(suggestedCheckBy("not a date" as any)).toBe("");
    expect(isCheckDue(rec({ checkBy: "9999-99-99" }), "2026-12-09")).toBe(false);
  });
  it("HOLDS: two editions with the same moment keep a fixed order on every computer (1)", () => {
    const e = (id: string) => rec({ id, itemId: "i", createdAt: 5, hash: HASH("a"), ext: "pdf" });
    expect(editionsOf([e("b"), e("a")], "i").map(x => x.id)).toEqual(editionsOf([e("a"), e("b")], "i").map(x => x.id));
  });
});
