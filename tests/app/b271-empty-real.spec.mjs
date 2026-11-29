// B271: a real side that was never set up (an empty nightly backup and a share.json with only this Mac's id, as Danny's real
// trial had on 29 Nov) shows “Set up this computer”, not “This computer's data couldn't be read”. A backup that holds changes
// still counts as proof of set-up (B230).
import { test, expect, _electron as electron } from "@playwright/test";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const DESKTOP = path.resolve("apps/desktop");
const CLEAN = { MD_TEST: "", MD_TRIAL: "", MD_APPDATA: "", MD_USER_DATA: "", MD_TEST_IDLE: "", MD_TEST_FILEVAULT: "", MD_TEST_EMPTY: "", MD_TEST_OFFLINE: "", MD_TEST_CARRY_SHORT: "" };
let app = null;
test.afterEach(async () => { if (app) await app.close().catch(() => {}); app = null; });
function folder(backup) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "md-b271-"));
  fs.mkdirSync(path.join(d, "backups"), { mode: 0o700 });
  fs.writeFileSync(path.join(d, "backups", "medical-suite-backup-2026-11-28.json"), JSON.stringify(backup, null, 1), { mode: 0o600 });
  fs.writeFileSync(path.join(d, "share.json"), JSON.stringify({ device: "mac-98f811b218" }), { mode: 0o600 });
  return d;
}
async function screen(d) {
  app = await electron.launch({ args: [DESKTOP, "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", ...CLEAN, MD_TEST: "1", MD_TRIAL: "1", MD_USER_DATA: d, MD_TEST_FILEVAULT: "on" } });
  const page = await app.firstWindow(); await page.waitForLoadState("domcontentloaded");
  await page.waitForFunction(() => /Set up this computer|couldn.t be read/.test(document.body.innerText), null, { timeout: 30000 });
  return page.evaluate(() => document.body.innerText);
}
test("B271 an empty backup and a share.json without a folder: set-up, not the recovery screen", async () => {
  const t = await screen(folder({ app: "MD", kind: "backup", dataVersion: 2, exportedAt: "2026-11-28T06:15:16.065Z", exportedBy: "program", data: { messages: [] } }));
  expect(t).toMatch(/Set up this computer/);
  expect(t).not.toMatch(/couldn.t be read/);
});
test("B271 (B230 kept) a backup that holds changes still means this computer was set up", async () => {
  const msg = { messageId: "mac-98f811b218~x1", at: Date.UTC(2026, 10, 28), by: "setup", app: "MD", recordType: "person", recordId: "p1", op: "create", data: { name: "Ann Example", level: "Manage" }, device: "mac-98f811b218" };
  const t = await screen(folder({ app: "MD", kind: "backup", dataVersion: 2, exportedAt: "2026-11-28T06:15:16.065Z", exportedBy: "program", side: "real", data: { messages: [msg] } }));
  expect(t).toMatch(/couldn.t be read/);
});
