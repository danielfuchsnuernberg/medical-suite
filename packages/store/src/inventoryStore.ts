// Inventory (F8) behind the store door: add, edit, move, archive, restore, delete for good.
// Every rule is checked here, against the actor as stored now, one change at a time (as Accounts, B27).
// Rights (F2.7): View looks only; Work and Manage change and archive stock; delete for good only Manage, a mistake, within 24 hours.
import { can, checkDelete, stockRefusal, nextNumber, wholeNumber, itemNameProblem, matchingLine, expiryProblem, newRecordId, nameKey, controlledKey, nearKey, cleanItemName, mixedScript, foldLookalikes, registerNamesStock, sameDrugKey, sameOrNearDrugOf, todayIn, formatCalendarDate, formatTimeIn, loadUndoneBy, type StoredRecord, type Plan, mayApprove } from "@md/core";
import { Door } from "./door";
import { saveOf } from "./incoming";
import { Refused, keeping, createArrival } from "./accounts";

export interface LineValues { qty: unknown; required: unknown; lot?: unknown; expiry?: unknown }

/** B415/B416/B417 (Q82, Q83 = A, Danny 1 Dec 2026): the values an item edit may change (name, category, unit). */
export interface ItemEdit { name?: unknown; categoryId?: unknown; unit?: unknown }
/** Q82/Q83: works out the change an edit makes to one item, checked like a new item's name (B161, B92, B215); null when nothing
 *  changes. Used for ordinary items here and for controlled drugs by a doctor (registerStore.editControlled). */
export function itemEditData(door: Door, itemId: string, v: ItemEdit): Record<string, unknown> | null {
  const it = door.get("item", itemId); if (!it) throw new Refused("That item isn't there any more.");
  if (it.state !== "Active") throw new Refused("Bring the item back first.");
  const out: Record<string, unknown> = {};
  if (v.name !== undefined) {
    const name = cleanItemName(String(v.name ?? "")).trim().replace(/\s+/g, " ");
    if (name !== String(it.name ?? "")) {
      if (mixedScript(name)) throw new Refused(InventoryStore.MIXED);
      const why = itemNameProblem(door.records("item"), name, itemId);
      if (why) throw new Refused(/already there/.test(why) ? `Another item is already called “${name}”. Nothing was changed.` : why);
      const k = sameDrugKey(name), cd = door.records("item").find(i => i.id !== itemId && i.controlled === true && sameDrugKey(String(i.name)) === k);
      if (k && cd) throw new Refused(`“${name}” is the controlled drug “${String(cd.name)}”. Nothing was changed.`);
      out.name = name;
    }
  }
  if (v.unit !== undefined) {
    const unit = String(v.unit ?? "").trim().replace(/\s+/g, " ");
    if (unit.length > 40) throw new Refused("A unit of at most 40 characters, please.");
    if (unit !== String(it.unit ?? "")) out.unit = unit;
  }
  if (v.categoryId !== undefined) {
    const cat = v.categoryId === null || v.categoryId === "" ? null : String(v.categoryId);
    if (cat !== (it.categoryId ? String(it.categoryId) : null)) {
      if (cat !== null && door.get("category", cat)?.state !== "Active") throw new Refused("Pick a category that is in use (Settings › Inventory categories).");
      out.categoryId = cat;
    }
  }
  return Object.keys(out).length ? out : null;
}

export class InventoryStore {
  /** B270: saves checked against the rules first (see `keeping`). */
  private get kept() { return keeping(this.door); }
  private queue: Promise<unknown> = Promise.resolve();
  /** `trial`: B76, the real-data trial on this Mac (its own data folder); only there may a loading carry “to check” guesses. */
  constructor(private door: Door, private opts: { trial?: boolean } = {}) {}
  private one<T>(fn: () => Promise<T>): Promise<T> { const done = this.door.hold(); const p = this.queue.then(fn, fn).finally(done); this.queue = p.catch(() => undefined); return p; }   // B37: counted from the click
  /** A9 (B78): a stock change needs Work level or more AND the profession Doctor or Nurse. Freezing a stock take needs the level only. */
  private allowed(actor: StoredRecord, action: "changeStock" | "archiveStock" | "freeze"): StoredRecord {
    const p = this.door.get("person", actor.id);
    if (!p || p.state !== "Active" || !can(p.level, action === "freeze" ? "changeStock" : action)) throw new Refused("View level can look but not change anything.");
    if (action !== "freeze") { const why = stockRefusal(p); if (why) throw new Refused(why); }
    return p;
  }
  private line(id: string): StoredRecord { const l = this.door.get("line", id); if (!l) throw new Refused("That line isn't there any more."); return l; }
  private item(id: string): StoredRecord { const i = this.door.get("item", id); if (!i) throw new Refused("That item isn't there any more."); return i; }
  private place(id: string): StoredRecord { const p = this.door.get("location", id); if (!p || p.state !== "Active") throw new Refused("Pick a place that is in use."); return p; }

  /** Checks the values of a line; returns them clean, or throws with the reason. */
  private values(v: LineValues) {
    const q = wholeNumber(v.qty, { min: 0, what: "amount in stock" }); if (!q.ok) throw new Refused(q.why);
    const rs = String(v.required ?? "").trim();
    const r = rs === "" ? null : wholeNumber(rs, { min: 0, what: "required amount" });
    if (r && !r.ok) throw new Refused(r.why);
    const expiry = String(v.expiry ?? "").trim();
    const ep = expiryProblem(expiry); if (ep) throw new Refused(ep);
    return { qty: q.n, required: r ? r.n : null, lot: String(v.lot ?? "").trim(), expiry: expiry || null };
  }

