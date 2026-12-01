// Final normal-use round 5, fixer (30 Nov 2026): the screens of B385–B387 (the store sides and B388: packages/store/test/final-b385…b388.test.ts).
// B386 a bag restocked from the Store (a second lot) is Ready on the Overview, the item list and the item page, and Count tells the two
// lines apart; B387 the restore box on the restoring Mac and the "Take it over?" question on the other Mac name every change after the
// backup that the restore undoes, by whom and on which computer; B385 work done on the waiting Mac that taking it over keeps is named as
// kept (never "set back"), and what the box says comes true. Throwaway data folders in the temporary folder only. Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "", MD_TEST_FV_EVERY: "" };
const real = (d) => ({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d, MD_TEST_FILEVAULT: "on" });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
let open = [];
test.setTimeout(420000);
test.afterEach(async () => { for (const a of open) await Promise.race([a.close().catch(() => {}), sleep(8000)]); open = []; });
async function launch(env, tries = 2) {
  try {
    const app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...env } });
    open.push(app); app.__pid = app.process().pid;
    const page = await app.firstWindow({ timeout: 30000 }); await page.waitForLoadState("domcontentloaded").catch(() => {});
    return { app, page };
  } catch (e) { if (tries <= 1) throw e; await sleep(3000); return launch(env, tries - 1); }
}
const closeApp = async (app) => { const pid = app.__pid; await Promise.race([app.close().catch(() => {}), sleep(8000)]); open = open.filter(a => a !== app); for (let i = 0; i < 100 && pid && alive(pid); i++) await sleep(100); if (pid && alive(pid)) try { process.kill(pid, "SIGKILL"); } catch { /* gone */ } };
const ipc = (page, what, ...args) => page.evaluate(async ([w, a]) => { const [g, f] = w.split("."); try { return { ok: await window.md[g][f](...a) }; } catch (x) { return { err: String(x && x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, "") }; } }, [what, args]);
async function setUpReal(page, name = "Mara Example", pw = "pass-12345") {
  await page.waitForSelector('[data-testid="setup"]', { timeout: 30000 });
  await page.getByLabel("Your name").fill(name); await page.getByLabel("New password", { exact: true }).fill(pw); await page.getByLabel("New password again").fill(pw);
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door);
}
const openSigned = async (dir) => { const X = await launch(real(dir)); await signIn(X.page, "Mara Example", "pass-12345"); await X.page.waitForSelector(".shell"); await X.page.waitForFunction(() => window.__mdTest.door.transport(), null, { timeout: 20000 }); return X; };
const syncN = async (page, n = 2) => { for (let i = 0; i < n; i++) await page.evaluate(() => window.__mdTest.door.sync()); };
/** Mac A set up by Mara (with `prep` run there first), Mac B a copy of it (as after joining); both share one folder. */
async function twoSharing(prefix, prep) {
  const a = tmp(`md-fix5-${prefix}a-`), b = tmp(`md-fix5-${prefix}b-`), folder = tmp(`md-fix5-${prefix}dir-`);
  let A = await launch(real(a)); await setUpReal(A.page);
  const out = await A.page.evaluate(prep);
  await closeApp(A.app);
  fs.cpSync(path.join(a, "IndexedDB"), path.join(b, "IndexedDB"), { recursive: true });
  A = await launch(real(a)); await A.page.waitForSelector('[data-testid="signin"], .shell');
  expect((await ipc(A.page, "share.set", folder)).err).toBeUndefined();
  const B = await launch(real(b)); await B.page.waitForSelector('[data-testid="signin"], .shell');
  expect((await ipc(B.page, "share.set", folder)).err).toBeUndefined();
  await closeApp(B.app); await closeApp(A.app);
  return { a, b, folder, out };
}

