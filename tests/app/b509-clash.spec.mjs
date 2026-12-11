// B509 (Danny, 11 Dec 2026): the clash is made here by a late register line after a delete (two computers cannot be run in a program test); the store test covers both real orders.
import { test, expect, _electron as electron } from "@playwright/test";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { signIn } from "./sign-in.mjs";
test("B509 a delete that met a booking on another computer is named on Home, with its words", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "md-clash-"));
  const app = await electron.launch({ args: [path.resolve("apps/desktop"), "-ApplePersistenceIgnoreState", "YES"], env: { ...process.env, TZ: "Pacific/Port_Moresby", MD_TEST: "1", MD_USER_DATA: dir } });
  const page = await app.firstWindow(); await signIn(page, "Dr Ben Sample"); await page.waitForSelector(".shell");
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1240, 780));
  const r = await page.evaluate(async () => { const t = window.__mdTest; const ben = t.accounts.person("demo-p2"); const out = [];
    try { await t.register.setPin(ben, "482613", "482613"); } catch (e) { out.push("pin " + e.message); }
    try { await t.register.deleteDrug(ben, "demo-i5", { reason: "expired", myPin: "482613" }); } catch (e) { out.push("del " + e.message); }
    try { await t.door.apply({ recordType: "cdline", op: "create", data: { itemId: "demo-i5", kind: "in", qty: 1, reason: "late booking", how: "self", doctor: "demo-p2", witness: null }, by: "demo-p2" }); } catch (e) { out.push("line " + e.message); }
    out.push(JSON.stringify(t.register.deleteClashes())); return out; });
  expect(r.at(-1)).toContain("was deleted, but the Store and bags now show");
  await page.click(".logo");
  await expect(page.getByTestId("home-delete-clash")).toContainText("A delete and a booking met on two computers.");
  await app.close();
});
