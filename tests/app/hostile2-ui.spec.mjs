// Hostile round 2 (28 Nov 2026): the screen side of B118, B126, B130, B132, B134, B142–B148 and safe failing (gate 8).
// Invented people only ("Danny Example", "Dr L. Example", DEMO people).
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MAC = process.platform === "darwin";
const BACK = MAC ? "Meta+BracketLeft" : "Alt+ArrowLeft";
let app, page;
const extra = [];
async function launch(who = "Anna Example", env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "md-test-"));
  app = await electron.launch({ args: [path.join(ROOT, "apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "1", MD_USER_DATA: dir, ...env } });
  page = await app.firstWindow();
  if (who) { await signIn(page, who); await page.waitForSelector(".shell"); }
}
test.afterEach(async () => { if (app) await app.close(); app = null; for (const a of extra.splice(0)) await a.close().catch(() => {}); });
const list = () => page.getByTestId("select-list");
const nav = (v) => page.click(`.side [data-view="${v}"]`);
const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => { const win = BrowserWindow.getAllWindows()[0]; win.setMinimumSize(320, 480); win.setContentSize(w, h); }, [w, h]); await page.waitForFunction(([w]) => window.innerWidth === w, [w]); };

// ---- B130 / B132 / B118: the trial guide on fresh real-side computers, two Macs and one shared folder ----
async function realMac(share, name) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `md-${name}-`));
  const a = await electron.launch({ args: [path.join(ROOT, "apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d } });
  await a.evaluate(({ dialog }, p) => { globalThis.__pick = p; dialog.showOpenDialog = async () => (globalThis.__pick ? { canceled: false, filePaths: [globalThis.__pick] } : { canceled: true, filePaths: [] }); }, share);
  return { a, p: await a.firstWindow(), setPick: (f) => a.evaluate((_e, f) => { globalThis.__pick = f; }, f) };
}
const sync = (m) => m.p.evaluate(() => window.__mdTest.door.sync());

test("B130 guide step 10 on a fresh real computer: Management names Dr L. the first doctor, she is Head Doctor and marks a drug controlled (B132 wording, B118 join)", async () => {
  test.setTimeout(240000);
  const share = fs.mkdtempSync(path.join(os.tmpdir(), "md-share-"));
  const A = await realMac(share, "mac-a"); app = A.a;
  await A.p.getByLabel("Your name").fill("Danny Example");
  await A.p.getByLabel("Your job").fill("Pilot");
  await A.p.getByLabel("New password", { exact: true }).fill("danny-pass-123");
  await A.p.getByLabel("New password again").fill("danny-pass-123");
  await A.p.getByRole("button", { name: "Set up and sign in" }).click();
  await A.p.waitForSelector(".shell");
  // B132: Danny (Manage, no profession) is told the truth about stock: he can't set his own profession
  await A.p.click('.side [data-view="where"]');
  await expect(A.p.getByTestId("not-clinical")).toContainText("Nobody sets their own: another person at Manage level sets it");
  await A.p.click('.side [data-view="settings"]');
  await A.p.getByTestId("share-pick").click();
  await expect(A.p.getByTestId("share-folder")).toHaveText(share);
  // B132: "Pick another folder" asks first; Cancel changes nothing
  await A.p.getByRole("button", { name: "Pick another folder…" }).click();
  await expect(A.p.getByTestId("share-repick")).toContainText("the computers split");
  await A.p.getByTestId("share-repick").getByRole("button", { name: "Cancel" }).click();
  await expect(A.p.getByTestId("share-folder")).toHaveText(share);
  // Dr L. (Manage, Doctor) and a nurse, through People and access
  const pa = A.p.getByTestId("people-access");
  for (const [n, job] of [["Dr L. Example", "Doctor"], ["Nora Nurse (DEMO)", "Nurse"]]) {
    await pa.getByRole("button", { name: "Add a person" }).click();
    await pa.getByLabel("New person's name").fill(n);
    await pa.getByLabel("New person's job").fill(job);
    await pa.getByRole("button", { name: "Add", exact: true }).click();
    await pa.getByLabel(`Profession of ${n}`).selectOption(job === "Doctor" ? "Doctor" : "Nurse");
  }
  await pa.getByLabel("Level of Dr L. Example").selectOption("Manage");
  // B132: a doctor without a code isn't "not a doctor or nurse"
  await expect(pa.locator("tr", { hasText: "Dr L. Example" }).getByTestId("no-stock")).toHaveText("can't change stock until the medical code is typed");
  // Home: no Head Doctor, and the note leads to where the first doctor is set (B130)
  await A.p.click(".logo");
  await expect(A.p.getByTestId("home-no-head")).toContainText("Controlled drugs › Who may approve");
  await sync(A);

  // Dr L.'s Mac: B118 a folder without Management is forgotten and the new-person form stays; then the right folder
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), "md-empty-"));
  const B = await realMac(empty, "mac-b"); extra.push(B.a);
  await B.p.getByTestId("join-share").getByRole("button", { name: "Pick the shared folder…" }).click();
  await expect(B.p.getByTestId("join-share")).toContainText("this computer didn't join it");
  expect((await B.p.evaluate(() => window.md.share.get())).folder).toBeFalsy();
  expect(await B.p.evaluate(() => window.__mdTest.door.transport())).toBeFalsy();
  await B.setPick(share);
  await B.p.getByTestId("join-share").getByRole("button", { name: "Pick the shared folder…" }).click();
  await expect(B.p.getByLabel("You", { exact: true })).toBeVisible();
  await expect(B.p.getByLabel("Your name")).toHaveCount(0);                                  // no "new person" form after a folder was picked
  await B.p.getByLabel("You", { exact: true }).selectOption({ label: "Dr L. Example" });
  await B.p.getByLabel("New password", { exact: true }).fill("drL-pass-123");
  await B.p.getByLabel("New password again").fill("drL-pass-123");
  await B.p.getByRole("button", { name: "Set up and sign in" }).click();
  await B.p.getByLabel("Medical code").fill("PNG-MED-0001");
  await B.p.getByRole("button", { name: "Save and open" }).click();
  await B.p.waitForSelector(".shell");
  await sync(B); await sync(A);
  // B132: Dr L. isn't warned about Danny's own first set-up; Danny is told about Dr L.'s computer
  await B.p.click(".logo");
  await expect(B.p.locator(".home")).toBeVisible();
  await expect(B.p.getByTestId("home-new-computer")).toHaveCount(0);
  await A.p.click(".logo");
  await expect(A.p.getByTestId("home-new-computer")).toContainText("Dr L. Example set up a new computer");

  // Danny, guide step 10: Home's note opens Controlled drugs; the doctors' list is there with no controlled drug yet
  await A.p.getByTestId("home-no-head").click();
  await expect(A.p.locator(".topbar h1")).toHaveText("Controlled drugs");
  await expect(A.p.getByTestId("no-drugs")).toBeVisible();
  const docs = A.p.getByTestId("doctors");
  await expect(docs).toBeVisible();
  await expect(docs.getByTestId("no-doctor")).toContainText("Set the first doctor now");
  await docs.getByLabel("Give the right to").selectOption({ label: "Dr L. Example · Doctor" });
  await docs.getByRole("button", { name: "Set as first doctor" }).click();
  await expect(docs.locator("[data-doctor]")).toHaveCount(1);
  await expect(docs.getByTestId("head-badge")).toHaveText("Head Doctor");
  await A.p.click(".logo");
  await expect(A.p.getByTestId("home-no-head")).toHaveCount(0);
  await A.p.click('.side [data-view="settings"]');                                          // the Head tick shows as soon as she is on the list
  await expect(A.p.getByLabel("Head Doctor: Dr L. Example")).toBeChecked();
  await sync(A); await sync(B);

  // Dr L.: Head Doctor, sets her PIN (B125), marks a drug controlled on its item page
  await B.p.click('.side [data-view="cd"]');
  await expect(B.p.getByTestId("doctors").getByTestId("head-badge")).toHaveText("Head Doctor");
  await B.p.getByTestId("doctors").getByRole("button", { name: "Set my PIN" }).click();
  await B.p.getByLabel("PIN", { exact: true }).fill("471139"); await B.p.getByLabel("PIN again").fill("471139");
  await B.p.getByRole("button", { name: "Save PIN" }).click();
  await expect(B.p.getByTestId("set-pin")).toHaveCount(0);
  await B.p.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.name === "Dr L. Example"); const store = t.door.records("location").find(l => l.kind === "store"); await t.inventory.addItem(me, { name: "Morphine 10mg/ml (DEMO)", unit: "amp", locationId: store.id, qty: 6 }); });
  await B.p.click('.side [data-view="items"]');
  await B.p.getByLabel("Search items").fill("Morphine");
  await B.p.locator("table[data-testid=items] tbody tr[data-item] .rowlink").first().click();
  const box = B.p.getByTestId("cd-box").getByLabel("Controlled drug");
  await expect(box).toBeEnabled();
  await box.click();
  const cc = B.p.getByTestId("cd-confirm");
  await cc.getByLabel("Witness").selectOption({ label: "Nora Nurse (DEMO)" });
  // Q74 = A: the witness types her own password: Nora gets a one-time password on this computer first
  const noraPw = await B.p.evaluate(async () => { const t = window.__mdTest; const m = t.door.records("person").find(p => p.level === "Manage" && p.state === "Active"); const n = t.door.records("person").find(p => p.name === "Nora Nurse (DEMO)"); return t.accounts.giveOneTime(m, n.id); });
  await cc.getByLabel("Witness's password").fill(noraPw);
  await cc.getByLabel("Your PIN").fill("471139");
  await cc.getByRole("button", { name: "Yes, make it controlled" }).click();
  await expect(cc).toHaveCount(0);
  await B.p.click('.side [data-view="cd"]');
  await expect(B.p.locator(".cdcard")).toHaveCount(1);
  await expect(B.p.getByTestId("balance")).toHaveText("Balance 6 amp");
  // B132: the opening line says it opened the register, not "took it out personally"
  const open = B.p.locator("tr.k-opening td[data-label='Doctor']");
  await expect(open).toContainText("opened the register");
  await expect(open).not.toContainText("took it out personally");
  // B132: the sharing panel is there for everyone, read-only below Manage level
  await B.p.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.name === "Dr L. Example"); const n = t.door.records("person").find(p => p.name === "Nora Nurse (DEMO)"); await t.door.apply({ recordType: "person", recordId: n.id, op: "set", data: { level: "Work" }, by: me.id }); });
  await sync(B);
});

