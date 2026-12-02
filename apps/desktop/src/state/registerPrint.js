// Q73 = A (B253): the controlled-drug register printed (or saved as a PDF) and as a spreadsheet, for an inspector, the Head
// Doctor or REACH's management. Per drug (one or several), for a chosen period (base calendar dates, both days included).
// Every column the register screen has: date and time, what, amount, balance after, place, lot, who, witness (and whether she
// confirmed), approving doctor, notes; late entries and refused (not counted) lines are marked.
// Plain JavaScript without the screens: the page is made here, main.cjs only prints it (no script runs in it).
import { csvCell, todayIn, formatCalendarDate, formatTimeIn } from "@md/core";

const KIND = { opening: "Opening", in: "In", out: "Out", moved: "Moved", correction: "Correction" };
const HOW = { self: "took it out personally", pin: "in the room (PIN)", remote: "from own device", after: "approved afterwards" };
const STATUS = { pending: "waiting for a doctor", emergency: "emergency, waiting for a doctor", queried: "emergency, asked about", refused: "refused" };
export const PRINT_COLUMNS = ["Date and time", "What", "Amount", "Balance after", "Place", "Lot", "Expiry", "Who", "Witness", "Approving doctor", "Notes", "Marked"];

/** Q74 = A: whether the witness confirmed the line herself (the register store's word for it, when it has one). */
export function witnessWords(r, witnessName) {
  if (!r.line.witness) return "";
  const st = r.witnessed ?? r.line.witnessed ?? null;
  return st === "confirmed" ? `${witnessName} (witnessed and confirmed)` : st === "to confirm" ? `${witnessName} (witness to confirm)` : witnessName;
}

/**
 * The rows to print: per drug, oldest first, the register lines and the refused lines dated in [from, to] (base calendar dates).
 * ctx: { door, reg, timeZone, dateStyle, lossIds }.
 */
