// Answers Q67–Q75 (30 Nov 2026), builder "program": the screens on builder "register"'s store: Q74 (the witness types her own
// password or PIN; "No witness here (emergency)" saves "witness to confirm", confirmed later from her own sign-in), Q75 (a request is
// answered by the doctor asked or the Head Doctor), Q72 (a controlled line is counted by a doctor: a difference becomes a correction
// line), Q68 (the late mark's words), Q67 (a refused restore: the computers apart, sending paused on the refusing Mac, settled by
// "Take it over"; a new computer can't join meanwhile), Q71 (two Managers archive each other while apart: neither counts, Home asks).
// Throwaway data folders in the temporary folder only. Invented names only.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { fileURLToPath } from "node:url";
import { signIn } from "./sign-in.mjs";
import { lossWords } from "../../apps/desktop/src/state/lossChecks.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.join(path.resolve(HERE, "../.."), "apps/desktop");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "", MD_TEST_FV_EVERY: "" };
const real = (d) => ({ MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d, MD_TEST_FILEVAULT: "on" });
const demo = (d) => ({ MD_TEST: "1", MD_USER_DATA: d });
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
  } catch (e) { if (tries <= 1) throw e; await sleep(3000); return launch(env, tries - 1); }   // a copy still closing holds the one-copy lock
}
const closeApp = async (app) => { const pid = app.__pid; await Promise.race([app.close().catch(() => {}), sleep(8000)]); open = open.filter(a => a !== app); for (let i = 0; i < 100 && pid && alive(pid); i++) await sleep(100); if (pid && alive(pid)) try { process.kill(pid, "SIGKILL"); } catch { /* gone */ } };
const ipc = (page, what, ...args) => page.evaluate(async ([w, a]) => { const [g, f] = w.split("."); try { return { ok: await window.md[g][f](...a) }; } catch (x) { return { err: String(x && x.message || x).replace(/^Error invoking remote method '[^']+': (Error: )?/, "") }; } }, [what, args]);
async function setUpReal(page, name = "Mara Example", pw = "pass-12345") {
  await page.waitForSelector('[data-testid="setup"]', { timeout: 30000 });
  await page.getByLabel("Your name").fill(name); await page.getByLabel("New password", { exact: true }).fill(pw); await page.getByLabel("New password again").fill(pw);
  await page.getByRole("button", { name: "Set up and sign in" }).click(); await page.waitForSelector(".shell");
  await page.waitForFunction(() => window.__mdTest && window.__mdTest.door);
}
const switchTo = async (page, who, pw = "demo") => { await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click(); await signIn(page, who, pw); await page.waitForSelector(".shell"); };
// a second doctor in the DEMO data (Dr Mia, Work level), on the doctors' list (Dr Ben, the Head Doctor, gives the right), with her PIN
async function addDoctorMia(page) {
  return page.evaluate(async () => {
    const t = window.__mdTest; const cara = t.accounts.person("demo-p3"), ben = t.accounts.person("demo-p2");
    const mia = await t.accounts.addPerson(cara, { name: "Dr Mia Second", job: "Doctor", level: "Work" });
    await t.accounts.setProfession(cara, mia.id, "Doctor");
    await t.accounts.setMedicalCode(t.accounts.person(mia.id), "DEMO-MD-0002");
    await t.register.grant(ben, mia.id);
    const code = await t.accounts.giveOneTime(cara, mia.id);
    return { id: mia.id, code };
  });
}

// ---------- Q74 ----------
test("Q74 the witness types her own password in the take-out box; “No witness here (emergency)” saves “witness to confirm”, which she confirms from her own sign-in", async () => {
  const { page } = await launch(demo(tmp("md-ans-q74-")));
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");   // a nurse: only a nurse still needs a witness (B504)
  await page.click('.side [data-view="cd"]');
  await page.getByRole("button", { name: "Take out" }).click();
  const d = page.getByTestId("take-out");
  await d.getByLabel("How many").fill("1");
  await d.getByLabel("Witness", { exact: true }).selectOption({ label: "Dina Test" });
  await d.getByLabel("Reason / case").fill("Pain relief · case 301");
  await d.getByLabel("Doctor", { exact: true }).selectOption({ label: "Dr Ben Sample" });
  await d.getByLabel("Doctor's PIN").fill("1234");
  await expect(d.getByTestId("witness-pw")).toContainText("Dina Test, type your password to confirm");
  await expect(d.getByRole("button", { name: "Take out" })).toBeDisabled();          // never sent without her password
  await d.getByLabel("Witness's password").fill("not-hers");
  await d.getByRole("button", { name: "Take out" }).click();
  await expect(d.getByTestId("refusal")).toContainText("That isn't Dina Test's password.");
  await d.getByLabel("Doctor's PIN").fill("1234");
  await d.getByLabel("Witness's password").fill("demo");
  await d.getByRole("button", { name: "Take out" }).click();
  await expect(d).toHaveCount(0);
  const rows = page.getByTestId("ledger").locator("tbody tr[data-cd]");
  await expect(rows.last().getByTestId("witnessed")).toHaveText("witnessed and confirmed");
  // an emergency at night: nobody at the computer to witness
  await page.getByRole("button", { name: "Take out" }).click();
  await d.getByLabel("How many").fill("1");
  await d.getByLabel("Witness", { exact: true }).selectOption({ label: "Dina Test" });
  await d.getByLabel("Reason / case").fill("Pain relief · case 302 (night)");
  await d.getByLabel("Doctor", { exact: true }).selectOption({ label: "Dr Ben Sample" });
  await d.getByLabel("Doctor's PIN").fill("1234");
  await d.getByLabel("No witness here (emergency)").check();
  await expect(d.getByTestId("witness-pw")).toHaveCount(0);
  await d.getByRole("button", { name: "Take out" }).click();
  await expect(d).toHaveCount(0);
  await expect(rows.last().getByTestId("witnessed")).toHaveText("witness to confirm");
  // Dina confirms it on her own sign-in (Home)
  await switchTo(page, "Dina Test");
  const box = page.getByTestId("home-witness");
  await expect(box).toContainText("You are named as witness: confirm this register line");
  await expect(box).toContainText("Out 1 × Morphine 10 mg/ml (demo) · by Anna Example");
  await box.getByLabel("My password to confirm as witness").fill("demo");
  await box.getByRole("button", { name: "Confirm as witness" }).click();
  await expect(box).toHaveCount(0);
  await page.click('.side [data-view="cd"]');
  await expect(rows.last().getByTestId("witnessed")).toHaveText("witnessed and confirmed");
});

// ---------- Q75 ----------
test("Q75 a request sent to a doctor: another doctor sees “Asked of … — only … or the Head Doctor answers” and no buttons; the Head Doctor answers", async () => {
  const { page } = await launch(demo(tmp("md-ans-q75-")));
  await signIn(page, "Cara Demo"); await page.waitForSelector(".shell");
  const mia = await addDoctorMia(page);
  // Anna asks Dr Ben (the Head Doctor) ... and Dr Mia sees it but can't answer
  await page.evaluate(async () => { const t = window.__mdTest; await t.register.takeOut(t.accounts.person("demo-p1"), { itemId: "demo-i5", lineId: "demo-s7", qty: "1", witness: "demo-p4", witnessPw: "demo", reason: "Pain relief · case 401", how: "request", doctor: "demo-p2" }); });
  await page.locator(".topbar").getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Dr Mia Second", mia.code);
  await page.getByLabel("New password", { exact: true }).fill("mia-pass-123"); await page.getByLabel("New password again").fill("mia-pass-123");
  await page.getByRole("button", { name: "Save and open" }).click(); await page.waitForSelector(".shell");
  await page.click('.side [data-view="cd"]');
  const req = page.getByTestId("waiting").locator("li").first();
  await expect(req.getByTestId("asked-of")).toHaveText("Asked of Dr Ben Sample — only Dr Ben Sample or the Head Doctor answers");
  await expect(req.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await expect(req.getByRole("button", { name: "Refuse" })).toHaveCount(0);
  // the doctor asked (here also the Head Doctor) answers
  await switchTo(page, "Dr Ben Sample");
  await page.click('.side [data-view="cd"]');
  await expect(page.getByTestId("waiting").locator("li").first().getByRole("button", { name: "Approve" })).toBeVisible();
  await expect(page.getByTestId("waiting").getByTestId("asked-of")).toHaveCount(0);
});

// ---------- Q72 ----------
test("Q72 Count: a controlled line is counted by a doctor; the same number writes nothing, a difference becomes a correction line in the register", async () => {
  const { page } = await launch(demo(tmp("md-ans-q72-")));
  await signIn(page, "Anna Example"); await page.waitForSelector(".shell");
  const where = await page.evaluate(() => { const t = window.__mdTest; const l = t.door.get("line", "demo-s7"); return { place: String(t.door.get("location", l.locationId).name), qty: Number(l.qty) }; });
  await page.click('.side [data-view="count"]');
  await page.getByLabel("Place to count").selectOption({ label: where.place });
  const row = page.locator('[data-line="demo-s7"]');
  await expect(row.getByTestId("cd-count")).toHaveText("Controlled drug: a doctor counts it. A difference becomes a correction line in the register.");
  await expect(row.locator("input")).toHaveCount(0);
  await switchTo(page, "Dr Ben Sample");
  await page.click('.side [data-view="count"]');
  await page.getByLabel("Place to count").selectOption({ label: where.place });
  await row.getByTestId("cd-count-btn").click();
  const box = page.getByTestId("cd-count-box");
  await box.getByLabel("Counted").fill(String(where.qty));
  await box.getByLabel("Your PIN").fill("1234");
  await box.getByRole("button", { name: "Save the count" }).click();
  await expect(box).toHaveCount(0);
  await expect(page.getByText(`Same as the register (${where.qty}): nothing written.`)).toBeVisible();
  const before = await page.evaluate(() => window.__mdTest.register.ledger("demo-i5").length);
  await row.getByTestId("cd-count-btn").click();
  await box.getByLabel("Counted").fill(String(where.qty - 1));
  await expect(box.getByTestId("cd-count-diff")).toHaveText("-1 against the register");
  await expect(box.getByLabel("Witness", { exact: true })).toHaveCount(0);        // B504: a doctor alone
  await box.getByLabel("What the count found").fill("1 ampoule broken");
  await box.getByLabel("Your PIN").fill("1234");
  await box.getByRole("button", { name: "Save the count" }).click();
  await expect(box).toHaveCount(0);
  const after = await page.evaluate(() => { const t = window.__mdTest; const l = t.register.ledger("demo-i5"); return { n: l.length, last: l.at(-1).line, qty: Number(t.door.get("line", "demo-s7").qty), bal: t.register.balance("demo-i5") }; });
  expect(after.n).toBe(before + 1);
  expect({ kind: after.last.kind, qty: after.last.qty, counted: after.last.counted }).toEqual({ kind: "correction", qty: -1, counted: where.qty - 1 });
  expect(after.last.reason).toBe(`Counted ${where.qty - 1} (the register said ${where.qty}): 1 ampoule broken`);
  expect(after.qty).toBe(where.qty - 1);
});

// ---------- Q68 ----------
test("Q68 the mark on a register line kept although made after the right was lost says how many days late", async () => {
  const door = { get: (t, id) => (t === "person" && id === "p-m" ? { name: "Dr M Example" } : null) };
  expect(lossWords(door, { by: "p-m", daysLate: 4 })).toBe("kept · check: 4 days after Dr M Example lost the right");
  expect(lossWords(door, { by: "p-m", daysLate: 1 })).toBe("kept · check: 1 day after Dr M Example lost the right");
  expect(lossWords(door, { by: "p-m", daysLate: 0 })).toBe("kept · check: made after Dr M Example lost the right");
});

// ---------- Q67 and Q71 (two computers) ----------
async function twoSharing(prefix) {
  const a = tmp(`md-ans-${prefix}a-`), b = tmp(`md-ans-${prefix}b-`), folder = tmp(`md-ans-${prefix}dir-`);
  let A = await launch(real(a)); await setUpReal(A.page);
  const text = await A.page.evaluate(async () => {
    const t = window.__mdTest; const me = t.door.records("person").find(p => p.level === "Manage");
    await t.accounts.addPerson(me, { name: "Bea Example", level: "Manage" });
    await t.door.apply({ recordType: "location", op: "create", data: { name: "Bag 9 (DEMO)", kind: "bag" }, by: me.id });
    return t.backups.exportFile(t.accounts.person(me.id)).text;
  });
  await A.page.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.name === "Mara Example"); const bag = t.door.records("location").find(l => l.name === "Bag 9 (DEMO)"); await t.door.apply({ recordType: "location", recordId: bag.id, op: "archive", data: {}, by: me.id }); });
  await closeApp(A.app);
  fs.cpSync(path.join(a, "IndexedDB"), path.join(b, "IndexedDB"), { recursive: true });   // B holds the same data (as after joining)
  A = await launch(real(a)); await A.page.waitForSelector('[data-testid="signin"], .shell');
  expect((await ipc(A.page, "share.set", folder)).err).toBeUndefined();
  let B = await launch(real(b)); await B.page.waitForSelector('[data-testid="signin"], .shell');
  expect((await ipc(B.page, "share.set", folder)).err).toBeUndefined();
  await closeApp(B.app); await closeApp(A.app);
  return { a, b, folder, text };
}
const openSigned = async (dir) => { const X = await launch(real(dir)); await signIn(X.page, "Mara Example", "pass-12345"); await X.page.waitForSelector(".shell"); await X.page.waitForFunction(() => window.__mdTest.door.transport(), null, { timeout: 20000 }); return X; };
const syncN = async (page, n = 2) => { for (let i = 0; i < n; i++) await page.evaluate(() => window.__mdTest.door.sync()); };
const ownFile = (folder, page) => page.evaluate(() => window.md.share.get()).then(i => fs.readFileSync(path.join(folder, i.device + ".changes"), "utf8"));

test("Q67 “No” to another computer's restore: both Homes show the red “apart” note, the refusing Mac stops sending (and says so) until it takes the restore over in Settings; a new computer can't join meanwhile", async () => {
  const { a, b, folder, text } = await twoSharing("q67");
  let A = await openSigned(a);
  await A.page.evaluate(async (backup) => {
    const t = window.__mdTest; const tr = t.door.transport(); const me = t.door.records("person").find(p => p.name === "Mara Example");
    await t.door.sync(); await t.door.setTransport(null);
    await t.backups.restore(t.accounts.person(me.id), backup, true);
    await t.door.setTransport(tr, { all: true }); await t.door.sync();
  }, text);
  await closeApp(A.app);
  let B = await openSigned(b);
  await syncN(B.page);
  await B.page.click('.side [data-view="home"]');
  await B.page.getByTestId("home-restore").getByRole("button", { name: "No, keep this computer apart" }).click();
  const apartB = B.page.getByTestId("home-apart");
  // B381 (final round 4, deliberate change): Mara set up both Macs, so the note names the computers (it read “Mara Example refused Mara Example's restore”)
  await expect(apartB).toContainText(/Mara Example refused, on this computer, the restore of \d{1,2} [A-Z][a-z]+ \d{4} made on Mara Example's other computer — the computers are apart\./);
  await expect(apartB.getByTestId("home-apart-take")).toContainText("This computer stopped sending its changes");
  await syncN(B.page);
  expect(await ownFile(folder, B.page)).toContain("refused a restore");                    // the refusal itself still goes
  // a change made on B now waits (B still reads the folder)
  await B.page.evaluate(async () => { const t = window.__mdTest; const me = t.door.records("person").find(p => p.name === "Mara Example"); await t.door.apply({ recordType: "location", op: "create", data: { name: "Swab kit (DEMO)", kind: "bag" }, by: me.id }); await t.door.sync(); });
  expect(await ownFile(folder, B.page)).not.toContain("Swab kit (DEMO)");
  await expect(B.page.getByTestId("sync")).toHaveText(/^Apart · \d+ waiting$/);
  await closeApp(B.app);
  // the restoring Mac shows the same note, with how to undo it
  A = await openSigned(a); await syncN(A.page);
  await A.page.click('.side [data-view="home"]');
  await expect(A.page.getByTestId("home-apart")).toContainText("the computers are apart");
  await expect(A.page.getByTestId("home-apart-undo")).toHaveText(/^Restore today's backup to undo your restore/);
  await closeApp(A.app);
  // a new computer can't join while they are apart, and says why
  const C = await launch(real(tmp("md-ans-q67c-")));
  await C.app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, folder);
  await C.page.getByTestId("join-share").getByRole("button", { name: "Pick the shared folder…" }).click();
  await expect(C.page.getByTestId("join-share")).toContainText("This computer can't join yet.");
  await expect(C.page.getByTestId("join-share")).toContainText("Joining waits until it is settled.");
  await closeApp(C.app);
  // B takes it over in Settings › Sharing: together again, its waiting change goes out
  B = await openSigned(b);
  await B.page.click('.side [data-view="settings"]');
  await B.page.getByTestId("share-refused-restores").getByRole("button", { name: "Take it over" }).click();
  await B.page.click('.side [data-view="home"]');
  await expect(B.page.getByTestId("home-apart")).toHaveCount(0);
  await syncN(B.page);
  expect(await ownFile(folder, B.page)).toContain("Swab kit (DEMO)");
  await expect(B.page.getByTestId("sync")).not.toHaveText(/Apart/);
});

test("Q71 two Managers archive each other while the computers are apart: neither counts, Home asks every Manage person, “Keep both as they are” settles it", async () => {
  const { a, b } = await twoSharing("q71");
  // apart: each computer stops sharing for a moment, and each archives the other Manager
  let A = await openSigned(a);
  await A.page.evaluate(async () => { const t = window.__mdTest; await t.door.sync(); await t.door.setTransport(null); const mara = t.accounts.person(t.door.records("person").find(p => p.name === "Mara Example").id); const bea = t.door.records("person").find(p => p.name === "Bea Example"); await t.accounts.archive(mara, bea.id); });
  await closeApp(A.app);
  let B = await openSigned(b);
  await B.page.evaluate(async () => { const t = window.__mdTest; await t.door.setTransport(null); const bea = t.accounts.person(t.door.records("person").find(p => p.name === "Bea Example").id); const mara = t.door.records("person").find(p => p.name === "Mara Example"); await t.accounts.archive(bea, mara.id); });
  await closeApp(B.app);
  // they meet
  A = await openSigned(a); await syncN(A.page); await closeApp(A.app);
  B = await openSigned(b); await syncN(B.page, 3);
  const states = await B.page.evaluate(() => window.__mdTest.door.records("person").map(p => `${p.name}:${p.state}`).sort());
  expect(states).toEqual(["Bea Example:Active", "Mara Example:Active"]);
  await B.page.click('.side [data-view="home"]');
  const note = B.page.getByTestId("home-mutual");
  await expect(note).toContainText(/(Mara Example and Bea Example|Bea Example and Mara Example) archived each other while the computers were apart: decide/);
  await note.getByRole("button", { name: "Keep both as they are" }).click();
  await expect(note).toHaveCount(0);
});