  /** F8.4: a new item with its first place. A duplicate name is refused. */
  addItem(actor: StoredRecord, p: { name: string; categoryId?: string; unit?: string; locationId: string; qty: unknown }) {
    return this.one(async () => {
      const me = this.allowed(actor, "changeStock");
      p = { ...p, name: cleanItemName(p.name) };                                       // B161: invisible characters out
      if (mixedScript(p.name)) throw new Refused(InventoryStore.MIXED);
      const why = itemNameProblem(this.door.records("item"), p.name); if (why) throw new Refused(why);
      { const k = sameDrugKey(p.name); const cd = this.door.records("item").find(i => i.controlled === true && sameDrugKey(String(i.name)) === k);   // B215
        if (k && cd) throw new Refused(`“${p.name}” is the controlled drug “${String(cd.name)}”. Its stock comes in through the register (Controlled drugs in the menu), not as a new item.`); }
      this.place(p.locationId);
      const q = wholeNumber(p.qty, { min: 0, what: "amount in stock" }); if (!q.ok) throw new Refused(q.why);
      const itemId = newRecordId();
      const cat = p.categoryId && this.door.get("category", p.categoryId)?.state === "Active" ? p.categoryId : null;
      await this.kept.applyAll([
        { recordType: "item", recordId: itemId, op: "create", data: { itemNo: nextNumber("I", this.door.records("item"), "itemNo", 4), name: p.name.trim().replace(/\s+/g, " "), categoryId: cat, unit: String(p.unit ?? "").trim(), controlled: false }, by: me.id },
        { recordType: "line", op: "create", data: { itemId, locationId: p.locationId, qty: q.n, required: null, lot: "", expiry: null }, by: me.id },
      ]);
      return itemId;
    });
  }

  /** B416 (Q82 = A): change an ordinary item's name, category or unit (Work level, a doctor or nurse: A9). A controlled drug is
   *  changed only by a doctor with her PIN (Q83 = A: registerStore.editControlled). Returns false when nothing changed. */
  editItem(actor: StoredRecord, itemId: string, v: ItemEdit) {
    return this.one(async () => {
      const me = this.allowed(actor, "changeStock");
      if (this.item(itemId).controlled === true) throw new Refused(InventoryStore.CD_EDIT);
      const data = itemEditData(this.door, itemId, v); if (!data) return false;
      // B418: an item that waits for a doctor (named like a controlled drug) keeps its name until she decides: a rename would end the wait
      if ("name" in data) { const w = this.sameDrugWait(itemId); if (w) throw new Refused(`“${String(this.item(itemId).name)}” waits for a doctor (its name is close to the controlled drug “${String(w.drug.name)}”): its name can't change until she decides. Nothing was changed.`); }
      await this.kept.apply({ recordType: "item", recordId: itemId, op: "set", data, by: me.id });
      return true;
    });
  }
  /** B415 (Q82 = A): put several items in one category (or none) in one save. Controlled drugs are left out (Q83: a doctor changes
   *  them on the item's page, with her PIN), and so are items already there. */
  setCategory(actor: StoredRecord, itemIds: string[], categoryId: string | null) {
    return this.one(async () => {
      const me = this.allowed(actor, "changeStock");
      if (categoryId !== null && this.door.get("category", categoryId)?.state !== "Active") throw new Refused("Pick a category that is in use (Settings › Inventory categories).");
      let controlled = 0; const msgs: { recordType: string; recordId: string; op: "set"; data: Record<string, unknown>; by: string }[] = [];
      for (const id of [...new Set(itemIds)]) {
        const it = this.door.get("item", id); if (!it) continue;
        if (it.controlled === true) { controlled++; continue; }
        if ((it.categoryId ? String(it.categoryId) : null) === categoryId) continue;
        msgs.push({ recordType: "item", recordId: id, op: "set", data: { categoryId }, by: me.id });
      }
      if (msgs.length) await this.kept.applyAll(msgs);
      return { changed: msgs.length, controlled };
    });
  }
  static CD_EDIT = "This is a controlled drug: only a doctor changes its name, unit or category, on its page with her PIN.";

  /** F8.4: the item in one more place. */
  addLine(actor: StoredRecord, itemId: string, locationId: string, v: LineValues) {
    return this.one(async () => {
      const me = this.allowed(actor, "changeStock");
      const it = this.item(itemId); if (it.state !== "Active") throw new Refused("Bring the item back first.");
      if (it.controlled === true) throw new Refused(InventoryStore.CD_REGISTER);   // B35: a new place for a controlled drug is a Receive in the register
      this.notSameDrug(itemId);                                                     // B215
      this.place(locationId);
      const clean = this.values(v);
      return (await this.kept.apply({ recordType: "line", op: "create", data: { itemId, locationId, ...clean }, by: me.id })).recordId;
    });
  }

