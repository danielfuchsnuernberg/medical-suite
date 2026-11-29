// B127 (shared folder: only plain files are read; a pipe never freezes the program) and Gate 6 (safe window settings:
// sandbox, no Node, Content-Security-Policy sent with the page, no permissions, no new windows). Runs the real program.
import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os"; import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let app, page, dir;
async function launch(before) {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "md-test-"));
  if (before) before(dir);
  app = await electron.launch({ args: [path.join(ROOT, "apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, MD_TEST: "1", MD_USER_DATA: dir } });
  page = await app.firstWindow();
  await page.waitForLoadState("domcontentloaded");
}
test.afterEach(async () => { if (app) await app.close().catch(() => {}); app = null; });
const call = (what, arg) => page.evaluate(async ([w, a]) => { try { return { ok: await window.md.share[w](a) }; } catch (e) { return { err: String(e.message || e) }; } }, [what, arg]);
const within = (p, ms, label) => Promise.race([p, new Promise(res => setTimeout(() => res(label), ms))]);

test("B127 a pipe in the shared folder is not listed, not read and never freezes the program; this Mac's own file as a pipe is refused", async () => {
  const share = fs.mkdtempSync(path.join(os.tmpdir(), "md-share-"));
  await launch();
  const info = (await call("set", share)).ok;
  execFileSync("mkfifo", [path.join(share, "mac-1111111111.changes")]);             // another 'computer' file that is a pipe
  fs.writeFileSync(path.join(share, "mac-2222222222.changes"), JSON.stringify({ messageId: "x1", recordType: "line", op: "set", recordId: "l1" }) + "\n");
  expect((await call("list")).ok).toEqual(["mac-2222222222.changes"]);
  const r = await within(call("read", "mac-1111111111.changes"), 4000, "NO ANSWER");
  expect(r).toEqual({ err: expect.stringMatching(/Only plain files in the shared folder are read/) });
  execFileSync("mkfifo", [path.join(share, info.device + ".changes")]);              // this computer's own file is a pipe
  const w = await within(call("append", JSON.stringify({ messageId: "a", recordType: "b", op: "c" })), 4000, "NO ANSWER");
  expect(w).toEqual({ err: expect.stringMatching(/not a plain file: refused/) });
  expect(await within(app.evaluate(() => "main answers"), 3000, "main frozen")).toBe("main answers");
  expect(await within(page.evaluate(() => "screen answers"), 3000, "screen frozen")).toBe("screen answers");
});

test("B127 one write over the per-line limit is refused by the program; a hand-edited device name in share.json never becomes a path", async () => {
  const share = fs.mkdtempSync(path.join(os.tmpdir(), "md-share-"));
  await launch((d) => fs.writeFileSync(path.join(d, "share.json"), JSON.stringify({ device: "../../escaped", folder: share })));
  const info = (await call("get")).ok;
  expect(info.device).toMatch(/^mac-[0-9a-f]{10}$/);
  expect((await call("append", JSON.stringify({ messageId: "a", recordType: "b", op: "c", data: { x: "y".repeat(1_000_000) } }))).err).toMatch(/Not change messages/);
  expect((await call("append", JSON.stringify({ messageId: "a", recordType: "b", op: "c" }))).err).toBeUndefined();
  expect(fs.readdirSync(share)).toEqual([info.device + ".changes"]);
  expect(fs.existsSync(path.join(path.dirname(share), "escaped.changes"))).toBe(false);
});

test("Gate 6 the window: sandbox on, no Node, separate worlds; CSP header applies; permissions denied; no new windows or navigation", async () => {
  await launch();
  const prefs = await app.evaluate(({ BrowserWindow }) => { const p = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences(); return { sandbox: p.sandbox, contextIsolation: p.contextIsolation, nodeIntegration: p.nodeIntegration, webviewTag: p.webviewTag }; });
  expect(prefs).toEqual({ sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false });
  expect(await page.evaluate(() => typeof require === "undefined" && typeof process === "undefined")).toBe(true);
  // base-uri 'none' is only in the header (index.html's own policy has no base-uri): a <base> is ignored and reported
  const base = await page.evaluate(() => new Promise(res => {
    const before = document.baseURI; let blocked = "";
    document.addEventListener("securitypolicyviolation", (e) => { blocked = e.violatedDirective; });
    const b = document.createElement("base"); b.href = "https://example.org/"; document.head.appendChild(b);
    setTimeout(() => { const after = document.baseURI; b.remove(); res({ same: before === after, blocked }); }, 300);
  }));
  expect(base).toEqual({ same: true, blocked: "base-uri" });
  expect(await page.evaluate(() => Notification.requestPermission())).toBe("denied");
  expect(await page.evaluate(() => window.open("about:blank") === null)).toBe(true);
  const url = page.url();
  await page.evaluate(() => { location.href = "https://example.org/"; });
  await page.waitForTimeout(500);
  expect(page.url()).toBe(url);
  expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
});
