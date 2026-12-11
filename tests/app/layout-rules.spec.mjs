// Design rules, part 1 (docs/design/LAYOUT-RULES.md; Danny's GO, Q88 = A, 7 Dec 2026) and part 2 (Q89 = GO, same day). Every screen at the three window widths of
// R8.1 (1470, 1240, 900 px): no short label breaks onto two lines (R5.1–R5.3, R7.1), no column heading runs into the next, nothing
// runs sideways out of the window, the page title is never cut (R8.2). Q88 = A: in a narrow window Category, then Place, then
// Required give way; Item, On hand, Stock and Expiry stay in view, and the place shows under the name. Made-up DEMO data only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_TRANSLATED: "" };
const SIZES = [[1470, 920], [1240, 820], [900, 720]];
const SHOTS = process.env.MD_LAYOUT_SHOTS || "";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let app = null;
test.setTimeout(600000);
test.afterEach(async () => { if (app) await Promise.race([app.close().catch(() => {}), sleep(8000)]); app = null; });

// what breaks the rules on the screen shown now
const measure = () => {
  // short labels (R5.1): headings, pills, buttons, menu entries, tiles, card titles, numbers with units, dates, summary parts.
  // Item names (.rowlink, .linkish), long sentences (over 70 characters) and form text may wrap (R5.5).
  const LABELS = "th, .badge, .btn, .nav button, .logo .name, .topbar h1, .att, .appcard-name, .appcard-desc, .stat, td.c-num, td.c-date, .part, .tab, [role=tab], .sync";
  const out = []; const seen = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.nodeValue.replace(/\s+/g, " ").trim(); if (t.length < 2 || t.length > 70) continue;
    const el = n.parentElement; const host = el.closest(LABELS); if (!host || el.closest(".rowlink, .linkish, textarea, input, select, .dialog")) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none") continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const tops = new Set([...r.getClientRects()].filter(x => x.width > 1 && x.height > 1).map(x => Math.round(x.top / 3)));
    if (tops.size > 1 && !seen.has(t)) { seen.add(t); out.push(`breaks: “${t}”`); }
  }
  for (const th of document.querySelectorAll("th")) if (th.offsetWidth && th.scrollWidth > th.clientWidth + 2) out.push(`heading runs over: “${th.innerText.trim()}”`);
  // content overflow (B507, 11 Dec 2026): a pill, button or number stays inside its own table cell and never covers its neighbour
  for (const el of document.querySelectorAll("table td .badge, table td .btn, table td .iconbtn, table td.c-num > *")) {
    const cell = el.closest("td"), r = el.getBoundingClientRect(), c = cell.getBoundingClientRect();
    const over = Math.max(r.right - c.right, c.left - r.left, el.scrollWidth - el.clientWidth);
    if (r.width && c.width && over > 1) out.push(`content overflow: “${el.textContent.trim()}” leaves its box or cell by ${Math.round(over)} px`);
  }
  // D4.4 (11 Dec 2026): in a register row the first line of every cell starts at the same height
  for (const tr of document.querySelectorAll('table.ledger tbody tr, table[data-testid="items"] tbody tr, table[data-testid="lines"] tbody tr')) {
    if (getComputedStyle(tr).display === "grid") continue;   // phone cards
    const tops = [...tr.cells].map(td => { const w = document.createTreeWalker(td, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.nodeValue.trim() || n.parentElement.closest("button:not(.rowlink)")) continue; const r = document.createRange(); r.selectNodeContents(n); const b = r.getClientRects()[0]; if (b) return b.top; } return null; }).filter(x => x !== null);
    if (tops.length && Math.max(...tops) - Math.min(...tops) > 4) { out.push(`table row reads unevenly: first lines differ by ${Math.round(Math.max(...tops) - Math.min(...tops))} px`); break; }
  }
  const h1 = document.querySelector(".topbar h1"); if (h1 && h1.scrollWidth > h1.clientWidth + 1) out.push(`title cut: “${h1.innerText}”`);
  if (document.scrollingElement.scrollWidth > innerWidth + 1) out.push(`page runs sideways: ${document.scrollingElement.scrollWidth} px in ${innerWidth}`);
  // part 2 (Q89 = GO, 7 Dec 2026): R2 only the six text sizes, R3 every gap on the 4-px grid, R6.1 two button heights, R6.2 targets ≥ 24 px
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && r.bottom > 0 && r.top < innerHeight; };
  const SIZES6 = [12, 13, 14, 15, 19, 26]; const once = (msg) => { if (!seen.has(msg)) { seen.add(msg); out.push(msg); } };
  const w3 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w3.nextNode(); n; n = w3.nextNode()) { if (!n.nodeValue.trim()) continue; const el = n.parentElement; if (!vis(el)) continue;
    const fs = Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10; if (!SIZES6.includes(fs)) once(`text size ${fs} px: ${el.tagName.toLowerCase()}.${[...el.classList].join(".")} “${n.nodeValue.trim().slice(0, 30)}”`); }
  const GRID = new Set([0, 4, 8, 12, 16, 24, 32, 48]);
  for (const el of document.querySelectorAll("body *")) { if (!vis(el)) continue; const cs = getComputedStyle(el);
    for (const p of ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "marginTop", "marginRight", "marginBottom", "marginLeft", "rowGap", "columnGap"]) {
      const v = Math.abs(Math.round(parseFloat(cs[p]) || 0)); if (v <= 2 || GRID.has(v)) continue;
      if (p.startsWith("margin")) { const prop = p.replace(/[A-Z]/g, c => "-" + c.toLowerCase()); const was = el.style.getPropertyValue(prop), pri = el.style.getPropertyPriority(prop);
        el.style.setProperty(prop, "auto", "important"); const same = Math.abs(Math.round(parseFloat(getComputedStyle(el)[p]) || 0)) === v; el.style.removeProperty(prop); if (was) el.style.setProperty(prop, was, pri);
        if (same) continue; }                                                   // "auto" pushes to the edge; that is not a gap
      once(`off the grid: ${el.tagName.toLowerCase()}.${[...el.classList].join(".")} ${p} ${v} px`); } }
  for (const b of document.querySelectorAll(".btn")) if (vis(b)) { const h = Math.round(b.getBoundingClientRect().height); if (h !== 32 && h !== 26) once(`button height ${h} px: “${b.innerText.trim().slice(0, 30)}”`); }
  for (const el of document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab]")) {
    if (!vis(el) || el.closest("p, .muted, .small") && el.tagName === "A") continue;     // a link inside a sentence is exempt
    if (el.closest("tr.click") && el.matches(".rowlink, .linkish")) continue;            // R7.3: the whole row is the target
    if (el.matches(".reclink") && el.closest(".what")) continue;                         // a link inside a sentence
    const lab = el.closest("label"); const r = (lab || el).getBoundingClientRect(); let h = r.height, wd = r.width;
    if (!lab && /checkbox|radio/.test(el.type)) { const cs = getComputedStyle(el); h += parseFloat(cs.marginTop) + parseFloat(cs.marginBottom); wd += parseFloat(cs.marginLeft) + parseFloat(cs.marginRight); }
    if (h < 23.5 || wd < 23.5) once(`target under 24 px: “${(el.innerText || el.getAttribute("aria-label") || el.placeholder || el.type || el.tagName).trim().slice(0, 40)}” ${Math.round(wd)}×${Math.round(h)}`);
  }
  // B432: nothing sits on top of a button (a list wider than its box once slid "Edit" and "Archive" under the box beside it)
  for (const el of document.querySelectorAll("button, a[href], input:not([type=hidden]), select")) {
    if (!vis(el)) continue; const r = el.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) continue;
    const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (at && at !== el && !el.contains(at) && !(el.tagName === "INPUT" && el.closest("label") && el.closest("label").contains(at))) once(`covered: “${(el.innerText || el.getAttribute("aria-label") || el.placeholder || el.tagName).trim().slice(0, 30)}” under ${at.tagName.toLowerCase()}.${String(at.className && at.className.baseVal !== undefined ? at.className.baseVal : at.className).split(" ")[0]}`);
  }
  // D13 say it once (Q96, 7 Dec 2026): no sentence, title or heading twice on one screen; a heading never repeats the title
  const blocks = [...document.querySelectorAll(".topbar h1, .content h1, .content h2, .content h3, .content p, .content .att, .content .lockm, .content .hint")].filter(vis)
    .filter(e => !e.closest("table, .log, .dialog")).map(e => String(e.innerText ?? "").replace(/\s+/g, " ").trim()).filter(Boolean);
  const title = document.querySelector(".topbar h1")?.innerText.trim();
  const heads = [...document.querySelectorAll(".content h2, .content h3")].filter(vis).map(e => e.innerText.trim());
  if (title && heads.includes(title)) once(`said twice: the title “${title}” again as a heading`);
  const seenB = new Map(); for (const b of blocks) if (b.length >= 20) seenB.set(b, (seenB.get(b) || 0) + 1);
  for (const [b, n] of seenB) if (n > 1) once(`said twice: “${b.slice(0, 60)}”`);
  // D14 no builder words: no plan codes on screen (F17, Q38, B94, release 2)
  // R13.1 / B441 (Q97 = A): one search box per screen
  const boxes = [...document.querySelectorAll("input")].filter(e => e.offsetWidth > 0 && /search|find/i.test(`${e.getAttribute("aria-label") || ""} ${e.placeholder || ""}`));
  if (boxes.length > 1) once(`${boxes.length} search boxes: ${boxes.map(e => e.getAttribute("aria-label")).join(", ")}`);
  // B443 (R3.2): the boxes of a screen stand 16 px apart, the same on every screen (Item list once had 0 under its filters)
  const scr = document.querySelector(".content > div");
  if (scr && !scr.matches(".placeholder")) { const kids = [...scr.children].filter(e => { const cs = getComputedStyle(e); return vis(e) && cs.position !== "absolute" && cs.position !== "fixed"; });
    for (let i = 1; i < kids.length; i++) { const a = kids[i - 1].getBoundingClientRect(), b = kids[i].getBoundingClientRect();
      if (b.top < a.bottom - 1) continue;                                       // side by side, not one under the other
      const nm = (e) => String(e.getAttribute("class") || "").split(" ")[0] || e.tagName.toLowerCase();
      const g = Math.round(b.top - a.bottom); if (g !== 16) once(`gap ${g} px between boxes: ${nm(scr)} › ${nm(kids[i - 1])} / ${nm(kids[i])}`); } }
  // B446: a screen's boxes fill the window like every other screen's (Settings, Activity and Home were held to 1000 px)
  const main = document.querySelector(".content");
  if (scr && main && !scr.matches(".placeholder")) { const cs = getComputedStyle(main); const room = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const wdt = scr.getBoundingClientRect().width; if (Math.abs(wdt - room) > 1) once(`screen narrower than the window: ${String(scr.getAttribute("class") || "").split(" ")[0]} ${Math.round(wdt)} of ${Math.round(room)} px`); }
  const codes = String(document.body.innerText).match(/\b(F\d{1,2}|Q\d{2,3}|B\d{2,3}|release \d)\b/g);
  if (codes) once(`builder words on screen: ${[...new Set(codes)].join(", ")}`);
  // Design scan, 9 Dec 2026 (D2.3, D4.1, D4.2, D5.2, D6.2, S1): kept so the same flaws can't come back
  for (const td of document.querySelectorAll("table td.c-num, table td.c-right")) { if (!vis(td)) continue;
    if (getComputedStyle(td).textAlign !== "right" && getComputedStyle(td).textAlign !== "end") once("D2.3 number not right-aligned: " + td.innerText.trim().slice(0, 20));
    if (getComputedStyle(td).fontVariantNumeric.indexOf("tabular-nums") < 0) once("D2.3 digits not even-width: " + td.innerText.trim().slice(0, 20)); }
  for (const card of document.querySelectorAll(".panel, .card")) { const h = card.querySelector(":scope > .panel-head h2, :scope > h2"); const th = card.querySelector("table.table th, table.table td"); if (!h || !th || !vis(h) || !vis(th)) continue;
    const pad = parseFloat(getComputedStyle(th).paddingLeft) || 0; const dx = Math.round(th.getBoundingClientRect().left + pad - h.getBoundingClientRect().left); if (Math.abs(dx) > 1) once("D4.1 table text is " + dx + " px off its heading: " + h.innerText.trim().slice(0, 30)); }
  for (const b of document.querySelectorAll("td .namemarks")) { const n = b.parentElement.querySelector(".rowlink"); if (n && b.getBoundingClientRect().top < n.getBoundingClientRect().bottom - 1) once("D4.2 pill beside the name, not under it: " + n.innerText.trim().slice(0, 30)); }
  for (const tb of document.querySelectorAll("input.tickbox")) { if (!vis(tb)) continue; const nx = tb.nextSibling; const r = tb.getBoundingClientRect(); const cell = tb.closest("td, th"); const txt = cell && cell.innerText.trim() ? cell : null; if (txt) { const rg = document.createRange(); const tn = [...cell.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim()); if (tn) { rg.selectNodeContents(tn); const gap = Math.round(rg.getBoundingClientRect().left - r.right); if (gap < 12) once("D4 tick box " + gap + " px from its text"); } } }
  for (const s of document.querySelectorAll("select")) { if (!vis(s)) continue; const cs = getComputedStyle(s); const room = s.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom); if (room < parseFloat(cs.fontSize) * 1.15) once("D5 text in a drop-down is cut: room " + Math.round(room) + " px for " + cs.fontSize + " text"); }
  for (const li of document.querySelectorAll(".editions li")) { if (!vis(li)) continue; const tx = li.firstElementChild; if (tx && tx.getBoundingClientRect().left - li.getBoundingClientRect().left < 8) once("D3 text sits closer than 8 px to the edge of a tinted row"); }
  const nm = document.querySelector(".logo .name small"); const sd = document.querySelector(".side"); if (nm && sd && nm.scrollWidth > nm.clientWidth + 1) once("D5.2 base name cut off in the menu");
  const sb = document.querySelector('.side [data-view="settings"]'); if (sb && vis(sb) === false) once("D12.1 Settings outside the window");
  return out;
};