  /** A controlled drug moves only through the register (Q8: every movement; F12.8, F12.9). */
  private controlled(l: StoredRecord): boolean { return this.door.get("item", String(l.itemId))?.controlled === true; }
  /** B215, B261: an ordinary item that may be the same drug as a controlled one (the same name written another way, e.g.
   *  “Morphine 10 mg/ml” loaded before “Morphine 10mg/ml” was marked controlled, or a near name such as “Morphine sulfate 5 mg”)
   *  changes no stock here until the Head Doctor decides whether it is that drug. The rule is the one the Controlled drugs page
   *  lists (core sameOrNearDrugOf, as registerStore.sameDrug / sameDrugOpen), so every item listed there as waiting is frozen. */
  sameDrugWait(itemId: string): { drug: StoredRecord; how: "same" | "near" } | null { const it = this.door.get("item", itemId); return it ? sameOrNearDrugOf(it, this.door.records("item")) : null; }
  sameDrug(itemId: string): StoredRecord | null { return this.sameDrugWait(itemId)?.drug ?? null; }
  /** The refusal (or null) for a stock change of this item while it waits for the Head Doctor. */
  sameDrugProblem(itemId: string): string | null {
    const w = this.sameDrugWait(itemId); if (!w) return null;
    return InventoryStore.sameDrugText(String(this.door.get("item", itemId)?.name ?? ""), String(w.drug.name), w.how);
  }
  private notSameDrug(itemId: string) { const why = this.sameDrugProblem(itemId); if (why) throw new Refused(why); }
  static sameDrugText = (name: string, drug: string, how: "same" | "near" = "same") => `“${name}” has ${how === "same" ? "the same name as" : "a name close to"} the controlled drug “${drug}”. Its stock can't change here until a doctor decides whether it is that drug: ask a doctor to answer it on Controlled drugs (in the menu). If it is a different drug, its stock changes here as usual again; if it is the same drug, it becomes a controlled drug and its stock moves only through the register.`;
  static MIXED = "This name mixes alphabets: some letters only look like ordinary ones (for example a Cyrillic “М” or a dotless “ı”). Type it again using one keyboard.";
  static CD_REGISTER = "This is a controlled drug. Its stock changes only through the controlled-drug register (Controlled drugs in the menu), with the running balance.";

  /** F9: restock (+) or dispense (−). A whole number, 1 or more; never more out than is there; logged old → new. */
  adjust(actor: StoredRecord, lineId: string, kind: "restock" | "dispense", amount: unknown) {
    return this.one(async () => {
      const me = this.allowed(actor, "changeStock");
      const l = this.line(lineId);
      if (l.state !== "Active") throw new Refused("Reactivate the line first.");
      if (this.controlled(l)) throw new Refused(InventoryStore.CD_REGISTER);
      this.notSameDrug(String(l.itemId));                                           // B215
      const out = kind === "dispense";
      const q = wholeNumber(amount, out ? { min: 1, max: Number(l.qty) } : { min: 1 }); if (!q.ok) throw new Refused(q.why);
      await this.kept.apply({ recordType: "line", recordId: lineId, op: "delta", data: { field: "qty", by: out ? -q.n : q.n, kind }, by: me.id });
      return Number(l.qty) + (out ? -q.n : q.n);
    });
  }

  /**
   * Q78 = A (B399, B405): Restock with an optional lot and expiry, for a delivery of an ordinary item. Empty, or the same as the line
   * pressed on: added to that line, as adjust(…, "restock") does. A different lot or expiry: the amount goes onto the item's line in
   * that place with that lot and expiry if one is in use, else onto a new line there with that lot and expiry (no required amount: the
   * place is judged per item over all its lines, B386/B394). The new line and its stock are one save. Same rights and refusals as
   * Restock (controlled drugs come in through the register's Receive). Logged old → new; the stock change names the lot it came as.
   */
  restock(actor: StoredRecord, lineId: string, amount: unknown, v: { lot?: unknown; expiry?: unknown } = {}) {
    return this.one(async () => {
      const me = this.allowed(actor, "changeStock");
      const l = this.line(lineId);
      if (l.state !== "Active") throw new Refused("Reactivate the line first.");
      if (this.controlled(l)) throw new Refused(InventoryStore.CD_REGISTER);
      this.notSameDrug(String(l.itemId));                                           // B215
      const q = wholeNumber(amount, { min: 1 }); if (!q.ok) throw new Refused(q.why);
      const lotTyped = String(v.lot ?? "").trim().replace(/\s+/g, " "), expTyped = String(v.expiry ?? "").trim();
      if (lotTyped.length > 200) throw new Refused("A lot of at most 200 characters, please.");
      const ep = expiryProblem(expTyped); if (ep) throw new Refused(ep);
      const was = { lot: String(l.lot ?? ""), expiry: (l.expiry as string | null | undefined) || null };
      const want = { id: l.id, itemId: l.itemId, lot: lotTyped || was.lot, expiry: expTyped || was.expiry };
      const sameLot = want.lot.trim().toLowerCase() === was.lot.trim().toLowerCase() && (want.expiry ?? "") === (was.expiry ?? "");
      if (sameLot) {
        await this.kept.apply({ recordType: "line", recordId: lineId, op: "delta", data: { field: "qty", by: q.n, kind: "restock" }, by: me.id });
        return { lineId, qty: Number(l.qty) + q.n, newLot: false, made: false, lot: was.lot, expiry: was.expiry };
      }
      const dest = matchingLine(this.door.records("line"), want, String(l.locationId));
      const destId = dest ? dest.id : newRecordId();
      const msgs: any[] = [];
      if (!dest) msgs.push({ recordType: "line", recordId: destId, op: "create", data: { itemId: l.itemId, locationId: l.locationId, qty: 0, required: null, lot: want.lot, expiry: want.expiry }, by: me.id });
      msgs.push({ recordType: "line", recordId: destId, op: "delta", data: { field: "qty", by: q.n, kind: "restock", lot: want.lot, expiry: want.expiry, lotFrom: was.lot, expiryFrom: was.expiry }, by: me.id });
      const lines = this.door.records("line").filter(x => x.state === "Active" && x.itemId === l.itemId && x.locationId === l.locationId).length + (dest ? 0 : 1);
      await this.kept.applyAll(msgs);
      return { lineId: destId, qty: (dest ? Number(dest.qty) : 0) + q.n, newLot: true, made: !dest, lot: want.lot, expiry: want.expiry, lines };
    });
  }