test("B132 a nurse sees the sharing panel (read-only); B147 the Controlled drugs screen says why its buttons are missing", async () => {
  test.setTimeout(120000);
  const share = fs.mkdtempSync(path.join(os.tmpdir(), "md-share-"));
  const A = await realMac(share, "mac-n"); app = A.a; page = A.p;
  await page.getByLabel("Your name").fill("Danny Example");
  await page.getByLabel("New password", { exact: true }).fill("danny-pass-123");
  await page.getByLabel("New password again").fill("danny-pass-123");
  await page.getByRole("button", { name: "Set up and sign in" }).click();
  await page.waitForSelector(".shell");
  await nav("settings");
  await page.getByTestId("share-pick").click();
  await page.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person")[0]; const n = await t.accounts.addPerson(me, { name: "Nora Nurse (DEMO)", job: "Nurse", level: "Work" }); await t.accounts.setProfession(me, n.id, "Nurse"); await t.accounts.stay(n.id); });
  await page.reload();
  await page.waitForSelector(".shell");
  await expect(page.getByTestId("who")).toHaveText("Nora Nurse (DEMO) · Work");
  await nav("settings");
  await expect(page.getByTestId("share-panel")).toBeVisible();
  await expect(page.getByTestId("share-folder")).toHaveText("shared (Manage level sees where)");   // B263 (round 5): the folder's place only for Manage level
  await expect(page.getByTestId("share-readonly")).toBeVisible();
  await expect(page.getByTestId("share-panel").getByRole("button")).toHaveCount(0);
});

