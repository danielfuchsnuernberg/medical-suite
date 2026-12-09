// MD5 Medical Library (F20) behind the store door. Records only: the files themselves live on the shelf (the desktop's
// library.cjs). Every change is checked with the same rules the other computers use (core libraryProblem), against the
// person as stored now, one change at a time; the DEMO side is checked the same way.
import {
  libraryProblem, libraryRole, maySeeLibrary, sameNameThere, editionsOf, extraOf, suggestedCheckBy, todayIn, newRecordId, MAX_NAME_LEN, cleanName, cutName, linkHref,
  type LibraryLook, type StoredRecord, type CalendarDate, type ChangeOp, type Edition,
} from "@md/core";
import { Door } from "./door";
import { Refused, keeping } from "./accounts";

// pasted names: tabs and line breaks become a space (B472), invisible letters go
const tidy = (name: string) => cleanName(name.replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ")).normalize("NFC").trim();
export interface FileFacts { hash: string; size: number; ext: string; mime: string }
export interface NewFile extends FileFacts { folderId: string; name: string; checkBy?: string; source?: string; licence?: string; pdfHash?: string; textHash?: string }
export interface NewLink { folderId: string; name: string; url: string; checkBy?: string; source?: string; licence?: string }
type Rec = StoredRecord & Record<string, any>;
type Part = { recordType: string; recordId?: string; op: ChangeOp; data?: Record<string, unknown> };

export class LibraryStore {
  private get kept() { return keeping(this.door); }
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private door: Door) {}
  private one<T>(fn: () => Promise<T>): Promise<T> { const done = this.door.hold(); const p = this.queue.then(fn, fn).finally(done); this.queue = p.catch(() => undefined); return p; }

  today(): CalendarDate {
    const tz = String(this.door.get("settings", "base")?.timeZone ?? "") || Intl.DateTimeFormat().resolvedOptions().timeZone;
    return todayIn(tz, this.door.now());
  }
  folders(): Rec[] { return this.door.records("libfolder") as Rec[]; }
  items(): Rec[] { return this.door.records("libitem") as Rec[]; }
  allEditions(): Rec[] { return this.door.records("libedition") as Rec[]; }
  extras(): Rec[] { return this.door.records("libextra") as Rec[]; }
  editions(itemId: string): Edition[] { return editionsOf(this.allEditions(), itemId); }
  extra(editionId: string) { return extraOf(this.extras(), editionId); }
  /** The items this person has starred (F20.8), newest star last. */
  stars(personId: string): string[] {
    return [...new Set(this.door.records("libstar").filter(s => s.state === "Active" && s.personId === personId).sort((a, b) => a.createdAt - b.createdAt).map(s => String(s.itemId)))];
  }
  private look(over: Map<string, Rec> = new Map()): LibraryLook {
    return {
      get: (t, id) => over.get(t + "/" + id) ?? (this.door.get(t, id) as Rec | undefined),
      all: t => { const m = new Map((this.door.records(t) as Rec[]).map(r => [r.id, r])); for (const [k, r] of over) if (k.startsWith(t + "/")) m.set(r.id, r); return [...m.values()]; },
    };
  }
  private person(actor: StoredRecord): Rec {
    const p = this.door.get("person", actor.id) as Rec | undefined;
    if (!p || p.state !== "Active" || !maySeeLibrary(p)) throw new Refused("The Medical Library is for the medics and Management.");
    return p;
  }
  /** Checks every part against what the parts before it would make, then saves all of them or none. */
  private async save(me: Rec, parts: Part[]): Promise<void> {
    const over = new Map<string, Rec>();
    const at = this.door.now();
    for (const p of parts) {
      const id = p.recordId ?? (p.recordId = newRecordId());
      const why = libraryProblem(this.look(over), { recordType: p.recordType, recordId: id, op: p.op, data: p.data ?? {}, by: me.id, at }, me);
      if (why) throw new Refused(why.charAt(0).toUpperCase() + why.slice(1) + (why.endsWith(".") ? "" : "."));
      const before = this.look(over).get(p.recordType, id);
      if (p.op === "create") over.set(p.recordType + "/" + id, { ...(p.data ?? {}), id, state: "Active", createdAt: at, createdBy: me.id } as Rec);
      else if (p.op === "set" && before) over.set(p.recordType + "/" + id, { ...before, ...(p.data ?? {}) } as Rec);
    }
    const ps = parts.map(p => ({ ...p, by: me.id }));
    if (ps.length === 1) await this.kept.apply(ps[0]); else await this.kept.applyAll(ps);
  }
  private item(id: string): Rec { const i = this.door.get("libitem", id) as Rec | undefined; if (!i) throw new Refused("That file isn't in the Library any more."); return i; }
  private folder(id: string): Rec { const f = this.door.get("libfolder", id) as Rec | undefined; if (!f) throw new Refused("That folder isn't there any more."); return f; }
  private freeName(folderId: string, name: string, type: "libfolder" | "libitem", exceptId = "") {
    if (sameNameThere(this.look(), folderId, name, type, exceptId))
      throw new Refused(type === "libfolder" ? `There is already a folder “${name}” here.` : `There is already a file “${name}” here. Open it and add a new edition, or give this one another name.`);
  }

  newFolder(actor: StoredRecord, parentId: string, name: string) {
    return this.one(async () => {
      const me = this.person(actor), n = tidy(name);
      this.freeName(parentId, n, "libfolder");
      const id = newRecordId();
      await this.save(me, [{ recordType: "libfolder", recordId: id, op: "create", data: { name: n, parentId } }]);
      return id;
    });
  }
  renameFolder(actor: StoredRecord, id: string, name: string) {
    return this.one(async () => {
      const me = this.person(actor), f = this.folder(id), n = tidy(name);
      if (n === f.name) return;
      this.freeName(String(f.parentId ?? ""), n, "libfolder", id);
      await this.save(me, [{ recordType: "libfolder", recordId: id, op: "set", data: { name: n } }]);
    });
  }
  archiveFolder(actor: StoredRecord, id: string) {
    return this.one(async () => { const me = this.person(actor); this.folder(id); await this.save(me, [{ recordType: "libfolder", recordId: id, op: "archive" }]); });
  }

  addFile(actor: StoredRecord, f: NewFile) {
    return this.one(async () => {
      const me = this.person(actor), name = tidy(f.name);
      this.freeName(f.folderId, name, "libitem");
      const itemId = newRecordId(), editionId = newRecordId();
      const parts: Part[] = [
        { recordType: "libitem", recordId: itemId, op: "create", data: { folderId: f.folderId, name, kind: "file", url: "", ownerId: me.id, checkBy: f.checkBy ?? suggestedCheckBy(this.today()), source: f.source ?? "Own document", licence: f.licence ?? "", pinned: false } },
        { recordType: "libedition", recordId: editionId, op: "create", data: { itemId, basedOn: "", hash: f.hash, size: f.size, ext: f.ext, mime: f.mime, note: "First edition" } },
      ];
      if (f.pdfHash || f.textHash) parts.push({ recordType: "libextra", op: "create", data: { editionId, pdfHash: f.pdfHash ?? "", textHash: f.textHash ?? "" } });
      await this.save(me, parts);
      return itemId;
    });
  }
  addLink(actor: StoredRecord, l: NewLink) {
    return this.one(async () => {
      const me = this.person(actor), name = tidy(l.name);
      this.freeName(l.folderId, name, "libitem");
      const id = newRecordId();
      await this.save(me, [{ recordType: "libitem", recordId: id, op: "create", data: { folderId: l.folderId, name, kind: "link", url: linkHref(l.url.trim()), ownerId: me.id, checkBy: l.checkBy ?? suggestedCheckBy(this.today()), source: l.source ?? "Link only", licence: l.licence ?? "", pinned: false } }]);
      return id;
    });
  }
  /** F20.6: a new edition replaces the file in the list; the check date moves 3 years on (F20.7). `basedOn` is the
   *  edition the person was looking at, so two made at once are noticed. */
  newEdition(actor: StoredRecord, itemId: string, f: FileFacts & { note: string; basedOn?: string; pdfHash?: string; textHash?: string }) {
    return this.one(async () => {
      const me = this.person(actor); this.item(itemId);
      const last = this.editions(itemId).at(-1);
      const editionId = newRecordId();
      const parts: Part[] = [
        { recordType: "libedition", recordId: editionId, op: "create", data: { itemId, basedOn: f.basedOn ?? last?.id ?? "", hash: f.hash, size: f.size, ext: f.ext, mime: f.mime, note: f.note.trim() } },
        { recordType: "libitem", recordId: itemId, op: "set", data: { checkBy: suggestedCheckBy(this.today()) } },
      ];
      if (f.pdfHash || f.textHash) parts.push({ recordType: "libextra", op: "create", data: { editionId, pdfHash: f.pdfHash ?? "", textHash: f.textHash ?? "" } });
      await this.save(me, parts);
      return editionId;
    });
  }
  /** F20.6: an earlier edition becomes current again as a new edition; nothing is overwritten. */
  bringBack(actor: StoredRecord, itemId: string, editionId: string) {
    const old = this.editions(itemId).find(e => e.id === editionId);
    if (!old) return Promise.reject(new Refused("That edition isn't there."));
    const extra = this.extra(editionId);
    return this.newEdition(actor, itemId, { hash: old.hash, size: old.size, ext: old.ext, mime: old.mime, note: `Edition ${old.n} brought back`, pdfHash: extra.pdfHash || undefined, textHash: extra.textHash || undefined });
  }
  /** The PDF copy or the words of an edition, made after it was added (a Mac makes copies for files added on Windows). */
  addExtra(actor: StoredRecord, editionId: string, e: { pdfHash?: string; textHash?: string }) {
    return this.one(async () => {
      const me = this.person(actor);
      const cur = this.extra(editionId);
      if ((!e.pdfHash || cur.pdfHash) && (!e.textHash || cur.textHash)) return;
      await this.save(me, [{ recordType: "libextra", op: "create", data: { editionId, pdfHash: e.pdfHash ?? "", textHash: e.textHash ?? "" } }]);
    });
  }
  private set(actor: StoredRecord, id: string, data: Record<string, unknown>) {
    return this.one(async () => { const me = this.person(actor); this.item(id); await this.save(me, [{ recordType: "libitem", recordId: id, op: "set", data }]); });
  }
  /** Name and folder together, looked up and saved in one go: all of it or nothing, and never two of a name (B456). */
  moveRename(actor: StoredRecord, id: string, name: string, folderId: string) {
    return this.one(async () => {
      const me = this.person(actor), i = this.item(id), n = tidy(name);
      const data: Record<string, unknown> = {};
      if (n !== i.name) data.name = n;
      if (String(i.folderId ?? "") !== folderId) data.folderId = folderId;
      if (!Object.keys(data).length) return;
      this.freeName(folderId, n, "libitem", id);
      await this.save(me, [{ recordType: "libitem", recordId: id, op: "set", data }]);
    });
  }
  move(actor: StoredRecord, id: string, folderId: string) { return this.moveRename(actor, id, String(this.item(id).name), folderId); }
  rename(actor: StoredRecord, id: string, name: string) { return this.moveRename(actor, id, name, String(this.item(id).folderId ?? "")); }
  setCheckBy(actor: StoredRecord, id: string, checkBy: string) { return this.set(actor, id, { checkBy }); }
  /** F20.8: a manager pins for everyone; the shelf keeps the order they were pinned in. */
  pin(actor: StoredRecord, id: string, on: boolean) {
    return this.one(async () => {
      const me = this.person(actor); this.item(id);
      const order = Math.max(0, ...this.items().map(i => Number(i.pinOrder) || 0)) + 1;
      await this.save(me, [{ recordType: "libitem", recordId: id, op: "set", data: on ? { pinned: true, pinOrder: order } : { pinned: false } }]);
    });
  }
  /** F20.8: a person's own star. Switching off archives it (and any twin made on another computer). */
  star(actor: StoredRecord, itemId: string, on: boolean) {
    return this.one(async () => {
      const me = this.person(actor); this.item(itemId);
      const mine = this.door.records("libstar").filter(s => s.personId === me.id && s.itemId === itemId);
      if (on) {
        if (mine.some(s => s.state === "Active")) return;
        await this.save(me, [mine[0] ? { recordType: "libstar", recordId: mine[0].id, op: "restore" } : { recordType: "libstar", op: "create", data: { personId: me.id, itemId } }]);
      } else {
        const parts: Part[] = mine.filter(s => s.state === "Active").map(s => ({ recordType: "libstar", recordId: s.id, op: "archive" }));
        if (parts.length) await this.save(me, parts);
      }
    });
  }
  archive(actor: StoredRecord, id: string) {
    return this.one(async () => { const me = this.person(actor); this.item(id); await this.save(me, [{ recordType: "libitem", recordId: id, op: "archive" }]); });
  }
  /** F20.10: a manager brings it back; if its folder has gone since, it comes back at the top of the Library; if its name
   *  has been taken since, it comes back as "Name (2)". Returns the name it came back with. */
  restore(actor: StoredRecord, id: string) {
    return this.one(async () => {
      const me = this.person(actor), i = this.item(id);
      const f = i.folderId ? this.door.get("libfolder", String(i.folderId)) : null;
      const gone = !!i.folderId && (!f || f.state !== "Active");
      const parts: Part[] = [{ recordType: "libitem", recordId: id, op: "restore" }];
      const folderId = gone ? "" : String(i.folderId ?? "");
      let name = String(i.name);
      for (let n = 2; sameNameThere(this.look(), folderId, name, "libitem", id); n++) { const end = ` (${n})`; name = cutName(String(i.name), MAX_NAME_LEN - end.length) + end; }
      const data = { ...(gone ? { folderId } : {}), ...(name !== i.name ? { name } : {}) };
      if (Object.keys(data).length) parts.push({ recordType: "libitem", recordId: id, op: "set", data });
      await this.save(me, parts);
      return name;
    });
  }
  /** F20.10: delete for good, a manager, only within 24 hours of adding; the change log keeps a line with the name.
   *  Returns the file hashes nothing else uses, for the shelf to remove. */
  deleteMistake(actor: StoredRecord, id: string) {
    return this.one(async () => {
      const me = this.person(actor), i = this.item(id);
      if (libraryRole(me) !== "manage") throw new Refused("Only a manager deletes a file for good.");
      const hashesOf = (editionIds: Set<string>) => [
        ...this.allEditions().filter(e => editionIds.has(e.id)).map(e => String(e.hash)),
        ...this.extras().filter(x => editionIds.has(String(x.editionId))).flatMap(x => [String(x.pdfHash ?? ""), String(x.textHash ?? "")]),
      ].filter(Boolean);
      const own = new Set(this.editions(id).map(e => e.id));
      const mine = hashesOf(own);
      await this.save(me, [{ recordType: "libitem", recordId: id, op: "delete", data: { reason: "mistake", name: String(i.name) } }]);
      const alive = new Set(this.items().map(x => x.id));
      const used = new Set(hashesOf(new Set(this.allEditions().filter(e => alive.has(String(e.itemId))).map(e => e.id))));
      return [...new Set(mine)].filter(h => !used.has(h));
    });
  }
}
