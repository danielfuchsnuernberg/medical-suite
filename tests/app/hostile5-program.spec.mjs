// Hostile round 5, fixer "program": the carry-over from the older version (B237, B240), the recovery screen (B238), and
// screen parts (B241, B252, B257, B259, B260, B261, B263–B269). Every start uses a throwaway data folder in the temporary
// folder (never Danny's folders). Invented names only.
//
// B237's main test opens data made by the REAL older program (143d8e6). That data is a fixture kept OUTSIDE the repo (it is a
// Chromium store, made by running the old program): the folder named by MD_V143_FIXTURE, else the session scratchpad's
// fixtures/v143 (see FIXTURE below). It holds real/ and demo/ (two data folders as 143d8e6 left them) and expected-real.json /
// expected-demo.json (each old store read raw in the old program's own page, plus the passwords used). To make it again:
// build 143d8e6 in a git worktree, then `node gen-v143.mjs <worktree>/apps/desktop <out>` (gen-v143.mjs sits next to the
// fixture). Without the fixture that one test is skipped and says why; every other carry-over test makes its old store itself
// with hostile5-oldstore.cjs, which writes it the way the old program did (a page under file://).
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";
import { writeOldStore } from "./hostile5-oldstore.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const DESKTOP = path.join(ROOT, "apps/desktop");
const FIXTURE = process.env.MD_V143_FIXTURE || "/private/tmp/claude-501/-Users-danielfuchs-Documents-GitHub-medical-suite/364d7284-42b3-4267-9961-e1bdc1cbeefd/scratchpad/fixtures/v143";
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "" };
let app = null, page = null;
test.setTimeout(150000);
test.afterEach(async () => { if (app) await app.close().catch(() => {}); app = null; });
async function launch(env) {
  app = await electron.launch({ args: [DESKTOP, ...((env && env.MD_TEST) === "1" ? ["-ApplePersistenceIgnoreState", "YES"] : [])], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, ...env } });
  page = await app.firstWindow(); await page.waitForLoadState("domcontentloaded");
  return page;
}
const close = async () => { if (app) await app.close().catch(() => {}); app = null; };
const real = (d, more = {}) => ({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d, MD_TEST_FILEVAULT: "on", ...more });
const demo = (d, more = {}) => ({ MD_TEST: "1", MD_USER_DATA: d, ...more });
const doorOpen = () => page.waitForFunction(() => !!(window.__mdTest && window.__mdTest.door), null, { timeout: 30000 });
const people = () => page.evaluate(() => window.__mdTest.door.records("person").map(p => p.name).sort());
/** The whole store of this page, read back raw (the backend the door uses). */
const store = () => page.evaluate(async () => { const l = await window.__mdTest.backend.load(); return { ids: l.changes.map(c => c.messageId).sort(), outbox: l.outbox.map(String).sort(), meta: l.meta }; });
const carried = (d) => { try { return JSON.parse(fs.readFileSync(path.join(d, "carried.json"), "utf8")); } catch { return null; } };
const oldStore = writeOldStore;   // an older version's store (under file://), added to what is there
const AT = Date.UTC(2026, 5, 1);
const person = (id, name, level = "Work", job = "Nurse", by = "setup") => ({ messageId: "old-" + id, at: AT + Number(id.replace(/\D/g, "") || 0), by, app: "MD", recordType: "person", recordId: id, op: "create", data: { name, job, level, office: "Clinic" }, device: "this-computer" });

