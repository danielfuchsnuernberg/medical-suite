// Q70 = A (30 Nov 2026): real data opens only in the installed program. The installed (packaged) program, started on the real side
// outside test mode, opens it (on a throwaway folder here): set-up, or the FileVault screen as this Mac's own answer says. Since
// Q70 this is also where gate 5's "no setting forces the FileVault answer outside test mode" is checked (the unpacked program
// refuses the real side before asking). Skipped when no app has been built (`npm run dist:mac -w apps/desktop`).
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os"; import { fileURLToPath } from "node:url"; import { execFileSync, execFile } from "node:child_process";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const APP = path.join(ROOT, "apps/desktop/release/mac-universal/REACH Medical Suite.app");
let exe = null, copyDir = null;
test.setTimeout(180000);
// as in b60-packaged: a copy in the temporary folder with only the Node-debugger fuse switched back on, so Playwright can drive it
test.beforeAll(async () => {
  if (!fs.existsSync(APP)) return;
  const { flipFuses, FuseVersion, FuseV1Options } = createRequire(import.meta.url)("@electron/fuses");
  copyDir = fs.mkdtempSync(path.join(os.tmpdir(), "md-pkg-q70-"));
  const copy = path.join(copyDir, "REACH Medical Suite.app");
  execFileSync("/usr/bin/ditto", [APP, copy]);
  await flipFuses(copy, { version: FuseVersion.V1, resetAdHocDarwinSignature: true, [FuseV1Options.EnableNodeCliInspectArguments]: true });
  exe = path.join(copy, "Contents/MacOS/REACH Medical Suite");
});
test.afterAll(() => { if (copyDir) fs.rmSync(copyDir, { recursive: true, force: true }); });

test("Q70 the installed program opens the real side (outside test mode, FileVault as this Mac says; no setting forces it)", async () => {
  test.skip(!exe, "no packaged app built");
  const said = await new Promise((res) => execFile("/usr/bin/fdesetup", ["status"], (e, out) => res(String(out))));
  const on = /FileVault is On\./.test(said) || /Encryption in progress/i.test(said);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "md-pkg-q70d-"));
  const env = { ...process.env, MD_TRIAL: "1", MD_USER_DATA: dir, MD_TEST_FILEVAULT: on ? "off" : "on" }; delete env.MD_TEST;
  const app = await electron.launch({ executablePath: exe, env });
  try {
    const page = await app.firstWindow();
    expect(await app.evaluate(({ app }) => app.isPackaged)).toBe(true);
    await expect(page.getByTestId(on ? "setup" : "filevault-off")).toBeVisible({ timeout: 30000 });
    await expect(page.getByTestId("real-refused")).toHaveCount(0);
    expect(await page.evaluate(() => ({ trial: window.md.trial, source: window.md.source }))).toEqual({ trial: true, source: false });
  } finally { await app.close().catch(() => {}); }
});
