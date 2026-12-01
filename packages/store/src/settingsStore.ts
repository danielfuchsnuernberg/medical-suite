// Settings (F5) behind the store door. Everyone may look; only Manage level changes (F5.7, Q23 = C).
// Every rule is checked here, against the actor as stored now, one change at a time (as Accounts, B27).
import { can, programName, checkBaseSettings, countryProblem, COUNTRIES, type Country, checkListName, checkListDelete, checkBagArchive, usesOf, LIST_STORE, LIST_WORD,
  type ListKind, type BaseSettings, type StoredRecord } from "@md/core";
import { Door, DoorError } from "./door";
import { Refused, keeping, createArrival } from "./accounts";

export class SettingsStore {
  /** B270: saves checked against the rules first (see `keeping`). */
  private get kept() { return keeping(this.door); }
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private door: Door) {}
  private one<T>(fn: () => Promise<T>): Promise<T> { const done = this.door.hold(); const p = this.queue.then(fn, fn).finally(done); this.queue = p.catch(() => undefined); return p; }   // B37: counted from the click
  private manager(actor: StoredRecord): StoredRecord {
    const p = this.door.get("person", actor.id);
    if (!p || p.state !== "Active" || !can(p.level, "changeSettings")) throw new Refused("Only Manage level changes settings.");
    return p;
  }

  base(): StoredRecord | undefined { return this.door.get("settings", "base"); }

  /** B59: the countries to pick from: the built-in two plus any Management added (Settings, not code). */
  countries(): Country[] {
    const added = this.door.records("country").filter(c => c.state === "Active").map(c => ({ code: String(c.code), name: String(c.name), timeZone: String(c.timeZone) }));
    return [...COUNTRIES, ...added].sort((a, b) => a.name.localeCompare(b.name));
  }
  addCountry(actor: StoredRecord, c: { code: string; name: string; timeZone: string }) {
    return this.one(async () => {
      const me = this.manager(actor);
      const why = countryProblem(c, this.countries()); if (why) throw new Refused(why);
      await this.kept.apply({ recordType: "country", op: "create", data: { code: c.code.trim().toUpperCase(), name: c.name.trim().replace(/\s+/g, " "), timeZone: c.timeZone, country: c.code.trim().toUpperCase() }, by: me.id });
    });
  }

  entries(kind: ListKind, withArchived = true): StoredRecord[] {
    const all = this.door.records(LIST_STORE[kind].recordType).filter(r => kind !== "bag" || r.kind === "bag");
    return all.filter(r => withArchived || r.state === "Active").sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }

  nameOf = (r: StoredRecord, type: string): string => {
    if (type === "line") return `${this.door.get("item", String(r.itemId))?.name ?? "?"} in ${this.door.get("location", String(r.locationId))?.name ?? "?"}`;
    return String(r.name ?? r.id);
  };
  uses(kind: ListKind, id: string) { return usesOf(kind, id, t => this.door.records(t), this.nameOf); }
  canDelete(actor: StoredRecord, kind: ListKind, id: string): boolean {
    const e = this.door.get(LIST_STORE[kind].recordType, id);
    return !!e && checkListDelete(kind, e, this.uses(kind, id), actor, this.door.now(), createArrival(this.door, LIST_STORE[kind].recordType, id)).ok;
  }

  /** B393 (final normal-use round 6): `opened`, the values the form showed when it was opened (or last followed the store). Only the
   *  fields the person changed against those are saved: a field another Manager changed meanwhile (synced while the form was open)
   *  keeps her value, and the log credits each person only with what they changed. Both changed one field: the later save wins, as
   *  for any record. Without `opened` every field that differs from the stored settings is saved (as before). */
  saveBase(actor: StoredRecord, values: Partial<BaseSettings>, opened?: Partial<BaseSettings>) {
    return this.one(async () => {
      const me = this.manager(actor);
      const clean = (x: Partial<BaseSettings>) => ({ ...x, baseName: String(x.baseName ?? "").trim(), dayShift: String(x.dayShift ?? "").replace(/\s/g, "").replace("-", "–"), nightShift: String(x.nightShift ?? "").replace(/\s/g, "").replace("-", "–") });
      const cur = this.base();
      let v = clean(values);
      if (cur && opened && typeof opened === "object") {
        const was = clean(opened) as Record<string, unknown>, typed = v as Record<string, unknown>;
        const str = (x: unknown, d = "") => String(x ?? d);   // as the form shows them
        const stored: Record<string, unknown> = { programName: programName(cur), baseName: str(cur.baseName), country: str(cur.country), timeZone: str(cur.timeZone), dateStyle: str(cur.dateStyle, "long"), dayShift: str(cur.dayShift), nightShift: str(cur.nightShift) };
        const keys = ["programName", "baseName", "country", "timeZone", "dateStyle", "dayShift", "nightShift"];
        v = Object.fromEntries(keys.map(k => [k, String(typed[k] ?? "") !== String(was[k] ?? "") ? typed[k] : stored[k]])) as typeof v;
      }
      const ok = checkBaseSettings(v, this.countries()); if (!ok.ok) throw new Refused(ok.why);
      const data = { programName: programName(v), baseName: v.baseName, country: v.country, timeZone: v.timeZone, dateStyle: v.dateStyle, dayShift: v.dayShift, nightShift: v.nightShift };
      if (!cur) { await this.kept.apply({ recordType: "settings", recordId: "base", op: "create", data, by: me.id }); return; }
      const changed = Object.fromEntries(Object.entries(data).filter(([k, x]) => k === "programName" ? x !== programName(cur) : cur[k] !== x));   // B61: the default name isn't a change
      if (Object.keys(changed).length) await this.kept.apply({ recordType: "settings", recordId: "base", op: "set", data: changed, by: me.id });
    });
  }

  add(actor: StoredRecord, kind: ListKind, name: string, extra: Record<string, unknown> = {}) {
    return this.one(async () => {
      const me = this.manager(actor);
      const ok = checkListName(kind, this.entries(kind), name); if (!ok.ok) throw new Refused(ok.why);
      // B53, B128: no extra field travels with a new entry (only a course's months, checked below); the name is the checked one
      const data: Record<string, unknown> = { name: name.trim().replace(/\s+/g, " ") };
      if (kind === "bag") data.kind = "bag";
      if (kind === "course") { const m = Number(extra.validMonths); if (!Number.isInteger(m) || m < 1 || m > 120) throw new Refused("Valid for: a whole number of months, 1 to 120."); data.validMonths = m; }
      return (await this.kept.apply({ recordType: LIST_STORE[kind].recordType, op: "create", data, by: me.id })).recordId;
    });
  }

  /** B54: the entry must exist and be of this kind (a bag is a place of kind "bag", never the Store). */
  private entry(kind: ListKind, id: string): StoredRecord {
    const e = this.door.get(LIST_STORE[kind].recordType, id);
    if (!e || (kind === "bag" && e.kind !== "bag")) throw new Refused("Not found.");
    return e;
  }

  rename(actor: StoredRecord, kind: ListKind, id: string, name: string) {
    return this.one(async () => {
      const me = this.manager(actor);
      this.entry(kind, id);
      const ok = checkListName(kind, this.entries(kind), name, id); if (!ok.ok) throw new Refused(ok.why);
      const n = name.trim().replace(/\s+/g, " ");
      if (this.door.get(LIST_STORE[kind].recordType, id)?.name === n) return;
      await this.kept.apply({ recordType: LIST_STORE[kind].recordType, recordId: id, op: "set", data: { name: n }, by: me.id });
    });
  }

  setCourseMonths(actor: StoredRecord, id: string, months: number) {
    return this.one(async () => {
      const me = this.manager(actor);
      if (!Number.isInteger(months) || months < 1 || months > 120) throw new Refused("Valid for: a whole number of months, 1 to 120.");
      this.entry("course", id);
      await this.kept.apply({ recordType: "course", recordId: id, op: "set", data: { validMonths: months }, by: me.id });
    });
  }

  archive(actor: StoredRecord, kind: ListKind, id: string) {
    return this.one(async () => {
      const me = this.manager(actor);
      const e = this.entry(kind, id);
      if (kind === "bag") { const ok = checkBagArchive(e, this.uses(kind, id)); if (!ok.ok) throw new Refused(ok.why); }
      await this.kept.apply({ recordType: LIST_STORE[kind].recordType, recordId: id, op: "archive", by: me.id });
    });
  }
  restore(actor: StoredRecord, kind: ListKind, id: string) {
    return this.one(async () => {
      const me = this.manager(actor);
      const e = this.entry(kind, id);
      const back = { recordType: LIST_STORE[kind].recordType, recordId: id, op: "restore" as const, data: {}, by: me.id };
      // B366 (final round 2): restoring a bag brings back its archived lines that still hold stock, in the same save, so that stock
      // counts again. Ordinary stock only (a controlled drug's line holding stock is always in use: its register decides its shelves).
      // If the rules refuse a line (an item waiting for the Head Doctor), the bag is restored alone and that line stays as it is.
      const lines = kind === "bag" && e.state !== "Active" ? this.door.records("line").filter(l => String(l.locationId) === id && l.state !== "Active" && Number(l.qty) > 0
        && this.door.get("item", String(l.itemId))?.state === "Active" && this.door.get("item", String(l.itemId))?.controlled !== true) : [];
      if (lines.length) {
        try { await this.kept.applyAll([back, ...lines.map(l => ({ recordType: "line", recordId: l.id, op: "restore" as const, data: {}, by: me.id }))]); return; }
        catch (err) { if (!(err instanceof DoorError) && !(err instanceof Refused)) throw err; }
      }
      await this.kept.apply(back);
    });
  }
  delete(actor: StoredRecord, kind: ListKind, id: string) {
    return this.one(async () => {
      const me = this.manager(actor);
      const e = this.entry(kind, id);
      const ok = checkListDelete(kind, e, this.uses(kind, id), me, this.door.now(), createArrival(this.door, LIST_STORE[kind].recordType, id)); if (!ok.ok) throw new Refused(ok.why);
      await this.kept.apply({ recordType: LIST_STORE[kind].recordType, recordId: id, op: "delete", data: { reason: "mistake", name: e.name }, by: me.id });
    });
  }
  word(kind: ListKind) { return LIST_WORD[kind]; }
}
