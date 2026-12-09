// MD5 Medical Library (F20): the pure rules.
import { describe, it, expect } from "vitest";
import {
  looksLikePatientFile, libraryRole, mayChange, whyNotChange, kindOfExt, needsPhotoTick, suggestedCheckBy, isCheckDue, editionsOf,
  currentEdition, twoAtOnce, canMoveFolder, folderPath, rowsOf, sortRows, searchLibrary, sizeWords, printFooter, linkProblem, officeWords, MENU,
} from "../src";

const rec = (o: any) => ({ state: "Active", createdAt: 1, createdBy: "u1", changedAt: 1, changedBy: "u1", ...o });

describe("F20.2 a file that looks like a patient's", () => {
  it("is stopped", () => {
    for (const n of ["J. Doe wound day 3.jpg", "J.Doe x-ray.png", "Discharge summary Kila.pdf", "Report DOB 1.2.1980.docx", "MRN 4471 notes.pdf", "patient report Wewak.pdf", "A Smith ECG.pdf".replace("A ", "A. ")])
      expect(looksLikePatientFile(n), n).toBe(true);
  });
  it("protocols and checklists are not", () => {
    for (const n of ["Before take-off patient checklist.pdf", "Wound care protocol.pdf", "Snake bite management.pdf", "Patient transfer SOP.docx", "WHO Burn care.pdf", "ECG basics.pptx", "Day 3 training.pdf", "MedEvac report form.docx"])
      expect(looksLikePatientFile(n), n).toBe(false);
  });
});

describe("F20.9 who may do what", () => {
  const p = (level: string, office?: string) => rec({ id: "x", level, office });
  it("medics by level, Management looks only, other offices don't see it", () => {
    expect(libraryRole(p("View", "Medics"))).toBe("view");
    expect(libraryRole(p("Work", "Medics"))).toBe("work");
    expect(libraryRole(p("Work"))).toBe("work");
    expect(libraryRole(p("Manage", "Medics"))).toBe("manage");
    expect(libraryRole(p("Manage", "Management"))).toBe("view");
    for (const o of ["Dispatch", "Pilots", "Engineering", "Ground Crew"]) expect(libraryRole(p("Manage", o)), o).toBe("none");
    expect(libraryRole(rec({ id: "x", level: "Manage", state: "Archived" }))).toBe("none");
  });
  it("Work changes own, Manage anyone's, and the greyed button says why", () => {
    const work = rec({ id: "me", level: "Work" }), mine = rec({ id: "f", createdBy: "me" }), theirs = rec({ id: "g", createdBy: "other" });
    expect(mayChange(work, mine)).toBe(true);
    expect(mayChange(work, theirs)).toBe(false);
    expect(mayChange(work, rec({ id: "h", createdBy: "other", ownerId: "me" }))).toBe(true);
    expect(mayChange(rec({ id: "b", level: "Manage" }), theirs)).toBe(true);
    expect(whyNotChange(work, theirs, "Dr Ben Sample")).toBe("Dr Ben Sample added this. A manager changes other people's files.");
    expect(whyNotChange(rec({ id: "c", level: "Manage", office: "Management" }), theirs, "x")).toMatch(/open, search and save a copy/);
  });
});

