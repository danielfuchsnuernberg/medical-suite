// MD5 Medical Library (F20): the rules, once. The screens, the store (this computer) and the check on arriving changes
// (incoming.ts) all ask these functions, so they can't disagree. No screen code, no file access.
import { can, DAY_MS, type Level } from "../access/levels";
import type { StoredRecord } from "../reachCore/stamps";
import { isCalendarDate, formatCalendarDate, todayIn, type CalendarDate } from "../reachCore/dates";

export const LIBRARY_TYPES = ["libfolder", "libitem", "libedition", "libextra", "libstar"] as const;
export const isLibraryType = (t: string) => (LIBRARY_TYPES as readonly string[]).includes(t);

/** Videos bigger than this are fetched when first opened, not kept on every computer (Q104 = B). */
export const BIG_VIDEO_BYTES = 200 * 1000 * 1000;
export const MAX_FILE_BYTES = 4 * 1000 * 1000 * 1000;
export const MAX_NAME_LEN = 120;
export const CHECK_YEARS = 3;
export const SOURCES = ["Own document", "WHO · free with credit", "National guideline", "Link only", "Other"] as const;

// ── kinds ────────────────────────────────────────────────────────────────────
export type Kind = "PDF" | "Word" | "Excel" | "PowerPoint" | "Pages" | "Numbers" | "Keynote" | "Video" | "Photo" | "Audio" | "Text" | "Link";
interface ExtInfo { kind: Kind; mime: string }
/** The allow-list. Programs, scripts, disk images, installers and web pages are not on it, so they are refused (gate 4). */
export const EXTENSIONS: Record<string, ExtInfo> = {
  pdf: { kind: "PDF", mime: "application/pdf" },
  doc: { kind: "Word", mime: "application/msword" },
  docx: { kind: "Word", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  xls: { kind: "Excel", mime: "application/vnd.ms-excel" },
  xlsx: { kind: "Excel", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  ppt: { kind: "PowerPoint", mime: "application/vnd.ms-powerpoint" },
  pptx: { kind: "PowerPoint", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
  pages: { kind: "Pages", mime: "application/vnd.apple.pages" },
  numbers: { kind: "Numbers", mime: "application/vnd.apple.numbers" },
  key: { kind: "Keynote", mime: "application/vnd.apple.keynote" },
  mp4: { kind: "Video", mime: "video/mp4" }, m4v: { kind: "Video", mime: "video/mp4" }, mov: { kind: "Video", mime: "video/quicktime" }, webm: { kind: "Video", mime: "video/webm" },
  jpg: { kind: "Photo", mime: "image/jpeg" }, jpeg: { kind: "Photo", mime: "image/jpeg" }, png: { kind: "Photo", mime: "image/png" }, gif: { kind: "Photo", mime: "image/gif" }, webp: { kind: "Photo", mime: "image/webp" }, heic: { kind: "Photo", mime: "image/heic" },
  mp3: { kind: "Audio", mime: "audio/mpeg" }, m4a: { kind: "Audio", mime: "audio/mp4" }, wav: { kind: "Audio", mime: "audio/wav" },
  txt: { kind: "Text", mime: "text/plain" }, csv: { kind: "Text", mime: "text/csv" }, rtf: { kind: "Text", mime: "application/rtf" },
};
export const extOf = (name: string) => { const m = /\.([a-z0-9]{1,8})$/i.exec(String(name)); return m ? m[1].toLowerCase() : ""; };
export const kindOfExt = (ext: string): Kind | null => EXTENSIONS[ext]?.kind ?? null;
export const nameWithoutExt = (n: string) => String(n).replace(/\.[a-z0-9]{1,8}$/i, "").trim();
export const OFFICE_OR_APPLE = new Set(["doc", "docx", "xls", "xlsx", "ppt", "pptx", "pages", "numbers", "key"]);
export const needsPhotoTick = (ext: string) => { const k = kindOfExt(ext); return k === "Photo" || k === "Video"; };

/** "S. aureus", "P. falciparum": a germ written with its initial reads like a person and never is (B465). */
const GERM = /\b[abceghklmnprstvwy]\. ?(aureus|epidermidis|pneumoniae|pyogenes|agalactiae|suis|typhi|typhimurium|paratyphi|flexneri|sonnei|dysenteriae|enterica|falciparum|vivax|ovale|malariae|knowlesi|aeruginosa|mirabilis|acnes|coli|histolytica|faecalis|faecium|diff|difficile|tetani|perfringens|botulinum|albicans|auris|neoformans|diphtheriae|tuberculosis|leprae|ulcerans|marinum|avium|influenzae|pylori|ducreyi|meningitidis|gonorrhoeae|pallidum|anthracis|cereus|pertussis|burgdorferi|pseudomallei|mallei|cholerae|vulnificus|baumannii|monocytogenes|lamblia|bancrofti|trachomatis|psittaci|burnetii|prowazekii|brucei|cruzi|donovani|solium|saginata|mansoni|japonicum|haematobium|stercoralis|vermicularis|duodenale|americanus|lumbricoides|trichiura|gondii|parvum|jejuni|enterocolitica|pestis|multocida|canimorsus|fumigatus|scabiei)\b/gi;

/** F20.2 (Q102 = A): a name that looks like it belongs to one patient. The words "patient" or "wound" alone never stop a
 *  protocol or a checklist; a date of birth, a record number, or a person's initial and surname with a clinical word do. */
export function looksLikePatientFile(name: string): boolean {
  // the name as a reader sees it: odd spaces are spaces, invisible letters are nothing (B449)
  let n = nameWithoutExt(String(name).normalize("NFKC").replace(/\p{Cf}/gu, "")).replace(/[_\s]+/g, " ").replace(GERM, " ");
  // all capitals (or all small) with an initial, "J. DOE": read as "J. Doe"
  if ((n === n.toUpperCase() || n === n.toLowerCase()) && /(^| )\p{L}\. ?\p{L}{2,}/u.test(n)) n = n.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());
  if (/\b(dob|d\.o\.b|mrn)(?![a-z])/i.test(n)) return true;
  if (/\b(date of birth|medical record( number)?|patient (file|record|report|notes)|discharge summary)\b/i.test(n)) return true;
  if (/\bUR ?\d{3,}\b/.test(n)) return true;
  const person = /\b[A-Z]\.? ?[A-Z][a-z]{1,}\b/;
  const clinical = /\b(wound|injury|x-?ray|ecg|scan|ultrasound|referral|medevac report|day ?\d+|bite|burn)\b/i;
  return person.test(n) && clinical.test(n) && /\b[A-Z]\.? [A-Z][a-z]+|\b[A-Z]\.[A-Z][a-z]+/.test(n);
}

// ── who may do what (F20.9, Q105, Q114) ──────────────────────────────────────
export type LibraryRole = "none" | "view" | "work" | "manage";
type Who = Partial<StoredRecord> & { level?: unknown; office?: unknown; state?: unknown };
/** Medics by their level; the Management office may open, search and save a copy; the other offices don't see the Library. */
export function libraryRole(p: Who | null | undefined): LibraryRole {
  if (!p || p.state === "Archived") return "none";
  const office = typeof p.office === "string" && p.office ? p.office : "Medics";
  if (office === "Management") return "view";
  if (office !== "Medics") return "none";
  if (can(p.level as Level, "changeSettings")) return "manage";
  return can(p.level as Level, "changeStock") ? "work" : "view";
}
export const maySeeLibrary = (p: Who | null | undefined) => libraryRole(p) !== "none";
export const mayAdd = (p: Who | null | undefined) => { const r = libraryRole(p); return r === "work" || r === "manage"; };
export const mayManageLibrary = (p: Who | null | undefined) => libraryRole(p) === "manage";
/** "Own": the person who added it, or who is named as its owner. */
export const isOwn = (p: Who, r: Partial<StoredRecord> & { ownerId?: unknown }) => r.createdBy === p.id || r.ownerId === p.id;
export const mayChange = (p: Who | null | undefined, r: Partial<StoredRecord> | null | undefined) =>
  !!p && !!r && (mayManageLibrary(p) || (mayAdd(p) && isOwn(p, r)));
/** F20.9: the words next to a greyed button. */
export function whyNotChange(p: Who | null | undefined, r: Partial<StoredRecord> | null | undefined, adderName: string): string {
  if (mayChange(p, r)) return "";
  if (libraryRole(p) === "view") return String(p?.office) === "Management" ? "Management can open, search and save a copy; medics add and change files." : "View level can open, search and save a copy; it can't add or change files.";
  return `${adderName} added this. A manager changes other people's files.`;
}
export const whyNotAdd = (p: Who | null | undefined) => mayAdd(p) ? "" : (String(p?.office) === "Management" ? "Management can open, search and save a copy; medics add files." : "View level can open, search and save a copy; it can't add files.");

// ── folders ──────────────────────────────────────────────────────────────────
export type Rec = StoredRecord & Record<string, any>;
const byName = (a: Rec, b: Rec) => String(a.name).localeCompare(String(b.name), "en", { numeric: true, sensitivity: "base" });
export const activeFolders = (folders: Rec[]) => folders.filter(f => f.state === "Active");
/** Where a folder is shown: in its folder, or at the top when that one was removed meanwhile on another computer. When two
 *  computers moved folders into each other, one of the ring (the same on every computer) shows at the top and the others
 *  inside it. A folder is never out of sight (B452). */
function shownIn(map: Map<string, Rec>, f: Rec): string {
  const parent = String(f.parentId ?? "");
  if (map.get(parent)?.state !== "Active") return "";
  const seen = new Set<string>();
  let first = f.id;
  for (let p = map.get(parent); p && p.state === "Active" && !seen.has(p.id); p = map.get(String(p.parentId ?? ""))) {
    if (p.id === f.id) return first === f.id ? "" : parent;      // round in a ring: its first folder opens it
    if (p.id < first) first = p.id;
    seen.add(p.id);
  }
  return parent;
}
/** Where a file is shown: in its folder, or at the top when that folder was removed meanwhile. */
export const fileHome = (folders: Rec[], item: Rec) => folders.some(f => f.id === item.folderId && f.state === "Active") ? String(item.folderId) : "";
export function childFolders(folders: Rec[], parentId: string): Rec[] {
  const map = new Map(folders.map(f => [f.id, f]));
  return activeFolders(folders).filter(f => shownIn(map, f) === parentId).sort(byName);
}
/** The path from the top down to this folder (cycle-safe: two computers could each move a folder into the other). */
export function folderPath(folders: Rec[], id: string): Rec[] {
  const map = new Map(folders.map(f => [f.id, f]));
  const out: Rec[] = []; const seen = new Set<string>();
  const up = (f: Rec) => { const p = map.get(String(f.parentId ?? "")); return p?.state === "Active" ? p : undefined; };
  for (let f = map.get(id); f && !seen.has(f.id); f = up(f)) { seen.add(f.id); out.unshift(f); }
  return out;
}
/** A folder can never be moved into itself or into one of its own folders. */
export function canMoveFolder(folders: Rec[], id: string, newParent: string): boolean {
  if (newParent === "") return true;
  if (newParent === id) return false;
  const map = new Map(folders.map(f => [f.id, f])), seen = new Set<string>();
  for (let f = map.get(newParent); f && !seen.has(f.id); f = map.get(String(f.parentId ?? ""))) { if (f.id === id) return false; seen.add(f.id); }
  return true;
}
export const folderLabel = (folders: Rec[], id: string) => id ? folderPath(folders, id).map(f => String(f.name)).join(" › ") : "Library";

// ── editions (F20.6) ─────────────────────────────────────────────────────────
export interface Edition { id: string; n: number; itemId: string; basedOn: string; hash: string; size: number; ext: string; mime: string; note: string; at: number; by: string }
export function editionsOf(all: Rec[], itemId: string): Edition[] {
  return all.filter(e => e.itemId === itemId)
    .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1))
    .map((e, i) => ({ id: e.id, n: i + 1, itemId, basedOn: String(e.basedOn ?? ""), hash: String(e.hash), size: Number(e.size) || 0, ext: String(e.ext ?? ""), mime: String(e.mime ?? ""), note: String(e.note ?? ""), at: e.createdAt, by: e.createdBy }));
}
export const currentEdition = (all: Rec[], itemId: string): Edition | null => { const l = editionsOf(all, itemId); return l.length ? l[l.length - 1] : null; };
/** Two new editions made on the same edition (two computers offline): both are kept, the newest is current, Manage is told. */
export function twoAtOnce(all: Rec[], itemId: string): { key: string; editions: Edition[] }[] {
  const byBase = new Map<string, Edition[]>();
  for (const e of editionsOf(all, itemId)) if (e.basedOn) byBase.set(e.basedOn, [...(byBase.get(e.basedOn) ?? []), e]);
  return [...byBase.values()].filter(l => l.length > 1).map(l => ({ key: l.map(e => e.id).sort().join("+"), editions: l }));
}
/** The PDF copy and the words of an edition: the first one made wins (two Macs making one at once is harmless). */
export function extraOf(extras: Rec[], editionId: string): { pdfHash: string; textHash: string } {
  const l = extras.filter(x => x.editionId === editionId).sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
  return { pdfHash: String(l.find(x => x.pdfHash)?.pdfHash ?? ""), textHash: String(l.find(x => x.textHash)?.textHash ?? "") };
}