// ---------- B237: the older version's data comes over through Chromium ----------
test("B237 data made by the real older program (143d8e6), real side and DEMO side: every message, person, password and PIN comes over", async () => {
  test.skip(!fs.existsSync(path.join(FIXTURE, "expected-real.json")), `the 143d8e6 fixture isn't at ${FIXTURE} (see the top of this file)`);
  const want = JSON.parse(fs.readFileSync(path.join(FIXTURE, "expected-real.json"), "utf8"));
  const wantDemo = JSON.parse(fs.readFileSync(path.join(FIXTURE, "expected-demo.json"), "utf8"));
  const metaOf = (dump) => Object.fromEntries(dump.metaKeys.map((k, i) => [k, dump.metaVals[i]]));
  // ---- the real side ----
  const d = tmp("md-h5-v143real-"); fs.cpSync(path.join(FIXTURE, "real"), d, { recursive: true });
  const oldDir = path.join(d, "IndexedDB", "file__0.indexeddb.leveldb");
  const oldFiles = fs.readdirSync(oldDir).sort();
  await launch(real(d)); await doorOpen();
  const s = await store();
  expect(s.ids).toEqual(want.dump.changes.map(c => c.messageId).sort());           // every message, none more
  const meta = metaOf(want.dump);
  for (const [k, v] of Object.entries(meta)) expect([k, s.meta[k]]).toEqual([k, v]);   // passwords, PINs, stay-signed-in …
  expect(Object.keys(meta).filter(k => /^local:(cred|pin):/.test(k)).length).toBe(4);
  expect(await people()).toEqual(["Kai Testdoc", "Lea Sampledoc", "Mara Example", "Nia Example"]);
  // the passwords and the PIN work, not only their stored values
  const r = await page.evaluate(async ([ids, otp]) => { const t = window.__mdTest; return {
    mara: await t.accounts.signIn(ids.mara, "mara-pass-123"), maraWrong: (await t.accounts.signIn(ids.mara, "wrong-pass-1")).ok,
    kai: (await t.accounts.signIn(ids.kai, "kai-pass-456")).ok, nia: await t.accounts.signIn(ids.nia, otp),
    pin: await t.register.pinOk(ids.kai, "2468"), pinWrong: await t.register.pinOk(ids.kai, "2469"),
 }; }, [want.ids, want.otp]);
  expect(r).toMatchObject({ mara: { ok: true }, maraWrong: false, kai: true, pin: true, pinWrong: false });
  // Nia's one-time password came over too; it works for 72 hours from when it was given (B181), so once the saved fixture is older
  // than that it must say so instead (3 Dec 2026: the fixture outlived the 72 hours; the check no longer depends on the date)
  const niaSet = Number((meta["local:cred:" + want.ids.nia] ?? {}).setAt);
  if (Number.isFinite(niaSet) && Date.now() - niaSet > 72 * 3600 * 1000) expect(r.nia).toMatchObject({ ok: false, why: expect.stringContaining("has run out (they work for 72 hours)") });
  else expect(r.nia).toMatchObject({ ok: true, mustChange: true });
  await expect(page.getByTestId("data-lost")).toHaveCount(0);
  const mark = carried(d);
  expect(mark).toMatchObject({ via: "chromium", counts: { changes: want.dump.changes.length, meta: want.dump.metaKeys.length } });
  await close();
  expect(fs.readdirSync(oldDir)).toEqual(expect.arrayContaining(oldFiles));       // the old store is kept, nothing deleted (Chromium adds its LOG.old)
  expect(fs.readdirSync(path.dirname(oldDir)).filter(n => /^file__0\.indexeddb\.leveldb\.kept-\d+$/.test(n)).length).toBe(1);   // and a plain copy of it, made before Chromium opened it
  // the next start carries nothing again (the mark holds) and the data is still there
  await launch(real(d)); await doorOpen();
  expect((await store()).ids).toEqual(expect.arrayContaining(want.dump.changes.map(c => c.messageId)));   // (sign-ins above added their own events)
  expect(carried(d).carriedAt).toBe(mark.carriedAt);
  await close();
  // ---- the DEMO side: no fresh seed over the old data ----
  const dd = tmp("md-h5-v143demo-"); fs.cpSync(path.join(FIXTURE, "demo"), dd, { recursive: true });
  await launch(demo(dd)); await doorOpen();
  const sd = await store();
  expect(sd.ids).toEqual(wantDemo.dump.changes.map(c => c.messageId).sort());
  for (const [k, v] of Object.entries(metaOf(wantDemo.dump))) if (/^local:/.test(k)) expect([k, sd.meta[k]]).toEqual([k, v]);
  expect(await people()).toContain("Olga Oldversion");
  const rd = await page.evaluate(async (doc) => { const t = window.__mdTest; return { cara: (await t.accounts.signIn("demo-p3", "cara-pass-789")).ok, caraDemo: (await t.accounts.signIn("demo-p3", "demo")).ok, pin: await t.register.pinOk(doc, "1357") }; }, wantDemo.doctor);
  expect(rd).toEqual({ cara: true, caraDemo: false, pin: true });
  await signIn(page, "Cara Demo", "cara-pass-789"); await page.waitForSelector(".shell");
});

