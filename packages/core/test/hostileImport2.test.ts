// Hostile round 2, loading (B133, B136–B140, 28 Nov 2026). Invented DEMO names only.
import { describe, it, expect } from "vitest";
import { readXlsx, excelDate, checkStockList, planImport, readExpiry, readAnyDates, nameKey, controlledKey, juneStaff, professionFromJob } from "../src";

async function deflate(b: Uint8Array) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); }
async function zip(files: Record<string, string>): Promise<Uint8Array> {
  const enc = new TextEncoder(); const parts: number[] = []; const central: number[] = []; let offset = 0;
  const w16 = (a: number[], v: number) => a.push(v & 255, (v >> 8) & 255);
  const w32 = (a: number[], v: number) => a.push(v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255);
  let count = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = enc.encode(content); const data = await deflate(raw); const nm = enc.encode(name);
    const local: number[] = []; w32(local, 0x04034b50); w16(local, 20); w16(local, 0); w16(local, 8); w16(local, 0); w16(local, 0); w32(local, 0); w32(local, data.length); w32(local, raw.length); w16(local, nm.length); w16(local, 0);
    const c: number[] = []; w32(c, 0x02014b50); w16(c, 20); w16(c, 20); w16(c, 0); w16(c, 8); w16(c, 0); w16(c, 0); w32(c, 0); w32(c, data.length); w32(c, raw.length); w16(c, nm.length); w16(c, 0); w16(c, 0); w16(c, 0); w16(c, 0); w32(c, 0); w32(c, offset);
    c.push(...nm); central.push(...c);
    parts.push(...local, ...nm, ...data); offset += local.length + nm.length + data.length; count++;
  }
  const end: number[] = []; w32(end, 0x06054b50); w16(end, 0); w16(end, 0); w16(end, count); w16(end, count); w32(end, central.length); w32(end, offset); w16(end, 0);
  return new Uint8Array([...parts, ...central, ...end]);
}
// cells: [value, styleIndex?, type?]
type C = unknown | { v: unknown; s?: number; t?: string };
const cell = (ref: string, x: C) => {
  const o: any = x !== null && typeof x === "object" ? x : { v: x };
  const s = o.s !== undefined ? ` s="${o.s}"` : "";
  if (o.t) return `<c r="${ref}"${s} t="${o.t}"><v>${o.v}</v></c>`;
  return typeof o.v === "number" ? `<c r="${ref}"${s}><v>${o.v}</v></c>` : `<c r="${ref}"${s} t="inlineStr"><is><t>${String(o.v).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</t></is></c>`;
};
const sheetXml = (rows: C[][], rowR = true) => `<worksheet><sheetData>${rows.map((r, i) => `<row${rowR ? ` r="${i + 1}"` : ""}>${r.map((v, j) => v === null ? "" : cell(String.fromCharCode(65 + j) + (i + 1), v)).join("")}</row>`).join("")}</sheetData></worksheet>`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const styles = (fmts: [number, string][], xfIds: number[], styleXfsFirst = false) => `<styleSheet><numFmts>${fmts.map(([i, c]) => `<numFmt numFmtId="${i}" formatCode="${esc(c)}"/>`).join("")}</numFmts>${styleXfsFirst ? `<cellStyleXfs count="2"><xf numFmtId="14"/><xf numFmtId="14"/></cellStyleXfs>` : ""}<cellXfs count="${xfIds.length}">${xfIds.map(id => `<xf numFmtId="${id}" fontId="0"><alignment/></xf>`).join("")}</cellXfs></styleSheet>`;
async function book(rows: C[][], st: string | null, wbExtra = "", rowR = true) {
  return zip({
    "xl/workbook.xml": `<workbook>${wbExtra}<sheets><sheet name="Bag 1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`,
    ...(st ? { "xl/styles.xml": st } : {}),
    "xl/worksheets/sheet1.xml": sheetXml(rows, rowR),
  });
}
const H = ["Item", "Unit", "Batch", "Expiry", "Required", "SOH FEB", "SOH MAR"];
const sheet = (rows: unknown[][], name = "Bag 1 (example)") => ({ name, rows: [H, ...rows] as any });
const cd = (id: string, name: string, state = "Active") => ({ id, name, controlled: true, state });