  /** F10: one count box. Empty = not counted (B16); otherwise a whole number, 0 or more. */
  static countProblem(raw: unknown): string | null {
    const s = String(raw ?? "").trim();
    if (s === "") return null;
    const q = wholeNumber(s, { min: 0, what: "count" });
    return q.ok ? null : q.why;
  }

  /**
   * F10: save typed counts. Empty boxes are "not counted" and change nothing (B16). Any box that isn't a whole number of 0 or more
   * blocks the whole save (F10.3). Saved together; each count is logged old → new; a count based on the same earlier count as
   * another computer's, that disagrees, is flagged (F3.5). Controlled drugs are counted in the register (Q8, F12.8), not here.
   */
  saveCounts(actor: StoredRecord, counts: Record<string, unknown>) {
    return this.one(async () => {
      const me = this.allowed(actor, "changeStock");
      const typed = Object.entries(counts).filter(([, v]) => String(v ?? "").trim() !== "");
      const bad = typed.filter(([, v]) => InventoryStore.countProblem(v));
      if (bad.length) throw new Refused(`${bad.length} ${bad.length === 1 ? "count isn't" : "counts aren't"} a whole number of 0 or more. Fix the red ${bad.length === 1 ? "box" : "boxes"} first. Nothing was saved.`);
      let changed = 0, same = 0;
      const msgs: { recordType: string; recordId: string; op: "count"; data: Record<string, unknown>; by: string }[] = [];
      // B312 (hostile round 7): a line whose item waits for the Head Doctor (B215: it may be a controlled drug) is left out with its
      // reason; the other counts are saved. Only when every typed count is such a line is the save refused (nothing to save).
      const skipped: { lineId: string; why: string }[] = [];
      for (const [id, v] of typed) {
        const l = this.line(id);
        if (l.state !== "Active") throw new Refused("A line you counted was archived meanwhile. Nothing was saved.");
        if (this.controlled(l)) throw new Refused(InventoryStore.CD_REGISTER);
        const wait = this.sameDrugProblem(String(l.itemId));                       // B215
        if (wait) { skipped.push({ lineId: id, why: wait }); continue; }
        const n = (wholeNumber(v, { min: 0, what: "count" }) as { n: number }).n;   // B32: the number exactly as checked
        if (n === Number(l.qty)) same++; else changed++;
        msgs.push({ recordType: "line", recordId: id, op: "count", data: { qty: n, basedOn: l.lastCountAt ?? null }, by: me.id });
      }
      if (!msgs.length && skipped.length) throw new Refused(skipped[0].why);
      if (msgs.length) await this.kept.applyAll(msgs);
      return { changed, same, saved: msgs.length, skipped };
    });
  }

  /**
   * F11.1: freeze a stock take: every line in use (Store and bags), with the date, who and a label. Names are copied as they are now,
   * so the stock take still reads properly after renames and removals. It can never be changed or deleted afterwards (fold FROZEN, F2.7).
   */
  freezeStockTake(actor: StoredRecord, label: string) {
    return this.one(async () => {
      const me = this.allowed(actor, "freeze");
      const name = String(label ?? "").trim().replace(/\s+/g, " ");
      if (!name) throw new Refused("Give the stock take a label, e.g. “Stock take, November 2026”.");
      if (name.length > 200) throw new Refused("A label of at most 200 characters, please.");   // B92
      const places = new Map(this.door.records("location").filter(p => p.state === "Active").map(p => [p.id, p]));
      const lines = this.door.records("line").filter(l => l.state === "Active" && places.has(String(l.locationId)))
        .map(l => ({ lineId: l.id, itemId: String(l.itemId), item: String(this.door.get("item", String(l.itemId))?.name ?? "?"), place: String(places.get(String(l.locationId))!.name),
          lot: String(l.lot ?? ""), expiry: (l.expiry as string) ?? null, qty: Number(l.qty), required: l.required === null || l.required === undefined ? null : Number(l.required) }))
        .sort((a, b) => a.place.localeCompare(b.place) || a.item.localeCompare(b.item));
      if (!lines.length) throw new Refused("There are no stock lines to freeze yet.");
      return (await this.kept.apply({ recordType: "stocktake", op: "create", data: { name, lines }, by: me.id })).recordId;
    });
  }