test("B237 repair: a folder where the broken carry-over already ran (an invisible copy and a carried mark) gets its data back", async () => {
  // (a) the real side: the old copy as the earlier carry-over left it: folder copied to app_md_0, carried.json written
  const d = tmp("md-h5-repair-");
  const msgs = [person("p1", "Mara Example", "Manage", ""), person("p2", "Nia Example", "Work", "Nurse", "p1")];
  oldStore(d, { changes: msgs, outbox: ["old-p2"], meta: { schemaVersion: 2, "local:cred:p1": { salt: "00", hash: "x", iterations: 1, mustChange: true, setAt: AT, setBy: "p1" } } });
  const idb = path.join(d, "IndexedDB");
  fs.cpSync(path.join(idb, "file__0.indexeddb.leveldb"), path.join(idb, "app_md_0.indexeddb.leveldb"), { recursive: true, filter: (x) => path.basename(x) !== "LOCK" });
  fs.writeFileSync(path.join(d, "carried.json"), JSON.stringify({ carriedAt: "2026-11-28T10:00:00.000Z" }));
  fs.writeFileSync(path.join(d, "installed.json"), JSON.stringify({ installedAt: "2026-11-01T10:00:00.000Z" }));
  await launch(real(d)); await doorOpen();
  expect(await people()).toEqual(["Mara Example", "Nia Example"]);
  const s = await store();
  // round 8 (B330, rules fixer): the door also writes its carry note, waiting to be shared too: not counted here
  const note = await page.evaluate(async () => (await window.__mdTest.backend.load()).changes.filter(c => c.recordType === "event" && c.data && c.data.what === "the old program's data carried over").map(c => c.messageId));
  expect(s.outbox.filter(id => !note.includes(id))).toEqual(["old-p2"]);          // still waiting to be shared
  expect(s.meta["local:cred:p1"]).toMatchObject({ salt: "00", mustChange: true });
  await expect(page.getByTestId("data-lost")).toHaveCount(0);
  expect(carried(d)).toMatchObject({ via: "chromium", counts: { changes: 2, outbox: 1, meta: 2 }, earlier: { carriedAt: "2026-11-28T10:00:00.000Z" } });
  await close();
  // (b) the DEMO side, where the broken carry-over quietly made a fresh DEMO seed: the old data replaces the seed
  const dd = tmp("md-h5-repairdemo-");
  await launch(demo(dd)); await doorOpen(); const seeded = (await store()).ids.length; await close();
  oldStore(dd, { changes: [person("p9", "Olga Oldversion", "Work", "Nurse", "demo-p3")], outbox: [], meta: { schemaVersion: 2 } });
  fs.writeFileSync(path.join(dd, "carried.json"), JSON.stringify({ carriedAt: "2026-11-28T10:00:00.000Z" }));
  await launch(demo(dd)); await doorOpen();
  expect((await store()).ids).toContain("old-p9");                                 // (in test mode the stand-in server sends the seed back)
  expect(await people()).toContain("Olga Oldversion");
  expect(seeded).toBeGreaterThan(1);
  expect(carried(dd)).toMatchObject({ via: "chromium", kind: "all" });
});

