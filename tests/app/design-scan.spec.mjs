// Design scan (9 Dec 2026): photographs every screen, state and box of the program at 1470, 1240 and 900 px, as Cara (Management),
// Anna (nurse) and Dr Ben (doctor), and measures what the screen check (layout-rules) does not: controls that move between screens
// (D12), the same thing said twice (D13), left edges (D4.1), one filled button per area (D1.3), the same button in different styles,
// numbers not on the right (D2.3), date styles (D5.4), sentence case, cut text, text on top of text, short labels breaking inside
// boxes, contrast (D10.1) and the focus ring (D10.2). It never fails: it writes findings.json and the photos for a person to look at.
// Made-up DEMO data only, in a temporary folder.
import { test, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_TRANSLATED: "" };
const SIZES = [[1470, 920], [1240, 820], [900, 720]];
const OUT = process.env.MD_SCAN_OUT || "/private/tmp/claude-501/s/431930655763/scratchpad/design";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let app = null;
test.setTimeout(1800000);
test.afterEach(async () => { if (app) await Promise.race([app.close().catch(() => {}), sleep(8000)]); app = null; });

// everything measured on the screen shown now
const measure = (opts) => {
  const out = []; const seen = new Set(); const once = (m) => { if (!seen.has(m)) { seen.add(m); out.push(m); } };
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const txt = (e) => String(e?.innerText ?? "").replace(/\s+/g, " ").trim();
  const nm = (e) => `${e.tagName.toLowerCase()}${[...e.classList].map(c => "." + c).join("")}`;
  const dlg = document.querySelector(".dialog");
  const root = opts.dialog && dlg ? dlg : document.body;
  // 1 short labels that break, including inside boxes (the screen check skips .dialog)
  const LABELS = "th, .badge, .btn, button, label, .nav button, .logo .name, .topbar h1, .crumb, .att b, .appcard-name, .stat .k, td.c-num, td.c-date, .part, .tab, [role=tab], .sync, h2, h3, .navlabel, .dialog-foot span b, .seg button, .lib-path, .k";
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.nodeValue.replace(/\s+/g, " ").trim(); if (t.length < 2 || t.length > 40) continue;
    const el = n.parentElement; const host = el.closest(LABELS); if (!host || el.closest(".rowlink, .linkish, textarea, input, select, p")) continue;
    if (!vis(el)) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const tops = new Set([...r.getClientRects()].filter(x => x.width > 1 && x.height > 1).map(x => Math.round(x.top / 3)));
    if (tops.size > 1) once(`label breaks: “${t}” in ${nm(host)}`);
  }
  // 2 cut text (ellipsis or hidden overflow) – D8.2 / D5.1
  for (const el of root.querySelectorAll("*")) { if (!vis(el) || !el.childNodes.length) continue; const cs = getComputedStyle(el);
    if ((cs.textOverflow === "ellipsis" || cs.overflowX === "hidden" || cs.overflow === "hidden") && el.scrollWidth > el.clientWidth + 2 && [...el.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim()))
      once(`text cut: “${txt(el).slice(0, 50)}” (${nm(el)} ${el.clientWidth}/${el.scrollWidth} px)`); }
  // 3 text on top of other text
  const rects = []; const w2 = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w2.nextNode(); n; n = w2.nextNode()) { if (!n.nodeValue.trim()) continue; const el = n.parentElement; if (!vis(el) || el.closest("option, select, .overlay") && !opts.dialog) continue;
    const r = document.createRange(); r.selectNodeContents(n); for (const x of r.getClientRects()) if (x.width > 2 && x.height > 2) rects.push({ x, el, t: n.nodeValue.trim() }); if (rects.length > 900) break; }
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const a = rects[i].x, b = rects[j].x;
    const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 3 && oy > 4 && rects[i].el !== rects[j].el && !rects[i].el.contains(rects[j].el) && !rects[j].el.contains(rects[i].el)) once(`text on text: “${rects[i].t.slice(0, 25)}” / “${rects[j].t.slice(0, 25)}”`); }
  // 4 more than one filled button per area (D1.3)
  const areas = new Map();
  for (const b of root.querySelectorAll(".btn.primary, .btn.ok-fill, .btn.danger-fill")) { if (!vis(b)) continue;
    const a = b.closest(".dialog-foot, .dialog, .panel, .topbar, .savebar, .lib-toolbar, .prof-head, .filters, .pane, .att, .content > div") || document.body;
    if (!areas.has(a)) areas.set(a, []); areas.get(a).push(txt(b)); }
  for (const [a, l] of areas) if (l.length > 1) once(`${l.length} filled buttons in one area (${nm(a)}): ${l.join(" | ")}`);
  // 5 buttons: label → style, for "same job, different look" across screens
  const buttons = [...root.querySelectorAll("button.btn, a.btn")].filter(vis).map(b => [txt(b).replace(/\d+/g, "#").slice(0, 40), [...b.classList].filter(c => c !== "btn").sort().join(".") || "plain", b.disabled ? "disabled" : ""]);
  // 6 numbers in tables not on the right (D2.3), and headings aligned unlike their column
  for (const td of root.querySelectorAll("td")) { if (!vis(td)) continue; const t = txt(td); if (!/^[−+–-]?\d[\d,. ]*(\s?[a-zA-Z]{1,6})?$/.test(t) || /^\d{1,2} [A-Z][a-z]{2}/.test(t)) continue;
    const ta = getComputedStyle(td).textAlign; const tbl = td.closest("table"); const th = tbl?.querySelectorAll("thead th")[td.cellIndex];
    if (!/right|end/.test(ta)) once(`number not on the right: column “${th ? txt(th) : "?"}” (“${t}”, ${ta}) in ${nm(tbl)}`);
    else if (th && !/right|end/.test(getComputedStyle(th).textAlign)) once(`number column heading not over its numbers: “${txt(th)}” in ${nm(tbl)}`);
    const fv = getComputedStyle(td).fontVariantNumeric; if (!/tabular/.test(fv)) once(`number without even-width digits: column “${th ? txt(th) : "?"}” in ${nm(tbl)}`); }
  // 7 date and time styles (D5.4)
  const body = String(root.innerText);
  const dates = [];
  const DP = [["d Mon yyyy", /\b\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}\b/g], ["d Mon", /\b\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b(?! \d{4})/g], ["yyyy-mm-dd", /\b\d{4}-\d{2}-\d{2}\b/g],
    ["d/m/y", /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g], ["Mon d, yyyy", /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4}\b/g], ["d.m.y", /\b\d{1,2}\.\d{1,2}\.\d{2,4}\b/g], ["mm/yyyy", /\b\d{2}\/\d{4}\b/g], ["Mon yyyy", /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}\b/g], ["hh:mm", /\b\d{1,2}:\d{2}\b/g]];
  for (const [k, re] of DP) for (const m of body.matchAll(re)) dates.push([k, m[0]]);
  // 8 sentence case (D5.4): a capital in the middle of a short label, not a name we know
  const NAMES = /^(REACH|Store|Library|PIN|PINs|CSV|PDF|Dr|Management|Medics|Bag|Settings|Staff|Home|Overview|Activity|Inventory|Roster|Patient|Archive|Controlled|Count|Item|DEMO|DATA|I|ID|IV|HB|Sample|Example|Demo|Test|Ben|Anna|Cara|Dina|Finn|Former|OK|MSF|Head|Doctor|Mac|Windows|Port|Moresby|PNG|Papua|New|Guinea|Medical|Suite|Trauma|Gauze|Saline|Morphine|Glucose|Bandage|Tourniquet|Accu-Answer|Snake|Paediatric|Protocols|Training|Children|Pacific|Fire|First|Paul|Kit|Peru|Lima|Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Stock|Bags|ICU|S-\d+|I-\d+|kit)$/;
  const caps = [];
  for (const el of root.querySelectorAll("button, th, h1, h2, h3, label, .navlabel, .badge, .stat .k, .appcard-name")) { if (!vis(el)) continue; const t = txt(el); if (!t || t.length > 40) continue;
    const words = t.replace(/[“”"()…:·,.?!]/g, " ").split(/\s+/).filter(Boolean); if (words.slice(1).some(x => /^[A-Z][a-z]/.test(x) && !NAMES.test(x))) caps.push(t); }
  // 9 contrast (D10.1) on the real background
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = (el) => { let stack = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; } }
    let base = { r: 255, g: 255, b: 255 }; for (const c of stack.reverse()) base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; return base; };
  const w3 = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w3.nextNode(); n; n = w3.nextNode()) { const t = n.nodeValue.trim(); if (!t) continue; const el = n.parentElement; if (!vis(el) || el.closest("[disabled], :disabled, [aria-disabled=true]")) continue;
    const cs = getComputedStyle(el); const fg = parse(cs.color); if (!fg) continue; let op = 1; for (let e = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
    const bg = bgOf(el); const f = { r: fg.r * fg.a * op + bg.r * (1 - fg.a * op), g: fg.g * fg.a * op + bg.g * (1 - fg.a * op), b: fg.b * fg.a * op + bg.b * (1 - fg.a * op) };
    const L1 = lum(f), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700; const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    if (ratio < need) once(`contrast ${ratio.toFixed(2)}:1 (needs ${need}): “${t.slice(0, 30)}” ${nm(el)}`); }
  // 10 left edges down the page (D4.1) and heading vs first column
  const scr = [...document.querySelectorAll(".content > div")].find(e => !e.matches(".backbar"));
  const frame = {}; const pos = (sel, pick) => { const e = [...document.querySelectorAll(sel)].find(x => vis(x) && (!pick || pick(x))); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
  frame.signout = pos(".topbar button", x => /Sign out/.test(x.innerText)); frame.sync = pos(".topbar .sync"); frame.search = pos(".topbar input"); frame.h1 = pos(".topbar h1"); frame.crumb = pos(".topbar .crumb");
  frame.topbarH = pos(".topbar")?.[3]; frame.first = scr ? pos(".content > div:not(.backbar)") : null; frame.back = pos(".content .backlink");
  if (scr && !opts.dialog) {
    const L = Math.round(scr.getBoundingClientRect().left); const kids = [...scr.children].filter(vis); let prevBottom = -1;
    for (const k of kids) { const r = k.getBoundingClientRect(); if (r.top >= prevBottom - 1 && Math.abs(Math.round(r.left) - L) > 1) once(`left edge: ${nm(k)} starts at ${Math.round(r.left)} px, the screen at ${L}`); prevBottom = Math.max(prevBottom, r.bottom); }
    for (const p of scr.querySelectorAll(".panel")) { if (!vis(p)) continue; const h = p.querySelector(":scope > .panel-head h2, :scope > h2"); const th = p.querySelector("table thead th"); if (!h || !th || !vis(th)) continue;
      const tx = th.getBoundingClientRect().left + parseFloat(getComputedStyle(th).paddingLeft); const hx = h.getBoundingClientRect().left; if (Math.abs(tx - hx) > 2) once(`left edge: heading “${txt(h).slice(0, 30)}” at ${Math.round(hx)}, its table's first column text at ${Math.round(tx)}`); }
  }
  // 11 panel look and heading look, to compare across screens (R3.2)
  const looks = [];
  for (const p of root.querySelectorAll(".panel, .dialog, .card, .appcard, .stat, .att")) if (vis(p)) { const cs = getComputedStyle(p); looks.push(`${p.classList[0]} pad ${cs.padding} radius ${cs.borderRadius}`); }
  for (const h of root.querySelectorAll("h1, h2, h3")) if (vis(h)) { const cs = getComputedStyle(h); const where = h.closest(".dialog") ? "dialog" : h.closest(".topbar") ? "topbar" : h.closest(".panel-head") ? "panel-head" : h.closest(".panel") ? "panel" : h.closest(".pane") ? "pane" : "page"; looks.push(`${h.tagName} in ${where}: ${cs.fontSize}/${cs.fontWeight}`); }
  // 12 same sentence twice on the screen, including box text and badges
  const blocks = [...root.querySelectorAll("h1, h2, h3, p, .att, .lockm, .hint, .muted, .empty")].filter(vis).filter(e => !e.closest("table, .log, select")).map(txt).filter(t => t.length >= 25);
  const cnt = new Map(); for (const b of blocks) cnt.set(b, (cnt.get(b) || 0) + 1); for (const [b, n] of cnt) if (n > 1) once(`said twice: “${b.slice(0, 70)}”`);
  // 13 builder words / leftovers
  const codes = body.match(/\b(F\d{1,2}(\.\d+)?|Q\d{2,3}|B\d{2,3}|MD\d|release \d|TODO|undefined|null|NaN|\[object|demo-[a-z]\d)\b/g); if (codes) once(`builder words: ${[...new Set(codes)].join(", ")}`);
  // 14 icon-only controls with no name
  for (const b of root.querySelectorAll("button, [role=button], a[href], input, select")) if (vis(b) && !txt(b) && !b.getAttribute("aria-label") && !b.getAttribute("title") && !b.labels?.length && !b.placeholder && !b.closest("label")) once(`control with no name: ${nm(b)}`);
  // 15 control sizes: inputs/selects heights (forms should match buttons)
  const fields = [...root.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=range]), select")].filter(vis).map(e => Math.round(e.getBoundingClientRect().height));
  return { out, frame, buttons, dates, caps, looks, fields: [...new Set(fields)] };
};

const findings = []; const frames = new Map(); const buttonStyles = new Map(); const dateStyles = new Map(); const capsSeen = new Map(); const looksSeen = new Map(); const fieldH = new Map(); const shots = []; const unreached = [];
const keep = (name, w, m) => {
  for (const f of m.out) findings.push(`${name} @${w}: ${f}`);
  const person = name.split("-")[0]; const k = `${person} @${w}`; if (!frames.has(k)) frames.set(k, []); frames.get(k).push([name, m.frame]);
  for (const [label, cls, dis] of m.buttons) { if (!label) continue; if (!buttonStyles.has(label)) buttonStyles.set(label, new Map()); const s = buttonStyles.get(label); const c = cls + (dis ? " (disabled)" : ""); if (!s.has(c)) s.set(c, new Set()); s.get(c).add(name); }
  for (const [k2, ex] of m.dates) { if (!dateStyles.has(k2)) dateStyles.set(k2, new Map()); const d = dateStyles.get(k2); if (!d.has(ex)) d.set(ex, new Set()); d.get(ex).add(name); }
  for (const c of m.caps) { if (!capsSeen.has(c)) capsSeen.set(c, new Set()); capsSeen.get(c).add(name); }
  for (const l of m.looks) { if (!looksSeen.has(l)) looksSeen.set(l, new Set()); looksSeen.get(l).add(name); }
  for (const h of m.fields) { if (!fieldH.has(h)) fieldH.set(h, new Set()); fieldH.get(h).add(name); }
};

async function start() {
  app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, MD_TEST: "1", MD_USER_DATA: fs.mkdtempSync(path.join(os.tmpdir(), "md-design-")) } });
  const page = await app.firstWindow(); await page.waitForSelector('[data-testid="signin"]');
  return page;
}

