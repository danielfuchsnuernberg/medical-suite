// Hostile round 3 (B159, B160, B161 stock part): crafted .xlsx and June files, lookalike item names. Made-up DEMO rows only.
import { describe, it, expect } from "vitest";
import { deflateRawSync } from "node:zlib";
import { readXlsx, checkStockList, planImport, juneStaff, mixedScript, foldLookalikes, cleanItemName, XLSX_LIMITS } from "../src";

function zip(files: Record<string, string | Buffer>): Uint8Array {
  const parts: Buffer[] = [], central: Buffer[] = []; let offset = 0, count = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = typeof content === "string" ? Buffer.from(content) : content, data = deflateRawSync(raw, { level: 9 }), nm = Buffer.from(name);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length >>> 0, 22); local.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length >>> 0, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, nm); parts.push(local, nm, data); offset += 30 + nm.length + data.length; count++;
  }
  const cen = Buffer.concat(central);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10); end.writeUInt32LE(cen.length, 12); end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...parts, cen, end]));
}
const book = (sheet: string | Buffer, extra: Record<string, string | Buffer> = {}) => zip({
  "xl/workbook.xml": `<workbook><sheets><sheet name="Bag 1 (DEMO)" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`,
  "xl/worksheets/sheet1.xml": sheet, ...extra,
});
const hdr = `<row r="1"><c r="A1" t="inlineStr"><is><t>Item</t></is></c><c r="B1" t="inlineStr"><is><t>SOH FEB</t></is></c></row>`;
const ws = (rows: string) => `<worksheet><sheetData>${hdr}${rows}</sheetData></worksheet>`;
const PLAIN = /can't be read|too big|at most|beyond column|more than/;
async function refused(bytes: Uint8Array, want: RegExp, ms = 1500) {
  const t = performance.now();
  const err = await readXlsx(bytes).then(() => null, (e: Error) => e);
  const took = performance.now() - t;
  expect(err, "should be refused").toBeTruthy();
  expect(err!.message).toMatch(want);
  expect(err!.message).not.toMatch(/Invalid|code point|undefined|heap|TypeError/);
  expect(took).toBeLessThan(ms);
}