  /**
   * F13.6: load a checked, planned stock list in one save (all or nothing). Manage level only (F13.8). Refused while any row
   * must be fixed in the spreadsheet. New bags and items are made; a line already there (same item, place, lot and expiry)
   * gets the imported amount as a count, otherwise a new line starts. Rows that wait (a controlled drug, or suggested as one)
   * become waiting records for the Head Doctor; they never come in as ordinary stock.
   */
  loadImport(actor: StoredRecord, plan: Plan, fileName: string, blocking: number, opts: { hash?: string } = {}) {
    return this.one(async () => {
      const p = this.door.get("person", actor.id);
      if (!p || p.state !== "Active" || !can(p.level, "changeSettings")) throw new Refused("Only Manage level imports stock lists.");
      blocking = Math.max(blocking, plan.sheets.flatMap(sh => sh.rows).filter(r => r.blocking).length);   // B64: counted here, not taken from the screen
      if (blocking > 0) throw new Refused(`${blocking} ${blocking === 1 ? "row has" : "rows have"} to be fixed in the spreadsheet first. Nothing was loaded.`);
      if (!this.opts.trial && plan.sheets.some(sh => sh.rows.some(r => r.check))) throw new Refused("Guessed readings (“to check”) load only in the real-data trial. Nothing was loaded.");
      // B221: a file with the same content as one loaded before (on this computer, or on another one this computer has met)
      // would make every new bag and item twice; refused
      const hash = typeof opts.hash === "string" && /^[0-9a-f]{16,128}$/.test(opts.hash) ? opts.hash : null;
      if (hash) { const before = this.loadedBefore(hash); if (before) throw new Refused(`This file (the same content) was already loaded${before.file && before.file !== fileName ? ` as “${String(before.file)}”` : ""}${before.at ? ` on ${this.baseDate(Number(before.at))}` : ""}${before.who ? ` by ${before.who}` : ""}. Loading it again would make its new bags and items twice. Nothing was loaded.`); }
      // B104/B136: two sheets to one place would overwrite each other (names compared as in the preview); a new bag never
      // takes the name of a place that is there
      { const places = this.door.records("location").filter(l => l.state === "Active");
        const seen = new Map<string, string>();
        for (const sh of plan.sheets) {
          if (sh.target.kind === "skip") continue;
          if (sh.target.kind === "new") { const nm = String(sh.target.name ?? ""); const there = places.find(l => nameKey(String(l.name)) === nameKey(nm)); if (!nameKey(nm)) throw new Refused(`The new bag for “${sh.name}” needs a name. Nothing was loaded.`); if (there) throw new Refused(`There is already a place called “${String(there.name)}”. Load “${sh.name}” into it, or skip it. Nothing was loaded.`); }
          const k = sh.target.kind === "place" ? "p:" + sh.target.id : "n:" + nameKey(String(sh.target.name));
          if (seen.has(k)) throw new Refused(`“${seen.get(k)}” and “${sh.name}” go to the same place. Pick another place for one of them, or skip it. Nothing was loaded.`); seen.set(k, sh.name);
        } }
      // B103: every amount checked like a typed one; B140: and saved as the number it was checked as
      const amount = new Map<unknown, number>();
      const reqd = new Map<unknown, number | null>();                                  // B159: the required amount too (whole, at most 1,000,000)
      const named = new Map<unknown, string>();                                        // B161: names cleaned of invisible characters
      for (const sh of plan.sheets) for (const r of sh.rows) {
        if (sh.target.kind === "skip") continue;
        const q = wholeNumber(r.qty, { min: 0, what: "amount" }); if (!q.ok) throw new Refused(`Row ${r.row} of “${sh.name}” (${r.item}): ${q.why} Nothing was loaded.`); amount.set(r, q.n);
        const rs = r.required === null || r.required === undefined ? "" : String(r.required).trim();
        const rq = rs === "" ? null : wholeNumber(rs, { min: 0, what: "required amount" });
        if (rq && !rq.ok) throw new Refused(`Row ${r.row} of “${sh.name}” (${r.item}): the required amount: ${rq.why} Nothing was loaded.`);
        reqd.set(r, rq ? rq.n : null);
        const nm = cleanItemName(String(r.item ?? "")).replace(/\s+/g, " ").trim();
        if (!nm) throw new Refused(`Row ${r.row} of “${sh.name}” has no item name. Nothing was loaded.`);
        if (mixedScript(nm) && !r.waits && !r.check) throw new Refused(`Row ${r.row} of “${sh.name}” (${nm}): the name mixes alphabets, so it can only load marked “to check”. Nothing was loaded.`);
        named.set(r, nm);
      }
      const msgs: any[] = [];
      const by = p.id;
      const norm = nameKey;                                                           // B137: decimal points count
      const bagIds = new Map<string, string>();
      const itemIds = new Map(this.door.records("item").filter(i => i.state === "Active").map(i => [norm(String(i.name)), i.id] as const));
      // B107/B133: controlled drugs compared with units unified and decimal points kept; a name only near one also waits
      const cdItems = this.door.records("item").filter(i => i.controlled === true);   // B35: archived ones too
      const controlledNames = new Set(cdItems.map(i => controlledKey(String(i.name))));
      const nearNames = new Set(cdItems.map(i => nearKey(String(i.name))).filter(Boolean));
      const isControlledName = (s: string) => [s, foldLookalikes(s)].some(x => controlledNames.has(controlledKey(x)) || nearNames.has(nearKey(x)));   // B161: lookalike letters too
      // B358: a drug whose rows wait for the Head Doctor (another load's rows still waiting, or rows of this list that wait) is
      // never loaded as ordinary stock: its other rows wait too (same drug by sameDrugKey)
      const waitKeys = new Set([...this.door.records("importwait").filter(w => w.state === "Active").map(w => sameDrugKey(String(w.item ?? ""))),
        ...plan.sheets.filter(sh => sh.target.kind !== "skip").flatMap(sh => sh.rows).filter(r => r.waits).map(r => sameDrugKey(String(named.get(r) ?? r.item ?? "")))].filter(Boolean));
      const lines = this.door.records("line").filter(l => l.state === "Active");
      let loaded = 0, waiting = 0;
      for (const s of plan.sheets) {
        if (s.target.kind === "skip") continue;
        let placeId: string;
        if (s.target.kind === "place") { const pl = this.door.get("location", s.target.id); if (!pl || pl.state !== "Active") throw new Refused(`The place for “${s.name}” isn't in use any more. Nothing was loaded.`); placeId = pl.id; }
        else {
          const k = norm(s.target.name);
          placeId = bagIds.get(k) ?? "";
          if (!placeId) { placeId = newRecordId(); bagIds.set(k, placeId); msgs.push({ recordType: "location", recordId: placeId, op: "create", data: { name: s.target.name, kind: "bag" }, by }); }
        }
        for (const r of s.rows) {
          const nm = named.get(r) ?? String(r.item);                                  // B161: the cleaned name
          if (r.waits) {
            waiting++;
            const note = [r.check, r.near].filter(Boolean).join("; ");                 // B101; B133: a near name is a question for the Head Doctor
            msgs.push({ recordType: "importwait", op: "create", data: { item: nm, itemId: r.itemId, unit: r.unit, locationId: placeId, qty: amount.get(r), lot: r.lot, expiry: r.expiry, required: reqd.get(r) ?? null, month: r.month, file: fileName, sheet: r.sheet, row: r.row, why: r.waits, ...(note ? { toCheck: note } : {}), ...(r.near ? { near: r.near } : {}) }, by });
            continue;
          }
          if (isControlledName(nm)) throw new Refused(`${nm} is a controlled drug: it can only wait for a doctor. Nothing was loaded.`);
          if (waitKeys.has(sameDrugKey(nm))) throw new Refused(`${nm} waits for a doctor as a controlled drug (marked in a stock list): its rows can only wait too. Nothing was loaded.`);
          let itemId = r.itemId ?? itemIds.get(norm(nm)) ?? null;
          if (!itemId) { itemId = newRecordId(); itemIds.set(norm(nm), itemId); const itemNo = nextNumber("I", [...this.door.records("item"), ...msgs.filter(m => m.recordType === "item").map(m => ({ id: m.recordId, ...m.data }))], "itemNo", 4); msgs.push({ recordType: "item", recordId: itemId, op: "create", data: { itemNo, name: nm, categoryId: null, unit: r.unit, controlled: false }, by }); }
          else if (this.door.get("item", itemId)?.controlled === true) throw new Refused(`${nm} is a controlled drug: it can only wait for a doctor. Nothing was loaded.`);
          const same = lines.find(l => l.itemId === itemId && l.locationId === placeId && String(l.lot ?? "").trim().toLowerCase() === r.lot.trim().toLowerCase() && String(l.expiry ?? "") === String(r.expiry ?? ""));
          if (same) { msgs.push({ recordType: "line", recordId: same.id, op: "count", data: { qty: amount.get(r), basedOn: same.lastCountAt ?? null, from: fileName }, by }); if (r.check || same.toCheck) msgs.push({ recordType: "line", recordId: same.id, op: "set", data: { toCheck: r.check ?? null }, by }); }   // B106: a clean row clears the old mark
          else msgs.push({ recordType: "line", op: "create", data: { itemId, locationId: placeId, qty: amount.get(r), required: reqd.get(r) ?? null, lot: r.lot, expiry: r.expiry, ...(r.check ? { toCheck: r.check } : {}) }, by });
          loaded++;
        }
      }
      if (!loaded && !waiting) throw new Refused("There is nothing to load (every sheet is skipped). Nothing was loaded.");
      msgs.push({ recordType: "event", op: "create", data: { what: "imported a stock list", file: fileName, ...(hash ? { hash } : {}), lines: loaded, waiting, ...((plan.leftOut ?? plan.skipped) ? { leftOut: plan.leftOut ?? plan.skipped } : {}) }, by });   // B106: left-out rows counted
      await this.kept.applyAll(msgs);
      return { loaded, waiting, newBags: bagIds.size };
    });
  }

