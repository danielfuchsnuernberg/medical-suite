// Q78 = A and Q79 = A (1 Dec 2026), in the real program. Q78: Restock has "Lot (if it's a new lot)" and "Expiry"; a new lot makes a line of
// its own in that place, says so, and Activity logs it old → new. Q79: the "Take it over?" box on the computer where a restore waits names
// the work there that the rules will refuse after Yes (the B391 shape: a count refused by the near-name rule), and what it says comes true.
// Throwaway data folders in the temporary folder only. Invented names only.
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

test("Q78 Restock with a new lot and expiry: a second line in the Store, the message says so, Activity logs it old → new", async () => {
  const app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "1", MD_USER_DATA: tmp("md-q78-") } });   // the DEMO side, as f9-restock
  open.push(app); const page = await app.firstWindow();
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  await page.click('.side [data-view="where"]');
  await page.getByRole("button", { name: "Restock Gauze 10×10 cm in Store (main)" }).click();
  const d = page.getByTestId("adjust");
  await expect(d.getByLabel("Lot (if it's a new lot)")).toHaveValue("");
  await expect(d.getByTestId("restock-expiry-reads")).toContainText("Empty = this line's expiry");
  await expect(d.getByTestId("restock-new-lot")).toHaveCount(0);
  await d.getByLabel("How many to add").fill("30");
  await d.getByLabel("Lot (if it's a new lot)").fill("G-2");
  await d.getByLabel("Expiry").fill("2028-06-01");
  await expect(d.getByTestId("restock-expiry-reads")).toHaveText("Expires 1 Jun 2028");
  await expect(d.getByTestId("restock-new-lot")).toContainText("New lot G-2: the 30 go onto that lot's own line in Store (main)");
  await d.getByRole("button", { name: "Restock", exact: true }).click();
  await expect(page.getByTestId("toast").last()).toHaveText("Restocked 30 · New lot G-2: a second line in Store (main), now 30");
  const lines = await page.evaluate(() => window.__mdTest.door.records("line").filter(l => l.state === "Active" && l.itemId === "demo-i1" && l.locationId === "demo-l0").map(l => [l.lot, l.expiry, l.qty, l.required ?? null]).sort());
  expect(lines).toEqual([["G-2", "2028-06-01", 30, null], ["G-2190", "2027-10-01", 30, 20]]);
  // the same lot again (empty boxes): added to the line pressed on, as before
  await page.getByRole("button", { name: "Restock Gauze 10×10 cm in Store (main)" }).first().click();
  await d.getByLabel("How many to add").fill("2");
  await d.getByRole("button", { name: "Restock", exact: true }).click();
  await expect(page.getByTestId("toast").last()).toHaveText(/^Restocked 2 · Gauze 10×10 cm now (32)$/);
  await page.click('.side [data-view="log"]');
  const e = page.getByTestId("log").locator("li.entry");
  await expect(e.nth(1)).toContainText(/restocked 30 to Gauze 10×10 cm in Store \(main\) as a new lot: lot G-2190, expires 1 Oct 2027 → lot G-2, expires 1 Jun 2028/);
  await expect(e.nth(1).locator(".oldnew")).toHaveText("quantity: 0 → 30");
  await expect(e.nth(0)).toContainText("restocked 2 to Gauze 10×10 cm in Store (main)");
  await expect(e.nth(0)).not.toContainText("new lot");
});

