// MD5 Medical Library, hostile round 4 (Stage 8): the round-3 fixes (link addresses, the wider hidden list) against the
// addresses and names real people use, and the words reader on Word and PowerPoint files. Made-up names and addresses
// only (example.org and public sites, never opened). Each test states the CORRECT behaviour.
import { describe, it, expect } from "vitest";
import { linkHref, linkProblem, cleanName, cutName, looksLikePatientFile, twoAtOnce, editionsOf } from "../src";
import { officeWords, xmlWords } from "../src/library/words";

const ok = (url: string) => linkProblem(linkHref(url)) === null;

describe("ATTACK on B473: link addresses people really paste", () => {
  it("HOLDS: everyday addresses are taken, and kept as the browser opens them (14)", () => {
    const real = [
      "https://www.who.int/publications/i/item/9789240081888",
      "https://iris.who.int/bitstream/handle/10665/376611/9789240093065-eng.pdf?sequence=1",
      "https://bücher.example/x",                                   // an international domain: kept as xn--…
      "https://example.org/Guía clínica 2024.pdf",                   // spaces and accents in the path
      "https://example.org/a?q=snake bite&lang=tpi",                  // spaces in the query
      "https://example.org:8443/portal/",                            // a port
      "https://ja.wikipedia.org/wiki/マラリア",
      "https://km.wikipedia.org/wiki/គ្រុនចាញ់",
      "HTTPS://WWW.EXAMPLE.ORG/Protocol",
      "https://example.org/guide#Section 2",
      "https://example.org/a b",                                 // a no-break space from a copied page
      "https://example.org/%E2%80%AE",                                // an escaped reversing letter is only bytes in the path
      "https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdEFGH/edit?usp=sharing",
      "https://[2001:db8::1]/guide",
    ];
    const refused = real.filter(u => !ok(u));
    expect(refused).toEqual([]);
    for (const u of real) expect(linkHref(u)).toBe(new URL(linkHref(u)).href);
  });
  it("HOLDS: hidden, reversing and look-alike tricks are refused or shown as they open (6)", () => {
    expect(ok("https://example.org/‮gro.ohw")).toBe(false);
    expect(ok("https://exa​mple.org/")).toBe(false);
    expect(linkHref("https://whо.int/malaria")).toMatch(/^https:\/\/xn--/);
    expect(ok("https://user:pw@example.org/")).toBe(false);
    expect(ok("http://example.org/")).toBe(false);
    expect(ok("javascript:alert(1)")).toBe(false);
  });
  it("a link longer than 500 letters (an Outlook Safe Links address from an email) is never cut short and kept broken", async () => {
    // the shape Outlook gives every link in an email when Safe Links is on (made-up values, ~620 letters)
    const safe = "https://eur03.safelinks.protection.outlook.com/?url=https%3A%2F%2Fwww.who.int%2Fpublications%2Fi%2Fitem%2F9789240081888&data=05%7C02%7Cnurse%40example.org%7C"
      + "0123456789abcdef".repeat(14) + "%7C0%7C0%7C638690000000000000%7CUnknown%7CTWFpbGZsb3d8eyJFbXB0eU1hcGkiOnRydWUsIlYiOiIwLjAuMDAwMCIsIlAiOiJXaW4zMiIsIkFOIjoiTWFpbCIsIldUIjoyfQ%3D%3D%7C0%7C%7C%7C&sdata=AbCdEfGhIjKlMnOpQrStUvWxYz0123456789AbCdEf%3D&reserved=0";
    expect(safe.length).toBeGreaterThan(500);
    // the “Add a link” box: its web-address field
    const React = (await import("react")).default; (globalThis as any).React = React;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { LinkDialog } = await import("../../../apps/desktop/src/components/library/AddDialog.jsx");
    const html = renderToStaticMarkup(React.createElement(LinkDialog, { store: {}, me: { id: "demo-p1" }, today: "2026-12-09", folderId: "", onClose: () => {}, onAdded: () => {} }));
    const max = Number(/type="url"[^>]*maxLength="(\d+)"|maxLength="(\d+)"[^>]*type="url"/i.exec(html)?.slice(1).find(Boolean) ?? Infinity);
    const inBox = safe.slice(0, max);                       // a box with maxlength keeps only the first letters of a paste
    // correct: the whole address fits, or what was cut is refused with words saying it is too long
    const kept = inBox === safe || linkProblem(linkHref(inBox)) !== null;
    expect({ max, kept }).toEqual({ max, kept: true });
  });
});

describe("ATTACK on B474: the wider hidden list against real names", () => {
  const names = [
    "Mausgras sik: tritmen long ples",                                // Tok Pisin
    "Évacuation sanitaire – protocole d’urgence",                     // French
    "Mordedura de serpiente: guía rápida (niños)",                    // Spanish
    "マラリア治療ガイド 第3版",                                         // Japanese
    "ការព្យាបាលជំងឺគ្រុនចាញ់",                                         // Khmer (coeng signs)
    "ក្រុមគ្រូពេទ្យ",   // Khmer, written out
    "한국어 응급 처치",                                                  // Korean (precomposed)
    "👩‍⚕️ Nurse handbook",                                            // emoji with a joiner and a variation selector
    "🇵🇬 PNG protocols",                                              // a flag
    "1️⃣ First steps",                                                 // a keycap
    "Vaccination 👍🏽 checklist",                                       // a skin tone
    "دليل الإسعافات الأولية",                                          // Arabic
    "राष्ट्रीय दिशानिर्देश",                                           // Hindi (joiners inside)
    "می‌خواهم",                                                        // Persian with a zero-width non-joiner
  ];
  it("HOLDS: names in Tok Pisin, French, Spanish, Japanese, Khmer, Korean, Arabic, Hindi, Persian and emoji are kept exactly (14)", () => {
    expect(names.filter(n => cleanName(n) !== n)).toEqual([]);
    expect(names.filter(n => looksLikePatientFile(n))).toEqual([]);
  });
  it("HOLDS: cutting a long name never leaves half an emoji (3)", () => {
    expect(cutName("a" + "😀".repeat(3), 4).isWellFormed()).toBe(true);
    expect(cutName("👩‍⚕️".repeat(40), 120).isWellFormed()).toBe(true);
    expect(cutName("abc", 120)).toBe("abc");
  });
});