/** F20.10 (B463): the files of entries deleted for good that nothing else uses. Every computer removes these. An edition
 *  never arrives before its entry (the check refuses it), so an edition without an entry means the entry was deleted. */
export function deletedHashes(items: Rec[], editions: Rec[], extras: Rec[]): string[] {
  const alive = new Set(items.map(i => i.id));
  const kept = new Set(editions.filter(e => alive.has(String(e.itemId))).map(e => e.id));
  const used = new Set<string>(), gone = new Set<string>();
  for (const e of editions) (kept.has(e.id) ? used : gone).add(String(e.hash));
  for (const x of extras) for (const h of [x.pdfHash, x.textHash]) if (h) (kept.has(String(x.editionId)) ? used : gone).add(String(h));
  return [...gone].filter(h => !used.has(h));
}

// ── check by (F20.7) ─────────────────────────────────────────────────────────
export function suggestedCheckBy(today: CalendarDate): CalendarDate {
  if (!isCalendarDate(today)) return "";
  const [y, m, d] = today.split("-").map(Number);
  const day = Math.min(d, new Date(Date.UTC(y + CHECK_YEARS, m, 0)).getUTCDate());   // 29 February → 28 February
  return `${y + CHECK_YEARS}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
export const isCheckDue = (item: Rec, today: CalendarDate) => isCalendarDate(item.checkBy) && isCalendarDate(today) && String(item.checkBy) <= today;
export const dueItems = (items: Rec[], today: CalendarDate) => items.filter(i => i.state === "Active" && isCheckDue(i, today)).sort(byName);

// ── words for sizes and print ────────────────────────────────────────────────
export function sizeWords(bytes: number): string {
  if (!bytes) return "—";
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e5) / 10} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}
export const printFooter = (today: CalendarDate, edition: number, dateStyle: "long" | "short" = "long") =>
  `Uncontrolled when printed · printed ${formatCalendarDate(today, dateStyle)} · Edition ${edition}`;
export const sortKeys = ["name", "kind", "date", "size"] as const;
export type SortKey = (typeof sortKeys)[number];
export interface Row { item: Rec; kind: Kind; edition: Edition | null; at: number; size: number }
export function rowsOf(items: Rec[], editions: Rec[]): Row[] {
  const by = new Map<string, Rec[]>();
  for (const e of editions) by.set(String(e.itemId), [...(by.get(String(e.itemId)) ?? []), e]);
  return items.map(item => {
    const ed = item.kind === "link" ? null : currentEdition(by.get(item.id) ?? [], item.id);
    return { item, kind: item.kind === "link" ? "Link" as const : (kindOfExt(ed?.ext ?? "") ?? "Text"), edition: ed, at: ed?.at ?? item.createdAt, size: ed?.size ?? 0 };
  });
}
export function sortRows(rows: Row[], key: SortKey, dir: 1 | -1): Row[] {
  if (key === "name") return rows.slice().sort((a, b) => byName(a.item, b.item) * dir);   // "Part 9" before "Part 10"
  const v = (r: Row) => key === "kind" ? r.kind.toLowerCase() : key === "date" ? r.at : r.size;
  return rows.slice().sort((a, b) => { const x = v(a), y = v(b); return (x < y ? -1 : x > y ? 1 : byName(a.item, b.item)) * dir; });
}

// ── search (F20.4, Q110) ─────────────────────────────────────────────────────
export interface SearchDoc { row: Row; text: string }
export interface Hit { row: Row; snippet: { before: string; match: string; after: string } | null }
const squash = (s: string) => String(s ?? "").normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
export function searchLibrary(docs: SearchDoc[], rawQuery: string, opts: { today: CalendarDate; timeZone: string; dateStyle: "long" | "short" }): Hit[] {
  const q = squash(rawQuery);
  if (!q) return [];
  const words = q.split(" ");
  const out: Hit[] = [];
  for (const d of docs) {
    const date = todayIn(opts.timeZone, d.row.at);
    const meta = squash(`${d.row.item.name} ${d.row.kind} ${formatCalendarDate(date, "long")} ${formatCalendarDate(date, "short")} ${date} ${d.row.item.url ?? ""}`);
    // only text with separate accent marks needs rewriting (B467); the rest is searched as it is, which is quicker
    const text = (/[\u0300-\u036f]/.test(d.text) ? d.text.normalize("NFC") : d.text).replace(/\s+/g, " ");
    // small letters of the same length as the text, so a place found in one is the same place in the other (B462: İ grows)
    let low = text.toLowerCase();
    if (low.length !== text.length) low = Array.from(text, c => { const l = c.toLowerCase(); return l.length === c.length ? l : c; }).join("");
    if (!words.every(w => meta.includes(w) || low.includes(w))) continue;
    let snippet: Hit["snippet"] = null;
    const word = low.includes(q) ? q : words.find(w => !meta.includes(w) && low.includes(w));
    if (word) {
      const i = low.indexOf(word), from = Math.max(0, i - 40), to = Math.min(text.length, i + word.length + 60);
      snippet = { before: (from > 0 ? "…" : "") + text.slice(from, i), match: text.slice(i, i + word.length), after: text.slice(i + word.length, to) + (to < text.length ? "…" : "") };
    }
    out.push({ row: d.row, snippet });
  }
  return out.sort((a, b) => byName(a.row.item, b.row.item));
}

// ── the check on a change (store and arrivals) ───────────────────────────────
export interface LibraryLook { get(type: string, id: string): Rec | undefined; all(type: string): Rec[] }
export interface LibraryChange { recordType: string; recordId: string; op: string; data: Record<string, unknown>; by: string; at: number }

const HASH = /^[0-9a-f]{64}$/;
const str = (v: unknown, max: number, min = 0) => typeof v === "string" && v.length <= max && v.trim().length >= min;
const FIELDS: Record<string, Set<string>> = {
  libfolder: new Set(["name", "parentId", "country", "demo"]),
  libitem: new Set(["folderId", "name", "kind", "url", "ownerId", "checkBy", "source", "licence", "pinned", "pinOrder", "country", "demo"]),
  libedition: new Set(["itemId", "basedOn", "hash", "size", "ext", "mime", "note", "country", "demo"]),
  libextra: new Set(["editionId", "pdfHash", "textHash", "country", "demo"]),
  libstar: new Set(["personId", "itemId", "country", "demo"]),
};
/** The address as the web browser will open it (look-alike letters in the host show as what they are). Kept and shown so. */
export function linkHref(url: string): string {
  if (cleanName(url) !== url) return url;                    // hidden or reversing letters: left as it is, and refused
  try { return new URL(url).href; } catch { return url; }
}
export function linkProblem(url: unknown): string | null {
  if (typeof url !== "string") return "A link is a web address.";
  if (url.length > 2000) return "This address is too long (over 2,000 letters).";   // an email's "safe link" can pass 500 (B476)
  if (!/^[\x21-\x7e]+$/.test(url)) return "This address has spaces, hidden or look-alike letters in it. Copy it from the web page again.";
  try { const u = new URL(url); return u.protocol === "https:" && !!u.hostname && !u.username && !u.password ? null : "A link starts with https://."; } catch { return "A link starts with https://."; }
}
/** Letters nobody sees, or that turn the reading order round ("10 gm" shown backwards). Joiners (emoji, some scripts) stay. */
const HIDDEN = /(?![\u200c\u200d])[\p{Cf}\u2028\u2029\u034f\u115f\u1160\u17b4\u17b5\u2800\u3164\uffa0]/gu;
export const cleanName = (v: string) => String(v).replace(HIDDEN, "");
/** A name cut to a length without leaving half an emoji at the end. */
export const cutName = (v: string, max: number) => v.slice(0, max).replace(/[\ud800-\udbff]$/, "");
const nameProblem = (v: unknown) => {
  if (!str(v, MAX_NAME_LEN, 1) || /[\u0000-\u001f\u007f-\u009f]/.test(String(v))) return `a name of 1 to ${MAX_NAME_LEN} letters`;
  if (cleanName(String(v)) !== v) return "this name has hidden characters in it: type it again";
  if (!String(v).replace(/[\s\u200c\u200d]/g, "")) return `a name of 1 to ${MAX_NAME_LEN} letters`;
  return looksLikePatientFile(String(v)) ? "Patient files go to Patient Archive" : null;
};
/** A name already used by a folder or file standing in the same folder (only asked on this computer, never of arrivals:
 *  two computers offline may each make "Neonates", and both are kept). */
export const sameNameThere = (look: LibraryLook, folderId: string, name: string, type: "libfolder" | "libitem", exceptId = "") => {
  const n = squash(name);
  return look.all(type).some(r => r.state === "Active" && r.id !== exceptId && String((type === "libfolder" ? r.parentId : r.folderId) ?? "") === folderId && squash(String(r.name)) === n);
};

/** Why `c` may not be made, or null. `by` is the person record as it is now. */
export function libraryProblem(look: LibraryLook, c: LibraryChange, by: Rec): string | null {
  const t = c.recordType, d = c.data ?? {};
  const role = libraryRole(by);
  if (role === "none") return "only the medics and Management use the Medical Library";
  const cur = look.get(t, c.recordId);
  if (c.op === "delta" || c.op === "count") return "a Library record isn't an amount";
  for (const k of Object.keys(d)) if (c.op !== "delete" && !FIELDS[t]?.has(k)) return `“${k.slice(0, 40)}” isn't part of a Library record`;
  if (c.op !== "create" && !cur) return "a Library record that isn't there";
  const folderOk = (id: unknown) => id === "" || (typeof id === "string" && !!look.get("libfolder", id));

  if (t === "libstar") {
    if (c.op === "create") {
      if (d.personId !== c.by) return "a star is a person's own";
      return look.get("libitem", String(d.itemId)) ? null : "a star on a file that isn't there";
    }
    if (c.op === "delete") return "a star is switched off, never deleted";
    if (c.op === "set") return "a star is switched on and off, never rewritten";
    return cur!.personId === c.by ? null : "a star is a person's own";
  }
  if (role === "view") return "View level (and the Management office) can't add or change Library files";
  const manage = role === "manage";

  if (t === "libedition") {
    if (c.op !== "create") return "an edition never changes";
    const item = look.get("libitem", String(d.itemId));
    if (!item || item.kind !== "file") return "an edition of a file that isn't there";
    if (!mayChange(by, item)) return "only the owner or a manager adds a new edition";
    if (!HASH.test(String(d.hash))) return "an edition without its file";
    if (!(Number.isInteger(d.size) && Number(d.size) >= 0 && Number(d.size) <= MAX_FILE_BYTES)) return "an edition without its size";
    if (!kindOfExt(String(d.ext))) return "a kind of file the Library doesn't take";
    if (!str(d.mime, 120) || !str(d.basedOn ?? "", 100) || !str(d.note ?? "", 300)) return "an edition with text too long";
    return null;
  }
  if (t === "libextra") {
    if (c.op !== "create") return "a PDF copy or the words of a file never change";
    if (!look.get("libedition", String(d.editionId))) return "a copy of an edition that isn't there";
    for (const k of ["pdfHash", "textHash"]) if (k in d && d[k] !== "" && !HASH.test(String(d[k]))) return "a copy without its file";
    return d.pdfHash || d.textHash ? null : "a copy without its file";
  }
  if (t === "libfolder") {
    if (c.op === "create" || c.op === "set") {
      if (c.op === "set" && !mayChange(by, cur)) return "only the person who made the folder or a manager changes it";
      if (c.op === "create" || "name" in d) { const w = nameProblem(d.name); if (w) return w; }
      if ("parentId" in d || c.op === "create") {
        const parent = d.parentId ?? "";
        if (!folderOk(parent)) return "a folder inside a folder that isn't there";
        if (c.op === "set" && !canMoveFolder(look.all("libfolder"), c.recordId, String(parent))) return "a folder can't move into itself";
      }
      return null;
    }
    if (c.op === "restore") return manage ? null : "only a manager brings a folder back";
    if (!mayChange(by, cur)) return "only the person who made the folder or a manager removes it";
    if (c.op === "delete") return "a folder is archived, never deleted";
    return childFolders(look.all("libfolder"), c.recordId).length || look.all("libitem").some(i => i.state === "Active" && i.folderId === c.recordId) ? "only an empty folder is archived" : null;
  }
  if (t !== "libitem") return "unknown kind of Library record";
  if (c.op === "restore") return manage ? null : "only a manager brings a file back";
  if (c.op === "archive") return mayChange(by, cur) ? null : "only the owner or a manager archives a file";
  if (c.op === "delete") {
    if (!manage) return "only a manager deletes a file for good";
    const age = c.at - Number(cur!.createdAt);
    return age >= -10 * 60 * 1000 && age <= DAY_MS ? null : "delete for good is only for a file added by mistake in the last 24 hours; archive it instead";
  }
  const creating = c.op === "create";
  if (!creating && !mayChange(by, cur)) return "only the owner or a manager changes a file";
  if (creating || "name" in d) { const w = nameProblem(d.name); if (w) return w; }
  if ((creating || "folderId" in d) && !folderOk(d.folderId ?? "")) return "a file in a folder that isn't there";
  if (creating && d.kind !== "file" && d.kind !== "link") return "a Library item is a file or a link";
  if (!creating && "kind" in d) return "a file stays a file and a link stays a link";
  const kind = creating ? d.kind : cur!.kind;
  if (kind === "link" && (creating || "url" in d)) { const w = linkProblem(d.url); if (w) return w; }
  if (kind === "file" && "url" in d && d.url !== "") return "a file has no web address";
  if ("ownerId" in d && !look.get("person", String(d.ownerId))) return "an owner who isn't in the people list";
  if ("checkBy" in d && d.checkBy !== "" && !isCalendarDate(d.checkBy)) return "a check-by date that isn't a date";
  if (("source" in d && !str(d.source, 120)) || ("licence" in d && !str(d.licence, 200))) return "text too long";
  if (("pinned" in d && !(creating && d.pinned === false)) || "pinOrder" in d) {   // a new file is simply not pinned
    if (!manage) return "only a manager pins files for everyone";
    if ("pinned" in d && typeof d.pinned !== "boolean") return "pinned is on or off";
    if ("pinOrder" in d && !Number.isFinite(d.pinOrder)) return "a pin order is a number";
  }
  return null;
}
