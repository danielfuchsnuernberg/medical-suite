// Program tests only (round 5, B237/B240): writes a store exactly where versions up to 143d8e6 kept it, in a page under
// file:// (Chromium files the database "reach-medical-suite" under the file:// address), with the same three parts
// (changes, outbox, meta). It adds to what is there (as the older version did when it was opened again).
// Run with Electron: electron hostile5-oldstore.cjs <data folder> <json file: { changes: [], outbox: [ids], meta: {} }>
const { app, BrowserWindow } = require("electron");
const fs = require("fs"); const path = require("path"); const os = require("os");
const [dir, file] = process.argv.slice(-2);
app.setPath("userData", dir);
app.whenReady().then(async () => {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const page = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "md-h5-oldpage-")), "index.html");
  fs.writeFileSync(page, "<!doctype html><title>old</title>");
  const w = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
  await w.loadFile(page);
  const r = await w.webContents.executeJavaScript(`new Promise((res) => {
    const data = ${JSON.stringify(data)};
    const o = indexedDB.open("reach-medical-suite", 1);
    o.onupgradeneeded = () => { const db = o.result; db.createObjectStore("changes", { keyPath: "messageId" }); db.createObjectStore("outbox"); db.createObjectStore("meta"); };
    o.onerror = () => res("open failed: " + o.error);
    o.onsuccess = () => { const db = o.result, tx = db.transaction(["changes", "outbox", "meta"], "readwrite");
      for (const c of data.changes || []) tx.objectStore("changes").put(c);
      for (const id of data.outbox || []) tx.objectStore("outbox").put(true, id);
      for (const [k, v] of Object.entries(data.meta || {})) tx.objectStore("meta").put(v, k);
      tx.oncomplete = () => { db.close(); res("ok"); }; tx.onerror = () => res("write failed: " + tx.error); };
  })`);
  w.destroy();
  process.stdout.write(r + "\n");
  setTimeout(() => app.exit(r === "ok" ? 0 : 1), 300);
});
