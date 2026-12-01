// Q72 = A (B250, B251, B299): one record for a controlled drug. The shelf number of each stock line of a controlled drug is worked
// out from the register lines (per place); nothing else changes it. The rules still check every booking as before (a take-out names
// its stock line and amount), but the number shown on the shelf is the register's, so two computers can never make the register and
// the shelves disagree: there is only one record.
//
// How each register line moves the shelves (the same as the register's own balance, core `cdDelta`):
// - in, a correction naming a stock line: onto that line; out (not a request): off its line; a request: off its line once a doctor
//   approves it; moved: off one line, onto the other (no change in the balance);
// - an opening, or a correction that names no stock line (made when a drug becomes controlled, or at an import count): spread over
//   the drug's lines as the shelves held them at that moment (the register's opening comes from what was counted then); whatever
//   the register line says beyond that goes onto the drug's fullest line, so the shelves always add up to the register.
// Existing data is converted the same way on every computer, the moment it is folded: nothing is written, the numbers are worked out.
// A drug with no register line at all (data from before F12) keeps its shelves until a doctor opens its register. Ordinary stock is
// never touched. Only the set of kept changes decides, so every computer gets the same numbers.
import { ledger, balanceOf, cdDelta, type Change, type StoredRecord, type CdLine, type CdDecision } from "@md/core";
import type { Tables } from "./fold";

export class CdShelves {
  /** what the register has moved on each stock line so far (by stock line id) */
  private eff = new Map<string, number>();
  /** drugs with a register (at least one kept register line) */
  private under = new Set<string>();
  /** register lines answered already (a request counts once, on its first answer) */
  private decided = new Set<string>();
  /** an opening (or a correction naming no line) that came before any stock line of its drug (old data, the DEMO data): spread when
   *  the first line comes */
  private pending = new Map<string, number>();
  constructor(private records: Tables) {}