test("B386 a bag restocked from the Store's lot is Ready: Overview, item list, item page and Count agree", async () => {
  const { page } = await launch(real(tmp("md-fix5-bag-")));
  await setUpReal(page);
  const ids = await page.evaluate(async () => {
    const t = window.__mdTest; const mara = t.accounts.people().find(p => p.name === "Mara Example").id; const me = () => t.accounts.person(mara);
    const pia = (await t.accounts.addPerson(me(), { name: "Pia Example", job: "Nurse", level: "Work" })).id;
    await t.accounts.setProfession(me(), pia, "Nurse");
    const P = () => t.accounts.person(pia);
    const store = t.door.records("location").find(l => l.kind === "store").id;
    const bag = (await t.door.apply({ recordType: "location", op: "create", data: { name: "Bag 1 (B386)", kind: "bag" }, by: mara })).recordId;
    const item = String(await t.inventory.addItem(P(), { name: "Adrenaline (B386)", locationId: store, qty: 9 }));
    const sLine = t.door.records("line").find(l => l.itemId === item).id;
    await t.inventory.editLine(P(), sLine, { qty: 9, required: "", lot: "AD-8", expiry: "2027-12-01" });
    const bLine = String(await t.inventory.addLine(P(), item, bag, { qty: 3, required: 3, lot: "", expiry: "2027-12-01" }));
    await t.inventory.adjust(P(), bLine, "dispense", 1);
    const r = await t.inventory.move(P(), sLine, bag, 1);
    return { item, bag, bLine, newLine: r.destId, joined: r.joined };
  });
  expect(ids.joined).toBe(false);   // a second line: lot and expiry stay tracked per line
  await page.click('.side [data-view="overview"]');
  const card = page.locator(`[data-testid="readiness"] [data-loc="${ids.bag}"]`);
  await expect(card).toHaveAttribute("data-verdict", "ready");
  await expect(card).toContainText("Ready");
  await expect(card).toContainText("1 of 1 at or above required");
  await page.click('.side [data-view="items"]');
  await expect(page.locator(`[data-item="${ids.item}"] [data-stock]`)).toHaveText("In stock");
  await page.locator(`[data-item="${ids.item}"]`).click();
  await expect(page.locator(`[data-line="${ids.bLine}"] [data-stock]`)).toHaveText("At or above required");
  await expect(page.locator(`[data-line="${ids.newLine}"] [data-stock]`)).toHaveText("At or above required");
  await page.click('.side [data-view="count"]');
  await page.getByLabel("Place to count").selectOption({ label: "Bag 1 (B386)" });
  await expect(page.locator(`[data-line="${ids.bLine}"]`)).toContainText("No lot number");
  await expect(page.locator(`[data-line="${ids.newLine}"]`)).toContainText("Lot AD-8");
});