// Part B (Danny's real-trial screenshots, 9 Dec 2026): long names, items without a unit or category, empty columns, a long base name,
// a second controlled drug, ticks on the Item list, filters that add "Clear filters". Measures what moves and what doesn't line up.
test("design scan B: long real-like data, things that move, tick column, empty columns", async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const page = await start(); const res = {}; const note = (k, v) => { (res[k] ||= []).push(v); };
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h]); await page.waitForTimeout(250); };
  const photo = async (name) => { for (const [w, h] of SIZES) { await size(w, h); const m = await page.evaluate(measure, { dialog: false }); for (const f of m.out) note("findings", `${name} @${w}: ${f}`); await page.screenshot({ path: path.join(OUT, `B-${name}--${w}.png`), scale: "css" }); } await size(1470, 920); };
  const nav = async (id) => { await page.click(`.side [data-view="${id}"]`); await page.waitForTimeout(250); };
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const made = await page.evaluate(async () => {
    const t = window.__mdTest, by = "demo-p2"; const out = [];
    const tryit = async (what, p) => { try { await t.door.apply(p); } catch (e) { out.push(`${what}: ${e}`); } };
    await tryit("base name", { recordType: "settings", recordId: "base", op: "set", data: { baseName: "Highlands Mission MedEvac base, Mount Hagen" }, by: "demo-p3" });
    const items = [
      ["x-1", "Accu-Answer multi monitoring system (glucose, cholesterol, HB, uric acid) meter kit", "unit", 1, null],
      ["x-2", "Adhesive dressing with chest seal valve 2.0", "", 11, null], ["x-3", "Activated charcoal powder", "", 1, null],
      ["x-4", "Adhesive plaster 1.5 cm × 5 m (white silk tape)", "unit", 0, null], ["x-5", "Blood glucose test strips for the Accu-Answer meter", "unit", 7, null],
      ["x-6", "Haemoglobin test strip", "unit", 4, null], ["x-7", "Elastic crepe bandage 10 cm × 4.5 m stretched", "", 0, null]];
    for (const [id, name, unit, qty] of items) {
      await tryit(id, { recordType: "item", recordId: `demo-${id}`, op: "create", data: { name, unit, controlled: false, itemNo: `I-09${id.slice(2)}` }, by });
      await tryit(`line ${id}`, { recordType: "line", recordId: `demo-l${id}`, op: "create", data: { itemId: `demo-${id}`, locationId: "demo-l0", qty, required: null, lot: "", expiry: null, country: "PG" }, by }); }
    await tryit("cd item", { recordType: "item", recordId: "demo-x-cd", op: "create", data: { name: "Ketamine 50 mg/ml ampoule for procedural sedation and analgesia (demo)", unit: "amp", controlled: true, itemNo: "I-0990" }, by });
    await tryit("cd line", { recordType: "line", recordId: "demo-lx-cd", op: "create", data: { itemId: "demo-x-cd", locationId: "demo-l0", qty: 3, required: null, lot: "K-1", expiry: "2027-05-01", country: "PG" }, by });
    await tryit("cd opening", { recordType: "cdline", recordId: "demo-x-cd1", op: "create", data: { itemId: "demo-x-cd", kind: "opening", qty: 3, witness: "demo-p3", reason: "Opening balance (DEMO)" }, by });
    return out;
  });
  if (made.length) note("seed", made);
  await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click(); await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell"); await size(1470, 920);
  // A. the base name under the program's name
  for (const [w, h] of SIZES) { await size(w, h); note("A logo", await page.evaluate((w) => { const s = document.querySelector(".logo .name small"), side = document.querySelector(".side"); if (!s) return `@${w}: no base line`; const r = s.getBoundingClientRect(), sr = side.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(s); const tr = range.getBoundingClientRect();
    return `@${w}: base line text ${Math.round(tr.width)} px wide, ends at ${Math.round(tr.right)}, menu ends at ${Math.round(sr.right)}; scrollWidth ${s.scrollWidth} vs client ${s.clientWidth}; lines ${new Set([...range.getClientRects()].map(x => Math.round(x.top))).size}`; }, w)); }
  await size(1470, 920);
  // B, D, G on the Item list; C the tick column
  await nav("items"); await photo("items");
  for (const [w, h] of SIZES) { await size(w, h); note("BCDG items", await page.evaluate((w) => {
    const t = document.querySelector('[data-testid="items"]'); const p = t.closest(".panel"); const h2 = p.querySelector("h2"); const ths = [...t.querySelectorAll("thead th")].filter(x => x.offsetWidth);
    const textLeft = (el) => { const wk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let n = wk.nextNode(); n; n = wk.nextNode()) if (n.nodeValue.trim()) { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect().left; } return null; };
    const out = [`@${w}: heading left ${Math.round(h2.getBoundingClientRect().left)}, first column text ${Math.round(textLeft(ths[0]))}, first cell text ${Math.round(textLeft(t.querySelector("tbody td")))}`];
    const tick = t.querySelector("thead .tickbox"); if (tick) { const tr = tick.getBoundingClientRect(); out.push(`header tick right ${Math.round(tr.right)} → “No.” at ${Math.round(textLeft(ths[0]))} (gap ${Math.round(textLeft(ths[0]) - tr.right)} px); column width ${Math.round(ths[0].getBoundingClientRect().width)}`);
      const rt = t.querySelector("tbody .tickbox"); const td = rt.closest("td"); const wk = document.createTreeWalker(td, NodeFilter.SHOW_TEXT); let n = wk.nextNode(); while (n && !n.nodeValue.trim()) n = wk.nextNode(); const r = document.createRange(); r.selectNodeContents(n); out.push(`row tick right ${Math.round(rt.getBoundingClientRect().right)} → number at ${Math.round(r.getBoundingClientRect().left)} (gap ${Math.round(r.getBoundingClientRect().left - rt.getBoundingClientRect().right)} px); ring ${getComputedStyle(document.documentElement).getPropertyValue("--focus-ring").trim()}`); }
    const pills = [...t.querySelectorAll("tbody td:nth-child(2) .badge")]; let own = 0, beside = 0; for (const b of pills) { const nm = b.closest("td").querySelector(".rowlink"); const rr = nm.getClientRects(); const last = rr[rr.length - 1]; if (b.getBoundingClientRect().top >= last.bottom - 2) own++; else beside++; } out.push(`pills in the Item cell: ${own} on their own line, ${beside} beside the name`);
    const tot = [...t.querySelectorAll('tbody [data-testid="total"]')].map(td => td.innerText.trim()); out.push(`Total cells: ${tot.filter(x => /\d\s+\S/.test(x)).length} with a unit, ${tot.filter(x => /^\d+$/.test(x)).length} bare number (${tot.slice(0, 12).join(" | ")})`);
    const cols = ths.map((th, i) => { const cells = [...t.querySelectorAll(`tbody tr td:nth-child(${i + 1})`)].map(x => x.innerText.trim()); return `${th.innerText.trim() || "(tick)"} ${Math.round(th.getBoundingClientRect().width)} px${cells.length && cells.every(c => c === "—" || c === "") ? " ALL EMPTY" : ""}`; }); out.push(`columns: ${cols.join(", ")}`);
    return out.join("; "); }, w)); }
  await size(1470, 920);
  // C, F: tick 1, tick 2, tick all; the select's place and the panel's place
  const bulk = async (label) => page.evaluate((label) => { const s = document.querySelector('[data-testid="bulk-category"] select'); const t = document.querySelector('[data-testid="items"]'); return `${label}: select left ${s ? Math.round(s.getBoundingClientRect().left) : "-"}, table top ${Math.round(t.getBoundingClientRect().top)}`; }, label);
  note("F bulk", await bulk("none ticked"));
  const ticks = page.locator('[data-testid="items"] tbody .tickbox');
  await ticks.nth(0).check(); note("F bulk", await bulk("1 ticked")); await ticks.nth(1).check(); note("F bulk", await bulk("2 ticked"));
  await page.screenshot({ path: path.join(OUT, "B-items-2-ticked--1470.png"), scale: "css" });
  await page.locator('[data-testid="items"] thead .tickbox').check(); note("F bulk", await bulk("all ticked")); await page.screenshot({ path: path.join(OUT, "B-items-all-ticked--1470.png"), scale: "css" });
  await ticks.nth(1).focus(); await page.keyboard.press("Space"); await page.keyboard.press("Space"); await page.evaluate(() => 0);
  await page.screenshot({ path: path.join(OUT, "B-items-tick-focus--1470.png"), scale: "css", clip: { x: 220, y: 150, width: 700, height: 300 } });
  await page.getByRole("button", { name: "Untick all" }).click().catch(() => {});
  // F: a filter adds "Clear filters": does the list move?
  const top = (sel) => page.evaluate((sel) => Math.round(document.querySelector(sel).getBoundingClientRect().top * 10) / 10, sel);
  const before = await top(".itemlist > .panel"); await page.getByLabel("Category").selectOption({ index: 1 }); await page.waitForTimeout(200); note("F clear filters", `Item list panel top ${before} → ${await top(".itemlist > .panel")} after picking a category`); await page.getByRole("button", { name: "Clear filters" }).click();
  await nav("where"); await photo("where");
  for (const [w, h] of SIZES) { await size(w, h); note("BE where", await page.evaluate((w) => { const t = document.querySelector('[data-testid="lines"]'); const ths = [...t.querySelectorAll("thead th")].filter(x => x.offsetWidth); const h2 = t.closest(".panel").querySelector("h2");
    const tl = (el) => { const wk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let n = wk.nextNode(); n; n = wk.nextNode()) if (n.nodeValue.trim()) { const r = document.createRange(); r.selectNodeContents(n); return Math.round(r.getBoundingClientRect().left); } return null; };
    const names = [...t.querySelectorAll("tbody .rowlink")].map(b => new Set([...b.getClientRects()].map(r => Math.round(r.top))).size); const cols = ths.map((th, i) => { const cells = [...t.querySelectorAll(`tbody tr td:nth-child(${i + 1})`)].map(x => x.innerText.trim()); return `${th.innerText.trim() || "(+−)"} ${Math.round(th.getBoundingClientRect().width)} px${cells.every(c => c === "—" || c === "") ? " ALL EMPTY" : ""}${cells.filter(c => c === "—").length ? ` (${cells.filter(c => c === "—").length}/${cells.length} —)` : ""}`; });
    return `@${w}: heading ${Math.round(h2.getBoundingClientRect().left)} / column text ${tl(ths[0])}; names on 1/2/3+ lines: ${names.filter(n => n === 1).length}/${names.filter(n => n === 2).length}/${names.filter(n => n >= 3).length}; columns: ${cols.join(", ")}`; }, w)); }
  await size(1470, 920);
  const b2 = await top(".stocklist > .panel"); const stock = page.locator(".filters select").nth(2); const opts = await stock.locator("option").allTextContents(); note("stock options", opts.join(" | "));
  await stock.selectOption({ index: opts.length - 1 }); await page.waitForTimeout(250); note("F clear filters", `Store and bags panel top ${b2} → ${await top(".stocklist > .panel")} after “${opts[opts.length - 1]}” (Clear filters shown: ${await page.getByRole("button", { name: "Clear filters" }).count()})`);
  await photo("where-empty-filter");
  note("H empty list", await page.evaluate(() => [...document.querySelectorAll(".stocklist .panel-head .btn")].map(b => `${b.innerText.trim()} ${b.disabled ? "disabled" : "enabled"} ${b.className}`).join(" | ")));
  await page.getByRole("button", { name: "Clear filters" }).click();
  // F: Controlled drugs: pick the other tile; does the register move?
  await nav("cd"); await photo("cd");
  const cards = page.locator(".cdcard"); note("cd cards", String(await cards.count()));
  if (await cards.count() > 1) { const reg = async () => page.evaluate(() => { const p = [...document.querySelectorAll(".register > .panel, .register > section")].find(x => /Register:/.test(x.innerText)); const c = document.querySelector(".cdcards"); return `register top ${p ? Math.round(p.getBoundingClientRect().top * 10) / 10 : "-"}, tiles box height ${c ? Math.round(c.getBoundingClientRect().height * 10) / 10 : "-"}; tile borders ${[...document.querySelectorAll(".cdcard")].map(x => getComputedStyle(x).borderTopWidth + "/" + Math.round(x.getBoundingClientRect().height)).join(" ")}`; });
    note("F cd tile", `first picked: ${await reg()}`); await cards.nth(1).click(); await page.waitForTimeout(250); note("F cd tile", `second picked: ${await reg()}`); await photo("cd-second"); }
  // B on the register table
  note("B cd", await page.evaluate(() => [...document.querySelectorAll(".panel")].filter(p => p.querySelector("table")).map(p => { const h = p.querySelector("h2"); const th = p.querySelector("thead th"); const r = document.createRange(); r.selectNodeContents(th); return `${h.innerText.slice(0, 30)}: heading ${Math.round(h.getBoundingClientRect().left)}, column text ${Math.round(r.getBoundingClientRect().left)}`; }).join(" | ")));
  // the same left-edge class on every screen with a table in a panel
  for (const id of ["overview", "count", "takes", "log", "staff", "library", "settings"]) { await nav(id); const lineB = await page.evaluate(() => [...document.querySelectorAll(".content .panel")].filter(p => p.querySelector("thead th") && p.querySelector("h2")).map(p => { const h = p.querySelector("h2"); const th = [...p.querySelectorAll("thead th")].find(x => x.offsetWidth); const wk = document.createTreeWalker(th, NodeFilter.SHOW_TEXT); let n = wk.nextNode(); while (n && !n.nodeValue.trim()) n = wk.nextNode(); if (!n) return `${h.innerText.slice(0, 25)}: first heading has no text`; const r = document.createRange(); r.selectNodeContents(n); return `${h.innerText.slice(0, 25)}: ${Math.round(r.getBoundingClientRect().left - h.getBoundingClientRect().left)} px`; }).join(" | ") || "no table in a panel"); note("B all", id + ": " + lineB); }
  fs.writeFileSync(path.join(OUT, "findings-B.json"), JSON.stringify(res, null, 1));
});