describe("B133 controlled drugs: decimal points count, units unified, a near name never joins", () => {
  const items = [cd("cd1", "Morphine 10 mg/ml (demo)"), cd("cd2", "Fentanyl 100mcg/2ml (demo)"), cd("cd3", "Midazolam 1.0 mg/ml (demo)")];
  const plan = (names: string[]) => planImport(checkStockList([sheet(names.map(n => [n, "amp", "", "", 2, null, 3]), "Store")]), "Stock Take.xlsx", [], items).sheets[0].rows;
  it("“Morphine 1.0 mg/ml” never matches “Morphine 10 mg/ml”: it waits, joins nothing, and says why", () => {
    const [r] = plan(["Morphine 1.0 mg/ml (demo)"]);
    expect(r).toMatchObject({ itemId: null, waits: "controlled" });
    expect(r.near).toMatch(/close to the controlled drug “Morphine 10 mg\/ml \(demo\)”/);
  });
  it("“1.0” and “1” match; spaces and capitals don't count", () => {
    expect(plan(["Midazolam 1 mg/ml (demo)", "MIDAZOLAM 1.0MG/ML (DEMO)"]).map(r => [r.itemId, r.near ?? null])).toEqual([["cd3", null], ["cd3", null]]);
  });
  it("µg = μg = mcg = micrograms", () => {
    expect(plan(["Fentanyl 100µg/2ml (demo)", "Fentanyl 100μg/2ml (demo)", "Fentanyl 100 micrograms/2ml (demo)", "Fentanyl 100 mcg / 2 ml (demo)"]).map(r => r.itemId)).toEqual(["cd2", "cd2", "cd2", "cd2"]);
  });
  it("a salt word, another strength or “1ml” is near: waits with a note, never joins", () => {
    const rows = plan(["Fentanyl citrate 100mcg/2ml (demo)", "Morphine 30 mg/ml (demo)", "Morphine 10mg/1ml (demo)"]);
    expect(rows.map(r => [r.itemId, r.waits, !!r.near])).toEqual([[null, "controlled", true], [null, "controlled", true], [null, "controlled", true]]);
  });
  it("keys", () => {
    expect(controlledKey("Diazepam 2.5mg")).not.toBe(controlledKey("Diazepam 25mg"));
    expect(controlledKey("Kétamine 50mg/ml")).toBe(controlledKey("Ketamine 50 mg/ml"));
    expect(controlledKey("Drug 1 10mg")).not.toBe(controlledKey("Drug 11 0mg"));
  });
});

describe("B135 (plan side) the controlled drug itself is found, archived or not", () => {
  it("an archived controlled drug: the row waits with that drug's id (reused, not a new one)", () => {
    const [r] = planImport(checkStockList([sheet([["Morphine 10mg/ml (demo)", "amp", "", "", 2, null, 3]], "Store")]), "s.xlsx", [], [cd("cdA", "Morphine 10 mg/ml (demo)", "Archived")]).sheets[0].rows;
    expect(r).toMatchObject({ itemId: "cdA", waits: "controlled" });
  });
  it("an ordinary item with the same name loses to the controlled drug", () => {
    const items = [{ id: "ord", name: "Morphine 10mg/ml (demo)", controlled: false, state: "Active" }, cd("cdB", "Morphine 10 mg/ml (demo)")];
    const [r] = planImport(checkStockList([sheet([["Morphine 10mg/ml (demo)", "amp", "", "", 2, null, 3]], "Store")]), "s.xlsx", [], items).sheets[0].rows;
    expect(r).toMatchObject({ itemId: "cdB", waits: "controlled" });
  });
});

describe("B136 one name rule for places", () => {
  it("“Kit 9” and “Kit 9.” go to the same new bag: flagged", () => {
    const p = planImport(checkStockList([sheet([["Gauze DEMO", "pk", "", "", 2, null, 3]], "Kit 9"), sheet([["Gauze DEMO", "pk", "", "", 2, null, 5]], "Kit 9.")]), "f.xlsx", [], []);
    expect(p.samePlace).toEqual(["Kit 9", "Kit 9."]);
  });
  it("a new bag named like a place that is there is flagged, also together with a sheet picked for that place", () => {
    const places = [{ id: "l3", name: "Trauma kit", kind: "bag", state: "Active" }];
    const c = checkStockList([sheet([["Gauze DEMO", "pk", "", "", 2, null, 3]], "A"), sheet([["Gauze DEMO", "pk", "", "", 2, null, 5]], "B")]);
    const p = planImport(c, "f.xlsx", places, [], { targets: { A: { kind: "place", id: "l3" }, B: { kind: "new", name: "Trauma kit." } } });
    expect(p.nameTaken).toEqual(["B"]);
    expect(p.samePlace).toEqual(["A", "B"]);
  });
});