test("B147 Controlled drugs: Cara (Manage, Other) is told why there are no buttons", async () => {
  await launch("Cara Demo");
  await nav("cd");
  await expect(page.getByTestId("cd-why")).toHaveText(/Only doctors and nurses book controlled drugs \(receive, move, take out\); your profession is Other\./);
  await expect(page.getByRole("button", { name: "Take out" })).toHaveCount(0);
});

// ---- B142: every coloured text at 4.5 : 1 or more ----
const audit = () => {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const blend = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
  const bgOf = (el) => { const st = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { st.push(c); if (c.a >= 1) break; } } let bg = { r: 255, g: 255, b: 255, a: 1 }; for (let i = st.length - 1; i >= 0; i--) bg = blend(st[i], bg); return bg; };
  const out = []; const seen = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    if (!r.width || !r.height || cs.visibility === "hidden" || el.closest(":disabled, [aria-disabled=true], .overlay")) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
    const bg = bgOf(el); let fg = parse(cs.color); if (!fg) continue;
    fg = blend({ ...fg, a: fg.a * op }, bg);
    const L1 = lum(fg), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    if (ratio < need) out.push(`${n.textContent.trim().slice(0, 40)} [${el.tagName.toLowerCase()}.${String(el.className)}] ${ratio.toFixed(2)}`);
  }
  return out;
};

for (const who of ["Cara Demo", "Anna Example", "Dr Ben Sample"]) {
  test(`B142 every coloured text reads at 4.5 : 1 on every screen, as ${who}`, async () => {
    test.setTimeout(120000);
    await launch(who);
    await size(1280, 820);
    const bad = [];
    for (const v of await page.$$eval(".side [data-view]", els => els.map(e => e.getAttribute("data-view")))) {
      await nav(v); await page.waitForTimeout(150);
      for (const b of await page.evaluate(audit)) bad.push(`${v}: ${b}`);
    }
    expect(bad).toEqual([]);
  });
}

test("B142 a form error, the green message box and the sync light read at 4.5 : 1", async () => {
  await launch("Cara Demo");
  await nav("settings");
  await page.getByLabel("Base name").fill("");
  await page.getByRole("button", { name: "Save" }).first().click();
  await expect(page.getByTestId("base-settings").getByTestId("refusal")).toBeVisible();
  await page.getByLabel("Base name").fill("Example base");
  await page.getByRole("button", { name: "Save" }).first().click();
  await expect(page.getByTestId("saved")).toBeVisible();
  await page.evaluate(() => { const d = document.createElement("div"); d.className = "toast success"; d.textContent = "Saved (contrast check)"; document.querySelector(".toasts").appendChild(d); });
  const bad = await page.evaluate(audit);
  expect(bad).toEqual([]);
});