test("design scan: every screen, state and box, photographed and measured", async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const page = await start();
  const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h]); await page.waitForTimeout(250); };
  // photo widths: all three for the screens, 1240 and 900 for boxes
  const shoot = async (name, { dialog = false, widths = dialog ? [1240, 900] : [1470, 1240, 900], scroll = !dialog } = {}) => {
    for (const [w, h] of SIZES) { await size(w, h);
      keep(name, w, await page.evaluate(measure, { dialog }));
      if (!widths.includes(w)) continue;
      const file = path.join(OUT, `${name}--${w}.png`); await page.screenshot({ path: file, scale: "css" }); shots.push(file);
      if (scroll && w === 1240) { const more = await page.evaluate(() => { const c = document.querySelector(".content"); return c ? Math.ceil((c.scrollHeight - c.clientHeight) / (c.clientHeight - 80)) : 0; });
        for (let i = 1; i <= Math.min(more, 4); i++) { await page.evaluate((i) => { const c = document.querySelector(".content"); c.scrollTop = i * (c.clientHeight - 80); }, i); await page.waitForTimeout(120);
          keep(`${name}~${i}`, w, await page.evaluate(measure, { dialog })); const f2 = path.join(OUT, `${name}--${w}--part${i + 1}.png`); await page.screenshot({ path: f2, scale: "css" }); shots.push(f2); }
        await page.evaluate(() => { const c = document.querySelector(".content"); if (c) c.scrollTop = 0; }); }
    }
    await size(1240, 820);
  };
  const closeDialogs = async () => { for (let i = 0; i < 4 && await page.locator(".dialog").count(); i++) {
    if (await page.getByTestId("discard-ask").count()) { await page.getByTestId("discard-ask").getByRole("button", { name: "Throw away" }).click(); continue; }
    const c = page.locator(".dialog").last().getByRole("button", { name: "Cancel", exact: true }); if (await c.count()) await c.first().click(); else await page.keyboard.press("Escape"); await page.waitForTimeout(150); } };
  const nav = async (id) => { await closeDialogs(); await size(1240, 820); await page.click(`.side [data-view="${id}"]`); await page.waitForTimeout(250); };
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  // open every box behind these buttons (first visible, enabled one in the screen), photograph it, close it
  const boxes = async (prefix, labels, back) => {
    for (const label of labels) {
      const b = page.locator(".content").getByRole("button", { name: label, exact: true }).filter({ visible: true });
      let target = null; for (let i = 0; i < await b.count(); i++) if (await b.nth(i).isEnabled()) { target = b.nth(i); break; }
      if (!target) { unreached.push(`${prefix}: no usable button “${label}”`); continue; }
      await target.click(); await page.waitForTimeout(350);
      if (await page.locator(".dialog").count()) { await shoot(`${prefix}-box-${slug(label)}`, { dialog: true }); await closeDialogs(); }
      else { await shoot(`${prefix}-after-${slug(label)}`, { widths: [1240], scroll: false }); }
      if (back) await back();
    }
  };

  await shoot("sign-in");
  // ── Cara (Management): the Library before anything is in it, then DEMO folders and files
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell"); await size(1240, 820);
  await nav("library"); await shoot("Cara-library-empty");
  await page.evaluate(async () => {
    const t = window.__mdTest, ben = t.accounts.person("demo-p2");
    const prot = await t.library.newFolder(ben, "", "Protocols"); await t.library.newFolder(ben, "", "Training"); await t.library.newFolder(ben, prot, "Children");
    const pdf = (w) => new TextEncoder().encode(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>endobj\n4 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n5 0 obj<</Length 60>>stream\nBT /F1 12 Tf 20 100 Td (${w}) Tj ET\nendstream\nendobj\ntrailer<</Root 1 0 R>>\n%%EOF\n`);
    const add = async (name, words, o = {}) => { const s = await window.md.library.storeBytes(pdf(words)); return t.library.addFile(ben, { folderId: "", name, hash: s.hash, size: s.size, ext: "pdf", mime: "", ...o }); };
    const long = await add("Paediatric emergency drug doses and fluid resuscitation reference for remote clinics", "Doses", { checkBy: "2026-01-01" });
    await add("Snake bite", "Give antivenom early");
    const old = await add("Old malaria chart 2019", "Old");
    await t.library.addLink(ben, { folderId: "", name: "MSF clinical guidelines", url: "https://medicalguidelines.msf.org/en" });
    await t.library.pin(ben, long, true); await t.library.archive(ben, old);
    await t.door.apply({ recordType: "item", op: "create", data: { name: "Accu-Answer multi monitoring system (glucose, cholesterol, HB, uric acid) test strips", unit: "unit", controlled: false }, by: "demo-p2" });
    try { await t.door.apply({ recordType: "person", op: "create", data: { staffNo: "S-009", name: "Maximiliana Konstantinopoulou-Wetherington", job: "Nurse", level: "Work", departmentId: "demo-d1", profession: "Nurse", email: "max@example.org", office: "Medics" }, by: "demo-p3" }); } catch (e) { window.__longPerson = String(e); }
  });
  const lp = await page.evaluate(() => window.__longPerson || ""); if (lp) unreached.push(`long person name not made: ${lp}`);
  await size(1240, 820);

  const people = [["Cara Demo", "Cara"], ["Anna Example", "Anna"], ["Dr Ben Sample", "Ben"]];
  for (const [who, p] of people) {
    if (p !== "Cara") { await closeDialogs(); await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click(); await signIn(page, who); await page.waitForSelector(".shell"); }
    await size(1240, 820);
    for (const id of await page.$$eval(".side [data-view]", els => els.map(e => e.getAttribute("data-view")))) { await nav(id); await shoot(`${p}-${id}`); }
    await nav("where"); await page.getByTestId("lines").locator(".rowlink").first().click(); await page.waitForTimeout(250); await shoot(`${p}-item-page`);
    await nav("items"); await page.locator("[data-item]", { hasText: "Accu-Answer multi" }).first().click(); await page.waitForTimeout(250); await shoot(`${p}-item-long`);
    await nav("staff"); const row = page.locator("tr[data-person]").filter({ hasText: "Konstantinopoulou" });
    if (await row.count()) { await row.first().click(); await page.waitForTimeout(250); await shoot(`${p}-profile-long`); } else unreached.push(`${p}: long-name profile`);
    await nav("staff"); await page.locator("tr[data-person]").filter({ hasText: who.split(" ").pop() }).first().click(); await page.waitForTimeout(250); await shoot(`${p}-profile-own`, { widths: [1240] });
    // search drop-down from Home
    await nav("home"); await page.locator(".topbar input").fill("ga"); await page.waitForTimeout(400); await shoot(`${p}-search-dropdown`, { widths: [1240, 900], scroll: false }); await page.locator(".topbar input").fill("");
  }

  // ── Dr Ben (still signed in): controlled drugs, Library boxes, stock take, error screen
  await nav("cd"); await boxes("Ben-cd", ["Receive", "Move", "Take out", "Correct", "Add a doctor…", "Reset PIN", "Print / Save as PDF…"], async () => { await nav("home"); await nav("cd"); });
  await nav("library"); for (const view of ["List", "Columns", "Tiles"]) { await page.getByRole("button", { name: view, exact: true }).click(); await page.waitForTimeout(200); await shoot(`Ben-library-${view.toLowerCase()}`); }
  await page.getByRole("button", { name: "List", exact: true }).click();
  await boxes("Ben-library", ["New folder", "Add link", "Add files"]);
  await page.getByTestId("lib-row").filter({ hasText: "Paediatric" }).click(); await page.waitForTimeout(600); await shoot("Ben-library-pane");
  await boxes("Ben-library-pane", ["New edition…", "Set check date…", "Move or rename…", "Archive…"]);
  await nav("library"); await page.getByTestId("lib-row").filter({ hasText: "Protocols" }).first().dblclick().catch(() => {}); await page.waitForTimeout(300); await shoot("Ben-library-folder", { widths: [1240, 900] });
  await boxes("Ben-library-folder", ["Edit folder"]);
  await nav("library"); await page.getByLabel("Search the Library").fill("antivenom").catch(() => page.locator(".topbar input").fill("antivenom")); await page.waitForTimeout(500); await shoot("Ben-library-search");
  await nav("library"); await page.locator(".topbar input").fill("zzqx"); await page.waitForTimeout(500); await shoot("Ben-library-nothing", { widths: [1240] }); await page.locator(".topbar input").fill("");
  await nav("home"); const due = page.getByTestId("home-lib-due"); if (await due.count()) { await due.click(); await page.waitForTimeout(300); await shoot("Ben-library-due", { widths: [1240, 900] }); } else unreached.push("Library due list");
  const arch = page.locator(".shelf").getByRole("button", { name: /Archived files/ }); if (await arch.count()) { await arch.click(); await page.waitForTimeout(300); await shoot("Ben-library-archived", { widths: [1240, 900] }); } else unreached.push("Library archived list (shelf button)");
  await page.evaluate(() => { window.__mdTest.breakScreen = "overview"; }); await nav("overview"); await shoot("Ben-error-screen", { widths: [1240] }); await page.evaluate(() => { window.__mdTest.breakScreen = ""; });

  // ── Anna (nurse): stock boxes, count, stock takes, item list empty search
  await closeDialogs(); await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click(); await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  const toItem = async () => { await nav("where"); await page.getByTestId("lines").locator(".rowlink").first().click(); await page.waitForTimeout(250); };
  await toItem(); await boxes("Anna-item", ["Restock", "Take out", "Move", "Edit", "Archive", "Edit item", "Add a place", "Archive item", "Checked"], toItem);
  await nav("items"); await boxes("Anna-items", ["Add item"]);
  await nav("items"); await page.locator(".topbar input").fill("zzqx"); await page.waitForTimeout(400); await shoot("Anna-items-nothing", { widths: [1240] }); await page.locator(".topbar input").fill("");
  await nav("where"); await boxes("Anna-where", ["Add item"]);
  await nav("count"); const sel = page.getByLabel("Place to count"); const opts = await sel.locator("option").allTextContents();
  if (opts.length > 1) { await sel.selectOption({ index: 1 }); await page.waitForTimeout(200); }
  const cin = page.locator(".cnt-in:enabled").first(); if (await cin.count()) { await cin.fill("3"); await page.locator(".cnt-in:enabled").nth(1).fill("x").catch(() => {}); await page.waitForTimeout(200); }
  await shoot("Anna-count-typed");
  await page.locator(".savebar").getByRole("button", { name: "Throw away" }).click().catch(() => {});
  await nav("takes"); await boxes("Anna-takes", ["Freeze stock take now"]);
  await nav("takes"); await page.getByRole("button", { name: "Freeze stock take now" }).click(); await page.waitForTimeout(300);
  const fz = page.locator(".dialog").getByRole("button", { name: "Freeze it" }); if (await fz.count()) { await fz.click(); await page.waitForTimeout(400); }
  await nav("takes"); await shoot("Anna-takes-one-list", { widths: [1240] });
  const take = page.locator("[data-take]").first(); if (await take.count()) { await take.click(); await page.waitForTimeout(300); await shoot("Anna-take-open"); } else unreached.push("one stock take");
  await nav("staff"); await page.locator("tr[data-person]").filter({ hasText: "Anna" }).first().click(); await page.waitForTimeout(250); await boxes("Anna-profile", ["Change my password"]);

  // ── Cara again: Settings and Staff boxes, the menu folded and widened, focus ring
  await closeDialogs(); await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click(); await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  await nav("settings"); await boxes("Cara-settings", ["Add a person", "One-time password", "Archive", "Add country", "Add", "Export backup"], async () => { await nav("home"); await nav("settings"); });
  await nav("staff"); await boxes("Cara-staff", ["Add person"]);
  const toDina = async () => { await nav("staff"); await page.locator("tr[data-person]").filter({ hasText: "Dina" }).first().click(); await page.waitForTimeout(250); };
  await toDina(); await shoot("Cara-profile-other", { widths: [1240] }); await boxes("Cara-profile", ["Edit details", "Assign course", "New number", "Archive", "Delete for good"], toDina);
  await nav("home"); await page.keyboard.press("Meta+Backslash"); await page.waitForTimeout(300); await shoot("Cara-menu-folded"); await nav("where"); await shoot("Cara-menu-folded-where", { widths: [1240] });
  await page.keyboard.press("Meta+Backslash"); await page.waitForTimeout(300);
  await page.getByTestId("sidegrip").focus(); for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowRight"); await page.waitForTimeout(200);
  await nav("home"); await shoot("Cara-menu-wide"); await nav("where"); await shoot("Cara-menu-wide-where", { widths: [1240, 900] });
  await page.getByTestId("sidegrip").dblclick(); await page.waitForTimeout(200);
  // focus ring (D10.2): Tab through the first 25 stops on each screen
  const rings = [];
  for (const id of ["home", "overview", "where", "items", "count", "takes", "cd", "log", "staff", "library", "settings"]) {
    await nav(id); await page.locator("#content").focus();
    for (let i = 0; i < 25; i++) { await page.keyboard.press("Tab"); const r = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e);
      const has = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== "none");
      return has ? null : `${e.tagName.toLowerCase()}.${[...e.classList].join(".")} “${String(e.innerText || e.getAttribute("aria-label") || e.placeholder || "").trim().slice(0, 30)}”`; });
      if (r) rings.push(`${id}: no focus ring on ${r}`); }
  }
  await nav("home");

  // across screens
  const across = [];
  for (const [k, list] of frames) for (const part of ["signout", "sync", "search", "h1", "crumb", "topbarH", "first"]) {
    const by = new Map(); for (const [name, f] of list) { if (name.includes("-box-") || name.includes("~") || name.startsWith("sign-in") || name.includes("menu-")) continue; const v = JSON.stringify(part === "first" ? f[part]?.slice(0, 2) : f[part]); if (v === "null" || v === undefined) continue; if (!by.has(v)) by.set(v, []); by.get(v).push(name); }
    if (by.size > 1) across.push(`${k} ${part} differs: ${[...by].map(([v, n]) => `${v} on ${n.length} (${n.slice(0, 4).join(", ")})`).join(" | ")}`);
  }
  const btn = [...buttonStyles].filter(([, m]) => [...m.keys()].filter(c => !c.includes("disabled")).length > 1).map(([l, m]) => `“${l}”: ${[...m].map(([c, s]) => `${c} on ${[...s].slice(0, 4).join(", ")}`).join(" | ")}`);
  const result = { findings: [...new Set(findings)], across, buttonStyles: btn, dates: [...dateStyles].map(([k, m]) => `${k}: ${[...m].slice(0, 6).map(([ex, s]) => `${ex} (${[...s].slice(0, 3).join(", ")})`).join("; ")}`),
    caps: [...capsSeen].map(([c, s]) => `${c} — ${[...s].slice(0, 3).join(", ")}`), looks: [...looksSeen].map(([l, s]) => `${l} — ${s.size} screens (${[...s].slice(0, 3).join(", ")})`), fieldHeights: [...fieldH].map(([h, s]) => `${h} px — ${[...s].slice(0, 5).join(", ")}`),
    rings: [...new Set(rings)], unreached, shots: shots.length };
  fs.writeFileSync(path.join(OUT, "findings.json"), JSON.stringify(result, null, 1));
});
