// MD5 Medical Library, hostile round 2 (Stage 8): one real task as each kind of user, in the running program (test mode,
// a throwaway data folder, DEMO people only). Every step takes a picture; what a person would stumble over is written to
// a notes file next to the pictures (MD_SHOTS, default: the system's temporary folder). Nothing outside the program is
// driven: opening, saving and printing are recorded by the program's test mode.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SHOTS = process.env.MD_SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), "md5-attack2-shots-"));
const made = [];
const tmp = (p) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), p)); made.push(d); return d; };
let app, page, dataDir;
const notes = [];
const note = (who, sev, what) => notes.push({ who, sev, what });
test.setTimeout(300000);
test.afterAll(async () => {
  if (app) await app.close();
  for (const d of made) fs.rmSync(d, { recursive: true, force: true });
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.writeFileSync(path.join(SHOTS, "notes.json"), JSON.stringify(notes, null, 1));
});
const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
const size = async (w, h) => {
  await app.evaluate(({ BrowserWindow }, [w, h]) => { const win = BrowserWindow.getAllWindows()[0]; win.setMinimumSize(320, 480); win.setContentSize(w, h); }, [w, h]);
  await page.waitForFunction((w) => window.innerWidth === w, w);
};
const main = (k) => app.evaluate((_e, k) => global[k], k);
const pane = () => page.getByTestId("lib-pane");
const row = (name) => page.getByTestId("lib-row").filter({ hasText: name });
const openLib = async () => { await page.click('.side [data-view="library"]'); await expect(page.getByTestId("library")).toBeVisible(); };
const asPerson = async (name) => { await page.getByRole("button", { name: "Sign out" }).click(); await signIn(page, name); await page.waitForSelector(".shell"); };
const pdf = (words) => Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>endobj\n4 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n5 0 obj<</Length ${words.length + 30}>>stream\nBT /F1 12 Tf 20 100 Td (${words}) Tj ET\nendstream\nendobj\ntrailer<</Root 1 0 R>>\n%%EOF\n`);
/** Short labels that break onto two lines (D5.1): buttons, headings, pills, path entries in the Library and its pane. */
const broken = () => page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll(".library button, .library h2, .library h3, .library .badge, .library dt, .shelf button, .dialog button, .dialog h2")) {
    if (!el.offsetParent || !el.textContent.trim()) continue;
    const r = document.createRange(); r.selectNodeContents(el);
    const lines = new Set([...r.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top)));
    if (lines.size > 1 && el.textContent.trim().split(/\s+/).length <= 4) out.push(el.textContent.trim().slice(0, 60));
  }
  return out;
});
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
async function step(who, title, fn) {
  await test.step(`${who}: ${title}`, async () => {
    try { await fn(); } catch (e) { note(who, 4, `could not finish “${title}”: ${String(e.message || e).split("\n")[0].slice(0, 200)}`); await shot(`fail-${who}-${title.replace(/\W+/g, "-")}`).catch(() => {}); }
  });
}

test("Round 2 walkthrough: nurse, manager-doctor, Management office", async () => {
  dataDir = tmp("md-lib2-");
  app = await electron.launch({ args: [path.join(ROOT, "apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "1", MD_USER_DATA: dataDir } });
  page = await app.firstWindow();
  await size(1470, 900);
  const dir = tmp("md-lib2-files-");
  const put = (name, body) => { const p = path.join(dir, name); fs.writeFileSync(p, body); return p; };
  const files = {
    snake: put("Snake bite protocol.pdf", pdf("Pressure immobilisation bandage then antivenom 1 vial")),
    snake2: put("Snake bite protocol v2.pdf", pdf("Pressure immobilisation bandage then antivenom 2 vials")),
    staph: put("S. AUREUS WOUND INFECTION.pdf", pdf("Flucloxacillin for skin infection")),
    malaria: put("Malaria dosing.pdf", pdf("Artemether lumefantrine by weight")),
  };

  // ── Nurse (Work): files today's protocol in a new folder, then replaces it with the new edition ──
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await step("nurse", "open the Library", async () => { await openLib(); await shot("n1-library-empty"); });
  await step("nurse", "make a folder", async () => {
    await page.getByTestId("lib-toolbar").getByRole("button", { name: "New folder" }).click();
    await page.getByTestId("lib-folder").getByLabel("Name").fill("Bites and stings");
    await page.getByTestId("lib-folder").getByRole("button", { name: "Make folder" }).click();
    await expect(page.getByTestId("lib-path")).toContainText("Bites and stings");
  });
  await step("nurse", "add the protocol and a germ guide", async () => {
    await page.getByTestId("lib-toolbar").getByRole("button", { name: "Add files" }).click();
    await page.getByTestId("lib-picker").setInputFiles([files.snake, files.staph]);
    await shot("n2-add-box");
    const box = page.getByTestId("lib-add");
    if (await box.getByText("Patient files go to Patient Archive.").count()) note("nurse", 3, "“S. AUREUS WOUND INFECTION.pdf” (a germ guide, not a patient) is stopped as a patient file; she has to rename it or give up");
    for (const b of await box.getByRole("button", { name: "Remove" }).all()) { const li = b.locator("xpath=.."); if (await li.getByText("Patient files").count()) await b.click(); }
    await box.getByRole("button", { name: /^Add to / }).click();
    await expect(row("Snake bite protocol")).toBeVisible();
    await shot("n3-added-pane");
  });
  await step("nurse", "replace it with the new edition", async () => {
    await pane().getByRole("button", { name: "New edition…" }).click();
    await page.getByTestId("lib-edition-picker").setInputFiles(files.snake2);
    await page.getByTestId("lib-edition").getByLabel("What changed").fill("Two vials, not one");
    await page.getByTestId("lib-edition").getByRole("button", { name: /^Add edition/ }).click();
    await expect(pane().getByTestId("editions")).toContainText("Edition 2");
    await shot("n4-edition-2");
  });
  await step("nurse", "labels and width at 1470 px", async () => { const b = await broken(); if (b.length) note("nurse", 1, `labels on two lines at 1470 px: ${b.join(" | ")}`); if (await sideways()) note("nurse", 2, "sideways scroll at 1470 px"); });
  // a file of the manager's, with a check date already past, for the next two people
  await page.evaluate(async (text) => {
    const t = window.__mdTest, ben = t.accounts.person("demo-p2");
    const s = await window.md.library.storeBytes(new TextEncoder().encode(text));
    await t.library.addFile(ben, { folderId: "", name: "Malaria dosing", hash: s.hash, size: s.size, ext: "pdf", mime: "", checkBy: "2026-01-01" });
  }, String(pdf("Artemether lumefantrine by weight")));
  await step("nurse", "looks at the manager's file: greyed buttons say why", async () => {
    await page.getByTestId("lib-path").getByRole("button", { name: "Library" }).click();
    await row("Malaria dosing").click();
    await expect(pane().getByTestId("pane-why")).toBeVisible();
    await shot("n5-not-mine");
  });

  // ── Manager and doctor (Dr Ben, Manage): Home says a file is due; he checks it, then finds a dose and prints it ──
  await asPerson("Dr Ben Sample");
  await step("manager", "Home shows the due file", async () => { await expect(page.getByTestId("home-lib-due")).toBeVisible(); await shot("m1-home"); await page.getByTestId("home-lib-due").click(); await shot("m2-due-list"); });
  await step("manager", "sets a new check date", async () => {
    await row("Malaria dosing").click();
    await pane().getByRole("button", { name: "Set check date…" }).click();
    await shot("m3-checkby");
    await page.getByTestId("lib-checkby").getByRole("button", { name: "Save date" }).click();
    await page.click(".logo");
    await expect(page.getByTestId("home-lib-due")).toHaveCount(0);
  });
  await step("doctor", "finds the antivenom dose from the top search and prints it", async () => {
    await openLib();
    await page.getByLabel("Search the Library").fill("antivenom");
    await expect(row("Snake bite protocol")).toBeVisible({ timeout: 20000 });
    await shot("d1-search");
    await row("Snake bite protocol").click();
    await pane().getByRole("button", { name: "Print" }).click();
    await expect.poll(async () => (await main("__mdLibPrint"))?.footer ?? "", { timeout: 20000 }).toContain("Edition 2");
  });
  await step("manager", "pins it for everyone; the shelf shows it", async () => {
    await pane().getByRole("button", { name: "Pin for all" }).click();
    await expect(page.getByTestId("shelf-pinned")).toContainText("Snake bite protocol");
    await shot("m4-pinned");
  });
  await step("manager", "archives a file and brings it back", async () => {
    await page.getByLabel("Search the Library").fill("");
    await row("Malaria dosing").click();
    await pane().getByRole("button", { name: "Archive…" }).click();
    await shot("m5-archive-ask");
    await page.getByTestId("lib-archive").getByRole("button", { name: "Archive file" }).click();
    await page.getByRole("button", { name: /^Archived files/ }).click();
    await row("Malaria dosing").click();
    await pane().getByRole("button", { name: "Bring back" }).click();
    await expect(page.getByTestId("lib-row")).toHaveCount(0);
    await shot("m6-brought-back");
  });
  await step("manager", "Activity shows the Library lines", async () => { await page.click('.side [data-view="log"]'); await page.getByRole("button", { name: "Library", exact: true }).click().catch(() => {}); await page.waitForTimeout(500); await shot("m7-activity"); });
  await step("manager", "Settings shows the room the Library takes", async () => { await page.click('.side [data-view="settings"]'); await expect(page.getByTestId("library-size")).toBeVisible(); await page.getByTestId("library-size").scrollIntoViewIfNeeded(); await shot("m8-settings-size"); });
  await step("manager", "narrow window (900 px): Library with the pane", async () => {
    await size(900, 800); await openLib(); await page.getByTestId("lib-folder-row").filter({ hasText: "Bites and stings" }).click(); await row("Snake bite protocol").click(); await shot("m9-narrow-pane");
    const b = await broken(); if (b.length) note("manager", 1, `labels on two lines at 900 px: ${b.join(" | ")}`);
    if (await sideways()) note("manager", 2, "sideways scroll at 900 px");
    await size(1470, 900);
  });

  // ── Management office (Cara): finds the snake bite protocol and saves a copy for the pilots' briefing ──
  await asPerson("Cara Demo");
  await step("office", "finds and saves a copy", async () => {
    await openLib();
    await shot("o1-library");
    await page.getByLabel("Search the Library").fill("snake");
    await row("Snake bite protocol").click();
    await pane().getByRole("button", { name: "Save a copy" }).click();
    await expect.poll(() => fs.existsSync(path.join(dataDir, "downloads", "Snake bite protocol.pdf")), { timeout: 15000 }).toBe(true);
    await shot("o2-saved");
    if (await page.getByTestId("lib-why-add").count() === 0 && await page.getByTestId("lib-toolbar").getByRole("button", { name: "Add files" }).count()) note("office", 2, "Add files is offered with no reason why she can't use it");
  });
  await step("office", "labels at 1470 px", async () => { const b = await broken(); if (b.length) note("office", 1, `labels on two lines: ${b.join(" | ")}`); });
});
