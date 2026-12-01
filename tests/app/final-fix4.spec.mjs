// Final normal-use round 4, fixer (30 Nov 2026): the screens of B376–B380 (B381's apart note: answers-screens Q67; B382–B384 and the
// store sides: packages/store/test/final-b376…b384.test.ts). B376 a sign-in by someone who had lost the right is never listed under
// "To check"; B379 the below-zero notice names the line and opens Count on its place; B380 a bag archived by a restore says the
// restore did it and what to do; B377 the "Take it over?" box lists this Mac's own work it sets back; B378 the "Saved here, then
// refused" note goes once Management settled "archived each other". Throwaway data folders in the temporary folder only. Invented names only.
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
  const a = tmp(`md-fix4-${prefix}a-`), b = tmp(`md-fix4-${prefix}b-`), folder = tmp(`md-fix4-${prefix}dir-`);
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

test("B376 B379 B380 Home: no sign-in under To check; the below-zero line is named and Count opens on its bag; a bag archived by a restore says so", async () => {
  const { page } = await launch(real(tmp("md-fix4-home-")));
  await setUpReal(page);
  const ids = await page.evaluate(async () => {
    const t = window.__mdTest; const mara = t.accounts.people().find(p => p.name === "Mara Example").id; const me = () => t.accounts.person(mara);
    const pia = (await t.accounts.addPerson(me(), { name: "Pia Example", job: "Nurse", level: "Work" })).id;
    await t.accounts.setProfession(me(), pia, "Nurse");
    const P = () => t.accounts.person(pia);
    const lea = (await t.accounts.addPerson(me(), { name: "Lea Example", job: "Nurse", level: "Manage" })).id;
    const bag1 = (await t.door.apply({ recordType: "location", op: "create", data: { name: "Bag 1 (B379)", kind: "bag" }, by: mara })).recordId;
    const bag2 = (await t.door.apply({ recordType: "location", op: "create", data: { name: "Bag 2 (B379)", kind: "bag" }, by: mara })).recordId;
    const item = String(await t.inventory.addItem(P(), { name: "Gauze (B379)", locationId: bag1, qty: 4 }));
    await t.inventory.addLine(P(), item, bag2, { qty: 2, lot: "", expiry: null, required: "" });
    const l2 = t.door.records("line").find(l => l.itemId === item && l.locationId === bag2).id;
    // what another computer sent while the two were apart: 5 taken from the same Bag 2 line (2 there): -3
    await t.door.apply({ recordType: "line", recordId: l2, op: "delta", data: { field: "qty", by: -5, kind: "dispense" }, by: pia });
    // B376: Lea archived here; her sign-in on another computer (she didn't know yet) arrives: nothing to check
    await t.accounts.archive(me(), lea);
    await t.door.apply({ recordType: "event", op: "create", data: { what: "signed in", personId: lea }, by: lea });
    return { mara, pia, item, bag1, bag2, l2, q2: Number(t.door.get("line", l2).qty), leaSign: t.door.messages().filter(c => c.by === lea && c.data && c.data.what === "signed in").length };
  });
  expect(ids.q2).toBe(-3);
  expect(ids.leaSign).toBe(1);
  await page.click('.side [data-view="home"]');
  await expect(page.getByTestId("home-to-check")).toHaveCount(0);                                      // B376
  const below = page.getByTestId("home-below");
  await expect(below).toContainText("1 stock line is below zero:");
  await expect(page.getByTestId("home-below-lines")).toHaveText("Gauze (B379) in Bag 2 (B379): -3.");  // B379: named
  await below.click();
  await expect(page.locator(".count h2")).toHaveText("Count Bag 2 (B379)");                            // B379: the right bag
  // B380: a backup, then Bag 7 with 2 Gauze moved into it, then the backup restored (it archives Bag 7 with its stock)
  await page.evaluate(async ({ mara, pia, bag1, item }) => {
    const t = window.__mdTest; const me = t.accounts.person(mara);
    const text = t.backups.exportFile(me).text;
    const bag7 = (await t.door.apply({ recordType: "location", op: "create", data: { name: "Bag 7 (B380)", kind: "bag" }, by: mara })).recordId;
    const l1 = t.door.records("line").find(l => l.itemId === item && l.locationId === bag1).id;
    await t.inventory.move(t.accounts.person(pia), l1, bag7, 2);
    await t.backups.restore(t.accounts.person(mara), text, true);
  }, ids);
  await page.click('.side [data-view="home"]');
  const held = page.getByTestId("home-archived-held").filter({ hasText: "Bag 7 (B380)" });
  await expect(held).toContainText("Bag 7 (B380) is archived but still holds 2");
  await expect(held.getByTestId("home-archived-by-restore")).toContainText(/^Mara Example's restore of the backup of .+ archived the bag: it wasn't in use in that backup\./);
  await expect(held.getByTestId("home-archived-by-restore")).toContainText("then count the place it came from, so it isn't counted twice");
  await expect(held).not.toContainText("came in on another computer");
});