test("B237 a carry-over whose counts don't match goes no further: a plain screen, no mark, the old store kept; the next start carries it", async () => {
  const d = tmp("md-h5-short-");
  oldStore(d, { changes: [person("p1", "Mara Example", "Manage", ""), person("p2", "Nia Example", "Work", "Nurse", "p1")], outbox: [], meta: { schemaVersion: 2 } });
  await launch(real(d, { MD_TEST_CARRY_SHORT: "1" }));
  await expect(page.getByTestId("carry-problem")).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId("carry-problem-why")).toContainText("couldn't be carried over completely");
  await expect(page.getByTestId("carry-problem-why")).toContainText("Nothing was changed: the older data is still on this computer");
  await expect(page.getByTestId("setup")).toHaveCount(0);
  await expect(page.getByTestId("data-lost")).toHaveCount(0);
  expect(await page.evaluate(() => typeof window.__mdTest)).toBe("undefined");      // the door never opened
  expect(carried(d)).toBe(null);
  await close();
  expect(fs.existsSync(path.join(d, "IndexedDB", "file__0.indexeddb.leveldb"))).toBe(true);
  await launch(real(d)); await doorOpen();
  expect(await people()).toEqual(["Mara Example", "Nia Example"]);
  expect(carried(d)).toMatchObject({ via: "chromium" });
});

// ---------- B240: an older version opened again after the update ----------
test("B240 the older version used again after the update: its new changes are offered, Not now asks again only after it changes again, Carry over merges", async () => {
  const d = tmp("md-h5-down-");
  oldStore(d, { changes: [person("p1", "Mara Example", "Manage", ""), person("p2", "Nia Example", "Work", "Nurse", "p1")], outbox: [], meta: { schemaVersion: 2 } });
  await launch(real(d)); await doorOpen();
  // this version does work of its own
  await page.evaluate(async () => { const t = window.__mdTest; await t.accounts.addPerson(t.door.get("person", "p1"), { name: "Neu Example", job: "Nurse", level: "Work" }); });
  await close();
  await launch(real(d)); await doorOpen(); await close();                          // nothing changed in the old store: no question
  // the older version is opened again and someone is added there
  oldStore(d, { changes: [person("p4", "Dora Downgrade", "Work", "Nurse", "p1")], outbox: ["old-p4"] });
  await launch(real(d));
  await expect(page.getByTestId("carry-offer")).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId("carry-offer")).toContainText("holds 1 change this version doesn't have");
  await page.getByTestId("carry-offer-no").click();
  await doorOpen();
  expect(await people()).not.toContain("Dora Downgrade");
  await close();
  await launch(real(d)); await doorOpen();                                          // Not now: not asked again …
  await expect(page.getByTestId("carry-offer")).toHaveCount(0);
  await close();
  oldStore(d, { changes: [person("p5", "Ola Downgrade", "Work", "Nurse", "p1")], outbox: [] });   // … until the old store changes again
  await launch(real(d));
  await expect(page.getByTestId("carry-offer")).toContainText("holds 2 changes");
  await page.getByTestId("carry-offer-yes").click();
  await doorOpen();
  expect(await people()).toEqual(expect.arrayContaining(["Dora Downgrade", "Mara Example", "Nia Example", "Ola Downgrade"]));
  expect((await store()).outbox).toContain("old-p4");
  await close();
  await launch(real(d)); await doorOpen();
  await expect(page.getByTestId("carry-offer")).toHaveCount(0);
});

