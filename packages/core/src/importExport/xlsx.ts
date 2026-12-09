// A small reader for .xlsx files (F13.6), with no library: an .xlsx file is a zip of XML files.
// It reads cell values only (text, numbers, true/false), the way the medics' stock lists are written. No formulas are run.
// Works in the program (Chromium) and in the tests (Node), which both have DecompressionStream.

/** `dates`: B99, which number cells Excel shows as a date (from the cell's format); missing = not known.
 *  B138: date numbers are always counted from 30 Dec 1899 here, also in a file saved with the 1904 date system. */
export interface Sheet { name: string; rows: (string | number | boolean | null)[][]; dates?: boolean[][] }

// B99: Excel's built-in date formats, and a custom format with day/month/year letters outside quotes and [colour] parts.
// B138: a time alone (18–21, 45–47, “mm:ss”, “h:mm AM/PM”, “[h]:mm”) is not a date: there “m” is minutes.
const BUILTIN_DATE = new Set([14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
const isDateCode = (code: string) => {
  if (/\[[hms]+\]/i.test(code.replace(/"[^"]*"/g, "")) && !/[dy]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ""))) return false;   // “[h]:mm” elapsed time
  const c = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "").replace(/General/gi, "").replace(/AM\/PM|A\/P/gi, "");
  if (/[dy]/i.test(c)) return true;
  return /m/i.test(c) && !/[hs]/i.test(c);                                         // “mmm yyyy” month, but “mm:ss” minutes
};

// B159 (hostile round 3): hard limits, so a small crafted file can never run the program out of memory or freeze it,
// and every scan is linear (indexOf from where the last one stopped; an unclosed element is a damaged file at once).
export const XLSX_LIMITS = {
  fileBytes: 50_000_000,       // the .xlsx file itself
  unzippedBytes: 50_000_000,   // everything unpacked from it, together
  zipEntries: 10_000,
  sheets: 100,
  rows: 100_000,               // the highest row number with something in it
  rowElements: 1_048_576,      // Excel's own maximum
  columns: 200,                // the highest column with something in it (column GR)
  cells: 1_000_000,            // filled cells, all sheets together
  sharedStrings: 200_000,
  tagLength: 16_384,
};
/** A reading problem with a plain message for the person importing. */
export class XlsxError extends Error { constructor(m: string) { super(m); this.name = "XlsxError"; } }
const DAMAGED = "This Excel file can't be read: it is damaged or has something in it that isn't allowed. Open it in Excel, save it again as .xlsx, and try once more.";
const damaged = () => new XlsxError(DAMAGED);
const n0 = (n: number) => n.toLocaleString("en");

const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const text = new TextDecoder("utf-8");

/** Unpacks one file, stopping as soon as it would go over what is left of the budget. */
async function inflate(data: Uint8Array, budget: { left: number }): Promise<Uint8Array> {
  let reader: ReadableStreamDefaultReader<Uint8Array>;
  try { reader = new Blob([new Uint8Array(data)]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(); }
  catch { throw damaged(); }
  const parts: Uint8Array[] = []; let size = 0;
  for (;;) {
    let r: ReadableStreamReadResult<Uint8Array>;
    try { r = await reader.read(); } catch { throw damaged(); }
    if (r.done) break;
    size += r.value.length;
    if (size > budget.left) { try { await reader.cancel(); } catch { /* already broken */ } throw new XlsxError(`This Excel file is too big to read here: unpacked it is more than ${n0(XLSX_LIMITS.unzippedBytes / 1_000_000)} MB. Split it into smaller files.`); }
    parts.push(r.value);
  }
  budget.left -= size;
  const out = new Uint8Array(size); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

interface Entry { method: number; raw: Uint8Array }
/** The zip's table of contents (nothing unpacked yet). */
function entries(b: Uint8Array, maxFile: number = XLSX_LIMITS.fileBytes): Map<string, Entry> {
  if (b.length > maxFile) throw new XlsxError(`This Excel file is too big to read here (more than ${n0(maxFile / 1_000_000)} MB). Split it into smaller files.`);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(b, i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new XlsxError("This isn't an Excel file (.xlsx), or it is damaged.");
  const count = u16(b, eocd + 10);
  if (count > XLSX_LIMITS.zipEntries) throw damaged();
  let p = u32(b, eocd + 16);
  const files = new Map<string, Entry>();
  for (let n = 0; n < count; n++) {
    if (p + 46 > b.length || u32(b, p) !== 0x02014b50) throw new XlsxError("This Excel file is damaged.");
    const method = u16(b, p + 10), size = u32(b, p + 20), nameLen = u16(b, p + 28), extraLen = u16(b, p + 30), commentLen = u16(b, p + 32), local = u32(b, p + 42);
    const name = text.decode(b.subarray(p + 46, p + 46 + nameLen));
    if (local + 30 > b.length) throw damaged();
    const start = local + 30 + u16(b, local + 26) + u16(b, local + 28);
    if (method === 0 || method === 8) files.set(name, { method, raw: b.subarray(start, start + size) });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

/** MD5 (F20.4): only the files whose name `want` says yes to, within a budget of unpacked bytes, for reading the words of a
 *  Word or PowerPoint file (its pictures and videos are never unpacked). Same zip checks as the Excel reader. */
export async function unzipSome(b: Uint8Array, want: (name: string) => boolean, maxUnpacked: number, maxFile: number): Promise<Map<string, Uint8Array>> {
  const budget = { left: maxUnpacked };
  const out = new Map<string, Uint8Array>();
  for (const [name, e] of entries(b, maxFile)) if (want(name)) out.set(name, await unpack(e, budget));
  return out;
}

/** The files inside a zip, by name (all unpacked, within the same limits). */
export async function unzip(b: Uint8Array): Promise<Map<string, Uint8Array>> {
  const budget = { left: XLSX_LIMITS.unzippedBytes };
  const out = new Map<string, Uint8Array>();
  for (const [name, e] of entries(b)) out.set(name, await unpack(e, budget));
  return out;
}
async function unpack(e: Entry, budget: { left: number }): Promise<Uint8Array> {
  if (e.method === 8) return inflate(e.raw, budget);
  if (e.raw.length > budget.left) throw new XlsxError(`This Excel file is too big to read here: unpacked it is more than ${n0(XLSX_LIMITS.unzippedBytes / 1_000_000)} MB. Split it into smaller files.`);
  budget.left -= e.raw.length; return e.raw;
}

// B159: a character reference outside Unicode (“&#x110000;”), a surrogate or 0 makes the file unreadable, with the plain message
const unescape = (s: string) => s.indexOf("&") < 0 ? s : s.replace(/&(lt|gt|quot|apos|amp|#x[0-9a-fA-F]+|#\d+);/g, (_, e: string) => {
  if (e === "lt") return "<"; if (e === "gt") return ">"; if (e === "quot") return "\""; if (e === "apos") return "'"; if (e === "amp") return "&";
  const cp = e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) throw damaged();
  return String.fromCodePoint(cp);
});
const attr = (tag: string, name: string) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? unescape(m[1]) : null; };

interface Tag { tag: string; self: boolean; start: number; end: number }
/** Every start tag <name …> or <name …/> in `xml`, left to right, in one pass. A tag that never ends is a damaged file. */
function* tags(xml: string, name: string): Generator<Tag> {
  const open = "<" + name;
  let i = 0;
  for (;;) {
    const s = xml.indexOf(open, i); if (s < 0) return;
    const ch = xml.charCodeAt(s + open.length);
    if (!(ch === 62 || ch === 47 || ch === 32 || ch === 9 || ch === 10 || ch === 13)) { i = s + open.length; continue; }   // “<rowBreaks”, “<sheets”: another element
    const e = xml.indexOf(">", s);
    if (e < 0 || e - s > XLSX_LIMITS.tagLength) throw damaged();
    yield { tag: xml.slice(s, e + 1), self: xml.charCodeAt(e - 1) === 47, start: s, end: e + 1 };
    i = e + 1;
  }
}
/** Each element <name …>body</name> (or <name/>, body ""), with its start tag. Bodies are cut out, so inner scans stay inside. */
function* elements(xml: string, name: string): Generator<{ tag: string; body: string }> {
  const close = "</" + name + ">";
  let skipTo = 0;
  for (const t of tags(xml, name)) {
    if (t.start < skipTo) continue;                                                  // inside the element before (never nested here)
    if (t.self) { yield { tag: t.tag, body: "" }; continue; }
    const c = xml.indexOf(close, t.end); if (c < 0) throw damaged();                  // B159: an element that never closes
    yield { tag: t.tag, body: xml.slice(t.end, c) };
    skipTo = c + close.length;
  }
}
/** All text in <t> pieces of one element (rich text has several). */
function tText(xml: string): string { let s = ""; for (const t of elements(xml, "t")) s += unescape(t.body); return s; }

/** Column letters to a number: A → 0, Z → 25, AA → 26. */
export function colIndex(ref: string): number { let n = 0; for (const ch of ref.replace(/\d+/g, "")) { n = n * 26 + (ch.charCodeAt(0) - 64); if (n > 1e7) return n; } return n - 1; }

function dateStyles(xml: string | null): boolean[] {
  if (!xml) return [];
  const custom = new Map<number, string>();
  for (const t of tags(xml, "numFmt")) custom.set(Number(attr(t.tag, "numFmtId")), unescape(attr(t.tag, "formatCode") ?? ""));
  let xfs = "";
  for (const e of elements(xml, "cellXfs")) { xfs = e.body; break; }
  const out: boolean[] = [];
  for (const t of tags(xfs, "xf")) { const id = Number(attr(t.tag, "numFmtId") ?? 0); out.push(BUILTIN_DATE.has(id) || (custom.has(id) && isDateCode(custom.get(id)!))); }
  return out;
}

export async function readXlsx(bytes: Uint8Array): Promise<Sheet[]> {
  try { return await read(bytes); }
  catch (e) { if (e instanceof XlsxError) throw e; throw damaged(); }                // B159: never a technical message
}

async function read(bytes: Uint8Array): Promise<Sheet[]> {
  const L = XLSX_LIMITS;
  const files = entries(bytes);
  const budget = { left: L.unzippedBytes };
  const get = async (n: string) => { const f = files.get(n); return f ? text.decode(await unpack(f, budget)) : null; };   // only the parts needed are unpacked
  const wb = await get("xl/workbook.xml"); if (!wb) throw new XlsxError("This isn't an Excel file (.xlsx).");
  const rels = (await get("xl/_rels/workbook.xml.rels")) ?? "";
  const target = new Map<string | null, string | null>();
  for (const t of tags(rels, "Relationship")) target.set(attr(t.tag, "Id"), attr(t.tag, "Target"));
  const shared: string[] = [];
  for (const si of elements((await get("xl/sharedStrings.xml")) ?? "", "si")) {
    if (shared.length >= L.sharedStrings) throw new XlsxError(`This Excel file has more than ${n0(L.sharedStrings)} different texts. A stock list can't be that big: split it into smaller files.`);
    shared.push(tText(si.body));
  }
  const styles = await get("xl/styles.xml");
  let date1904 = false;                                                              // B138: Mac files of old: day 0 is 1 Jan 1904
  for (const t of tags(wb, "workbookPr")) { date1904 = /^(1|true)$/.test(attr(t.tag, "date1904") ?? ""); break; }
  const dateXf = dateStyles(styles);
  const sheets: Sheet[] = [];
  let cells = 0;
  for (const m of tags(wb, "sheet")) {
    if (sheets.length >= L.sheets) throw new XlsxError(`This Excel file has more than ${L.sheets} sheets. Split it into smaller files.`);
    const name = attr(m.tag, "name") ?? "Sheet";
    const t = target.get(attr(m.tag, "r:id")) ?? "";
    const path = t.startsWith("/") ? t.slice(1) : "xl/" + t.replace(/^\.\//, "");
    const xml = await get(path); if (!xml) continue;
    const rows: Sheet["rows"] = []; const dates: boolean[][] = [];
    let rowCount = 0;
    for (const r of elements(xml, "row")) {                                          // B42: the short empty row too
      if (++rowCount > L.rowElements) throw new XlsxError(`The sheet “${name}” has more than ${n0(L.rowElements)} rows. A stock list can have at most ${n0(L.rows)}.`);
      const rAttr = attr(r.tag, "r");                                                // B138: the row's own r, never a cell's
      const ri = rAttr !== null && /^\d+$/.test(rAttr) ? Number(rAttr) - 1 : rows.length;
      const row: Sheet["rows"][number] = []; const drow: boolean[] = [];
      let filled = false;
      for (const c of elements(r.body, "c")) {
        const tag = c.tag, body = c.body;
        const ref = attr(tag, "r"), type = attr(tag, "t");
        let v: string | undefined;
        { const a = body.indexOf("<v>"); if (a >= 0) { const b = body.indexOf("</v>", a + 3); if (b < 0) throw damaged(); v = body.slice(a + 3, b); } }
        let val: string | number | boolean | null = null;
        if (type === "s") val = v !== undefined ? (/^\s*\d+\s*$/.test(v) ? shared[Number(v)] ?? "" : "") : null;
        else if (type === "inlineStr") val = tText(body);
        else if (type === "str") val = v !== undefined ? unescape(v) : null;
        else if (type === "b") val = v === "1";
        else if (type === "e") val = null;
        else if (type === "d") val = v !== undefined ? isoSerial(v) : null;             // B138: a date written as ISO text
        else if (v !== undefined) { const n = Number(v); val = Number.isFinite(n) ? n : null; }
        const col = ref && /^[A-Z]+\d*$/.test(ref) ? colIndex(ref) : row.length;
        if (val === null || val === "") { if (col < L.columns && col >= row.length) row[col] = val; continue; }   // an empty cell far out is ignored
        if (col >= L.columns) throw new XlsxError(`The sheet “${name}” has something in a cell beyond column ${L.columns} (row ${ri + 1}). A stock list needs fewer columns: delete the far-out cells.`);
        if (ri >= L.rows) throw new XlsxError(`The sheet “${name}” has something in row ${n0(ri + 1)}. A stock list can have at most ${n0(L.rows)} rows: delete the far-down rows.`);
        if (++cells > L.cells) throw new XlsxError(`This Excel file has more than ${n0(L.cells)} filled cells. A stock list can't be that big: split it into smaller files.`);
        filled = true;
        row[col] = val;
        if (typeof val === "number") {
          drow[col] = type === "d" || dateXf[Number(attr(tag, "s") ?? 0)] === true;
          if (date1904 && type !== "d" && drow[col]) row[col] = val + 1462;
        }
      }
      if (ri >= L.rows) { if (filled) throw damaged(); continue; }                    // an empty row far down is ignored
      rows[ri] = Array.from(row, x => x ?? null); dates[ri] = Array.from(drow, x => x === true);
    }
    sheets.push({ name, rows: Array.from(rows, r => r ?? []), ...(styles ? { dates: Array.from(dates, r => r ?? []) } : {}) });
  }
  return sheets;
}


/** A “d” cell's ISO text (“2027-03-01T00:00:00”) as an Excel date number, or null. */
function isoSerial(v: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(unescape(v).trim()); if (!m) return null;
  return (Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - Date.UTC(1899, 11, 30)) / 86400000;
}

/** An Excel date number (days since 30 Dec 1899) as a plain calendar date, never through a clock (B13).
 *  B138: a time of day is cut off, never rounded into the next day. */
export function excelDate(n: number): string {
  const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n + 1e-9) * 86400000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}
