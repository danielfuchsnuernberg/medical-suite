// B420–B422 (Danny, 3 Dec 2026): the Item list's search box has one focus ring (not a second box round the text); the Item list,
// Store and bags, People and access, and Staff keep their column positions while a search, a filter or a profession change alters
// what the rows hold. Measured in the real program (column left edges before and after). Throwaway DEMO data only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "", MD_TEST_FV_EVERY: "" };
const demo = (d) => ({ MD_TEST: "1", MD_USER_DATA: d });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let open = [];
test.setTimeout(300000);
test.afterEach(async () => { for (const a of open) await Promise.race([a.close().catch(() => {}), sleep(8000)]); open = []; });
async function launch(env, tries = 2) {
  try {
    const app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...env } });
    open.push(app);
    const page = await app.firstWindow({ timeout: 30000 }); await page.waitForLoadState("domcontentloaded").catch(() => {});
    return { app, page };
  } catch (e) { if (tries <= 1) throw e; await sleep(3000); return launch(env, tries - 1); }
}
const switchTo = async (page, who, pw = "demo") => { await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click(); await signIn(page, who, pw); await page.waitForSelector(".shell"); };
const openItem = async (page, name) => { await page.click('.side [data-view="where"]'); await page.getByTestId("lines").locator(".rowlink", { hasText: name }).first().click(); };

const lefts = (page, testidOrSel) => page.locator(testidOrSel).locator("thead th").evaluateAll(ths => ths.map(t => Math.round(t.getBoundingClientRect().left)));
const shot = (page, n) => process.env.B420_SHOTS ? page.screenshot({ path: process.env.B420_SHOTS + "/" + n + ".png" }) : null;

test("B420 B421 the Item list: one focus ring round the search box; the columns stay put while typing", async () => {
  const { app, page } = await launch(demo(tmp("md-b420-")));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1400, 900));
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await page.click('.side [data-view="items"]');
  const t = '[data-testid="items"]';
  const before = await lefts(page, t);
  const box = page.getByLabel("Search items");
  await box.click();
  expect(await box.evaluate(e => getComputedStyle(e).boxShadow)).toBe("none");                         // no ring round the text
  expect(await page.locator(".topbar .search").evaluate(e => getComputedStyle(e).boxShadow)).not.toBe("none");   // the ring round the box (B441: the top-bar box is the list's search)
  for (const q of ["g", "ga", "gau"]) { await box.fill(q); await expect(page.getByTestId("count")).not.toContainText("8 of 8"); expect(await lefts(page, t)).toEqual(before); }
  await shot(page, "items-search");
  await box.fill(""); await page.getByLabel("Category").selectOption({ label: "Trauma" });
  expect(await lefts(page, t)).toEqual(before);
  // Store and bags: the same while filtering
  await page.click('.side [data-view="where"]');
  const l = '[data-testid="lines"]'; const b2 = await lefts(page, l);
  await page.getByLabel("Category").first().selectOption({ label: "Trauma" });
  expect(await lefts(page, l)).toEqual(b2);
});

test("B422 People and access keeps its columns when a nurse becomes a doctor (the profession note appears); Staff keeps its columns while searching", async () => {
  const { app, page } = await launch(demo(tmp("md-b422-")));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1400, 900));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  await page.click('.side [data-view="settings"]');
  const t = ".people-table";
  await page.locator(t).scrollIntoViewIfNeeded();
  const before = await lefts(page, t);
  await page.getByLabel("Profession of Anna Example").selectOption("Doctor");
  await expect(page.locator(t)).toContainText("medical code");
  expect(await lefts(page, t)).toEqual(before);
  await shot(page, "people-doctor");
  await page.getByLabel("Profession of Anna Example").selectOption("Nurse");
  expect(await lefts(page, t)).toEqual(before);
  await page.click('.side [data-view="staff"]');
  const s = ".staff-table"; const b2 = await lefts(page, s);
  await page.getByLabel("Search staff and inventory").fill("Dina");
  expect(await lefts(page, s)).toEqual(b2);
});

// B423 (Danny, 5 Dec 2026): in a narrower window the fixed widths left the name column almost no room (names on top of the next
// column, a lot number one letter per line). Every list, at four window widths: the column that keeps the rest (the name; Profession on People and access) has at least a fifth of the
// table (and 120 px), no header overlaps the next one, and no badge or button spills out of its cell.
test("B423 the name column keeps its room at every window width (Store and bags, Item list, People and access, Staff)", async () => {
  // Cara (Manage, profession Other) sees no + − buttons; Anna (a nurse, Work) does, and that column takes fixed room.
  for (const who of ["Cara Demo", "Anna Example"]) {
  const { app, page } = await launch(demo(tmp("md-b423-")));
  await signIn(page, who); await page.waitForSelector(".shell");
  const lists = [["where", '[data-testid="lines"]', 0], ["items", '[data-testid="items"]', 1], ...(who === "Cara Demo" ? [["settings", ".people-table", 2], ["staff", ".staff-table", 0]] : [])];
  for (const w of [800, 920, 1100, 1400]) {
    await app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0].setSize(w, 900), w);
    await page.waitForTimeout(300);
    for (const [view, sel, nameCol] of lists) {
      await page.click(`.side [data-view="${view}"]`).catch(async () => { await page.locator(".topbar .menubtn, .topbar [aria-label='Menu']").first().click(); await page.click(`.side [data-view="${view}"]`); });
      const t = page.locator(sel); await t.scrollIntoViewIfNeeded();
      const m = await t.evaluate((tb, i) => { const ths = [...tb.querySelectorAll("thead th")]; const r = ths.map(h => h.getBoundingClientRect());
        const grid = getComputedStyle(tb.querySelector("tbody tr") ?? tb).display === "grid";
        return { grid, table: tb.getBoundingClientRect().width, name: r[i].width, overlap: r.some((x, k) => k > 0 && x.left < r[k - 1].right - 1 && r[k - 1].width > 0 && x.width > 0),
          // nothing in a cell (a badge, a button, a choice) reaches past its cell into the next one (B423, 5 Dec: the Stock badge on top of
          // the Expiry badge, the + and − buttons past the table edge). A cell that cuts its text off with … is allowed to.
          spill: [...tb.querySelectorAll("tbody tr")].slice(0, 40).flatMap(tr => [...tr.children].flatMap(td => {
            if (getComputedStyle(td).overflow === "hidden") return [];
            const c = td.getBoundingClientRect();
            return [...td.querySelectorAll(".badge, button, select, input")].filter(e => { const b = e.getBoundingClientRect();
              return b.width > 0 && (b.right > c.right + 1 || b.left < c.left - 1); }).map(e => (e.textContent || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 30)); })).slice(0, 3) }; }, nameCol);
      if (m.grid) continue;                                   // under 721 px the rows are cards, not columns
      expect([who, w, view, m.name >= 120 && m.name >= m.table / 5]).toEqual([who, w, view, true]);
      expect([w, view, m.overlap]).toEqual([w, view, false]);
      expect([w, view, m.spill]).toEqual([w, view, []]);
    }
  }
  await app.close();
  }
});