// ---- B143: a box holds the keyboard ----
test("B143 Tab stays inside a box, a key can't act behind it, and closing returns the cursor where it was", async () => {
  await launch();
  await nav("where");
  const opener = page.locator("button[aria-label^='Restock ']").first();
  await opener.focus();
  await page.keyboard.press("Enter");
  const box = page.locator('[role="dialog"]');
  await expect(box).toBeVisible();
  await page.getByLabel("How many to add").fill("3");
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press(i % 3 === 2 ? "Shift+Tab" : "Tab");
    expect(await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]'))).toBe(true);
  }
  // a key aimed at the menu behind does nothing there; the box and what was typed stay
  await page.evaluate(() => document.querySelector('.side [data-view="overview"]').focus());
  await page.keyboard.press("Enter");
  await expect(box).toBeVisible();
  await expect(page.locator(".topbar h1")).toHaveText("Store and bags");
  await expect(page.getByLabel("How many to add")).toHaveValue("3");
  // B264 (round 5): something was typed, so Escape asks first; throwing it away closes the box
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("discard-ask")).toBeVisible();
  await page.getByRole("button", { name: "Throw away" }).click();
  await expect(box).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.getAttribute("aria-label"))).toMatch(/^Restock /);
});

// ---- B144: the open list ----
test("B144 a space while typing in an open list is part of the name; dragging the menu edge closes it; a scroll moves it with its box", async () => {
  await launch();
  await nav("where");
  const place = page.getByLabel("Place", { exact: true });
  await place.focus();
  await page.keyboard.press("ArrowDown");
  await expect(list()).toBeVisible();
  await page.keyboard.type("bag 2", { delay: 60 });
  await expect(list()).toBeVisible();                                              // the space didn't pick
  await expect(list().locator(".opt.active")).toHaveText("Bag 2 (child)");
  await page.keyboard.press("Enter");
  await expect(place.locator("option:checked")).toHaveText("Bag 2 (child)");
  // the menu edge: dragging closes the list
  await place.click();
  await expect(list()).toBeVisible();
  const g = await page.getByTestId("sidegrip").boundingBox();
  await page.mouse.move(g.x + g.width / 2, g.y + 200);
  await page.mouse.down(); await page.mouse.move(g.x + 40, g.y + 200, { steps: 4 }); await page.mouse.up();
  await expect(list()).toHaveCount(0);
  // a scroll inside the screen: the list stays with its drop-down
  await size(1000, 520);
  await nav("where");
  await page.evaluate(() => { document.getElementById("content").scrollTop = 0; });
  const sel = page.getByLabel("Place", { exact: true });
  await sel.click();
  await expect(list()).toBeVisible();
  const before = (await list().boundingBox()).y;
  await page.evaluate(() => { const c = document.getElementById("content"); c.scrollTop = c.scrollTop + 30; });
  await expect.poll(async () => Math.round((await list().boundingBox())?.y ?? -1)).toBe(Math.round(before - 30));
  await page.keyboard.press("Escape");
});

// ---- B145: Back ----
test("B145 Back works with a tick box focused; Alt+← on the menu edge is Back, not narrowing", async () => {
  await launch();
  await nav("overview");
  await page.locator('[data-ov="types"]').click();
  await expect(page.locator(".topbar h1")).toHaveText("Item list");
  await page.getByTestId("item-filters").getByRole("checkbox").focus();
  await page.keyboard.press(BACK);
  await expect(page.locator(".topbar h1")).toHaveText("Overview");
  // the menu edge
  await page.locator('[data-ov="types"]').click();
  const w = await page.getByTestId("sidegrip").getAttribute("aria-valuenow");
  await page.getByTestId("sidegrip").focus();
  await page.keyboard.press("Alt+ArrowLeft");
  expect(await page.getByTestId("sidegrip").getAttribute("aria-valuenow")).toBe(w);
  if (!MAC) await expect(page.locator(".topbar h1")).toHaveText("Overview");
  await page.keyboard.press("ArrowLeft");                                          // plain arrows still change the width
  await expect(page.getByTestId("sidegrip")).toHaveAttribute("aria-valuenow", String(Number(w) - 10));
});