  /** B295 (hostile round 6): something the load with this log note made is still here (its waiting rows, or an item, line or bag
   *  not archived; a waiting row in any state): then no restore took it out (for example one made on a computer that had not yet seen the load). Old data
   *  without save marks: unknown, false. */
  private loadStillHere(eventId: string): boolean {
    const all = this.door.messages();
    const note = all.find(c => c.recordType === "event" && c.op === "create" && c.recordId === eventId);
    const key = note ? saveOf(note) : null; if (!note || !key) return false;
    // a waiting row is never taken out by a restore (B245): answered or not, it stays the load's (seed 300070: answered, then the
    // same list again after a restore of an older backup doubled the controlled drug)
    const stays = (t: string, r: StoredRecord | undefined) => !!r && (t === "importwait" || r.state === "Active");
    return all.some(c => saveOf(c) === key && c.device === note.device && c.op === "create" && c.recordType !== "event" && stays(c.recordType, this.door.get(c.recordType, c.recordId)));
  }
  /** B282 (hostile round 6): a moment as the base's date and time, in the country's date style (never UTC, never ISO). */
  baseDate(at: number): string {
    const s = this.door.get("settings", "base");
    const tz = String(s?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);
    return `${formatCalendarDate(todayIn(tz, at), s?.dateStyle === "short" ? "short" : "long")} at ${formatTimeIn(at, tz)}`;
  }
  /** B221: the earlier loading of a file with this content (its hash), or null. */
  loadedBefore(hash: string): { file: unknown; at: unknown; who: string } | null {
    if (!hash) return null;
    const ev = this.door.records("event");
    const e = ev.filter(x => x.what === "imported a stock list" && x.hash === hash).sort((a, b) => Number(b.createdAt) - Number(a.createdAt))[0];
    if (!e) return null;
    // B295 (hostile round 6): a restore since then undid the load only if the backup it restored did NOT hold that load (the restore
    // names the loads its backup held); an older restore without that list may have taken it out
    if (ev.some(x => loadUndoneBy(x, e)) && !this.loadStillHere(e.id)) return null;
    const by = e.createdBy ?? e.by;
    return { file: e.file, at: e.createdAt, who: by ? String(this.door.get("person", String(by))?.name ?? "") : "" };
  }