describe("kinds, folders, check-by, editions", () => {
  it("only listed kinds; programs are refused", () => {
    expect(kindOfExt("pdf")).toBe("PDF");
    expect(kindOfExt("key")).toBe("Keynote");
    for (const e of ["exe", "app", "dmg", "pkg", "sh", "js", "html", "bat", "msi", "jar", "zip", "svg"]) expect(kindOfExt(e), e).toBe(null);
    expect(needsPhotoTick("jpg") && needsPhotoTick("mp4")).toBe(true);
    expect(needsPhotoTick("pdf")).toBe(false);
  });
  it("links are https only", () => {
    expect(linkProblem("https://medicalguidelines.msf.org/en")).toBe(null);
    for (const u of ["http://a.com", "javascript:alert(1)", "file:///etc/passwd", "https://user:pw@a.com", "not a link", ""]) expect(linkProblem(u), u).toBeTruthy();
  });
  it("F20.7 check-by is suggested 3 years out and due on the day", () => {
    expect(suggestedCheckBy("2026-12-09")).toBe("2029-12-09");
    expect(suggestedCheckBy("2028-02-29")).toBe("2031-02-28");
    expect(isCheckDue(rec({ checkBy: "2026-12-09" }), "2026-12-09")).toBe(true);
    expect(isCheckDue(rec({ checkBy: "2026-12-10" }), "2026-12-09")).toBe(false);
    expect(isCheckDue(rec({ checkBy: "" }), "2026-12-09")).toBe(false);
  });
  it("F20.6 newest is current; two made on the same one are noticed, both kept", () => {
    const e = (id: string, at: number, basedOn: string) => rec({ id, itemId: "i", createdAt: at, basedOn, hash: id, size: 1, ext: "pdf" });
    const all = [e("c", 30, "a"), e("a", 10, ""), e("b", 20, "a")];
    expect(editionsOf(all, "i").map(x => [x.id, x.n])).toEqual([["a", 1], ["b", 2], ["c", 3]]);
    expect(currentEdition(all, "i")!.id).toBe("c");
    expect(twoAtOnce(all, "i")).toHaveLength(1);
    expect(twoAtOnce([all[1], all[2]], "i")).toHaveLength(0);
  });
  it("F20.1 folders: the path, and no folder inside itself", () => {
    const f = [rec({ id: "a", name: "A", parentId: "" }), rec({ id: "b", name: "B", parentId: "a" }), rec({ id: "c", name: "C", parentId: "b" })];
    expect(folderPath(f, "c").map(x => x.name)).toEqual(["A", "B", "C"]);
    expect(canMoveFolder(f, "a", "c")).toBe(false);
    expect(canMoveFolder(f, "a", "a")).toBe(false);
    expect(canMoveFolder(f, "c", "")).toBe(true);
    const loop = [rec({ id: "a", name: "A", parentId: "b" }), rec({ id: "b", name: "B", parentId: "a" })];
    expect(folderPath(loop, "a").length).toBe(2);   // two computers moved them into each other: no endless loop
  });
  it("F20.1 sorting by name, kind, date or size, reversed by a second click", () => {
    const items = [rec({ id: "1", name: "b 10", kind: "file" }), rec({ id: "2", name: "b 9", kind: "file" }), rec({ id: "3", name: "a", kind: "link", createdAt: 99 })];
    const eds = [rec({ id: "e1", itemId: "1", ext: "pdf", size: 5, createdAt: 2 }), rec({ id: "e2", itemId: "2", ext: "mp4", size: 9, createdAt: 3 })];
    const rows = rowsOf(items, eds);
    const ids = (k: any, d: 1 | -1) => sortRows(rows, k, d).map(r => r.item.id).join("");
    expect(ids("name", 1)).toBe("321");
    expect(ids("name", -1)).toBe("123");
    expect(ids("size", 1)).toBe("312");
    expect(ids("date", -1)).toBe("321");
    expect(ids("kind", 1)).toBe("312");
  });
});

describe("F20.4 search", () => {
  const row = rowsOf([rec({ id: "1", name: "Snake bite protocol", kind: "file" })], [rec({ id: "e", itemId: "1", ext: "pdf", size: 1, createdAt: Date.UTC(2026, 11, 9) })])[0];
  const opts = { today: "2026-12-09", timeZone: "Pacific/Port_Moresby", dateStyle: "long" as const };
  const docs = [{ row, text: "Apply a pressure immobilisation bandage. Give antivenom early." }];
  it("finds names, kind, date and words inside, with the line", () => {
    for (const q of ["snake", "PDF", "2026", "Dec", "antivenom"]) expect(searchLibrary(docs, q, opts), q).toHaveLength(1);
    expect(searchLibrary(docs, "antivenom", opts)[0].snippet!.match).toBe("antivenom");
    expect(searchLibrary(docs, "snake", opts)[0].snippet).toBe(null);
    expect(searchLibrary(docs, "snake tourniquet", opts)).toHaveLength(0);
    expect(searchLibrary(docs, "  ", opts)).toHaveLength(0);
  });
});