// ---- B146: phone width ----
test("B146 at phone width the DEMO mark sits in the top bar and the level shows; messages never cover a box's buttons", async () => {
  await launch("Anna Example");
  await size(375, 812);
  await expect(page.locator(".shell > .demo-mark")).toBeHidden();
  await expect(page.getByTestId("demo-crumb")).toBeVisible();
  await expect(page.locator(".who-lvl")).toBeVisible();
  const lvl = await page.locator(".who-lvl").boundingBox();
  expect(lvl.x + lvl.width).toBeLessThanOrEqual(375);
  expect(await page.locator(".who").evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  // a message while a box is open shows above it, not over its buttons
  await page.getByRole("button", { name: "Open the menu" }).click();
  await nav("where");
  await page.locator("button[aria-label^='Restock ']").first().click();
  await page.evaluate(() => { const d = document.createElement("div"); d.className = "toast success"; d.textContent = "A message"; document.querySelector(".toasts").appendChild(d); });
  const t = await page.locator(".toast").last().boundingBox();
  const foot = await page.locator(".dialog-foot").boundingBox();
  expect(t.y + t.height <= foot.y || t.y >= foot.y + foot.height).toBe(true);
  await size(1280, 820);
  await expect(page.locator(".shell > .demo-mark")).toBeVisible();
});

// ---- B147 ----
test("B147 an archived category can be picked in the Item list filter; Escape closes the sync details; the list says closed", async () => {
  await launch("Cara Demo");
  const cat = await page.evaluate(async () => { const t = window.__mdTest; const me = t.door.get("person", "demo-p3"); const used = t.door.records("item").find(i => i.categoryId && i.state === "Active").categoryId; await t.settings.archive(me, "category", used); return { id: used, name: String(t.door.get("category", used).name) }; });
  await nav("items");
  const sel = page.getByLabel("Category");
  await sel.click();
  await expect(list().getByRole("option", { name: `${cat.name} (archived)` })).toBeVisible();
  await list().getByRole("option", { name: `${cat.name} (archived)` }).click();
  await expect(sel).toHaveValue(cat.id);
  await expect(sel).toHaveAttribute("aria-expanded", "false");
  const n = await page.getByTestId("items").locator("tbody tr[data-item]").count();
  expect(n).toBeGreaterThan(0);
  // the sync details
  await page.getByTestId("sync").click();
  await expect(page.getByTestId("sync-pop")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("sync-pop")).toHaveCount(0);
  await expect(page.getByTestId("sync")).toBeFocused();
});

// ---- B126: deleting a person added by mistake asks first ----
test("B126 Delete (mistake) opens a box naming the person and saying it can't be undone; Cancel keeps them", async () => {
  await launch("Cara Demo");
  await nav("settings");
  const pa = page.getByTestId("people-access");
  await pa.getByRole("button", { name: "Add a person" }).click();
  await pa.getByLabel("New person's name").fill("Typo Persn");
  await pa.getByRole("button", { name: "Add", exact: true }).click();
  await pa.locator("tr", { hasText: "Typo Persn" }).getByRole("button", { name: "Delete (mistake)" }).click();
  const box = page.getByTestId("delete-person");
  await expect(box).toContainText("Typo Persn is removed for good");
  await expect(box).toContainText("can't be undone");
  await box.getByRole("button", { name: "Cancel" }).click();
  await expect(pa.locator("tr", { hasText: "Typo Persn" })).toHaveCount(1);
  await pa.locator("tr", { hasText: "Typo Persn" }).getByRole("button", { name: "Delete (mistake)" }).click();
  await box.getByRole("button", { name: "Delete Typo Persn" }).click();
  await expect(pa.locator("tr", { hasText: "Typo Persn" })).toHaveCount(0);
});

// ---- B148: the picked name stays ----
test("B148 a name picked on the sign-in screen stays when the screen is drawn again", async () => {
  await launch(null);
  await page.waitForSelector('[data-testid="signin"]');
  const sel = page.getByLabel("Your name");
  await sel.click();
  await list().getByRole("option", { name: /^Anna Example/ }).click();
  await expect(sel.locator("option:checked")).toHaveText(/^Anna Example/);
  // the screen drawn afresh (as happens once right after opening): sign-in away and back without signing in
  await page.evaluate(async () => { const t = window.__mdTest; await t.door.apply({ recordType: "person", recordId: "demo-p4", op: "set", data: { job: "Nurse (night)" }, by: "demo-p3" }); });
  await expect(page.getByLabel("Your name").locator("option:checked")).toHaveText(/^Anna Example/);
  await page.getByLabel("Password", { exact: true }).fill("demo");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("who")).toHaveText("Anna Example · Work");
});

// ---- B134: the import number is the shelf count ----
test("B134 an import row waiting for the Head Doctor says its number is the count on the shelf, with the register's number and the difference", async () => {
  await launch("Dr Ben Sample");
  await page.evaluate(async () => {
    const t = window.__mdTest; const me = t.door.get("person", "demo-p3");
    const cd = t.door.records("item").find(i => i.controlled === true);
    const line = t.door.records("line").find(l => l.itemId === cd.id && l.state === "Active");
    await t.door.apply({ recordType: "importwait", op: "create", data: { item: String(cd.name), itemId: cd.id, qty: Number(line.qty) + 2, unit: String(cd.unit ?? ""), locationId: line.locationId, lot: line.lot ?? "", expiry: line.expiry ?? null, file: "Stock Take (DEMO).xlsx", sheet: "Stock Take", row: 5, why: "controlled", near: "the name is close to the controlled drug “Morphine 10 mg/ml” but not the same (strength, unit or salt): check which drug this is", toCheck: "expiry read as a guess", createdAt: Date.now() }, by: me.id });
  });
  await nav("cd");
  const row = page.getByTestId("import-waits").getByTestId("import-count");
  await expect(row).toContainText("Counted on the shelf in");
  await expect(row).toContainText("difference +2");
  // group B (B133): what to check is shown before the Head Doctor confirms
  await expect(page.getByTestId("import-near")).toContainText("close to the controlled drug");
  await expect(page.getByTestId("import-to-check")).toContainText("expiry read as a guess");
});