// ---------- B238: the recovery screen and the older version's own backups ----------
/** Spoils the store's files (as a broken disk would): the program can't read them any more. */
function damage(d) {
  const idb = path.join(d, "IndexedDB");
  for (const f of fs.readdirSync(idb, { recursive: true }).map(n => path.join(idb, n)).filter(f => fs.statSync(f).isFile() && /(\.ldb|\.log|MANIFEST-\d+)$/.test(f))) {
    const b = fs.readFileSync(f); for (let i = 0; i < b.length; i += 7) b[i] ^= 0x5a; fs.writeFileSync(f, b);
  }
}
async function setUpReal(name = "Mara Example", pw = "pass-12345") {
  await page.getByLabel("Your name").fill(name); await page.getByLabel("New password", { exact: true }).fill(pw); await page.getByLabel("New password again").fill(pw);
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
}
test("B238 the recovery screen puts back a backup the older version made on this computer (its changes marked “this-computer”)", async () => {
  const d = tmp("md-h5-oldbackup-");
  await launch(real(d)); await setUpReal("Mara Example");
  await page.waitForTimeout(300); await close();
  // as 143d8e6 wrote it (its own message ids, every change marked "this-computer")
  const name = "medical-suite-backup-2026-06-01.json";
  const msgs = [person("p1", "Mara Example", "Manage", ""), person("p2", "Pia Example", "Work", "Nurse", "p1")];
  fs.mkdirSync(path.join(d, "backups"), { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(d, "backups", name), JSON.stringify({ app: "MD", kind: "backup", dataVersion: 2, exportedAt: "2026-06-01T10:00:00.000Z", exportedBy: "program", data: { messages: msgs } }), { mode: 0o600 });
  damage(d);
  await launch(real(d));
  await expect(page.getByTestId("data-lost")).toBeVisible({ timeout: 20000 });
  await page.getByTestId("data-lost-pick").selectOption(name);
  await page.getByRole("checkbox").check();
  await page.getByTestId("data-lost-restore").click();
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door && window.__mdTest.door.records("person").length === 2, null, { timeout: 20000 });
  expect(await people()).toEqual(["Mara Example", "Pia Example"]);
});

// ---------- screens ----------
const demoIn = async (who = "Cara Demo", more = {}) => { await launch(demo(tmp("md-h5-scr-"), more)); await doorOpen(); await signIn(page, who); await page.waitForSelector(".shell"); };
const go = (v) => page.click(`.side [data-view="${v}"]`);
const P = (id) => `window.__mdTest.door.get("person", ${JSON.stringify(id)})`;
/** Something changes in the store, so the screens draw again (used after forcing a store answer in the test). */
const nudge = () => page.evaluate(async () => { const t = window.__mdTest; await t.settings.add(t.door.get("person", "demo-p3"), "category", "Nudge " + Math.random().toString(36).slice(2, 6)).catch(() => {}); });

test("B241 another computer on a different version: a banner on Home and an amber light, in plain words (no computer ids)", async () => {
  await demoIn("Anna Example");
  await page.evaluate(() => { window.__mdTest.door.versionProblems = () => [{ kind: "newer", device: "mac-0123456789", count: 2, text: "Another computer (mac-0123456789) runs a newer version" }]; });
  await nudge(); await go("cd"); await page.click(".logo");
  await expect(page.getByTestId("home-version")).toContainText("Another computer runs a newer version: update both");
  await expect(page.getByTestId("home-version")).toContainText("2 of its changes wait here until this computer is updated");
  await expect(page.getByTestId("sync")).toHaveAttribute("data-state", "sl-off");
  await expect(page.getByTestId("sync")).toContainText("Versions differ");
  await page.getByTestId("sync").click();
  await expect(page.getByTestId("sync-version")).toBeVisible();
  expect(await page.locator("body").innerText()).not.toContain("mac-0123456789");
});