// a stored (not packed) zip with the given parts, the way the earlier rounds built Office files by hand
function zip(parts: Record<string, string>): Uint8Array {
  const enc = new TextEncoder(), chunks: Uint8Array[] = [], central: Uint8Array[] = [];
  let off = 0;
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  for (const [name, text] of Object.entries(parts)) {
    const n = enc.encode(name), d = enc.encode(text), c = crc(d);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    chunks.push(new Uint8Array(h.buffer), n, d);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint32(16, c, true); ch.setUint32(20, d.length, true); ch.setUint32(24, d.length, true); ch.setUint16(28, n.length, true); ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), n);
    off += 30 + n.length + d.length;
  }
  const cs = central.reduce((s, b) => s + b.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, Object.keys(parts).length, true); e.setUint16(10, Object.keys(parts).length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  const all = [...chunks, ...central, new Uint8Array(e.buffer)];
  const out = new Uint8Array(all.reduce((s, b) => s + b.length, 0)); let p = 0; for (const b of all) { out.set(b, p); p += b.length; }
  return out;
}

describe("ATTACK: the words reader on Word and PowerPoint files", () => {
  it("HOLDS: Word text across runs, tabs, line breaks, tables, headers and footnotes is read as words (6)", async () => {
    const doc = `<w:document><w:body><w:p><w:r><w:t>Snake</w:t></w:r><w:r><w:t xml:space="preserve"> bi</w:t></w:r><w:r><w:t>te</w:t></w:r><w:r><w:tab/><w:t>first</w:t><w:br/><w:t>aid</w:t></w:r></w:p>
      <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Adrenaline</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>0.5&#160;mg</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>`;
    const w = await officeWords(zip({ "word/document.xml": doc, "word/header1.xml": "<w:hdr><w:p><w:r><w:t>REACH</w:t></w:r></w:p></w:hdr>", "word/footnotes.xml": "<w:footnotes><w:footnote><w:p><w:r><w:t>Source WHO</w:t></w:r></w:p></w:footnote></w:footnotes>" }), "docx");
    for (const want of ["Snake bite", "first aid", "Adrenaline 0.5 mg", "REACH", "Source WHO"]) expect(w.replace(/\s/g, " ")).toContain(want);   // search reads any space as a space
    expect(w).not.toMatch(/<|>/);
  });
  it("HOLDS: PowerPoint slides and speaker notes are read, slide 2 before slide 10 (3)", async () => {
    const slide = (t: string) => `<p:sld><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>${t}</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`;
    const w = await officeWords(zip({ "ppt/slides/slide10.xml": slide("Ten"), "ppt/slides/slide2.xml": slide("Two"), "ppt/notesSlides/notesSlide2.xml": slide("Say this") }), "pptx");
    expect(w.indexOf("Two")).toBeLessThan(w.indexOf("Ten"));
    expect(w).toContain("Say this");
    expect(xmlWords("<a:p><a:r><a:t>A &amp;lt; B</a:t></a:r></a:p>")).toBe("A &lt; B");
  });
  it("HOLDS: a damaged or hostile Office file gives no words and no error (4)", async () => {
    expect(await officeWords(new Uint8Array([1, 2, 3]), "docx").catch(() => "threw")).toMatch(/^$|threw/);
    expect(await officeWords(zip({ "word/document.xml": "<w:t>" + "<".repeat(100000) }), "docx")).toBe("");
    expect(await officeWords(zip({ "../../word/document.xml": "<w:t>x</w:t>" }), "docx")).toBe("");
    expect(await officeWords(zip({ "word/document.xml": "<w:t>ok</w:t>" }), "exe")).toBe("");
  });
});

describe("ATTACK: two new editions at once (F20.6), seen by Home", () => {
  const ed = (id: string, basedOn: string, at: number) => ({ id, itemId: "i", basedOn, hash: id.repeat(64).slice(0, 64), size: 1, ext: "pdf", createdAt: at, createdBy: "p" });
  it("HOLDS: three made at once on the same edition are one notice; a bring-back on the newest is none (2)", () => {
    const all = [ed("a", "", 1), ed("b", "a", 2), ed("c", "a", 3), ed("d", "a", 4)];
    expect(twoAtOnce(all as any, "i").map(x => x.editions.length)).toEqual([3]);
    const later = [ed("a", "", 1), ed("b", "a", 2), ed("e", "b", 5)];
    expect(twoAtOnce(later as any, "i")).toEqual([]);
    expect(editionsOf(later as any, "i").at(-1)!.id).toBe("e");
  });
});