  private add(lineId: unknown, n: number) { if (typeof lineId === "string" && lineId && n) this.eff.set(lineId, (this.eff.get(lineId) ?? 0) + n); }
  private linesOf(itemId: string): StoredRecord[] {
    const out: StoredRecord[] = [];
    for (const l of this.records.get("line")?.values() ?? []) if (String(l.itemId) === itemId) out.push(l);
    return out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  /** what the shelves hold on a line now (an archived line holds nothing) */
  private held = (l: StoredRecord) => (l.state === "Active" ? Number(l.qty) || 0 : 0);
  /** the line that takes what doesn't fit: the fullest line in use, then by id */
  private spare(ls: StoredRecord[]): StoredRecord | undefined {
    let best: StoredRecord | undefined;
    for (const l of ls) {
      if (!best) { best = l; continue; }
      const a = l.state === "Active" ? 1 : 0, b = best.state === "Active" ? 1 : 0;
      if (a > b || (a === b && this.held(l) > this.held(best))) best = l;
    }
    return best;
  }
  /** moves the lines of a drug by `q` in all, so each line holds what the shelves hold now (`held`); the rest onto the spare line */
  private spread(itemId: string, q: number) {
    const ls = this.linesOf(itemId);
    if (!ls.length) { this.pending.set(itemId, (this.pending.get(itemId) ?? 0) + q); return; }
    q += this.pending.get(itemId) ?? 0; this.pending.delete(itemId);
    let sum = 0;
    for (const l of ls) { const d = this.held(l) - (this.eff.get(l.id) ?? 0); this.add(l.id, d); sum += d; }
    const s = this.spare(ls); if (s) this.add(s.id, q - sum);
  }

  /** After a save the rules kept (`applied`: its parts that changed something), in the order of checking. */
  after(applied: Change[]): void {
    const touched = new Set<string>();
    const touch = (id: string) => { touched.add(id); };
    const made = new Set<string>(), spreads: [string, number][] = [];
    for (const c of applied) {
      if (c.recordType === "cdline" && c.op === "create") {
        const l = this.records.get("cdline")?.get(c.recordId) as unknown as CdLine | undefined; if (!l) continue;
        const item = String(l.itemId); this.under.add(item); touch(item); made.add(item);
        const q = Number(l.qty) || 0;
        switch (l.kind) {
          case "in": this.add(l.lineId, cdDelta(l)); break;
          case "out": if (l.how !== "request") this.add(l.lineId, cdDelta(l)); break;
          case "moved": this.add(l.fromLineId, -Math.abs(q)); this.add(l.toLineId, Math.abs(q)); break;
          case "correction": if (typeof l.lineId === "string" && l.lineId) this.add(l.lineId, q); else spreads.push([item, q]); break;
          default: spreads.push([item, cdDelta(l)]);   // opening
        }
      } else if (c.recordType === "cddecision" && c.op === "create") {
        const d = this.records.get("cddecision")?.get(c.recordId) as unknown as CdDecision | undefined;
        if (!d || (d.decision !== "approve" && d.decision !== "refuse") || this.decided.has(d.cdlineId)) continue;
        this.decided.add(d.cdlineId);
        const l = this.records.get("cdline")?.get(d.cdlineId) as unknown as CdLine | undefined;
        if (d.decision === "approve" && l && l.kind === "out" && l.how === "request") { this.add(l.lineId, cdDelta(l)); touch(String(l.itemId)); }
      } else if (c.recordType === "item" && (c.op === "create" || c.op === "set") && c.data?.controlled === true) touch(c.recordId);
      // a stock change of a line of a drug with a register (old data, the DEMO side folded change by change): the shelf shows the register
      else if (c.recordType === "line" && c.op !== "create" && this.under.size) { const l = this.records.get("line")?.get(c.recordId); if (l && this.under.has(String(l.itemId))) touch(String(l.itemId)); }
      else if (c.recordType === "line" && c.op === "create" && this.pending.has(String(c.data?.itemId))) { const item = String(c.data.itemId); touch(item); made.add(item); spreads.push([item, 0]); }
    }
    if (!touched.size) return;
    for (const [item, q] of spreads) this.spread(item, q);
    // a drug made controlled again with no register line in the same save (its register already agreed): the shelves as they are
    for (const item of touched) if (!made.has(item) && this.under.has(item) && this.records.get("item")?.get(item)?.controlled === true && applied.some(c => c.recordType === "item" && c.recordId === item)) this.spread(item, 0);
    for (const item of touched) this.show(item);
  }
  /** the shelves of a controlled drug with a register: the register's numbers (a line holding some is in use) */
  private show(item: string): void {
    if (!this.under.has(item) || this.records.get("item")?.get(item)?.controlled !== true) return;
    const t = this.records.get("line"); if (!t) return;
    for (const l of this.linesOf(item)) {
      const v = this.eff.get(l.id) ?? 0;
      if (Number(l.qty) !== v || (v !== 0 && l.state !== "Active")) t.set(l.id, { ...l, qty: v, ...(v !== 0 ? { state: "Active" } : {}) });
    }
  }
  /** At the end: every controlled drug's shelves add up to its register balance exactly (a register line naming a stock line that
   *  isn't there, or answered twice in old data, still counts: onto the spare line). */
  finish(): void {
    const lines = [...(this.records.get("cdline")?.values() ?? [])] as unknown as CdLine[];
    const decisions = [...(this.records.get("cddecision")?.values() ?? [])] as unknown as CdDecision[];
    for (const item of this.under) {
      if (this.records.get("item")?.get(item)?.controlled !== true) continue;
      const ls = this.linesOf(item);
      const bal = balanceOf(ledger(lines, decisions, item));
      let sum = 0; for (const l of ls) sum += this.eff.get(l.id) ?? 0;
      const s = this.spare(ls.map(l => ({ ...l, qty: this.eff.get(l.id) ?? 0 }))); if (s) this.add(s.id, bal - sum);
      this.show(item);
    }
  }
}