test("B377 the “Take it over?” box lists the restock made on this Mac while the restore waited, which taking it over sets back", async () => {
  const { a, b, out } = await twoSharing("b377", async () => {
    const t = window.__mdTest; const mara = t.door.records("person").find(p => p.name === "Mara Example").id; const me = () => t.accounts.person(mara);
    const pia = (await t.accounts.addPerson(me(), { name: "Pia Example", job: "Nurse", level: "Work" })).id;
    await t.accounts.setProfession(me(), pia, "Nurse");
    const store = t.door.records("location").find(l => l.kind === "store").id;
    const item = String(await t.inventory.addItem(t.accounts.person(pia), { name: "Gauze (B377)", locationId: store, qty: 10 }));
    const line = t.door.records("line").find(l => l.itemId === item).id;
    const text = t.backups.exportFile(me()).text;
    await t.inventory.adjust(t.accounts.person(pia), line, "dispense", 4);
    return { pia, line, text };
  });
  let A = await openSigned(a);
  await A.page.evaluate(async (text) => {
    const t = window.__mdTest; const tr = t.door.transport(); const me = t.door.records("person").find(p => p.name === "Mara Example");
    await t.door.sync(); await t.door.setTransport(null);
    await t.backups.restore(t.accounts.person(me.id), text, true);
    await t.door.setTransport(tr, { all: true }); await t.door.sync();
  }, out.text);
  await closeApp(A.app);
  const B = await openSigned(b);
  await syncN(B.page);
  const q = await B.page.evaluate(async () => {
    const t = window.__mdTest; const pia = t.door.records("person").find(p => p.name === "Pia Example").id;
    const line = t.door.records("line").find(l => t.door.get("item", l.itemId)?.name === "Gauze (B377)");
    await t.inventory.adjust(t.accounts.person(pia), line.id, "restock", 5);   // a delivery while the question waits
    return { waiting: t.door.waitingRestores().length, qty: Number(t.door.get("line", line.id).qty), line: line.id };
  });
  expect(q).toEqual({ waiting: 1, qty: 11, line: q.line });
  await B.page.click('.side [data-view="home"]');
  const box = B.page.getByTestId("home-restore");
  await expect(box.getByTestId("home-restore-list")).toContainText("sets back Gauze (B377) in Store to 10");
  await expect(box.getByTestId("home-restore-lose-why")).toContainText("Work done on this computer since the restore is set back too");
  await expect(box.getByTestId("home-restore-lose")).toHaveText("Gauze (B377) in Store: Pia Example's restock of 5 is undone: it goes down from 11 to 10");   // B385: worded by direction
  await box.getByRole("button", { name: "Yes, take it over" }).click();
  await expect(box).toHaveCount(0);
  expect(await B.page.evaluate((id) => Number(window.__mdTest.door.get("line", id).qty), q.line)).toBe(10);   // behaviour unchanged (B246)
});

test("B378 after “Keep both as they are”, the red “Saved on this computer, then refused” note for the mutual archive goes", async () => {
  const { a, b } = await twoSharing("b378", async () => {
    const t = window.__mdTest; const me = t.door.records("person").find(p => p.level === "Manage");
    await t.accounts.addPerson(t.accounts.person(me.id), { name: "Bea Example", level: "Manage" });
    return null;
  });
  let A = await openSigned(a);
  await A.page.evaluate(async () => { const t = window.__mdTest; await t.door.sync(); await t.door.setTransport(null); const mara = t.accounts.person(t.door.records("person").find(p => p.name === "Mara Example").id); const bea = t.door.records("person").find(p => p.name === "Bea Example"); await t.accounts.archive(mara, bea.id); });
  await closeApp(A.app);
  let B = await openSigned(b);
  await B.page.evaluate(async () => { const t = window.__mdTest; await t.door.setTransport(null); const bea = t.accounts.person(t.door.records("person").find(p => p.name === "Bea Example").id); const mara = t.door.records("person").find(p => p.name === "Mara Example"); await t.accounts.archive(bea, mara.id); });
  await closeApp(B.app);
  A = await openSigned(a); await syncN(A.page); await closeApp(A.app);
  B = await openSigned(b); await syncN(B.page, 3);
  await B.page.click('.side [data-view="home"]');
  const refused = B.page.getByTestId("home-refused");
  await expect(refused).toContainText("Bea Example");                       // Bea's archive, saved here, refused (Q71)
  const note = B.page.getByTestId("home-mutual");
  await note.getByRole("button", { name: "Keep both as they are" }).click();
  await expect(note).toHaveCount(0);
  await expect(refused).toHaveCount(0);                                      // B378: settled, no "do it again"
  await closeApp(B.app);
  A = await openSigned(a); await syncN(A.page, 3);
  await A.page.click('.side [data-view="home"]');
  await expect(A.page.getByTestId("home-mutual")).toHaveCount(0);
  await expect(A.page.getByTestId("home-refused")).toHaveCount(0);
});