test("B387 B385 the restore box and the other Mac's question name the work the restore undoes; work it keeps is named as kept", async () => {
  const { a, b, out } = await twoSharing("b387", async () => {
    const t = window.__mdTest; const mara = t.door.records("person").find(p => p.name === "Mara Example").id; const me = () => t.accounts.person(mara);
    for (const name of ["Pia Example", "Nora Testnurse"]) { const id = (await t.accounts.addPerson(me(), { name, job: "Nurse", level: "Work" })).id; await t.accounts.setProfession(me(), id, "Nurse"); }
    const pia = t.door.records("person").find(p => p.name === "Pia Example").id;
    const store = t.door.records("location").find(l => l.kind === "store").id;
    const mk = async (name, qty) => { const i = String(await t.inventory.addItem(t.accounts.person(pia), { name, locationId: store, qty })); return t.door.records("line").find(l => l.itemId === i).id; };
    const gauze = await mk("Gauze (B385)", 30), para = await mk("Paracetamol (B387)", 418), cann = await mk("Cannula (B387)", 8);
    const made = await t.backups.nightly();   // this morning's backup, with the three lines in it
    return { gauze, para, cann, backup: made };
  });
  expect(out.backup).toMatch(/^medical-suite-backup-/);
  // on B, after the backup: Nora dispenses 4 Paracetamol and 3 Gauze
  let B = await openSigned(b);
  await B.page.evaluate(async ({ gauze, para }) => {
    const t = window.__mdTest; const nora = t.accounts.person(t.door.records("person").find(p => p.name === "Nora Testnurse").id);
    await t.inventory.adjust(nora, para, "dispense", 4); await t.inventory.adjust(nora, gauze, "dispense", 3); await t.door.sync();
  }, out);
  await closeApp(B.app);
  // on A: the mistake (a count of 500), then the restore of this morning's backup, from the screen
  let A = await openSigned(a);
  await syncN(A.page);
  await A.page.evaluate(async ({ para }) => {
    const t = window.__mdTest; const pia = t.accounts.person(t.door.records("person").find(p => p.name === "Pia Example").id);
    await t.inventory.saveCounts(pia, { [para]: 500 }); await t.door.sync(); await t.door.setTransport(null);
  }, out);
  expect(await A.page.evaluate((id) => Number(window.__mdTest.door.get("line", id).qty), out.para)).toBe(500);   // the wrong list counted it (after Nora's dispense)
  await A.page.click('.side [data-view="settings"]');
  await A.page.locator(`[data-backup="${out.backup}"]`).getByRole("button", { name: "Restore…" }).click();
  const box = A.page.getByTestId("restore");
  await expect(box.getByTestId("restore-what")).not.toContainText("Working out", { timeout: 20000 });
  const und = box.getByTestId("restore-undone");
  await expect(und).toContainText("It also undoes work done after the backup");
  const para = und.locator("li").filter({ hasText: "Paracetamol (B387) in Store" });
  await expect(para).toContainText("Pia Example's count of 500 on this computer");
  await expect(para).toContainText(/Nora Testnurse's dispense of 4 on (?!this computer)\S/);
  await expect(para).toContainText(/are undone: it goes down from 500 to 418$/);
  await expect(und).toContainText(/Gauze \(B385\) in Store: Nora Testnurse's dispense of 3 on (?!this computer).+ is undone: it goes up from 27 to 30/);
  await expect(und).not.toContainText("Cannula");
  await box.getByRole("checkbox").check();
  await box.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(box).toHaveCount(0, { timeout: 20000 });
  await closeApp(A.app);
  A = await openSigned(a);   // sharing again (opening connects the folder); more work on A after the restore reaches B before B's restock
  await A.page.evaluate(async ({ cann }) => {
    const t = window.__mdTest; const pia = t.accounts.person(t.door.records("person").find(p => p.name === "Pia Example").id);
    await t.inventory.adjust(pia, cann, "dispense", 1); await t.door.sync(); await t.door.sync();
  }, out);
  expect(await A.page.evaluate(({ gauze, para }) => [gauze, para].map(id => Number(window.__mdTest.door.get("line", id).qty)), out)).toEqual([30, 418]);
  await closeApp(A.app);
  // on B: the restore waits; Pia restocks 5 Gauze while it waits (B had seen A's newer work: taking it over keeps the restock)
  B = await openSigned(b);
  await syncN(B.page, 3);
  const q = await B.page.evaluate(async ({ gauze }) => {
    const t = window.__mdTest; const pia = t.accounts.person(t.door.records("person").find(p => p.name === "Pia Example").id);
    await t.inventory.adjust(pia, gauze, "restock", 5);
    return { waiting: t.door.waitingRestores().length, qty: Number(t.door.get("line", gauze).qty) };
  }, out);
  expect(q).toEqual({ waiting: 1, qty: 32 });
  await B.page.click('.side [data-view="home"]');
  const hb = B.page.getByTestId("home-restore");
  await expect(hb.getByTestId("home-restore-list")).toContainText("sets back Gauze (B385) in Store to 30");
  await expect(hb.getByTestId("home-restore-lose")).toHaveCount(0);   // B385: never "set back" for work that stays
  await expect(hb.getByTestId("home-restore-kept")).toHaveText("Gauze (B385) in Store: Pia Example's restock of 5 stays, on top of the restore: it ends at 35");
  await expect(hb.getByTestId("home-restore-undone")).toContainText("Nora Testnurse's dispense of 4 on this computer");
  await expect(hb.getByTestId("home-restore-undone")).toContainText(/Pia Example's count of 500 on (?!this computer)\S/);
  await hb.getByRole("button", { name: "Yes, take it over" }).click();
  await expect(hb).toHaveCount(0);
  expect(await B.page.evaluate(({ gauze, para }) => [gauze, para].map(id => Number(window.__mdTest.door.get("line", id).qty)), out)).toEqual([35, 418]);   // what the box said
});
