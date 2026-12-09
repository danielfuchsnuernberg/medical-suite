// MD5 (F20.4): the words inside Word, Excel and PowerPoint files, for search. Read with the program's own zip reader
// (as the Excel import), with limits so a crafted file can't fill the memory. PDFs are read with pdf.js in the screens.
import { unzipSome } from "../importExport/xlsx";

export const MAX_WORDS = 2_000_000;                 // characters of words kept per file
const MAX_UNPACKED = 200_000_000, MAX_ZIP = 200_000_000;
const WANT: Record<string, (n: string) => boolean> = {
  docx: n => /^word\/(document|header\d*|footer\d*|footnotes)\.xml$/.test(n),
  xlsx: n => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n),
  pptx: n => /^ppt\/(slides\/slide|notesSlides\/notesSlide)\d+\.xml$/.test(n),
};
const entity = (s: string) => s.replace(/&(lt|gt|quot|apos|amp|#x[0-9a-fA-F]+|#\d+);/g, (_, e: string) => {
  if (e === "lt") return "<"; if (e === "gt") return ">"; if (e === "quot") return "\""; if (e === "apos") return "'"; if (e === "amp") return "&";
  const cp = e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : " ";
});
/** Text of an XML part: paragraph, cell and row ends become spaces; every other tag is dropped (one linear pass). */
export function xmlWords(xml: string): string {
  let out = "", i = 0;
  while (i < xml.length && out.length < MAX_WORDS) {
    const s = xml.indexOf("<", i);
    if (s < 0) { out += xml.slice(i); break; }
    out += xml.slice(i, s);
    const e = xml.indexOf(">", s);
    if (e < 0) break;
    const tag = xml.slice(s + 1, e);
    if (/^\/(w:p|a:p|si|row|c)\b/.test(tag) || /^(w:tab|w:br)\b/.test(tag)) out += " ";
    i = e + 1;
  }
  return entity(out).replace(/\s+/g, " ").trim();
}
export async function officeWords(bytes: Uint8Array, ext: string): Promise<string> {
  const want = WANT[ext];
  if (!want) return "";
  const parts = await unzipSome(bytes, want, MAX_UNPACKED, MAX_ZIP);
  const dec = new TextDecoder("utf-8");
  let out = "";
  const num = (n: string) => Number(/(\d+)\.xml$/.exec(n)?.[1] ?? 0);
  for (const name of [...parts.keys()].sort((a, b) => (a < "xl/w" ? 0 : 1) - (b < "xl/w" ? 0 : 1) || num(a) - num(b))) {
    let xml = dec.decode(parts.get(name)!);
    // Excel: a cell that points into the shared strings holds only a number, which isn't a word
    if (ext === "xlsx" && name.startsWith("xl/worksheets/")) xml = xml.replace(/(<c\b[^<>]*\bt="s"[^<>]*(?<!\/)>(?:<f\b[^<>]*\/>|<f\b[^<>]*>[^<]*<\/f>)?)<v>[^<]*<\/v>/g, "$1 ").replace(/<f\b[^<>]*(?<!\/)>[^<]*<\/f>/g, " ");   // one pass each (B453, B454)
    out += " " + xmlWords(xml);
    if (out.length >= MAX_WORDS) break;
  }
  return out.trim().slice(0, MAX_WORDS);
}