// ---- security gate 8: a broken screen fails safely ----
test("gate 8: a screen that breaks shows a plain message (no details), Home works, and nothing about who is signed in changes", async () => {
  await launch("Anna Example");
  const errors = [];
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.evaluate(() => { window.__mdTest.breakScreen = "log"; });
  await nav("log");
  const msg = page.getByTestId("screen-broke");
  await expect(msg).toContainText("Something went wrong on this screen.");
  await expect(msg).toContainText("Nothing was saved from it. Go back to Home.");
  await expect(msg).not.toContainText("test: this screen broke on purpose");
  expect(errors.join(" ")).toContain("A screen broke");
  await expect(page.getByTestId("who")).toHaveText("Anna Example · Work");
  await page.evaluate(() => { window.__mdTest.breakScreen = null; });
  await msg.getByRole("button", { name: "Go back to Home" }).click();
  await expect(page.locator(".topbar h1")).toHaveText("Home");
  await expect(page.getByTestId("screen-broke")).toHaveCount(0);
  await nav("log");
  await expect(page.locator(".topbar h1")).toHaveText("Activity");
  await expect(page.getByTestId("who")).toHaveText("Anna Example · Work");
});

// ---- B116 (Q51 = A): kept although made after the right was lost: Home lists it, the stock line is marked, "Checked" ----
test("B116 a restock made offline after the nurse lost the right: Management sees it on Home and on the line, and marks it checked", async () => {
  test.setTimeout(180000);
  const share = fs.mkdtempSync(path.join(os.tmpdir(), "md-share-"));
  const A = await realMac(share, "mac-a"); app = A.a; page = A.p;
  await A.p.getByLabel("Your name").fill("Danny Example");
  await A.p.getByLabel("New password", { exact: true }).fill("danny-pass-123");
  await A.p.getByLabel("New password again").fill("danny-pass-123");
  await A.p.getByRole("button", { name: "Set up and sign in" }).click();
  await A.p.waitForSelector(".shell");
  await A.p.click('.side [data-view="settings"]');
  await A.p.getByTestId("share-pick").click();
  await A.p.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person")[0]; const n = await t.accounts.addPerson(me, { name: "Nora Nurse (DEMO)", job: "Nurse", level: "Work" }); await t.accounts.setProfession(me, n.id, "Nurse"); const store = t.door.records("location").find(l => l.kind === "store"); await t.inventory.addItem(t.door.get("person", n.id), { name: "Gauze (DEMO)", unit: "pack", locationId: store.id, qty: 4 }); await t.door.sync(); });
  const B = await realMac(share, "mac-b"); extra.push(B.a);
  await B.p.getByTestId("join-share").getByRole("button", { name: "Pick the shared folder…" }).click();
  await B.p.getByLabel("You", { exact: true }).selectOption({ label: "Danny Example" });
  await B.p.getByLabel("New password", { exact: true }).fill("danny-pass-123");
  await B.p.getByLabel("New password again").fill("danny-pass-123");
  await B.p.getByRole("button", { name: "Set up and sign in" }).click();
  await B.p.waitForSelector(".shell");
  await sync(B); await sync(A);
  // A: Nora loses the right (View); B hasn't heard yet and books her restock afterwards
  await A.p.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.name === "Danny Example"); const n = t.door.records("person").find(p => p.name === "Nora Nurse (DEMO)"); await t.accounts.setLevel(me, n.id, "View"); });
  await A.p.waitForTimeout(50);
  await B.p.evaluate(async () => { const t = window.__mdTest; const n = t.door.records("person").find(p => p.name === "Nora Nurse (DEMO)"); const line = t.door.records("line")[0]; await t.inventory.adjust(n, line.id, "restock", 2); });
  await sync(A); await sync(B); await sync(A);
  await A.p.click(".logo");
  const box = A.p.getByTestId("home-to-check");
  await expect(box).toContainText("Nora Nurse (DEMO) · stock");
  await expect(box).toContainText("lost the right");
  await A.p.click('.side [data-view="where"]');
  await expect(A.p.getByTestId("loss-check")).toHaveText("made after a right was lost: check");
  await A.p.click(".logo");
  await box.getByRole("button", { name: "Checked" }).click();
  await expect(A.p.getByTestId("home-to-check")).toHaveCount(0);
  await A.p.click('.side [data-view="where"]');
  await expect(A.p.getByTestId("loss-check")).toHaveCount(0);
});

