// Design rules, part 1 (docs/design/LAYOUT-RULES.md; Danny's GO, Q88 = A, 7 Dec 2026). Every screen at the three window widths of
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
  const h1 = document.querySelector(".topbar h1"); if (h1 && h1.scrollWidth > h1.clientWidth + 1) out.push(`title cut: “${h1.innerText}”`);
  if (document.scrollingElement.scrollWidth > innerWidth + 1) out.push(`page runs sideways: ${document.scrollingElement.scrollWidth} px in ${innerWidth}`);
  return out;
};

async function start() {
  app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, MD_TEST: "1", MD_USER_DATA: fs.mkdtempSync(path.join(os.tmpdir(), "md-layout-")) } });
  const page = await app.firstWindow(); await page.waitForSelector('[data-testid="signin"]');
  return page;
}
const size = async (page, w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h]); await page.waitForTimeout(250); };

test("R5 R7 R8: no short label breaks, no heading runs over, nothing runs sideways, the title is never cut, on every screen at 1470, 1240 and 900 px", async () => {
  const page = await start();
  const found = [];
  const check = async (name) => { for (const [w, h] of SIZES) { await size(page, w, h); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}--${w}.png`) }); for (const f of await page.evaluate(measure)) found.push(`${name} @${w}: ${f}`); } };
  await check("sign-in");
  for (const who of ["Cara Demo", "Anna Example", "Dr Ben Sample"]) {
    if (who !== "Cara Demo") await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click();
    await signIn(page, who); await page.waitForSelector(".shell");
    await size(page, 1470, 920);
    for (const id of await page.$$eval(".side [data-view]", els => els.map(e => e.getAttribute("data-view")))) {
      await size(page, 1470, 920); await page.click(`.side [data-view="${id}"]`); await page.waitForTimeout(200); await check(`${who.split(" ").pop()}-${id}`);
    }
    await size(page, 1470, 920); await page.click('.side [data-view="where"]'); await page.getByTestId("lines").locator(".rowlink").first().click(); await check(`${who.split(" ").pop()}-item-page`);
  }
  expect(found).toEqual([]);
});

test("Q88 = A: as the window narrows, Category gives way first, then Place (shown under the name), then Required; Item, On hand, Stock and Expiry always stay in view", async () => {
  const page = await start();
  const ORDER = ["Category", "Place", "Required / reorder at"];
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
      for (const keep of ["Item", "On hand", "Stock", "Expiry"]) expect([who, w, m.shown.includes(keep)]).toEqual([who, w, true]);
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