describe("B159 the .xlsx reader has hard limits and reads in linear time", () => {
  it("a row numbered 400,000,000 in a tiny file: refused at once, plain message", async () => {
    await refused(book(ws(`<row r="400000000"><c r="A400000000" t="inlineStr"><is><t>Gauze</t></is></c><c r="B400000000"><v>3</v></c></row>`)), /at most 100,000 rows/);
  });
  it("a filled cell in column ZZZZZ: refused; an empty styled cell far out is ignored", async () => {
    await refused(book(ws(`<row r="2"><c r="ZZZZZ2" t="inlineStr"><is><t>Gauze</t></is></c></row>`)), /beyond column 200/);
    const [s] = await readXlsx(book(ws(`<row r="2"><c r="A2" t="inlineStr"><is><t>Gauze DEMO</t></is></c><c r="B2"><v>3</v></c><c r="XFD2" s="1"/></row><row r="1048576" s="2"/>`)));
    expect(s.rows).toEqual([["Item", "SOH FEB"], ["Gauze DEMO", 3]]);
  });
  it("a zip bomb (200 MB of sheet in a small file): refused as too big", async () => {
    const big = Buffer.alloc(200_000_000, 0x20);
    await refused(book(Buffer.concat([Buffer.from(`<worksheet><sheetData>${hdr}`), big, Buffer.from(`</sheetData></worksheet>`)])), /too big/, 5000);
  }, 30000);
  it("120,000 rows, 40,000 cells or 40,000 shared strings that never close: refused in milliseconds", async () => {
    await refused(book(ws("<row>".repeat(120000))), /can't be read/, 300);
    await refused(book(ws(`<row r="2">${"<c>".repeat(40000)}</row>`)), /can't be read/, 300);
    await refused(book(ws(""), { "xl/sharedStrings.xml": "<sst>" + "<si><t>a".repeat(40000) }), /can't be read/, 300);
    await refused(book(ws(""), { "xl/sharedStrings.xml": "<sst><si>" + "<t>a".repeat(40000) + "</si></sst>" }), /can't be read/, 300);
    await refused(zip({ "xl/workbook.xml": "<workbook><sheets>" + "<sheet name=\"x\"".repeat(40000) }), /can't be read/, 300);
  });
  it("a character reference beyond Unicode, a surrogate or 0: “this file can't be read”", async () => {
    for (const ref of ["&#x110000;", "&#xD800;", "&#0;", "&#99999999999999999999;"])
      await refused(book(ws(`<row r="2"><c r="A2" t="inlineStr"><is><t>Gauze${ref}</t></is></c><c r="B2"><v>3</v></c></row>`)), /can't be read/);
    const [s] = await readXlsx(book(ws(`<row r="2"><c r="A2" t="inlineStr"><is><t>Gauze &#x2013; &#233;</t></is></c></row>`)));
    expect(s.rows[1][0]).toBe("Gauze – é");
  });
  it("300,000 real rows: refused (more than 100,000), not loaded", async () => {
    const rows: string[] = [];
    for (let i = 2; i < 300002; i++) rows.push(`<row r="${i}"><c r="A${i}" t="inlineStr"><is><t>Item ${i}</t></is></c><c r="B${i}"><v>${i % 50}</v></c></row>`);
    await refused(book(ws(rows.join(""))), /at most 100,000 rows/, 5000);
  }, 30000);
  it("a file over the size limit is refused before it is unpacked; damaged bytes give the plain message", async () => {
    await refused(new Uint8Array(XLSX_LIMITS.fileBytes + 1), /too big/);
    const b = book(ws(`<row r="2"><c r="A2" t="inlineStr"><is><t>Gauze</t></is></c></row>`));
    b.fill(7, 40, 60);                                                                   // break the compressed data
    const e = await readXlsx(b).then(() => null, (x: Error) => x);
    if (e) expect(e.message).toMatch(PLAIN);
  });
  it("a shared-string index that isn't a plain number reads as empty", async () => {
    const [s] = await readXlsx(book(ws(`<row r="2"><c r="A2" t="s"><v>length</v></c><c r="B2" t="s"><v>-1</v></c><c r="C2" t="s"><v>1</v></c></row>`), { "xl/sharedStrings.xml": "<sst><si><t>Zero</t></si><si><t>One</t></si></sst>" }));
    expect(s.rows[1]).toEqual(["", "", "One"]);
  });
  it("a required amount or a count of 1e300 (or 2.5, or −3 required) must be fixed; the trial loads it without, marked", async () => {
    const H = ["Item", "SOH FEB", "Required"];
    const sheet = (rows: unknown[][]) => [{ name: "Bag 1 (DEMO)", rows: [H, ...rows] as any }];
    const strict = checkStockList(sheet([["Gauze DEMO", 3, 1e300], ["Tape DEMO", 1e300, 2], ["Pads DEMO", 3, 2.5], ["Mask DEMO", 3, -3], ["Ok DEMO", 3, 1_000_000], ["Typed DEMO", "2000000", 1]]));
    expect(strict.sheets[0].rows.map(r => r.flags.some(f => f.blocking))).toEqual([true, true, true, true, false, true]);
    expect(strict.sheets[0].rows[0].flags[0].text).toMatch(/required amount 1e\+300 isn't a whole number from 0 to 1,000,000/);
    expect(strict.sheets[0].rows[1].flags[0].text).toMatch(/more than 1,000,000/);
    const trial = checkStockList(sheet([["Gauze DEMO", 3, 1e300]]), { trial: true });
    expect(trial.sheets[0].rows[0]).toMatchObject({ required: null, counts: [3] });
    expect(trial.sheets[0].rows[0].check!.join()).toMatch(/loaded without a required amount/);
    expect(trial.blocking).toBe(0);
  });
});

describe("B160 the June file's title is plain text, never a pattern", () => {
  const file = (entries: string) => `<html><script>const personnel = [${entries}];</script></html>`;
  it("“Dr(” doesn't throw; “.*” doesn't eat the first name; “Dr” still once", () => {
    expect(juneStaff(file(`p({ id: "1", title: "Dr(", firstName: "Ben", lastName: "Example", jobRole: "Nurse" })`)).map(p => p.name)).toEqual(["Dr( Ben Example"]);
    expect(juneStaff(file(`p({ id: "1", title: ".*", firstName: "Danny Ben", lastName: "Example", jobRole: "Pilot" })`)).map(p => p.name)).toEqual([".* Danny Ben Example"]);
    expect(juneStaff(file(`p({ id: "1", title: "Dr.", firstName: "Dr. Ben", lastName: "Example", jobRole: "Physician" })`)).map(p => p.name)).toEqual(["Dr Ben Example"]);
  });
  it("“(a+)+” with 40 letters runs in under 50 ms", () => {
    const t = performance.now();
    const out = juneStaff(file(`p({ id: "1", title: "(a+)+", firstName: "${"a".repeat(40)}!", lastName: "Example", jobRole: "Nurse" })`));
    expect(performance.now() - t).toBeLessThan(50);
    expect(out).toHaveLength(1);
  });
  it("20,000 nested entries that never close: still fast", () => {
    const t = performance.now();
    juneStaff(file(`p({ id: "x", ` + `p({ title: "Dr", `.repeat(20000)));
    expect(performance.now() - t).toBeLessThan(500);
  });
  it("zero-width and right-to-left characters are taken out of the names", () => {
    const out = juneStaff(file(`p({ id: "1", firstName: "Ann\\u200ba", lastName: "Example\\u202e", jobRole: "Nurse" })`));
    expect(out.map(p => p.name)).toEqual(["Anna Example"]);
  });
});

describe("B161 lookalike item names never load as ordinary stock unseen", () => {
  it("mixedScript and foldLookalikes", () => {
    for (const s of ["Мorphine", "Morphıne", "Morphіne", "Gаuze DEMO", "Paracetamol Αcetaminophen"]) expect(mixedScript(s), s).toBe(true);
    for (const s of ["Morphine 10 mg/ml", "Fentanyl 100µg/2ml", "Fentanyl 100μg", "Kétamine", "Ｍｏｒｐｈｉｎｅ", "Морфин", "Gauze 10×10 cm", ""]) expect(mixedScript(s), s).toBe(false);
    expect(foldLookalikes("Мorphine")).toBe("Morphine");
    expect(foldLookalikes("Morphıne")).toBe("Morphine");
    expect(foldLookalikes("Могрһіпе")).toBe("Morphine");
    expect(cleanItemName("Mor​phine‮­")).toBe("Morphine");
  });
  const H = ["Item", "SOH MAR"];
  const items = [{ id: "i-cd", name: "Morphine 10 mg/ml (demo)", controlled: true }, { id: "i-g", name: "Gauze DEMO" }];
  it("strict: a mixed name must be fixed; trial: it is “to check”", () => {
    const strict = checkStockList([{ name: "Bag 1", rows: [H, ["Gаuze DEMO", 3]] }]);
    expect(strict.blocking).toBe(1);
    expect(strict.sheets[0].rows[0].flags[0].text).toMatch(/mixes alphabets.*reads as “Gauze DEMO”/);
    const trial = checkStockList([{ name: "Bag 1", rows: [H, ["Gаuze DEMO", 3]] }], { trial: true });
    expect(trial.blocking).toBe(0);
    const p = planImport(trial, "f.xlsx", [], items);
    expect(p.sheets[0].rows[0]).toMatchObject({ waits: null, itemId: null });
    expect(p.sheets[0].rows[0].check).toMatch(/mixes alphabets/);
  });
  it("“Мorphine 10 mg/ml (demo)” (Cyrillic М), dotless ı or all lookalikes: waits as controlled, never joins the drug", () => {
    for (const nm of ["Мorphine 10 mg/ml (demo)", "Morphıne 10 mg/ml (demo)", "Могрһіпе 10 mg/ml (demo)", "Мorphine 5 mg/ml (demo)"]) {
      const c = checkStockList([{ name: "Bag 1", rows: [H, [nm, 3]] }], { trial: true });
      const r = planImport(c, "f.xlsx", [], items).sheets[0].rows[0];
      expect(r.waits, nm).toBe("controlled");
      expect(r.itemId, nm).toBeNull();
      expect(r.near, nm).toMatch(/another alphabet.*Morphine/);
    }
  });
  it("zero-width characters inside a controlled drug's name are taken out, so it is the drug and waits", () => {
    const c = checkStockList([{ name: "Bag 1", rows: [H, ["Mor​phine 10 mg/ml (demo)", 3]] }]);
    expect(c.sheets[0].rows[0].tidied).toBe("Morphine 10 mg/ml (demo)");
    expect(c.blocking).toBe(0);
    const r = planImport(c, "f.xlsx", [], items).sheets[0].rows[0];
    expect(r).toMatchObject({ waits: "controlled", itemId: "i-cd" });
  });
});