// ---- B125 (Q53 = A): a doctor's own PIN for every controlled-drug action; changing it asks the old one; a reset shows red ----
test("B125 a doctor types her own PIN to take out and to approve; ordinary stock never asks; changing the PIN asks the old one; a reset shows a red notice", async () => {
  await launch("Dr Ben Sample");
  await nav("cd");
  await page.getByRole("button", { name: "Take out" }).click();
  const d = page.getByTestId("take-out");
  await d.getByLabel("How many").fill("1");
  await d.getByLabel("Witness", { exact: true }).selectOption({ label: "Dina Test" });
  await d.getByLabel("Witness's password").fill("demo");                                              // Q74 = A
  await d.getByLabel("Reason / case").fill("Pain relief · case 9 (DEMO)");
  await expect(d.getByLabel("Your PIN")).toBeVisible();
  // B311 (hostile round 7): with the PIN empty the button waits (an empty PIN is never sent: it would count as a wrong one)
  await expect(d.getByRole("button", { name: "Take out" })).toBeDisabled();
  await expect(page.getByTestId("balance")).toHaveText("Balance 5 amp");
  await d.getByLabel("Your PIN").fill("1234");
  await d.getByRole("button", { name: "Take out" }).click();
  await expect(d).toHaveCount(0);
  await expect(page.getByTestId("balance")).toHaveText("Balance 4 amp");
  // ordinary stock: no PIN
  await nav("where");
  await page.locator("button[aria-label^='Restock ']").first().click();
  await expect(page.locator('[role="dialog"]').getByLabel("Your PIN")).toHaveCount(0);
  await page.keyboard.press("Escape");
  // Set my PIN, then change it: the old one is asked
  await nav("cd");
  await page.getByTestId("doctors").getByRole("button", { name: /Set my PIN|Change my PIN/ }).click();
  await page.getByLabel("PIN", { exact: true }).fill("471139"); await page.getByLabel("PIN again").fill("471139");
  await page.getByRole("button", { name: "Save PIN" }).click();
  await expect(page.getByTestId("set-pin")).toHaveCount(0);
  await page.getByTestId("doctors").getByRole("button", { name: "Change my PIN" }).click();
  await expect(page.getByLabel("Old PIN")).toBeVisible();
  await page.getByLabel("PIN", { exact: true }).fill("258046"); await page.getByLabel("PIN again").fill("258046");
  await expect(page.getByRole("button", { name: "Save PIN" })).toBeDisabled();   // B311 (round 7): the old PIN is asked; empty is never sent
  await page.getByLabel("Old PIN").fill("471139");
  await page.getByRole("button", { name: "Save PIN" }).click();
  await expect(page.getByTestId("set-pin")).toHaveCount(0);
  // Dina, made a doctor, resets Ben's PIN on this computer: Ben sees a red notice at his next sign-in
  await page.evaluate(async () => { const d = window.__mdTest.door; await d.apply({ recordType: "person", recordId: "demo-p4", op: "set", data: { profession: "Doctor", medicalCode: "MD-44", cdRight: true }, by: "demo-p2" }); });
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Dina Test");
  await nav("cd");
  await page.getByTestId("doctors").locator('[data-doctor="demo-p2"]').getByRole("button", { name: "Reset PIN" }).click();
  await page.getByTestId("reset-pin").getByRole("button", { name: "Reset PIN" }).click();
  await expect(page.getByTestId("reset-pin")).toHaveCount(0);
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Dr Ben Sample");
  await page.click(".logo");
  await expect(page.getByTestId("home-pin-reset")).toContainText("was reset");
  await expect(page.getByTestId("home-pin-reset")).toContainText("Dina Test");
});

// ---- B131: no backup of an empty computer before it is set up ----
test("B131 a fresh real computer makes no backup before it is set up", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "md-fresh-"));
  app = await electron.launch({ args: [path.join(ROOT, "apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d } });
  page = await app.firstWindow();
  await expect(page.getByTestId("setup")).toBeVisible();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.md.backups.list())).toHaveLength(0);
});

// ---- B131 (Q48 = A, Q32 = B): a restore while sharing is refused before the "Restore?" box opens; the wording says nothing is deleted ----
test("B131 restore while sharing is refused up front, from a file and from a saved backup", async () => {
  test.setTimeout(120000);
  const share = fs.mkdtempSync(path.join(os.tmpdir(), "md-share-"));
  const A = await realMac(share, "mac-r"); app = A.a; page = A.p;
  await page.getByLabel("Your name").fill("Danny Example");
  await page.getByLabel("New password", { exact: true }).fill("danny-pass-123");
  await page.getByLabel("New password again").fill("danny-pass-123");
  await page.getByRole("button", { name: "Set up and sign in" }).click();
  await page.waitForSelector(".shell");
  const text = await page.evaluate(() => window.__mdTest.backups.text("program"));
  await page.evaluate(() => window.__mdTest.backups.nightly());
  await nav("settings");
  await page.getByTestId("share-pick").click();
  await expect(page.getByTestId("share-folder")).toHaveText(share);
  const bi = page.getByTestId("backup-import");
  await bi.getByLabel("Restore from a backup file").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await expect(bi.getByTestId("refusal")).toContainText("Stop sharing first");
  await expect(page.getByTestId("restore")).toHaveCount(0);
  await bi.locator("[data-backup]").first().getByRole("button", { name: "Restore…" }).click();
  await expect(bi.getByTestId("refusal")).toContainText("Stop sharing first");
  await expect(page.getByTestId("restore")).toHaveCount(0);
});