describe("B137 ordinary names: decimal points count", () => {
  it("“Salbutamol 2.5mg” doesn't join “Salbutamol 25mg”; “Saline 0.9%” ≠ “09%”; “10×10” ≠ “1010”", () => {
    const items = [{ id: "s25", name: "Salbutamol 25mg nebule (demo)", state: "Active" }, { id: "sal", name: "Saline 09% 500 ml (demo)", state: "Active" }, { id: "gz", name: "Gauze 1010 cm (demo)", state: "Active" }];
    const rows = planImport(checkStockList([sheet([["Salbutamol 2.5mg nebule (demo)", "", "", "", 2, null, 3], ["Saline 0.9% 500 ml (demo)", "", "", "", 2, null, 3], ["Gauze 10×10 cm (demo)", "", "", "", 2, null, 3], ["salbutamol 25 MG nebule (demo).", "", "", "", 2, null, 3]], "Store")]), "f", [], items).sheets[0].rows;
    expect(rows.map(r => r.itemId)).toEqual([null, null, null, "s25"]);   // B215 (round 4): “25 MG” = “25mg”, so the last row joins the 25mg item
    expect(nameKey("Salbutamol 25mg nebule (demo)")).toBe(nameKey("salbutamol 25mg nebule (demo)."));
  });
  it("the strict check doesn't call 2.5 and 25 the same item twice", () => {
    expect(checkStockList([sheet([["Salbutamol 2.5mg (demo)", "", "L", "", 2, null, 3], ["Salbutamol 25mg (demo)", "", "L", "", 2, null, 3]])]).blocking).toBe(0);
  });
});

describe("B138 dates", () => {
  it("“2027/03/15” is year first", () => {
    expect(readExpiry("2027/03/15")).toEqual({ date: "2027-03-15" });
    expect(readAnyDates("2027/03/15")).toEqual(["2027-03-15"]);
    expect(checkStockList([sheet([["A", "pk", "L", "2027/03/15", 2, null, 3]])], { trial: true }).sheets[0].rows[0]).toMatchObject({ expiry: "2027-03-15" });
  });
  it("a lot number in the expiry cell is not a date; “Marked” is no month", () => {
    expect(readAnyDates("05/2028 lot 1-12")).toEqual(["2028-05-01"]);
    expect(readAnyDates("Lot 12/24 exp 03/2027")).toEqual(["2027-03-01"]);
    expect(readAnyDates("Marked 2027")).toEqual([]);
  });
  it("a time of day never moves the date", () => { expect(excelDate(46112.6)).toBe(excelDate(46112)); expect(excelDate(46112.99)).toBe("2026-03-31"); });
  const st = (code: string | null, id = 164) => `<styleSheet>${code ? `<numFmts><numFmt numFmtId="164" formatCode="${esc(code)}"/></numFmts>` : ""}<cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="${id}"/></cellXfs></styleSheet>`;
  it.each([["mm:ss", false], ["[h]:mm", false], ["h:mm AM/PM", false], ["mmm yyyy", true], ["dd/mm/yyyy", true]])("format %s is a date: %s", async (code, want) => {
    const [s] = await readXlsx(await book([H, ["A", "pk", { v: 0.5, s: 1 }, "", 4, null, 2]], st(code)));
    expect(s.dates?.[1]?.[2]).toBe(want);
  });
  it.each([18, 20, 21, 45, 46, 47])("built-in time format %i is not a date", async id => {
    const [s] = await readXlsx(await book([H, ["A", "pk", { v: 0.5, s: 1 }, "", 4, null, 2]], st(null, id)));
    expect(s.dates?.[1]?.[2]).toBe(false);
  });
  it("a 1904 file's dates are read right", async () => {
    const [s] = await readXlsx(await book([H, ["A", "pk", "L", { v: 44650, s: 1 }, 4, 3, 2]], st(null, 14), `<workbookPr date1904="1"/>`));
    expect(checkStockList([s], { trial: true }).sheets[0].rows[0].expiry).toBe("2026-03-31");
  });
  it("an ISO date cell (t=\"d\") is a date, and rows without their number are read in order", async () => {
    const [s] = await readXlsx(await book([H, ["A", "pk", "L", { v: "2027-03-01T00:00:00", t: "d" }, 4, 3, 2]], st(null, 14)));
    expect(checkStockList([s], { trial: true }).sheets[0].rows[0].expiry).toBe("2027-03-01");
    const [n] = await readXlsx(await book([H, ["A", "pk", "L", "", 4, 3, 2], ["B", "pk", "L", "", 4, 3, 2]], null, "", false));
    expect(n.rows.map(r => r[0])).toEqual(["Item", "A", "B"]);
  });
});