// DEMO folders and files for the Library screens (made here; nothing real)
async function seedLibrary() {
  const t = window.__mdTest, ben = t.accounts.person("demo-p2");
  const prot = await t.library.newFolder(ben, "", "Protocols"); await t.library.newFolder(ben, "", "Training"); await t.library.newFolder(ben, prot, "Children");
  const pdf = (w) => new TextEncoder().encode(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>endobj\n4 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n5 0 obj<</Length 60>>stream\nBT /F1 12 Tf 20 100 Td (${w}) Tj ET\nendstream\nendobj\ntrailer<</Root 1 0 R>>\n%%EOF\n`);
  const add = async (name, words, o = {}) => { const s = await window.md.library.storeBytes(pdf(words)); const id = await t.library.addFile(ben, { folderId: "", name, hash: s.hash, size: s.size, ext: "pdf", mime: "", ...o }); return id; };
  const long = await add("Paediatric emergency drug doses and fluid resuscitation reference for remote clinics", "Doses", { checkBy: "2026-01-01" });
  await add("Snake bite", "Give antivenom early");
  await t.library.addLink(ben, { folderId: "", name: "MSF clinical guidelines", url: "https://medicalguidelines.msf.org/en" });
  await t.library.pin(ben, long, true);
}
async function start() {
  app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, MD_TEST: "1", MD_USER_DATA: fs.mkdtempSync(path.join(os.tmpdir(), "md-layout-")) } });
  const page = await app.firstWindow(); await page.waitForSelector('[data-testid="signin"]');
  return page;
}
const size = async (page, w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h]); await page.waitForTimeout(250); };

test("R2 R3 R5 R6 R7 R8 D12 D13 D14: steady frame, said once, no builder words, six text sizes, gaps on the 4-px grid, two button heights, targets of 24 px, no short label breaks, no heading runs over, nothing runs sideways, the title is never cut, on every screen at 1470, 1240 and 900 px", async () => {
  const page = await start();
  const found = [];
  const frame = new Map();   // D12 steady frame (Q96): person|width → where Sign out and the sync light are, per screen
  const check = async (name) => { for (const [w, h] of SIZES) { await size(page, w, h);
    const at = await page.evaluate(() => [".topbar .sync", ".topbar button"].map(sel => { const e = [...document.querySelectorAll(sel)].find(x => sel !== ".topbar button" || /Sign out/.test(x.innerText)); if (!e) return null; const r = e.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)}`; }).join(" "));
    if (!at.includes("null")) { const k = `${name.split("-")[0]} @${w}`; if (!frame.has(k)) frame.set(k, new Map()); const m = frame.get(k); if (!m.has(at)) m.set(at, []); m.get(at).push(name); } if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}--${w}.png`) }); for (const f of await page.evaluate(measure)) found.push(`${name} @${w}: ${f}`); } };
  await check("sign-in");
  for (const who of ["Cara Demo", "Anna Example", "Dr Ben Sample"]) {
    if (who !== "Cara Demo") await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click();
    await signIn(page, who); await page.waitForSelector(".shell");
    await size(page, 1470, 920);
    if (who === "Cara Demo") await page.evaluate(seedLibrary);   // MD5: the Library is measured with folders and files in it
    for (const id of await page.$$eval(".side [data-view]", els => els.map(e => e.getAttribute("data-view")))) {
      await size(page, 1470, 920); await page.click(`.side [data-view="${id}"]`); await page.waitForTimeout(200); await check(`${who.split(" ").pop()}-${id}`);
    }
    await size(page, 1470, 920); await page.click('.side [data-view="where"]'); await page.getByTestId("lines").locator(".rowlink").first().click(); await check(`${who.split(" ").pop()}-item-page`);
    // an item with a long name (like many of the real ones): the top bar still doesn't move (Q92 = A)
    if (who === "Cara Demo") await page.evaluate(async () => { const t = window.__mdTest; await t.door.apply({ recordType: "item", op: "create", data: { name: "Accu-Answer multi monitoring system (glucose, cholesterol, HB, uric acid) test strips", unit: "unit", controlled: false }, by: "demo-p2" }); });
    await size(page, 1470, 920); await page.click('.side [data-view="items"]'); await page.locator("[data-item]", { hasText: "Accu-Answer multi" }).first().click(); await check(`${who.split(" ").pop()}-item-long`);
  }
  // MD5 (F20, LAYOUT-RULES › Library): the three views, the pane, search results and the add box, at all three widths
  const lib = async () => { await size(page, 1470, 920); await page.click('.side [data-view="home"]'); await page.click('.side [data-view="library"]'); };
  for (const view of ["Columns", "Tiles", "List"]) { await lib(); await page.getByRole("button", { name: view, exact: true }).click(); await check(`Sample-library-${view.toLowerCase()}`); }
  await lib(); await page.getByTestId("lib-row").filter({ hasText: "Paediatric" }).click(); await expect(page.getByTestId("pv-pdf").locator("canvas")).toHaveCount(1); await check("Sample-library-pane");
  await lib(); await page.getByLabel("Search the Library").fill("antivenom"); await expect(page.getByTestId("lib-found").first()).toBeVisible(); await check("Sample-library-search");
  await lib(); await page.getByTestId("lib-toolbar").getByRole("button", { name: "Add files" }).click(); // an open box covers the screen behind it, which is not a fault
  for (const [w, h] of SIZES) { await size(page, w, h); for (const f of await page.evaluate(measure)) if (!f.startsWith("covered:")) found.push(`Sample-library-add @${w}: ${f}`); }
  await page.getByTestId("lib-add").getByRole("button", { name: "Cancel" }).click();
  for (const [k, m] of frame) if (m.size > 1) found.push(`${k}: Sign out and the sync light move between screens: ${[...m.entries()].map(([at, names]) => `${at} on ${names.length} (${names.slice(0, 3).join(", ")})`).join(" | ")}`);
  expect(found).toEqual([]);
});

test("Q88 = A: as the window narrows, Category gives way first, then Place (shown under the name), then Required; Item, On hand, Stock and Expiry always stay in view", async () => {
  const page = await start();
  const ORDER = ["Category", "Place", "Required"];
  for (const who of ["Cara Demo", "Anna Example"]) {                     // Anna (a nurse) also has the + − column
    if (who !== "Cara Demo") await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click();
    await signIn(page, who); await page.waitForSelector(".shell");
    await size(page, 1470, 920); await page.click('.side [data-view="where"]');
    let hiddenBefore = 0;
    for (const [w, h] of [[1470, 920], [1320, 860], [1240, 820], [1100, 800], [1000, 760], [900, 720]]) {
      await size(page, w, h);
      const m = await page.getByTestId("lines").evaluate(t => {
        const box = t.closest(".tscroll").getBoundingClientRect();
        const ths = [...t.querySelectorAll("thead th")];
        return { shown: ths.filter(th => th.offsetWidth > 0).map(th => th.innerText.trim()), outOfView: ths.filter(th => th.offsetWidth > 0 && th.getBoundingClientRect().right > box.right + 1).map(th => th.innerText.trim()),
          under: !!t.querySelector('[data-testid="place-under"]') && t.querySelector('[data-testid="place-under"]').offsetWidth > 0 };
      });
      const hidden = ORDER.filter(c => !m.shown.includes(c));
      expect([who, w, hidden]).toEqual([who, w, ORDER.slice(0, hidden.length)]);            // always in this order
      expect([who, w, hidden.length >= hiddenBefore]).toEqual([who, w, true]);              // nothing comes back as it narrows
      hiddenBefore = hidden.length;
      for (const keep of ["Item", "In stock", "Stock", "Expiry"]) expect([who, w, m.shown.includes(keep)]).toEqual([who, w, true]);
      expect([who, w, m.outOfView]).toEqual([who, w, []]);                                 // nothing hidden behind a sideways scroll
      expect([who, w, m.under]).toEqual([who, w, hidden.includes("Place")]);               // the place under the name exactly when its column went
      if (w === 1470) expect([who, hidden]).toEqual([who, []]);                             // wide: every column
      if (w === 900) expect([who, hidden]).toEqual([who, ORDER]);                           // narrow: the four that matter
    }
    // the Item list: Category, then Places; wide shows all
    await size(page, 1470, 920); await page.click('.side [data-view="items"]');
    const inames = () => page.getByTestId("items").evaluate(t => [...t.querySelectorAll("thead th")].filter(th => th.offsetWidth > 0).map(th => th.innerText.trim()));
    expect(await inames()).toContain("Category");
    await size(page, 900, 720);
    const narrow = await inames();
    expect(narrow).not.toContain("Category"); for (const keep of ["Item", "Total", "Next expiry", "Stock"]) expect(narrow).toContain(keep);
  }
});

test("B441 (Q97 = A, Q98 = A): on Item list and Count a bag the top box searches the list (no drop-down); a menu change empties it; Back brings the words back", async () => {
  const page = await start();
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await size(page, 1470, 920);
  const top = page.locator(".topbar input");
  await page.click('.side [data-view="items"]');
  await expect(top).toHaveAttribute("aria-label", "Search items");
  const all = await page.locator("[data-item]").count();
  await top.fill("gauze");
  await expect(page.locator(".results")).toHaveCount(0);                                         // no drop-down over the table
  await expect.poll(() => page.locator("[data-item]").count()).toBeLessThan(all);
  for (const n of await page.locator("[data-item]").allInnerTexts()) expect(n.toLowerCase()).toContain("gauze");
  await page.click('.side [data-view="staff"]');
  await expect(top).toHaveValue("");                                                            // Q98 = A
  await expect(top).toHaveAttribute("aria-label", "Search staff and inventory");
  await top.fill("anna"); await expect(page.locator(".results")).toBeVisible();                 // elsewhere it still finds staff and stock
  await page.click('.side [data-view="home"]'); await expect(top).toHaveValue("");
  await page.click('.side [data-view="items"]'); await expect(top).toHaveValue("");             // the menu opens the list fresh
  await top.fill("gauze"); await page.locator("[data-item]").first().click();
  await expect(top).toHaveValue("");                                                            // the item page starts empty
  await page.getByRole("button", { name: "Back to Item list" }).click();
  await expect(top).toHaveValue("gauze");                                                       // Back: the words and the filtered list
  for (const n of await page.locator("[data-item]").allInnerTexts()) expect(n.toLowerCase()).toContain("gauze");
  await page.click('.side [data-view="count"]');
  await expect(top).toHaveAttribute("aria-label", "Find in this list"); await expect(top).toHaveValue("");
  const lines = await page.getByTestId("count-lines").locator("tbody tr").count();
  await top.fill("saline");
  await expect.poll(() => page.getByTestId("count-lines").locator("tbody tr").count()).toBeLessThan(lines);
  await page.click('.side [data-view="home"]'); await page.click('.side [data-view="count"]');
  await expect(top).toHaveValue("");
  await expect.poll(() => page.getByTestId("count-lines").locator("tbody tr").count()).toBe(lines);
});

// B507 (Danny, 11 Dec 2026): content overflow. The longest expiry words in the Item list stay in their column at all three widths;
// the same check, with the column as narrow as it was in 0.3.13 and the old words, finds it (so the test can fail).
test("B507 content overflow: an expiry pill stays in its column; the check catches the 0.3.13 one", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "md-overflow-"));
  app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, ...CLEAN, TZ: "Pacific/Port_Moresby", MD_TEST: "1", MD_USER_DATA: dir } });
  const page = await app.firstWindow(); await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await page.evaluate(async () => {
    const t = window.__mdTest; const line = t.door.records("line").find(l => l.state === "Active" && t.door.get("item", l.itemId).controlled !== true);
    const d = new Date(Date.now() + 52 * 864e5).toISOString().slice(0, 10);
    for (const l of t.door.records("line").filter(x => x.itemId === line.itemId && x.state === "Active")) await t.door.apply({ recordType: "line", recordId: l.id, op: "set", data: { expiry: d }, by: "demo-p3" });
  });
  await page.click('.side [data-view="items"]');
  const overflows = async () => (await page.evaluate(measure)).filter(x => x.startsWith("content overflow"));
  for (const [w, h] of SIZES) {
    await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h]); await sleep(250);
    await expect(page.locator('[data-testid="items"] [data-expiry="soon"]').first()).toContainText("days left");
    expect(await overflows(), `${w} px`).toEqual([]);
  }
  await page.evaluate(() => {
    document.querySelector('[data-testid="items"] th.c-date').style.width = "118px";
    document.querySelector('[data-testid="items"] [data-expiry="soon"]').textContent = "Expires in 52 days";
  });
  expect((await overflows()).join(" ")).toContain("Expires in 52 days");
});