describe("words inside Office files", () => {
  it("reads a Word file's text (and nothing else from the zip)", async () => {
    // a stored (uncompressed) zip with one part, made by hand
    const enc = new TextEncoder();
    const name = enc.encode("word/document.xml"), body = enc.encode("<w:document><w:p><w:r><w:t>Ketamine &amp; fluids</w:t></w:r></w:p></w:document>");
    const u16 = (n: number) => [n & 255, (n >> 8) & 255], u32 = (n: number) => [...u16(n & 65535), ...u16(n >>> 16)];
    let crc = ~0; for (const b of body) { crc ^= b; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); } crc = ~crc >>> 0;
    const local = [...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u32(0), ...u32(crc), ...u32(body.length), ...u32(body.length), ...u16(name.length), ...u16(0), ...name, ...body];
    const central = [...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u32(0), ...u32(crc), ...u32(body.length), ...u32(body.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(0), ...name];
    const end = [...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(1), ...u16(1), ...u32(central.length), ...u32(local.length), ...u16(0)];
    const zip = new Uint8Array([...local, ...central, ...end]);
    expect(await officeWords(zip, "docx")).toBe("Ketamine & fluids");
    expect(await officeWords(zip, "pdf")).toBe("");
  });
});

describe("words on screen and the menu", () => {
  it("F20.5 sizes and the print footer", () => {
    expect(sizeWords(0)).toBe("—");
    expect(sizeWords(41_000)).toBe("41 KB");
    expect(sizeWords(6_400_000)).toBe("6.4 MB");
    expect(sizeWords(1_200_000_000)).toBe("1.2 GB");
    expect(printFooter("2026-12-09", 3)).toBe("Uncontrolled when printed · printed 9 Dec 2026 · Edition 3");
  });
  it("F20.1 “Library” sits under Patient Archive and Roster", () => {
    const flat = MENU.flatMap(g => g.entries.map(e => e.id));
    expect(flat.indexOf("library")).toBeGreaterThan(flat.indexOf("patients"));
    expect(flat.indexOf("library")).toBeGreaterThan(flat.indexOf("roster"));
  });
});

describe("F20.2 / gate 4: what is inside must match the name; programs are refused (library.cjs)", async () => {
  const { createRequire } = await import("node:module");
  const { sniffProblem, safeName } = createRequire(import.meta.url)("../../../apps/desktop/electron/library.cjs");
  const head = (s: string) => Buffer.from(s, "latin1");
  it("accepts real ones", () => {
    for (const [ext, h] of [["pdf", "%PDF-1.7"], ["docx", "PK\x03\x04xx"], ["key", "PK\x03\x04xx"], ["doc", "\xd0\xcf\x11\xe0"], ["mp4", "\x00\x00\x00\x18ftypmp42"], ["jpg", "\xff\xd8\xff\xe0"], ["png", "\x89PNG"], ["txt", "hello"]])
      expect(sniffProblem(ext, head(h)), ext).toBe(null);
  });
  it("refuses programs, wrong insides and unlisted endings", () => {
    expect(sniffProblem("pdf", head("MZ\x90\x00"))).toMatch(/program/);
    expect(sniffProblem("txt", head("#!/bin/sh"))).toMatch(/program/);
    expect(sniffProblem("pdf", head("PK\x03\x04"))).toMatch(/isn't really/);
    expect(sniffProblem("jpg", head("<html>"))).toMatch(/isn't really/);
    for (const e of ["exe", "dmg", "pkg", "app", "sh", "html", "zip", "svg"]) expect(sniffProblem(e, head("xxxx")), e).toMatch(/doesn't take/);
    expect(safeName("../../etc/passwd")).not.toMatch(/\/|^\./);
  });
});