  /** B76: a “to check” mark from the trial's loading is cleared once someone has checked the line (a stock change: A9 rule). */
  markChecked(actor: StoredRecord, lineId: string) {
    return this.one(async () => {
      const me = this.allowed(actor, "changeStock");
      const l = this.line(lineId); if (!l.toCheck) return false;
      await this.kept.apply({ recordType: "line", recordId: lineId, op: "set", data: { toCheck: null }, by: me.id });
      return true;
    });
  }

  /** F8.3: edit a line. The place can't be changed here (use Move). Only what changed is saved, so the log shows old → new. */
  editLine(actor: StoredRecord, lineId: string, v: LineValues & { locationId?: unknown }) {
    return this.one(async () => {
      const me = this.allowed(actor, "changeStock");
      const l = this.line(lineId);
      if (v.locationId !== undefined && v.locationId !== l.locationId) throw new Refused("The place can't be changed here. Use Move.");
      const clean = this.values(v);
      if (this.controlled(l) && clean.qty !== Number(l.qty)) throw new Refused(InventoryStore.CD_REGISTER);
      if (clean.qty !== Number(l.qty)) this.notSameDrug(String(l.itemId));          // B215
      const changed = Object.fromEntries(Object.entries(clean).filter(([k, x]) => (l[k] ?? null) !== x));
      if (!Object.keys(changed).length) return false;
      await this.kept.apply({ recordType: "line", recordId: lineId, op: "set", data: changed, by: me.id });
      return true;
    });
  }

  /** F8.2: move all or part of a line. It joins a matching line (same item, place, lot and expiry) or starts a new one without a required amount. */
  move(actor: StoredRecord, lineId: string, toLocationId: string, qty: unknown) {
    return this.one(async () => {
      const me = this.allowed(actor, "changeStock");
      const l = this.line(lineId);
      if (l.state !== "Active") throw new Refused("Bring it back to this place first.");
      if (this.controlled(l)) throw new Refused(InventoryStore.CD_REGISTER);
      this.notSameDrug(String(l.itemId));                                           // B215
      if (toLocationId === l.locationId) throw new Refused("Pick a different place to move to.");
      this.place(toLocationId);
      const q = wholeNumber(qty, { min: 1, max: Number(l.qty) }); if (!q.ok) throw new Refused(q.why);
      const dest = matchingLine(this.door.records("line"), l, toLocationId);
      const destId = dest ? dest.id : newRecordId();
      const msgs: any[] = [{ recordType: "line", recordId: lineId, op: "delta" as const, data: { field: "qty", by: -q.n, moveTo: destId }, by: me.id }];
      if (!dest) msgs.push({ recordType: "line", recordId: destId, op: "create" as const, data: { itemId: l.itemId, locationId: toLocationId, qty: 0, required: null, lot: l.lot ?? "", expiry: l.expiry ?? null } as any, by: me.id });
      msgs.push({ recordType: "line", recordId: destId, op: "delta" as const, data: { field: "qty", by: q.n, moveFrom: lineId } as any, by: me.id });
      // Q24 = C: a line emptied by the move stays at 0 if it says what the place must carry (required amount / reorder level),
      // so the bag keeps showing it as missing; with no amount set it had no job, so it is archived — in the same save.
      const emptied = q.n === Number(l.qty);
      const archived = emptied && (l.required === null || l.required === undefined);
      if (archived) msgs.push({ recordType: "line", recordId: lineId, op: "archive" as const, data: {}, by: me.id });
      await this.kept.applyAll(msgs);
      return { destId, joined: !!dest, archived };
    });
  }