test("B252 B257 B259 the register: archived controlled drugs under “Former controlled drugs” with an alarm; place, lot, expiry; refused lines struck through", async () => {
  await demoIn("Dr Ben Sample");
  await go("cd");
  // B257: place, lot and expiry columns
  for (const h of ["Place", "Lot", "Expiry"]) await expect(page.getByTestId("ledger").locator("th", { hasText: h })).toHaveCount(1);
  await expect(page.getByTestId("cd-place").first()).not.toHaveText("");
  // B259: a register line the rules refused stays in the register, struck through, with the reason
  await page.evaluate(() => { const r = window.__mdTest.register; r.refusedLines = (id) => id === "demo-i5" ? [{ messageId: "zz-1", what: "line", itemId: "demo-i5", at: Date.now() - 60000, by: "demo-p1", byName: "Anna Example", why: "a witness is a doctor or a nurse at Work or Manage level", kind: "out", qty: 2, reason: "case 77" }] : []; });
  await nudge();
  await expect(page.getByTestId("struck-line")).toContainText("Not counted: a witness is a doctor or a nurse at Work or Manage level");
  await expect(page.getByTestId("struck-line").locator("s").first()).toBeVisible();
  // B252: the controlled drug archived (as from another computer) with stock still on the shelves
  await page.evaluate(async () => { const d = window.__mdTest.door; await d.apply({ recordType: "item", recordId: "demo-i5", op: "archive", data: {}, by: "demo-p2" }); });
  await page.evaluate(() => { const r = window.__mdTest.register; if (!r.formerDrugs().some(i => i.id === "demo-i5")) throw new Error("not archived: " + JSON.stringify(window.__mdTest.door.get("item", "demo-i5"))); });
  await expect(page.getByTestId("former-drugs")).toBeVisible();
  await page.locator('[data-drug="demo-i5"]').click();
  await expect(page.getByTestId("former")).toContainText("Archived");
  await expect(page.getByTestId("archived-stock")).toContainText("still hold");
  await expect(page.getByTestId("ledger").locator("tbody tr").first()).toBeVisible();   // its register is shown
});

test("B260 removing the Head Doctor's right asks the Head Doctor's PIN and the remover's own; the Head removing their own right is sent to the handover", async () => {
  await demoIn("Cara Demo");
  // a second doctor, Mia, named Head Doctor by a handover (Ben's PIN); both with PINs
  await page.evaluate(async () => {
    const t = window.__mdTest, d = t.door, P = (id) => d.get("person", id);
    const mia = await t.accounts.addPerson(P("demo-p3"), { name: "Mia Second", job: "Doctor", level: "Work" });
    await t.accounts.setProfession(P("demo-p3"), mia.id, "Doctor");
    await t.accounts.setMedicalCode(P(mia.id), "DEMO-MD-0002");
    await t.register.setPin(P("demo-p2"), "13572468", "13572468", "1234").catch(() => t.register.setPin(P("demo-p2"), "13572468", "13572468"));
    await t.register.grant(P("demo-p2"), mia.id);
    await t.register.setPin(P(mia.id), "24681357", "24681357");
    await t.register.setHead(P("demo-p3"), mia.id, true, undefined, "13572468");
    if (!t.register.isHead(mia.id)) throw new Error("Mia isn't Head Doctor");
  });
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell");
  await go("cd");
  await page.getByRole("button", { name: "Remove Mia Second's right to approve" }).click();
  await expect(page.getByTestId("revoke-head")).toContainText("Mia Second is the Head Doctor");
  await page.getByTestId("revoke").getByLabel("Your PIN").fill("13572468");
  await expect(page.getByTestId("revoke").getByRole("button", { name: "Remove" })).toBeDisabled();   // no Head Doctor's PIN: never sent (B311, round 7)
  expect(await page.evaluate(() => window.__mdTest.register.heads().map(p => p.name))).toEqual(["Mia Second"]);
  await page.getByTestId("revoke").getByLabel("Head Doctor's PIN").fill("24681357");
  await page.getByTestId("revoke").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByTestId("revoke")).toHaveCount(0);
  expect(await page.evaluate(() => window.__mdTest.register.doctors().map(p => p.name))).toEqual(["Dr Ben Sample"]);
  expect(await page.evaluate(() => window.__mdTest.register.heads().map(p => p.name))).toEqual(["Dr Ben Sample"]);
  // Mia gets the right back and Management names Ben Head Doctor; Ben on his own row
  await page.evaluate(async () => { const t = window.__mdTest, d = t.door, P = (id) => d.get("person", id); const mia = d.records("person").find(p => p.name === "Mia Second");
    await t.register.grant(P("demo-p2"), mia.id); await t.register.setHead(P("demo-p3"), "demo-p2", true); if (!t.register.isHead("demo-p2") || t.register.doctors().length !== 2) throw new Error("set-up"); });
  // Ben (Head Doctor, with a second doctor on the list) on his own row: the handover message, no Remove
  await page.getByRole("button", { name: "Remove Dr Ben Sample's right to approve" }).click();
  await expect(page.getByTestId("revoke-handover")).toContainText("Hand the Head Doctor mark over first");
  await expect(page.getByTestId("revoke").getByRole("button", { name: "Remove" })).toHaveCount(0);
  // B268: the grant row's note
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("doctors")).toContainText("Your own name isn't in the drop-down");
});