test("B131 the Restore box says what Q32 = B does: records set back with new changes, nothing deleted", async () => {
  await launch("Cara Demo");
  await page.evaluate(() => window.__mdTest.door.setTransport(null));   // not sharing
  const text = await page.evaluate(() => window.__mdTest.backups.text("program"));
  await nav("settings");
  await page.getByTestId("backup-import").getByLabel("Restore from a backup file").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(text) });
  const box = page.getByTestId("restore");
  await expect(box).toContainText("Nothing is deleted");
  await expect(box).toContainText("set back to how it was in this backup, with new changes");
  await expect(box).not.toContainText("replaced");
});

// ---- B118 (store check on screen): after Stop sharing, picking the same folder again works although the other Mac changed things ----
test("B118 Stop sharing, the other Mac changes something, pick the same folder again: sharing resumes (the store's folderProblem, not the old B90 check)", async () => {
  test.setTimeout(180000);
  const share = fs.mkdtempSync(path.join(os.tmpdir(), "md-share-"));
  const A = await realMac(share, "mac-a"); app = A.a; page = A.p;
  await page.getByLabel("Your name").fill("Danny Example");
  await page.getByLabel("New password", { exact: true }).fill("danny-pass-123");
  await page.getByLabel("New password again").fill("danny-pass-123");
  await page.getByRole("button", { name: "Set up and sign in" }).click();
  await page.waitForSelector(".shell");
  await nav("settings");
  await page.getByTestId("share-pick").click();
  await sync(A);
  const B = await realMac(share, "mac-b"); extra.push(B.a);
  await B.p.getByTestId("join-share").getByRole("button", { name: "Pick the shared folder…" }).click();
  await B.p.getByLabel("You", { exact: true }).selectOption({ label: "Danny Example" });
  await B.p.getByLabel("New password", { exact: true }).fill("danny-pass-123");
  await B.p.getByLabel("New password again").fill("danny-pass-123");
  await B.p.getByRole("button", { name: "Set up and sign in" }).click();
  await B.p.waitForSelector(".shell");
  await sync(B); await sync(A);
  await page.getByRole("button", { name: "Stop sharing…" }).click();
  await page.getByTestId("share-panel").getByRole("button", { name: "Stop sharing", exact: true }).click();
  await expect(page.getByTestId("share-pick")).toBeVisible();
  await B.p.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person")[0]; await t.settings.add(me, "department", "Theatre (DEMO)", {}); await t.door.sync(); });
  await page.getByTestId("share-pick").click();
  await expect(page.getByTestId("share-folder")).toHaveText(share);
  await expect(page.getByTestId("share-panel").getByRole("alert")).toHaveCount(0);
  await sync(A);
  await expect.poll(() => page.evaluate(() => window.__mdTest.door.records("department").some(d => d.name === "Theatre (DEMO)"))).toBe(true);
});

// ---- gate 3: wrong passwords pause signing in; the person is told on Home ----
test("gate 3 five wrong passwords pause signing in (the reason shows); the person sees a red note on Home afterwards", async () => {
  await launch(null);
  await page.waitForSelector('[data-testid="signin"]');
  const sel = page.getByLabel("Your name");
  const label = (await sel.locator("option").allTextContents()).find(t => t.startsWith("Anna Example"));
  await sel.selectOption({ label });
  for (let i = 0; i < 5; i++) { await page.getByLabel("Password", { exact: true }).fill("wrong-" + i); await page.getByRole("button", { name: "Sign in" }).click(); await expect(page.getByTestId("signin-error")).toBeVisible(); }
  await page.getByLabel("Password", { exact: true }).fill("demo");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("signin-error")).toContainText("paused on this computer");
  await page.evaluate(() => window.__mdTest.door.setLocal("pwtries:demo-p1", null));          // the 15 minutes are over
  await page.getByLabel("Password", { exact: true }).fill("demo");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForSelector(".shell");
  await expect(page.getByTestId("home-signin-alert")).toContainText("Someone typed a wrong password for you 5 times");
});

// ---- B147 remainder: an item with some expired lots ----
test("B147 the Item list marks an item with some expired lots “In stock, some expired” with the warning badge", async () => {
  await launch("Anna Example");
  const id = await page.evaluate(async () => {
    const d = window.__mdTest.door;
    const l = d.records("line").find(x => x.state === "Active" && Number(x.qty) > 0 && x.expiry && x.expiry > "2027-06-01" && d.get("item", x.itemId)?.controlled !== true);
    await d.apply({ recordType: "line", op: "create", data: { itemId: l.itemId, locationId: l.locationId, qty: 2, required: null, lot: "OLD-1", expiry: "2020-01-31" }, by: "demo-p1" });
    return l.itemId;
  });
  await nav("items");
  const b = page.getByTestId("items").locator(`tr[data-item="${id}"] [data-stock]`);
  await expect(b).toHaveAttribute("data-stock", "partExpired");
  await expect(b).toHaveText("In stock, some expired");
  await expect(b).toHaveClass(/b-warning/);
});