  /** F8.4 archive / reactivate (Work and Manage, F2.7). An item can be archived once none of its lines are in use. */
  archive(actor: StoredRecord, type: "line" | "item", id: string) {
    return this.one(async () => {
      const me = this.allowed(actor, "archiveStock");
      const r = type === "line" ? this.line(id) : this.item(id);
      if (r.state !== "Active") return;
      if (type === "line" && this.controlled(r) && Number(r.qty) !== 0) throw new Refused(InventoryStore.CD_REGISTER);   // B35: archiving would take it off the shelves
      if (type === "line" && Number(r.qty) !== 0) this.notSameDrug(String(r.itemId));   // B215
      if (type === "item") {
        const n = this.door.records("line").filter(l => l.itemId === id && l.state === "Active").length;
        if (n) throw new Refused(`${String(r.name)} still has ${n} ${n === 1 ? "line" : "lines"} in use. Archive or move them first.`);
      }
      // B394 (final normal-use round 6): the required amount (reorder level) is what the place must carry of the item (B386: judged over
      // all its lines there). Archiving the line that holds it while another line of the item stays in that place (an emptied expired
      // lot next to the new lot) passes it to that line, in the same save, so the bag doesn't forget it must carry it. Archiving the
      // item's only line in a place takes the item off that place's list, as before.
      const req = type === "line" && r.required !== null && r.required !== undefined && !Number.isNaN(Number(r.required)) ? Number(r.required) : null;
      const rest = req === null ? [] : this.door.records("line").filter(l => l.id !== id && l.state === "Active" && l.itemId === r.itemId && l.locationId === r.locationId);
      const has = (l: StoredRecord) => l.required !== null && l.required !== undefined && !Number.isNaN(Number(l.required));
      const heir = rest.length && !rest.some(l => has(l) && Number(l.required) >= req!)
        ? [...rest].sort((a, b) => Number(b.qty) - Number(a.qty) || String(a.expiry ?? "9999").localeCompare(String(b.expiry ?? "9999")) || (a.id < b.id ? -1 : 1))[0] : null;
      const msgs: any[] = [{ recordType: type, recordId: id, op: "archive", data: {}, by: me.id }];
      if (heir) msgs.push({ recordType: "line", recordId: heir.id, op: "set", data: { required: req }, by: me.id });
      await this.kept.applyAll(msgs);
      return heir ? { carriedTo: heir.id, required: req } : null;
    });
  }
  restore(actor: StoredRecord, type: "line" | "item", id: string) {
    return this.one(async () => {
      const me = this.allowed(actor, "archiveStock");
      const r = type === "line" ? this.line(id) : this.item(id);
      if (r.state === "Active") return;
      if (type === "line" && this.door.get("item", String(r.itemId))?.state !== "Active") throw new Refused("Bring the item back first.");
      if (type === "line" && this.controlled(r) && Number(r.qty) !== 0) throw new Refused(InventoryStore.CD_REGISTER);   // B35: restoring would put it back on the shelves
      if (type === "line" && Number(r.qty) !== 0) this.notSameDrug(String(r.itemId));   // B215
      await this.kept.apply({ recordType: type, recordId: id, op: "restore", data: {}, by: me.id });
    });
  }

  // ---- B506 (Q124 = A, 11 Dec 2026): "Delete item" in one step, whatever the stock; kept in history; "Bring back" ----
  /** The item and every place it is in leave all lists in one save. A controlled drug goes through the register (deleteDrug). */
  deleteItem(actor: StoredRecord, itemId: string) {
    return this.one(async () => {
      const me = this.allowed(actor, "archiveStock");
      const r = this.item(itemId);
      if (r.state !== "Active") return;
      if (r.controlled === true) throw new Refused("A doctor deletes a controlled drug: its stock goes through the register.");
      const lines = this.door.records("line").filter(l => l.itemId === itemId && l.state === "Active");
      if (lines.some(l => Number(l.qty) !== 0)) this.notSameDrug(itemId);   // B215
      await this.kept.applyAll([...lines.map(l => ({ recordType: "line" as const, recordId: l.id, op: "archive" as const, data: {}, by: me.id })),
        { recordType: "item" as const, recordId: itemId, op: "archive" as const, data: {}, by: me.id }]);
    });
  }
  /** A deleted item comes back with the places (and amounts) it had when it was deleted. */
  bringBack(actor: StoredRecord, itemId: string) {
    return this.one(async () => {
      const me = this.allowed(actor, "archiveStock");
      const r = this.item(itemId);
      if (r.state === "Active") return;
      if (r.controlled === true && !mayApprove(me)) throw new Refused("Only a doctor brings back a controlled drug.");
      const lines = this.door.deletedWithItem(itemId).map(id => this.door.get("line", id))
        .filter((l): l is StoredRecord => !!l && l.state !== "Active" && this.door.get("location", String(l.locationId))?.state === "Active");
      if (lines.some(l => Number(l.qty) !== 0)) this.notSameDrug(itemId);
      await this.kept.applyAll([{ recordType: "item" as const, recordId: itemId, op: "restore" as const, data: {}, by: me.id },
        ...lines.map(l => ({ recordType: "line" as const, recordId: l.id, op: "restore" as const, data: {}, by: me.id }))]);
    });
  }

  /** Why this can't be deleted for good, or null if it can (F2.7: Manage, a mistake, within 24 hours; an item only without lines). */
  deleteProblem(actor: StoredRecord, type: "line" | "item", id: string): string | null {
    const p = this.door.get("person", actor.id);
    const r = this.door.get(type, id);
    if (!p || p.state !== "Active" || !r) return "Not found.";
    const ok = checkDelete(type, r, p as any, this.door.now(), createArrival(this.door, type, id)); if (!ok.ok) return ok.why;   // B283
    const clin = stockRefusal(p); if (clin) return clin;                                     // A9: deleting stock is a stock change
    if (type === "line" && this.controlled(r) && Number(r.qty) !== 0) return InventoryStore.CD_REGISTER;   // B35
    if (type === "line" && Number(r.qty) !== 0) { const why = this.sameDrugProblem(String(r.itemId)); if (why) return why; }   // B215, B261
    if (registerNamesStock(this.door.records("cdline") as any, type, id)) return `The controlled-drug register names this ${type === "item" ? "drug" : "line"}, so it can't be deleted. Archive it instead.`;   // B178
    if (type === "item") {
      const n = this.door.records("line").filter(l => l.itemId === id).length;
      if (n) return `${String(r.name)} still has ${n} ${n === 1 ? "line" : "lines"} (archived ones count too). Delete or archive those instead.`;
    }
    return null;
  }
  deleteMistake(actor: StoredRecord, type: "line" | "item", id: string) {
    return this.one(async () => {
      const why = this.deleteProblem(actor, type, id); if (why) throw new Refused(why);
      await this.kept.apply({ recordType: type, recordId: id, op: "delete", data: { reason: "mistake" }, by: actor.id });
    });
  }
}