test("B261 an item named like a controlled drug, waiting for the Head Doctor: its page says so and offers no Restock, Dispense, Move or Edit", async () => {
  await demoIn("Anna Example");
  const id = await page.evaluate(async () => { const t = window.__mdTest; return t.inventory.addItem(t.door.get("person", "demo-p1"), { name: "Morphine sulfate 5 mg (demo)", unit: "amp", locationId: "demo-l1", qty: 2 }); });
  const why = await page.evaluate((i) => window.__mdTest.inventory.sameDrugProblem(i), id);
  expect(why).toContain("controlled drug");
  await go("items");
  await page.getByText("Morphine sulfate 5 mg (demo)").first().click();
  await expect(page.getByTestId("same-drug-wait")).toContainText("Its stock can't change here until a doctor decides");   // Q80: any doctor (was: the Head Doctor)
  for (const b of [/^Restock/, /^Dispense/, "Move", "Edit"]) await expect(page.getByTestId("item-page").getByRole("button", { name: b })).toHaveCount(0);
});

test("B264 a click beside a box or Escape with typed work asks “Throw away what you typed?”; an untouched box closes at once", async () => {
  await demoIn("Dr Ben Sample");
  await go("cd");
  await page.getByRole("button", { name: "Take out" }).click();
  await page.getByLabel("Reason / case").fill("Pain relief, EDP case 2026-118");
  await page.mouse.click(6, 500);                                                     // beside the box
  await expect(page.getByTestId("discard-ask")).toContainText("Throw away what you typed?");
  await expect(page.getByTestId("take-out")).toBeVisible();
  await page.getByRole("button", { name: "Keep typing" }).click();
  await expect(page.getByLabel("Reason / case")).toHaveValue("Pain relief, EDP case 2026-118");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("discard-ask")).toBeVisible();
  await page.getByRole("button", { name: "Throw away" }).click();
  await expect(page.getByTestId("take-out")).toHaveCount(0);
  await page.getByRole("button", { name: "Take out" }).click();                       // nothing typed: closes at once
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("take-out")).toHaveCount(0);
});

test("B265 everyone changes their own password on their own profile (the password now, the new one twice); a wrong one is refused", async () => {
  await demoIn("Anna Example");
  await go("staff");
  await page.locator('[data-person="demo-p1"] button.who-cell').click();
  await page.getByTestId("change-my-password").click();
  const box = page.getByTestId("change-password");
  await box.getByLabel("Your password now").fill("wrong-one");
  await box.getByLabel("New password", { exact: true }).fill("anna-new-pass-1");
  await box.getByLabel("New password again").fill("anna-new-pass-1");
  await box.getByRole("button", { name: "Change my password" }).click();
  await expect(box.getByTestId("refusal")).toBeVisible();
  await box.getByLabel("Your password now").fill("demo");
  await box.getByRole("button", { name: "Change my password" }).click();
  await expect(box).toHaveCount(0);
  expect(await page.evaluate(async () => ({ now: (await window.__mdTest.accounts.signIn("demo-p1", "anna-new-pass-1")).ok, old: (await window.__mdTest.accounts.signIn("demo-p1", "demo")).ok }))).toEqual({ now: true, old: false });
});