test("Q79 the Take it over? box names a count that will be refused after Yes (B391 shape), and it is", async () => {
  const a = tmp("md-q79a-"), b = tmp("md-q79b-"), folder = tmp("md-q79dir-");
  let A = await launch(real(a)); await setUpReal(A.page);
  const out = await A.page.evaluate(async () => {
    const t = window.__mdTest; const mara = t.door.records("person").find(p => p.name === "Mara Example").id; const me = () => t.accounts.person(mara);
    const anna = (await t.accounts.addPerson(me(), { name: "Anna Testnurse", job: "Nurse", level: "Work" })).id; await t.accounts.setProfession(me(), anna, "Nurse");
    const lea = (await t.accounts.addPerson(me(), { name: "Dr Lea Testdoc", job: "Doctor", level: "Work" })).id; await t.accounts.setProfession(me(), lea, "Doctor");
    await t.accounts.setMedicalCode(t.accounts.person(lea), "PNG-MED-0079");
    await t.register.grant(me(), lea); await t.register.setHead(me(), lea, true);
    await t.register.setPin(t.accounts.person(lea), "482679", "482679");
    const store = t.door.records("location").find(l => l.kind === "store").id;
    const cal = String(await t.inventory.addItem(t.accounts.person(anna), { name: "Calmorin 10mg (Q79)", locationId: store, qty: 4 }));
    const calLine = t.door.records("line").find(l => l.itemId === cal).id;
    const backup = await t.backups.nightly();   // this morning's backup: Calmorin 10mg in use
    await t.inventory.archive(t.accounts.person(anna), "line", calLine); await t.inventory.archive(t.accounts.person(anna), "item", cal);
    return { anna, lea, store, cal, backup };
  });
  expect(out.backup).toMatch(/^medical-suite-backup-/);
  await closeApp(A.app);
  fs.cpSync(path.join(a, "IndexedDB"), path.join(b, "IndexedDB"), { recursive: true });
  A = await launch(real(a)); await A.page.waitForSelector('[data-testid="signin"], .shell');
  expect((await ipc(A.page, "share.set", folder)).err).toBeUndefined();
  let B = await launch(real(b)); await B.page.waitForSelector('[data-testid="signin"], .shell');
  expect((await ipc(B.page, "share.set", folder)).err).toBeUndefined();
  await closeApp(B.app); await closeApp(A.app);
  // on A: Mara restores this morning's backup from the screen (Calmorin 10mg in use again there)
  A = await openSigned(a);
  await syncN(A.page);
  await A.page.evaluate(() => window.__mdTest.door.setTransport(null));
  await A.page.click('.side [data-view="settings"]');
  await A.page.locator(`[data-backup="${out.backup}"]`).getByRole("button", { name: "Restore…" }).click();
  const box = A.page.getByTestId("restore");
  await expect(box.getByTestId("restore-what")).not.toContainText("Working out", { timeout: 20000 });
  await expect(box.getByTestId("restore-refuse")).toHaveCount(0);   // nothing kept here becomes refused by this restore
  await box.getByRole("checkbox").check();
  await box.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(box).toHaveCount(0, { timeout: 20000 });
  await closeApp(A.app);
  // on A, after the restore: the Head Doctor makes Calmorin 10mg a controlled drug
  A = await openSigned(a);
  await A.page.evaluate(async ({ cal, lea, anna }) => {
    const t = window.__mdTest;
    await t.register.setControlled(t.accounts.person(lea), cal, true, { witness: anna, myPin: "482679" });
    await t.door.sync(); await t.door.sync();
  }, out);
  await closeApp(A.app);
  // on B: the restore waits; Anna adds Calmorin 10mg/ml (a name close to the drug) and counts it: kept here now
  B = await openSigned(b);
  await syncN(B.page, 3);
  const q = await B.page.evaluate(async ({ anna, store, cal }) => {
    const t = window.__mdTest; const P = () => t.accounts.person(anna);
    const near = String(await t.inventory.addItem(P(), { name: "Calmorin 10mg/ml (Q79)", locationId: store, qty: 40 }));
    const line = t.door.records("line").find(l => l.itemId === near).id;
    await t.inventory.saveCounts(P(), { [line]: "50" });
    return { waiting: t.door.waitingRestores().length, qty: Number(t.door.get("line", line).qty), line, controlledHere: t.door.get("item", cal)?.controlled === true };
  }, out);
  expect(q).toMatchObject({ waiting: 1, qty: 50, controlledHere: false });
  await B.page.click('.side [data-view="home"]');
  const hb = B.page.getByTestId("home-restore");
  await expect(hb.getByTestId("home-restore-refuse-why")).toContainText("Will be refused after Yes");
  await expect(hb.getByTestId("home-restore-refuse").locator("li")).toHaveCount(1);
  await expect(hb.getByTestId("home-restore-refuse")).toHaveText(/^Anna Testnurse's count of Calmorin 10mg\/ml \(Q79\) in Store \(50\), \d{1,2}:\d{2}( [ap]m)?, on this computer\. Do it again after taking over\.$/i);
  await hb.getByRole("button", { name: "Yes, take it over" }).click();
  await expect(hb).toHaveCount(0);
  // what the box said comes true: the count is refused (listed on Home), the line is back at 40
  const after = await B.page.evaluate(({ line }) => { const t = window.__mdTest; return { qty: Number(t.door.get("line", line).qty), refused: t.door.refused().filter(r => r.recordType === "line" && r.op === "count").length }; }, q);
  expect(after).toEqual({ qty: 40, refused: 1 });
  await expect(B.page.getByTestId("home-refused")).toContainText("Calmorin 10mg/ml");
});