export function registerRows(ctx, drugIds, from, to) {
  const { door, reg, timeZone } = ctx;
  const dateStyle = ctx.dateStyle === "short" ? "short" : "long";
  const when = (at) => `${formatCalendarDate(todayIn(timeZone, at), dateStyle)}, ${formatTimeIn(at, timeZone)}`;
  const inRange = (at) => { const d = todayIn(timeZone, at); return (!from || d >= from) && (!to || d <= to); };
  const name = (id) => id ? String(door.get("person", id)?.name ?? id) : "";
  const nm = (r, k, id) => (r.names && r.names[k]) || name(id);
  const place = (lineId) => { if (lineId === undefined || lineId === null || lineId === "") return "all places"; const l = door.get("line", String(lineId)); const n = l ? door.get("location", String(l.locationId))?.name : null; return n ? String(n) : "no place"; };
  const out = [];
  for (const id of drugIds) {
    const drug = door.get("item", id); if (!drug) continue;
    const rows = [];
    for (const r of reg.ledger(id)) {
      if (!inRange(r.at)) continue;
      const late = typeof reg.lateNote === "function" ? reg.lateNote(r) : null;
      const loss = ctx.lossIds && ctx.lossIds.has(`cdline:${r.line.id}`) ? (ctx.lossNotes && ctx.lossNotes.get(`cdline:${r.line.id}`)) || "made after a right was lost: check" : null;
      const notes = [String(r.line.reason ?? ""), r.line.ref ? `corrects the line of ${when(door.get("cdline", r.line.ref)?.createdAt)}` : "", ...r.queries.map(q => `${name(q.createdBy)} asked: “${q.note}”`)].filter(Boolean).join(" · ");
      rows.push({
        at: r.at, when: when(r.at),
        what: KIND[r.line.kind] + (STATUS[r.status] ? ` (${STATUS[r.status]})` : ""),
        amount: r.line.kind === "correction" ? (r.line.qty > 0 ? "+" : "") + r.line.qty : String(r.line.qty),
        balance: r.balance === null ? "" : String(r.balance),
        place: (r.place ?? place(r.line.lineId)) + (r.toPlace ? ` → ${r.toPlace}` : ""),
        lot: r.lot || "", expiry: r.expiry ? formatCalendarDate(String(r.expiry).slice(0, 10), dateStyle) : "",
        who: nm(r, "by", r.line.createdBy),
        witness: witnessWords(r, nm(r, "witness", r.line.witness)),
        doctor: r.doctor ? `${nm(r, "doctor", r.doctor)}${r.line.kind === "correction" ? " (made the correction)" : r.line.kind === "opening" ? " (opened the register)" : HOW[r.how] ? ` (${HOW[r.how]})` : ""}` : "",
        notes, marked: [late, loss].filter(Boolean).join(" · "), refused: false,
      });
    }
    for (const x of typeof reg.refusedLines === "function" ? reg.refusedLines(id) : []) {
      if (!inRange(x.at)) continue;
      rows.push({
        at: x.at, when: when(x.at),
        what: x.what === "decision" ? (x.decision === "approve" ? "Approval" : x.decision === "refuse" ? "Refusal" : "Doctor's answer") : x.what === "stock" ? "Stock change" : KIND[x.kind] ?? "Line",
        amount: Number.isFinite(x.qty) ? String(x.qty) : "", balance: "", place: "", lot: "", expiry: "",
        who: String(x.byName ?? ""), witness: "", doctor: "", notes: String(x.reason ?? ""),
        marked: `${x.setAside ? "set aside" : "not counted"}: ${x.why}`, refused: true,
      });
    }
    rows.sort((a, b) => a.at - b.at);
    // B417 (Q83): the names the drug had before a doctor renamed it, so the printed register still reads with its older lines
    const earlier = typeof reg.earlierNames === "function" ? reg.earlierNames(id).map(e => `${e.name} (until ${when(e.at)}${e.by ? `, renamed by ${e.by}` : ""})`) : [];
    out.push({ drug: { id, name: String(drug.name), unit: String(drug.unit ?? ""), earlier }, rows, balanceNow: reg.balance(id) });
  }
  return out;
}

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** The printable page (no script; main.cjs prints it with scripts switched off). meta: { baseName, period, printedBy, printedOn }. */
export function registerHtml(groups, meta) {
  const head = PRINT_COLUMNS.map(c => `<th>${esc(c)}</th>`).join("");
  const keys = ["when", "what", "amount", "balance", "place", "lot", "expiry", "who", "witness", "doctor", "notes", "marked"];
  const body = groups.map(g => `<section><h2>${esc(g.drug.name)}${g.drug.unit ? ` <small>(${esc(g.drug.unit)})</small>` : ""}</h2>
${g.drug.earlier && g.drug.earlier.length ? `<p class="sub">Earlier name: ${g.drug.earlier.map(esc).join("; ")}</p>` : ""}<p class="sub">${esc(meta.period)} · ${g.rows.length} ${g.rows.length === 1 ? "line" : "lines"} · balance now ${esc(g.balanceNow)}</p>
${g.rows.length ? `<table><thead><tr>${head}</tr></thead><tbody>${g.rows.map(r => `<tr class="${r.refused ? "refused" : r.marked ? "marked" : ""}">${keys.map(k => `<td class="c-${k}">${k === "what" && r.refused ? `<s>${esc(r[k])}</s>` : esc(r[k])}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="none">No register lines in this period.</p>`}</section>`).join("\n");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>Controlled-drug register</title>
<style>body{font:9pt -apple-system,system-ui,"Segoe UI",sans-serif;color:#000;margin:0}h1{font-size:14pt;margin:0 0 2pt}h2{font-size:11pt;margin:14pt 0 2pt}small{font-weight:normal}.sub,.top{color:#333;margin:0 0 6pt}table{border-collapse:collapse;width:100%}th,td{border:0.5pt solid #888;padding:2pt 3pt;text-align:left;vertical-align:top}th{background:#eee}thead{display:table-header-group}tr{page-break-inside:avoid}.c-amount,.c-balance{text-align:right;white-space:nowrap}.c-when{white-space:nowrap}tr.refused td{color:#555}tr.marked td.c-marked,tr.refused td.c-marked{font-weight:bold}.none{color:#555;font-style:italic}</style></head>
<body><h1>Controlled-drug register</h1><p class="top">${esc(meta.baseName)} · ${esc(meta.period)} · printed by ${esc(meta.printedBy)} on ${esc(meta.printedOn)}</p>
${body}</body></html>`;
}

/** The same rows as a spreadsheet (.csv): formulas never run (csvCell), one header line, the drug on every line. */
export function registerCsv(groups) {
  const lines = [["Drug", "Unit", ...PRINT_COLUMNS].map(csvCell).join(",")];
  for (const g of groups) for (const r of g.rows) lines.push([g.drug.name, g.drug.unit, r.when, r.what, r.amount, r.balance, r.place, r.lot, r.expiry, r.who, r.witness, r.doctor, r.notes, r.marked].map((v, i) => (i === 4 || i === 5) && typeof v === "string" && /^[+-]?\d+(\.\d+)?$/.test(v) ? Number(v) : v).map(csvCell).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n";
}