describe("B139 counts that aren't whole numbers or are dates", () => {
  const rows = [["A", "pk", "L1", "", 4, 3, -5], ["B", "pk", "L1", "", 4, 3, 2.5], ["C", "pk", "L1", "", 4, 0.4, 3]];
  it("strict: each must be fixed", () => {
    const c = checkStockList([sheet(rows)]);
    expect(c.blocking).toBe(3);
    expect(c.sheets[0].rows[0].flags.map(f => f.text).join()).toMatch(/-5 in SOH MAR isn't a whole number/);
  });
  it("trial: left out with a mark", () => {
    const c = checkStockList([sheet(rows)], { trial: true });
    expect(c.sheets[0].rows.map(r => r.skip)).toEqual([true, true, true]);
    expect(c.sheets[0].rows[1].check!.join()).toMatch(/not loaded: the count 2.5/);
    expect(planImport(c, "f", [], []).sheets[0].rows).toEqual([]);
  });
  it("a date in a count column is no amount", async () => {
    const [s] = await readXlsx(await book([H, ["Gauze DEMO", "pk", "L1", "01/05/2027", 4, 3, { v: 46113, s: 1 }]], `<styleSheet><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>`));
    expect(checkStockList([s]).blocking).toBe(1);
    const t = checkStockList([s], { trial: true });
    expect(t.sheets[0].rows[0]).toMatchObject({ skip: true });
    expect(t.sheets[0].rows[0].check!.join()).toMatch(/is a date/);
  });
});

describe("B140 smaller loading issues", () => {
  it("stacked duplicates: the month is the newest row's", () => {
    const H3 = ["Item", "Unit", "Batch", "Expiry", "Required", "SOH JAN", "SOH FEB", "SOH MAR"];
    const c = checkStockList([{ name: "Bag", rows: [H3, ["D", "pk", "A", "", 4, 5, null, null], ["D", "pk", "A", "", 4, null, null, 2]] as any }], { trial: true });
    expect(planImport(c, "f", [], []).sheets[0].rows.map(r => [r.qty, r.month])).toEqual([[7, "SOH MAR"]]);
  });
  it("thousands of duplicates: the note stays short", () => {
    const c = checkStockList([sheet(Array.from({ length: 3000 }, () => ["D", "pk", "A", "", 4, null, 1]))], { trial: true });
    const r = planImport(c, "f", [], []).sheets[0].rows[0];
    expect(r.qty).toBe(3000);
    expect((r.check ?? "").length).toBeLessThan(600);
    expect(r.check).toMatch(/2994 more rows of the same item/);
    expect(c.sheets[0].rows[0].flags.length).toBeLessThan(10);
  });
  it("left out counts only rows of loaded sheets, never a row added to another", () => {
    const c = checkStockList([sheet([["G1", "pk", "", "", 2, null, 3], ["G2", "pk", "", "", 2, null, "Half"], ["G1", "pk", "", "", 2, null, 1]], "A"), sheet([["G3", "pk", "", "", 2, null, "Half"], ["G4", "pk", "", "", 2, null, 4]], "B")], { trial: true });
    const p = planImport(c, "f", [], [], { targets: { B: { kind: "skip" } } });
    expect(p.leftOut).toBe(1);
  });
  it("June reader: a commented-out list, a list in quotes, nested training and quoted keys", () => {
    const names = (h: string) => juneStaff(h).map(p => [p.juneId, p.name]);
    expect(names(`/* personnel=[p({firstName:'Ghost',lastName:'Example'})] */ const help="personnel=[ x"; // personnel=[]\nconst personnel=[ // Ben's team\n p({training:[{title:'BLS',id:'t1'}],id:'P7',firstName:'Al',lastName:'Example',jobRole:'Nurse'}), p({"id":"P8","firstName":\`Bo\`,"lastName":"Sample (firstName:'X')"}) ];`))
      .toEqual([["P7", "Al Example"], ["P8", "Bo Sample (firstName:'X')"]]);
    expect(names(`const personnel=[p({title:'DR',firstName:'Dr. Ben',lastName:'Example'})];`)).toEqual([["", "Dr Ben Example"]]);
  });
  it.each([["Medical Doctor", "Doctor"], ["Flight Doctor", "Doctor"], ["General Practitioner", "Doctor"], ["Registered Nurse, not a doctor", "Nurse"], ["Nursing officer", "Nurse"], ["RN", "Nurse"], ["Doctor's Assistant", "Other"], ["Physician Assistant", "Other"], ["Nurse aide", "Other"], ["Paramedic", "Other"]])("job %s → %s", (job, want) => {
    expect(professionFromJob(job)).toBe(want);
  });
});