test("B266 no Archive on your own row in Settings › People and access", async () => {
  await demoIn("Cara Demo");
  await go("settings");
  await expect(page.locator('tr[data-person="demo-p3"]').getByRole("button", { name: "Archive" })).toHaveCount(0);
  await expect(page.locator('tr[data-person="demo-p1"]').getByRole("button", { name: "Archive" })).toHaveCount(1);
});

test("B267 counts typed by someone who is then archived are dropped: closing the program asks nothing", async () => {
  await demoIn("Dina Test");
  await go("count");
  await page.getByLabel("Counted Gauze 10×10 cm", { exact: false }).fill("3");
  await page.evaluate(async () => { const t = window.__mdTest; await t.accounts.archive(t.door.get("person", "demo-p3"), "demo-p4"); });
  await expect(page.getByTestId("signin")).toBeVisible();
  await app.evaluate(({ dialog }) => { globalThis.__asked = []; dialog.showMessageBoxSync = (w, o) => { globalThis.__asked.push(o.message); return 0; }; });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(0);
  expect(await app.evaluate(() => globalThis.__asked)).toEqual([]);
});

test("B269 at phone width the open menu holds the keyboard: focus starts in it and Tab never reaches the screen behind", async () => {
  await demoIn("Anna Example");
  await page.setViewportSize({ width: 375, height: 800 });
  await page.getByRole("button", { name: "Open the menu" }).click();
  await expect.poll(() => page.evaluate(() => !!document.activeElement.closest(".side"))).toBe(true);
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press(i % 7 === 6 ? "Shift+Tab" : "Tab");
    expect(await page.evaluate(() => !!(document.activeElement.closest(".side") || document.activeElement.classList.contains("scrim")))).toBe(true);
  }
});

test("B263 refused changes and sharing in plain words; View level sees only their own refused changes and not the folder's place", async () => {
  const d = tmp("md-h5-words-"), folder = tmp("md-h5-wordsfolder-");
  await launch(real(d)); await setUpReal("Mara Example");
  await page.evaluate(async (f) => {
    const t = window.__mdTest, d = t.door; const mara = d.records("person")[0];
    const vic = await t.accounts.addPerson(mara, { name: "Vic Viewer", job: "Clerk", level: "View" });
    const otp = await t.accounts.giveOneTime(mara, vic.id);
    await t.accounts.setOwnPassword(vic.id, otp, "vic-pass-12345", "vic-pass-12345");
    await window.md.share.set(f);
    const now = d.now();
    d.refused = () => [
      { messageId: "x-1", by: mara.id, recordType: "line", op: "create", at: now - 5000, why: "only doctors and nurses change stock", device: d.device() },
      { messageId: "x-2", by: vic.id, recordType: "cdline", op: "create", at: now - 4000, why: "View level can't book anything", device: "mac-bbbbbbbbbb" }];
  }, folder);
  await go("settings"); await page.click(".logo");
  await expect(page.getByTestId("home-refused")).toContainText("a new stock line");
  await expect(page.getByTestId("home-refused")).not.toContainText("line create");
  await go("settings");
  const share = page.getByTestId("share-panel");
  await expect(share.getByTestId("share-refused")).toContainText("a new register line");
  await expect(share.getByTestId("share-refused")).toContainText("(from another computer)");
  await expect(share.getByTestId("share-folder")).toContainText(folder.split(path.sep).pop());
  expect(await share.innerText()).not.toMatch(/mac-[0-9a-f]{10}(?!\.changes)|cdline|line create/);
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Vic Viewer", "vic-pass-12345"); await page.waitForSelector(".shell");
  await go("settings");
  await expect(share.getByTestId("share-refused")).toContainText("1 change was refused");
  await expect(share.getByTestId("share-refused")).not.toContainText("Mara Example");
  await expect(share.getByTestId("share-folder")).not.toContainText(folder.split(path.sep).pop());
  expect(await share.innerText()).not.toMatch(/mac-[0-9a-f]{10}/);
});
