// MD5 Medical Library (F20), run in the real program (Electron). Each test.step is one line of the Master Checklist
// (CHECKLIST.md › MD5). Every file used is made here; DEMO people only; Pages, Numbers, Keynote, the printer and the
// web browser are never driven (the program records what it would have done).
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const made = [];                       // every temporary folder this file makes, removed at the end
const tmp = (p) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), p)); made.push(d); return d; };
let app, page, dataDir;
test.setTimeout(120000);
test.afterEach(async () => { if (app) await app.close(); app = null; });
test.afterAll(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });

const env = (extra) => ({ ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "1", ...extra });
const start = (extra) => electron.launch({ args: [path.join(ROOT, "apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: env(extra) });
async function launch(name = "Dr Ben Sample", extra = {}) {
  dataDir = tmp("md-lib-");
  app = await start({ MD_USER_DATA: dataDir, ...extra });
  page = await app.firstWindow();
  await signIn(page, name);
  await page.waitForSelector(".shell");
}
async function asPerson(name) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, name);
  await page.waitForSelector(".shell");
}
const openLib = async (p = page) => { await p.click('.side [data-view="library"]'); await expect(p.getByTestId("library")).toBeVisible(); };
const size = async (w, h) => {
  await app.evaluate(({ BrowserWindow }, [w, h]) => { const win = BrowserWindow.getAllWindows()[0]; win.setMinimumSize(320, 480); win.setContentSize(w, h); }, [w, h]);
  await page.waitForFunction((w) => window.innerWidth === w, w);
};
const main = (expr) => app.evaluate((_e, k) => global[k], expr);
const row = (name, p = page) => p.getByTestId("lib-row").filter({ hasText: name });
const pane = (p = page) => p.getByTestId("lib-pane");
const dialog = (id, p = page) => p.getByTestId(id);
const search = (p = page) => p.getByLabel("Search the Library");

// ── files made for the tests ──
const pdf = (words) => Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>endobj\n4 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n5 0 obj<</Length ${words.length + 30}>>stream\nBT /F1 12 Tf 20 100 Td (${words}) Tj ET\nendstream\nendobj\ntrailer<</Root 1 0 R>>\n%%EOF\n`);
function zip(entries) {
  const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
  const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };
  const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const locals = [], centrals = []; let at = 0;
  for (const [name, text] of entries) {
    const n = Buffer.from(name), body = Buffer.from(text);
    const l = Buffer.concat([u32(0x04034b50), u16(20), u16(0), u16(0), u32(0), u32(crc(body)), u32(body.length), u32(body.length), u16(n.length), u16(0), n, body]);
    centrals.push(Buffer.concat([u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u32(0), u32(crc(body)), u32(body.length), u32(body.length), u16(n.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(at), n]));
    locals.push(l); at += l.length;
  }
  const c = Buffer.concat(centrals);
  return Buffer.concat([...locals, c, u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length), u32(c.length), u32(at), u16(0)]);
}
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpDRAAAAABJRU5ErkJggg==", "base64");
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypmp42"), Buffer.alloc(12)]);
function files(list) {
  const dir = tmp("md-lib-files-");
  return Object.fromEntries(Object.entries(list).map(([name, body]) => { const p = path.join(dir, name); fs.writeFileSync(p, body); return [name, p]; }));
}
/** A file put in directly (the Add box has its own tests). */
const put = (name, o = {}, p = page) => p.evaluate(async ({ name, o, pdfText }) => {
  const t = window.__mdTest;
  const me = t.accounts.person(o.by ?? "demo-p2");
  const s = await window.md.library.storeBytes(new TextEncoder().encode(pdfText));
  return t.library.addFile(me, { folderId: o.folderId ?? "", name, hash: s.hash, size: s.size, ext: o.ext ?? "pdf", mime: "", ...(o.checkBy !== undefined ? { checkBy: o.checkBy } : {}) });
}, { name, o, pdfText: String(pdf(o.words ?? name)) });
const folder = (name, parentId = "", p = page) => p.evaluate(async ([name, parentId]) => window.__mdTest.library.newFolder(window.__mdTest.accounts.person("demo-p2"), parentId, name), [name, parentId]);

async function addThroughBox(paths, { tick = false, p = page } = {}) {
  await p.getByTestId("lib-toolbar").getByRole("button", { name: "Add files" }).click();
  await p.getByTestId("lib-picker").setInputFiles(paths);
  if (tick) await dialog("lib-add", p).getByLabel("None of these show a patient or a patient's details").check();
}
const confirmAdd = (p = page) => dialog("lib-add", p).getByRole("button", { name: /^Add to / }).click();

// ── F20.1 ──
test("F20.1 Library screen: menu, folders, three views, sorting, narrow window, empty folder", async () => {
  await launch();
  await test.step("Menu entry “Library” sits under Patient Archive and Roster", async () => {
    const items = (await page.locator(".side .nav button[data-view]").allTextContents()).map(t => t.replace(/Later$/, "").trim());
    expect(items.indexOf("Library")).toBeGreaterThan(items.indexOf("Patient Archive"));
    expect(items.indexOf("Library")).toBeGreaterThan(items.indexOf("Roster"));
    await openLib();
  });
  await test.step("An empty folder says so and offers Add files / New folder", async () => {
    await expect(page.getByTestId("lib-empty")).toContainText("The Library is empty.");
    await page.getByTestId("lib-empty").getByRole("button", { name: "New folder" }).click();
    await dialog("lib-folder").getByLabel("Name").fill("Protocols");
    await dialog("lib-folder").getByRole("button", { name: "Make folder" }).click();
    await expect(page.getByTestId("lib-empty")).toContainText("This folder is empty.");
    await expect(page.getByTestId("lib-empty").getByRole("button", { name: "Add files" })).toBeVisible();
  });
  await test.step("Folders inside folders, any depth; the path above the list goes back up", async () => {
    for (const n of ["Children", "Neonates", "Under one month"]) {
      await page.getByTestId("lib-toolbar").getByRole("button", { name: "New folder" }).click();
      await dialog("lib-folder").getByLabel("Name").fill(n);
      await dialog("lib-folder").getByRole("button", { name: "Make folder" }).click();
      await expect(page.getByTestId("lib-path")).toContainText(n);
    }
    await expect(page.getByTestId("lib-path")).toHaveText(/Library.*Protocols.*Children.*Neonates.*Under one month/);
    await page.getByTestId("lib-path").getByRole("button", { name: "Protocols" }).click();
    await expect(page.getByTestId("lib-folder-row")).toHaveText(/Children/);
    await page.getByTestId("lib-path").getByRole("button", { name: "Library" }).click();
  });
  await put("Part 10", { words: "x".repeat(900) }); await put("Part 9", { words: "y" }); await put("A very long name of a protocol that has to stay readable in every view of the Library", { words: "z".repeat(90) });
  const names = () => page.getByTestId("lib-row").locator(".rowlink").allTextContents();
  await test.step("List sorts by name, kind, date or size; a second click reverses", async () => {
    await expect.poll(names).toEqual([expect.stringContaining("A very long"), "Part 9", "Part 10"]);
    const head = (n) => page.locator(".lib-table th").getByRole("button", { name: n });
    await head("Name").click();
    await expect.poll(names).toEqual(["Part 10", "Part 9", expect.stringContaining("A very long")]);
    await head("Size").click();
    await expect.poll(async () => (await names())[0]).toBe("Part 9");
    await head("Size").click();
    await expect.poll(async () => (await names())[0]).toBe("Part 10");
    await head("Added").click();
    await expect.poll(async () => (await names())[0]).toBe("Part 10");
    await head("Kind").click();
    await expect(page.locator(".lib-table th[aria-sort]")).toContainText("Kind");
  });
  await test.step("List, Columns and Tiles; Tiles has a size slider; file names stay visible in every view", async () => {
    const long = "A very long name of a protocol that has to stay readable in every view of the Library";
    const notCut = async () => expect(await page.getByText(long).first().evaluate(el => el.scrollWidth <= el.clientWidth + 1 && getComputedStyle(el).textOverflow !== "ellipsis")).toBe(true);
    await expect(page.getByTestId("lib-list")).toBeVisible(); await notCut();
    await page.getByRole("button", { name: "Columns", exact: true }).click();
    await expect(page.getByTestId("lib-columns")).toBeVisible(); await expect(row(long)).toBeVisible();
    await page.getByRole("button", { name: "Tiles", exact: true }).click();
    await expect(page.getByTestId("lib-tiles")).toBeVisible(); await notCut();
    const before = (await page.locator(".tile").first().boundingBox()).width;
    await page.getByLabel("Tile size").fill("240");
    await expect.poll(async () => (await page.locator(".tile").first().boundingBox()).width).toBeGreaterThan(before);
  });
  await test.step("At about 900 px: one “View” menu, the path starts with “…”, no Columns", async () => {
    await size(900, 700);
    await expect(page.getByLabel("View", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Columns", exact: true })).toHaveCount(0);
    expect(await page.getByLabel("View", { exact: true }).locator("option").allTextContents()).toEqual(["List", "Tiles"]);
    await page.getByLabel("View", { exact: true }).selectOption("list");
    await page.getByTestId("lib-folder-row").filter({ hasText: "Protocols" }).click();
    await expect(page.getByTestId("lib-path")).toHaveText(/^….*Protocols/);
    await page.getByRole("button", { name: "Up one folder" }).click();
    await expect(page.getByTestId("lib-folder-row")).toContainText("Protocols");
  });
});

// ── F20.2 ──
test("F20.2 Adding: buttons and dragging, facts, patient files, the photo tick, links, PDF copies, shown and sent at once", async () => {
  await launch();
  await openLib();
  const f = files({ "Snake bite.pdf": pdf("Pressure bandage then antivenom"), "J. Doe wound day 3.jpg": Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 1]), "Splint.png": PNG, "tool.exe": Buffer.from("MZ\x90\x00"), "fake.pdf": Buffer.from("not a pdf"), "Dragged note.txt": "dragged in", "Drug chart.key": zip([["Index/Slide.iwa", "x"]]) });
  await test.step("Add files and New folder buttons; a new file gets owner, edition 1, check-by 3 years out, source and licence", async () => {
    await addThroughBox([f["Snake bite.pdf"]]);
    const d = dialog("lib-add");
    const checkBy = await d.getByLabel(/^Check by/).inputValue();
    const today = await page.evaluate(() => window.__mdTest.library.today());
    expect(checkBy.slice(0, 4)).toBe(String(Number(today.slice(0, 4)) + 3));
    await d.getByLabel("Source").selectOption("WHO · free with credit");
    await d.getByLabel(/^Licence/).fill("CC BY-NC-SA 3.0");
    await confirmAdd();
    await expect(row("Snake bite")).toBeVisible();
    await expect(pane()).toContainText("Dr Ben Sample");
    await expect(pane()).toContainText("WHO · free with credit · CC BY-NC-SA 3.0");
    await expect(pane().locator("dl")).toContainText(/Edition1 ·/);
    await expect(pane().locator("dl")).toContainText(checkBy.slice(0, 4));
  });
  await test.step("The date can be cleared", async () => {
    await pane().getByRole("button", { name: "Set check date…" }).click();
    await dialog("lib-checkby").getByRole("button", { name: "No check date" }).click();
    await expect(pane()).toContainText("No check date");
  });
  await test.step("A file that looks like a patient's is stopped with “Patient files go to Patient Archive”; programs are refused", async () => {
    await addThroughBox([f["J. Doe wound day 3.jpg"], f["tool.exe"], f["fake.pdf"]]);
    const d = dialog("lib-add");
    await expect(d).toContainText("Patient files go to Patient Archive.");
    await expect(d).toContainText("doesn't take .exe files");
    await expect(d).toContainText("isn't really a .pdf file");
    await expect(d.getByRole("button", { name: /^Add to / })).toBeDisabled();
    await d.getByRole("button", { name: "Cancel" }).click();
    if (await page.getByTestId("discard-ask").count()) await page.getByRole("button", { name: "Throw away" }).click();
    expect(await page.evaluate(() => window.__mdTest.library.items().length)).toBe(1);
  });
  await test.step("Adding photos needs the tick; Add stays greyed, with the reason, until it is set (Q120)", async () => {
    await addThroughBox([f["Splint.png"]]);
    const d = dialog("lib-add");
    await expect(d.getByRole("button", { name: /^Add to / })).toBeDisabled();
    await expect(d.getByTestId("lib-add-why")).toHaveText("Tick the box about patients first.");
    await d.getByLabel("None of these show a patient or a patient's details").check();
    await confirmAdd();
    await expect(row("Splint")).toBeVisible();
    await expect(page.getByTestId("pv-photo")).toBeVisible();
    await expect.poll(() => page.getByTestId("pv-photo").evaluate(i => i.naturalWidth)).toBe(1);
  });
  await test.step("Dragging files in does the same", async () => {
    await page.evaluate(() => { const i = document.createElement("input"); i.type = "file"; i.id = "drag-source"; i.style.display = "none"; document.body.appendChild(i); });
    await page.locator("#drag-source").setInputFiles(f["Dragged note.txt"]);
    await page.evaluate(() => {
      const dt = new DataTransfer(); dt.items.add(document.querySelector("#drag-source").files[0]);
      const el = document.querySelector('[data-testid="library"]');
      el.dispatchEvent(new DragEvent("dragover", { dataTransfer: dt, bubbles: true, cancelable: true }));
      el.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
    });
    await expect(dialog("lib-add")).toContainText("Dragged note.txt");
    await confirmAdd();
    await expect(row("Dragged note")).toBeVisible();
    await expect(page.getByTestId("pv-text")).toHaveText("dragged in");
  });
  await test.step("Links can be added as items; they open in the web browser", async () => {
    await page.getByRole("button", { name: "Add link" }).click();
    const d = dialog("lib-link");
    await d.getByLabel("Name").fill("MSF clinical guidelines");
    await d.getByLabel("Web address").fill("http://medicalguidelines.msf.org");
    await expect(d.getByRole("button", { name: "Add link" })).toBeDisabled();
    await d.getByLabel("Web address").fill("https://medicalguidelines.msf.org/en");
    await d.getByRole("button", { name: "Add link" }).click();
    await expect(row("MSF clinical guidelines")).toContainText("Link · needs internet");
    await pane().getByRole("button", { name: "Open link" }).click();
    await expect.poll(() => main("__mdLibLink")).toBe("https://medicalguidelines.msf.org/en");
  });
  await test.step("Keynote and Pages files get a PDF copy made on the Mac", async () => {
    await addThroughBox([f["Drug chart.key"]]);
    await confirmAdd();
    await expect(row("Drug chart")).toContainText("+ PDF copy");
    await expect(page.getByTestId("pv-pdf").locator("canvas")).toHaveCount(1);
  });
  await test.step("The new file shows at once on this computer and is sent to the other computers", async () => {
    await expect(row("Drug chart")).toContainText("On this computer");
    await page.evaluate(() => window.__mdTest.door.sync());
    await expect.poll(() => page.evaluate(() => window.__mdTest.other.sync().then(() => window.__mdTest.other.records("libitem").length))).toBe(5);
  });
});

// ── F20.3 and the real side (two computers, one shared folder) ──
test("F20.3 Sharing and offline: two computers with one shared folder", async () => {
  const share = tmp("md-lib-share-");
  const open = async () => {
    const dir = tmp("md-lib-mac-");
    const a = await start({ MD_USER_DATA: dir, MD_TRIAL: "1", MD_TEST_FILEVAULT: "on" });
    await a.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, share);
    return { a, p: await a.firstWindow(), dir };
  };
  const A = await open();
  app = A.a;
  await A.p.getByLabel("Your name").fill("Ada Example");
  await A.p.getByLabel("Your job").fill("Manager");
  await A.p.getByLabel("New password", { exact: true }).fill("ada-pass-12345");
  await A.p.getByLabel("New password again").fill("ada-pass-12345");
  await A.p.getByRole("button", { name: "Set up and sign in" }).click();
  await A.p.waitForSelector(".shell");
  await A.p.click('.side [data-view="settings"]');
  await A.p.getByTestId("share-pick").click();
  await expect(A.p.getByTestId("share-folder")).toHaveText(share);
  await A.p.evaluate(async () => {
    const t = window.__mdTest, me = t.door.records("person")[0];
    await t.accounts.addPerson(me, { name: "Dr Lee Example", job: "Doctor", level: "Manage" });
    await t.door.sync();
  });
  const B = await open();
  try {
    await B.p.getByTestId("join-share").getByRole("button", { name: "Pick the shared folder…" }).click();
    await B.p.getByLabel("You", { exact: true }).selectOption({ label: "Dr Lee Example" });
    await B.p.getByLabel("New password", { exact: true }).fill("lee-pass-12345");
    await B.p.getByLabel("New password again").fill("lee-pass-12345");
    await B.p.getByRole("button", { name: "Set up and sign in" }).click();
    await B.p.waitForSelector('.shell, input[aria-label="Medical code"], label:has-text("Medical code")');
    if (await B.p.getByLabel("Medical code").count()) { await B.p.getByLabel("Medical code").fill("PNG-MED-0001"); await B.p.getByRole("button", { name: "Save and open" }).click(); }
    await B.p.waitForSelector(".shell");
    await openLib(B.p);
    const f = files({ "Malaria.pdf": pdf("Artesunate first") });
    const big = path.join(path.dirname(f["Malaria.pdf"]), "Splinting video.mp4");
    fs.writeFileSync(big, MP4); fs.truncateSync(big, 201 * 1000 * 1000);
    await addThroughBox([f["Malaria.pdf"], big], { tick: true, p: B.p });
    await confirmAdd(B.p);
    await expect(row("Splinting video", B.p)).toBeVisible({ timeout: 60000 });
    await B.p.evaluate(() => window.__mdTest.door.sync());
    const shared = () => fs.readdirSync(path.join(share, "library")).filter(n => /^[0-9a-f]{64}$/.test(n));
    await test.step("Files reach the other computers through the shared folder; the program keeps its own copy", async () => {
      await expect.poll(() => shared().length, { timeout: 30000 }).toBeGreaterThanOrEqual(2);
      await A.p.evaluate(() => window.__mdTest.door.sync());
      await openLib(A.p);
      await expect(row("Malaria", A.p)).toBeVisible();
      await expect(row("Malaria", A.p).getByTestId("lib-here")).toHaveText("On this computer", { timeout: 30000 });
      expect(fs.readdirSync(path.join(A.dir, "library", "files")).filter(n => /^[0-9a-f]{64}$/.test(n)).length).toBeGreaterThan(0);
    });
    await test.step("Everything is kept on every computer, except videos over 200 MB, which download when first opened; said in words", async () => {
      await expect(row("Splinting video", A.p).getByTestId("lib-here")).toHaveText("Downloads when opened");
    });
    const bigHash = await A.p.evaluate(() => window.__mdTest.library.allEditions().find(e => e.ext === "mp4").hash);
    await test.step("Opening a missing file that can't be fetched says why and what to do", async () => {
      fs.renameSync(path.join(share, "library", bigHash), path.join(share, "library", "away"));
      await row("Splinting video", A.p).click();
      await pane(A.p).getByRole("button", { name: "Download and play" }).click();
      await expect(A.p.getByTestId("pv-away")).toContainText("This file hasn't arrived yet. It comes from the computer that added it, once that computer is online.");
      fs.renameSync(path.join(share, "library", "away"), path.join(share, "library", bigHash));
    });
    await test.step("“Keep on this computer” keeps a big video for good", async () => {
      await pane(A.p).getByLabel("Keep on this computer").check();
      await expect(row("Splinting video", A.p).getByTestId("lib-here")).toHaveText("On this computer · kept", { timeout: 60000 });
      await expect(A.p.getByTestId("pv-video")).toBeVisible();
    });
    await test.step("A copy lost from the shared folder is put back by a computer that has it", async () => {
      const small = shared().filter(h => h !== bigHash);
      fs.rmSync(path.join(share, "library", small[0]), { force: true });
      await B.p.evaluate(() => window.__mdTest.library.newFolder(window.__mdTest.door.records("person").find(p => p.name === "Dr Lee Example"), "", "Wake the sync"));
      await expect.poll(() => shared().includes(small[0]), { timeout: 30000 }).toBe(true);
    });
    await test.step("Delete for good wipes the file from the other computer too, after 3 days (B463, B464)", async () => {
      const hash = await A.p.evaluate(() => window.__mdTest.library.allEditions().find(e => e.ext === "pdf").hash);
      const onA = () => fs.existsSync(path.join(A.dir, "library", "files", hash));
      expect(onA()).toBe(true);
      await B.p.evaluate(async () => {
        const t = window.__mdTest, me = t.door.records("person").find(p => p.name === "Dr Lee Example");
        const id = t.library.items().find(i => i.name === "Malaria").id;
        await t.library.deleteMistake(me, id);
        await t.door.sync();
      });
      await A.p.evaluate(() => window.__mdTest.door.sync());
      await expect(row("Malaria", A.p)).toHaveCount(0);
      const gone = path.join(A.dir, "library", "gone.json");
      await expect.poll(() => fs.existsSync(gone) && fs.readFileSync(gone, "utf8").includes(hash), { timeout: 30000 }).toBe(true);
      expect(onA()).toBe(true);                       // gone from the Library at once, still on disk
      const g = JSON.parse(fs.readFileSync(gone, "utf8"));
      fs.writeFileSync(gone, JSON.stringify(Object.fromEntries(Object.entries(g).map(([h, at]) => [h, at - 4 * 86400000]))));
      await A.p.evaluate(() => window.__mdTest.library.newFolder(window.__mdTest.door.records("person").find(p => p.name === "Dr Lee Example"), "", "Wake it"));
      await expect.poll(onA, { timeout: 30000 }).toBe(false);
      await expect.poll(() => shared().includes(hash), { timeout: 30000 }).toBe(false);
    });
    await test.step("Signing out never removes the offline copies", async () => {
      const count = () => fs.readdirSync(path.join(A.dir, "library", "files")).length;
      const before = count();
      await A.p.getByRole("button", { name: "Sign out" }).click();
      await expect(A.p.getByTestId("signin")).toBeVisible();
      expect(count()).toBe(before);
    });
  } finally { await B.a.close(); }
});

// ── F20.4 ──
test("F20.4 Search: one box, names, kind, date and words inside, as you type, this folder or all, recent, nothing found", async () => {
  await launch();
  await openLib();
  const prot = await folder("Protocols");
  await put("Snake bite", { folderId: prot, words: "Pressure immobilisation then antivenom" });
  const f = files({
    "Ward list.docx": zip([["word/document.xml", "<w:p><w:t>Ketamine dose table</w:t></w:p>"]]),
    "Stock plan.xlsx": zip([["xl/sharedStrings.xml", "<sst><si><t>Oxytocin cold box</t></si></sst>"]]),
    "Lecture.key": zip([["Index/a.iwa", "x"]]),
    "Tourniquet.png": PNG,
  });
  await addThroughBox(Object.values(f), { tick: true });
  await confirmAdd();
  await expect(row("Lecture")).toContainText("+ PDF copy");
  await page.getByRole("button", { name: "Close the pane" }).click();
  await test.step("One search box at the top (Q97)", async () => {
    expect(await page.locator("input[aria-label^='Search'], input[type='search']").count()).toBe(1);
  });
  await test.step("Finds words inside PDF, Word, Excel and Keynote files, with the line where the word was found, as you type", async () => {
    for (const [q, name] of [["antivenom", "Snake bite"], ["ketamine", "Ward list"], ["oxytocin", "Stock plan"], ["PDF copy", "Lecture"]]) {
      await search().fill(q);
      await expect(row(name)).toBeVisible({ timeout: 15000 });
      await expect(row(name).locator("mark")).toHaveText(new RegExp(q, "i"));
    }
  });
  await test.step("Finds names, kind and date (photos and videos by name)", async () => {
    await search().fill("tourni");
    await expect(page.getByTestId("lib-row")).toHaveCount(1);
    await search().fill("excel");
    await expect(row("Stock plan")).toBeVisible();
    await search().fill(await page.evaluate(() => window.__mdTest.library.today()));
    await expect(page.getByTestId("lib-row")).toHaveCount(5);
  });
  await test.step("Whole Library or this folder; “Nothing found” offers to search the whole Library", async () => {
    await search().fill("");
    await page.getByTestId("lib-folder-row").filter({ hasText: "Protocols" }).click();
    await search().fill("ketamine");
    await expect(row("Ward list")).toBeVisible();
    await page.getByRole("button", { name: "This folder" }).click();
    await expect(page.getByTestId("lib-nothing")).toContainText("Nothing found for “ketamine” in Protocols.");
    await page.getByRole("button", { name: "Search the whole Library" }).click();
    await expect(row("Ward list")).toBeVisible();
  });
  await test.step("Recent searches offered in the empty box", async () => {
    await search().press("Enter");
    await search().fill("");
    await search().focus();
    await expect(page.getByTestId("recent-searches")).toContainText("ketamine");
    await page.getByTestId("recent-searches").getByRole("button", { name: "ketamine" }).click();
    await expect(search()).toHaveValue("ketamine");
  });
  await test.step("From another screen the top search finds Library files too", async () => {
    await page.click(".logo");
    await page.getByLabel("Search staff and inventory").fill("antivenom");
    await page.getByRole("button", { name: /Snake bite/ }).click();
    await expect(pane()).toContainText("Snake bite");
  });
});

// ── F20.5 and F20.6 ──
test("F20.5, F20.6 Preview, open, save, print; editions", async () => {
  await launch();
  await openLib();
  const f = files({ "Burns.pdf": pdf("Cool for twenty minutes"), "Burns two.pdf": pdf("Cool for twenty minutes, then cover") });
  await addThroughBox([f["Burns.pdf"]]);
  await confirmAdd();
  await test.step("Preview inside the program; “Open in its own app” and “Save a copy” always present", async () => {
    await expect(page.getByTestId("pv-pdf").locator("canvas")).toHaveCount(1);
    await pane().getByRole("button", { name: "Open in its own app" }).click();
    await expect.poll(() => main("__mdLibOpened")).toMatch(/Burns\.pdf$/);
    await pane().getByRole("button", { name: "Save a copy" }).click();
    await expect.poll(() => fs.existsSync(path.join(dataDir, "downloads", "Burns.pdf"))).toBe(true);
    expect(fs.readFileSync(path.join(dataDir, "downloads", "Burns.pdf"))).toEqual(fs.readFileSync(f["Burns.pdf"]));
  });
  await test.step("Photos and videos preview inside the program too", async () => {
    await page.evaluate(async () => {     // a real 1-second picture and film, made here
      const t = window.__mdTest, me = t.accounts.person("demo-p2");
      const c = document.createElement("canvas"); c.width = 64; c.height = 48; const g = c.getContext("2d"); g.fillStyle = "#369"; g.fillRect(0, 0, 64, 48);
      const photo = await new Promise(r => c.toBlob(r, "image/png"));
      const rec = new MediaRecorder(c.captureStream(20), { mimeType: "video/webm" }); const parts = []; rec.ondataavailable = e => parts.push(e.data);
      const stopped = new Promise(r => { rec.onstop = r; }); rec.start();
      for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? "#369" : "#963"; g.fillRect(0, 0, 64, 48); await new Promise(r => setTimeout(r, 50)); }
      rec.stop(); await stopped;
      for (const [name, ext, blob] of [["Splint photo", "png", photo], ["Splint film", "webm", new Blob(parts)]]) {
        const s = await window.md.library.storeBytes(new Uint8Array(await blob.arrayBuffer()));
        await t.library.addFile(me, { folderId: "", name, hash: s.hash, size: s.size, ext, mime: "" });
      }
    });
    await row("Splint photo").click();
    await expect.poll(() => page.getByTestId("pv-photo").evaluate(i => i.naturalWidth)).toBe(64);
    await row("Splint film").click();
    await expect.poll(() => page.getByTestId("pv-video").evaluate(v => v.videoWidth)).toBe(64);
    await row("Burns").click();
  });
  await test.step("The pane never shows another file's pages under a file's name", async () => {
    await expect(page.getByTestId("pv-pdf").locator("canvas")).toHaveCount(1);          // Burns is on screen
    const id = await page.evaluate(async () => {                                          // a file that can't be previewed
      const t = window.__mdTest, s = await window.md.library.storeBytes(new TextEncoder().encode("%PDF-1.4\nnot really a document"));
      return t.library.addFile(t.accounts.person("demo-p2"), { folderId: "", name: "Damaged file", hash: s.hash, size: s.size, ext: "pdf", mime: "" });
    });
    await expect(row("Damaged file")).toContainText("On this computer");                 // (as with any file already here)
    await row("Damaged file").click();
    await expect(page.getByTestId("pv")).toContainText("No preview");
    await expect(page.getByTestId("pv").locator("canvas")).toHaveCount(0);               // not Burns's page
    await page.evaluate(async (id) => { const t = window.__mdTest; await t.library.archive(t.accounts.person("demo-p2"), id); }, id);
    await row("Burns").click();
  });
  await test.step("Printed pages carry “Uncontrolled when printed · printed <date> · Edition N”", async () => {
    await pane().getByRole("button", { name: "Print" }).click();
    await expect.poll(async () => (await main("__mdLibPrint"))?.pages).toBe(1);
    const job = await main("__mdLibPrint");
    expect(job.footer).toMatch(/^Uncontrolled when printed · printed \d{1,2} \w+ \d{4} · Edition 1$/);
    expect(job.html).toContain("Uncontrolled when printed");
    expect(job.superseded).toBe(false);
  });
  await test.step("The pane shows edition, owner, check-by, source, offline status and editions", async () => {
    for (const t of ["Edition", "Owner", "Check by", "Source", "On this computer", "Editions"]) await expect(pane()).toContainText(t);
  });
  await test.step("The pane can be closed; on narrow windows it covers the list", async () => {
    await size(900, 700);
    await expect(page.getByTestId("lib-list")).toBeHidden();
    await page.getByRole("button", { name: "Close the pane" }).click();
    await expect(pane()).toHaveCount(0);
    await expect(page.getByTestId("lib-list")).toBeVisible();
    await size(1240, 820);
    await row("Burns").click();
  });
  await test.step("A new edition replaces the file in the list; one file, the newest; earlier ones kept with date, who and what changed", async () => {
    await pane().getByRole("button", { name: "New edition…" }).click();
    await page.getByTestId("lib-edition-picker").setInputFiles(f["Burns two.pdf"]);
    await dialog("lib-edition").getByLabel("What changed").fill("Cover added");
    await dialog("lib-edition").getByRole("button", { name: "Add edition 2" }).click();
    await expect(page.getByTestId("lib-row").filter({ hasText: "Burns" })).toHaveCount(1);
    await expect(page.getByTestId("lib-row")).toHaveCount(3);          // Burns and the two preview files: no second Burns
    await expect(row("Burns")).toContainText("Ed. 2 · latest");
    await expect(page.getByTestId("editions")).toContainText(/Edition 2.*Dr Ben Sample.*Cover added.*Edition 1.*Dr Ben Sample.*First edition/);
  });
  await test.step("An earlier edition previews with a “Superseded” stamp, on screen and in print", async () => {
    await page.getByTestId("editions").getByRole("button", { name: "Preview" }).click();
    await expect(page.getByTestId("stamp")).toHaveText("Superseded");
    await pane().getByRole("button", { name: "Print" }).click();
    await expect.poll(async () => (await main("__mdLibPrint"))?.superseded).toBe(true);
    expect((await main("__mdLibPrint")).footer).toContain("Edition 1");
    expect((await main("__mdLibPrint")).html).toContain('class="stamp">Superseded');
  });
  await test.step("Bringing one back makes it current as a new edition; nothing overwritten", async () => {
    await pane().getByRole("button", { name: "Bring edition 1 back" }).click();
    await expect(row("Burns")).toContainText("Ed. 3 · latest");
    const eds = await page.evaluate(() => window.__mdTest.library.editions(window.__mdTest.library.items()[0].id).map(e => [e.n, e.hash, e.note]));
    expect(eds).toHaveLength(3);
    expect(eds[2][1]).toBe(eds[0][1]);
    expect(eds[2][2]).toBe("Edition 1 brought back");
  });
  await test.step("Two new editions made offline at once: both kept, the newest current, Manage told; never a duplicate file", async () => {
    await page.evaluate(async () => {
      const t = window.__mdTest, item = t.library.items()[0], first = t.library.editions(item.id)[0];
      await t.door.sync(); await t.other.sync();
      await t.otherApplies({ recordType: "libedition", op: "create", data: { itemId: item.id, basedOn: first.id, hash: "ab".repeat(32), size: 5, ext: "pdf", mime: "", note: "Made on the other computer" }, by: "demo-p2" });
      await t.door.sync();
    });
    await expect(page.getByTestId("lib-row")).toHaveCount(3);
    await expect(row("Burns")).toContainText("Ed. 4 · latest");
    await page.click(".logo");
    await expect(page.getByTestId("home-lib-twice")).toContainText("Two new editions at once: Burns.");
    await page.getByTestId("home-lib-twice").click();
    await expect(page.getByTestId("editions")).toContainText("Made on the other computer");
    await expect(page.getByTestId("editions")).toContainText("Cover added");
  });
});

// ── F20.7 ──
test("F20.7 Check-by: due files in every view and on Home; a new date or edition", async () => {
  await launch();
  await openLib();
  await put("Old protocol", { checkBy: "2026-01-01" });
  await put("New protocol");
  await test.step("Check-by is suggested at 3 years when added, and optional", async () => {
    const dates = await page.evaluate(() => window.__mdTest.library.items().map(i => i.checkBy).sort());
    const today = await page.evaluate(() => window.__mdTest.library.today());
    expect(dates[1].slice(0, 4)).toBe(String(Number(today.slice(0, 4)) + 3));
  });
  await test.step("A due file shows “Check due” in every view", async () => {
    await expect(row("Old protocol")).toContainText("Check due");
    await expect(row("New protocol")).not.toContainText("Check due");
    await page.getByRole("button", { name: "Columns", exact: true }).click();
    await expect(row("Old protocol")).toContainText("Check due");
    await page.getByRole("button", { name: "Tiles", exact: true }).click();
    await expect(row("Old protocol")).toContainText("Check due");
    await page.getByRole("button", { name: "List", exact: true }).click();
  });
  await test.step("Home lists due files for Manage", async () => {
    await page.click(".logo");
    await expect(page.getByTestId("home-lib-due")).toContainText("1 Library file is due for a check.");
    await page.getByTestId("home-lib-due").click();
    await expect(page.getByRole("heading", { name: "Files due for a check" })).toBeVisible();
    await expect(page.getByTestId("lib-row")).toHaveCount(1);
  });
  await test.step("The owner or a manager sets a new date", async () => {
    await row("Old protocol").click();
    await pane().getByRole("button", { name: "Set check date…" }).click();
    await dialog("lib-checkby").getByRole("button", { name: "Save date" }).click();
    await expect(page.getByTestId("lib-row")).toHaveCount(0);
    await page.click(".logo");
    await expect(page.getByTestId("home-lib-due")).toHaveCount(0);
  });
  await test.step("A new edition moves the date 3 years on", async () => {
    const r = await page.evaluate(async () => {
      const t = window.__mdTest, me = t.accounts.person("demo-p2"), i = t.library.items().find(x => x.name === "Old protocol");
      await t.library.setCheckBy(me, i.id, "2026-01-01");
      await t.library.newEdition(me, i.id, { hash: "cd".repeat(32), size: 1, ext: "pdf", mime: "", note: "Updated" });
      return [t.door.get("libitem", i.id).checkBy, t.library.today()];
    });
    expect(r[0].slice(0, 4)).toBe(String(Number(r[1].slice(0, 4)) + 3));
  });
});

// ── F20.8, F20.9, F20.10 ──
test("F20.8, F20.9, F20.10 Stars and pins, rights, archive and delete for good", async () => {
  await launch();
  await openLib();
  const prot = await folder("Protocols");
  await put("Sepsis", { folderId: prot });
  await put("Anna's note", { by: "demo-p1" });
  await test.step("Managers pin files for everyone; the shelf sits near the top of the menu", async () => {
    await page.getByTestId("lib-folder-row").click();
    await row("Sepsis").click();
    await pane().getByRole("button", { name: "Pin for all" }).click();
    await expect(page.getByTestId("shelf-pinned")).toContainText("Sepsis");
    const shelfY = (await page.getByTestId("shelf").boundingBox()).y, invY = (await page.locator('.side [data-view="overview"]').boundingBox()).y;
    expect(shelfY).toBeLessThan(invY);
  });
  await asPerson("Anna Example");
  await openLib();
  await test.step("Each person stars own files; personal", async () => {
    await expect(page.getByTestId("shelf-pinned")).toContainText("Sepsis");
    await row("Anna's note").click();
    await pane().getByRole("button", { name: "☆ Star" }).click();
    await expect(page.getByTestId("shelf-stars")).toContainText("Anna's note");
  });
  await test.step("One click on a star or pin opens the file in its folder", async () => {
    await page.click(".logo");
    await page.getByTestId("shelf-pinned").getByRole("button", { name: "Sepsis" }).click();
    await expect(page.getByTestId("lib-path")).toContainText("Protocols");
    await expect(pane()).toContainText("Sepsis");
  });
  await test.step("Work: add files and folders, change own; every greyed button says why next to it", async () => {
    await expect(page.getByTestId("lib-toolbar").getByRole("button", { name: "Add files" })).toBeEnabled();
    for (const n of ["New edition…", "Set check date…", "Move or rename…", "Pin for all", "Unpin from shelf", "Archive…"]) {
      const b = pane().getByRole("button", { name: n });
      if (await b.count()) await expect(b).toBeDisabled();
    }
    await expect(page.getByTestId("pane-why")).toHaveText("Dr Ben Sample added this. A manager changes other people's files.");
    await page.getByTestId("lib-path").getByRole("button", { name: "Library" }).click();
    await row("Anna's note").click();
    await expect(pane().getByRole("button", { name: "Archive…" })).toBeEnabled();
    await expect(pane()).toContainText("Only a manager pins files for everyone.");
  });
  await asPerson("Cara Demo");
  await test.step("Management: open, search, save a copy; no add or change", async () => {
    await openLib();
    await expect(page.getByTestId("shelf-stars")).toHaveCount(0);
    for (const n of ["Add files", "New folder", "Add link"]) await expect(page.getByTestId("lib-toolbar").getByRole("button", { name: n })).toBeDisabled();
    await expect(page.getByTestId("lib-why-add")).toContainText("Management can open, search and save a copy");
    await row("Anna's note").click();
    await expect(pane().getByRole("button", { name: "Save a copy" })).toBeEnabled();
    await expect(pane().getByRole("button", { name: "Archive…" })).toBeDisabled();
    await expect(page.getByTestId("pane-why")).toContainText("Management can open, search and save a copy");
  });
  await test.step("Dispatch, pilots, engineering and ground crew don't see the Library", async () => {
    await page.evaluate(() => window.__mdTest.door.apply({ recordType: "person", recordId: "demo-p4", op: "set", data: { office: "Pilots" }, by: "demo-p3" }));
    await asPerson("Dina Test");
    await expect(page.locator('.side [data-view="library"]')).toHaveCount(0);
    await expect(page.getByTestId("shelf")).toHaveCount(0);
    await page.getByLabel("Search staff and inventory").fill("Sepsis");
    await expect(page.getByRole("button", { name: /Sepsis/ })).toHaveCount(0);
  });
  await asPerson("Dr Ben Sample");
  await openLib();
  await test.step("Archive asks first and names what happens", async () => {
    await row("Anna's note").click();
    await pane().getByRole("button", { name: "Archive…" }).click();
    await expect(dialog("lib-archive")).toContainText("It leaves the Library on every computer. A manager can bring it back from Archived.");
    await dialog("lib-archive").getByRole("button", { name: "Archive file" }).click();
    await expect(row("Anna's note")).toHaveCount(0);
  });
  await test.step("Archived files can be brought back by Manage", async () => {
    await page.getByRole("button", { name: "Archived files (1)" }).click();
    await row("Anna's note").click();
    await pane().getByRole("button", { name: "Bring back" }).click();
    await expect(page.getByTestId("lib-row")).toHaveCount(0);
    await page.getByRole("button", { name: "All folders" }).click();
    await expect(row("Anna's note")).toBeVisible();
  });
  await test.step("Delete for good only for a file added in the last 24 hours, Manage level, written in the change log", async () => {
    await row("Anna's note").click();
    await pane().getByRole("button", { name: "Archive…" }).click();
    await dialog("lib-archive").getByRole("button", { name: "Delete for good…" }).click();
    await expect(dialog("lib-archive")).toContainText("less than 24 hours ago");
    await dialog("lib-archive").getByRole("button", { name: "Delete for good", exact: true }).click();
    await expect(row("Anna's note")).toHaveCount(0);
    await page.click('.side [data-view="log"]');
    await expect(page.getByTestId("log")).toContainText(/deleted file Anna's note for good/);
  });
  await test.step("Nothing else is ever deleted: an older file offers only Archive", async () => {
    await page.evaluate(() => { const d = window.__mdTest.door, real = d.now.bind(d); d.now = () => real() + 25 * 3600 * 1000; });
    await openLib();
    await page.getByTestId("lib-folder-row").click();
    await row("Sepsis").click();
    await pane().getByRole("button", { name: "Archive…" }).click();
    await expect(dialog("lib-archive").getByRole("button", { name: "Delete for good…" })).toHaveCount(0);
  });
});
