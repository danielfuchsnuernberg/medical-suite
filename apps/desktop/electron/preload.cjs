// What the screens get: which platform, whether this is a program test, and the backups folder (F13.1; main.cjs checks every name).
const { contextBridge, ipcRenderer, webUtils } = require("electron");
// MD5 (F20): the Library. A file comes in only as a File a person picked or dropped (its path never reaches the screens).
const lib = (name) => (...a) => ipcRenderer.invoke("library:" + name, ...a);
const library = { stage: (files) => ipcRenderer.invoke("library:stage", Array.from(files).map(f => webUtils.getPathForFile(f)).filter(Boolean)),
  ...Object.fromEntries(["store", "storeBytes", "status", "fetch", "push", "size", "read", "open", "openLink", "saveCopy", "print", "canMakePdf", "makePdf", "forget"].map(n => [n, lib(n)])) };
contextBridge.exposeInMainWorld("md", { platform: process.platform, test: process.argv.includes("--md-test"), testOffline: process.argv.includes("--md-test-offline"), testEmpty: process.argv.includes("--md-test-empty"), trial: process.argv.includes("--md-trial"),
  // B425: this program runs translated (the Intel build on an Apple-chip Mac): the screens show a red band
  translated: process.argv.includes("--md-translated"),
  // Q70 = A: the unpacked program (started from the source folder, not in test mode): real data never opens in it
  source: process.argv.includes("--md-source"),
  // Q56 = A: program tests only: the idle sign-out in milliseconds ({ total, notice }); null = 15 minutes, notice at 14
  testIdle: (() => { const m = process.argv.includes("--md-test") ? /^--md-test-idle=(\d+):(\d+)$/.exec(process.argv.find(a => a.startsWith("--md-test-idle=")) || "") : null; return m ? { total: Number(m[1]), notice: Number(m[2]) } : null; })(),
  // Q57 = A: whether the real side may open (FileVault on this Mac; main.cjs asks /usr/bin/fdesetup)
  security: { fileVault: () => ipcRenderer.invoke("security:filevault") },
  // F13.1: the backups folder on this computer (main.cjs checks every name)
  backups: { list: () => ipcRenderer.invoke("backups:list"), save: (name, text) => ipcRenderer.invoke("backups:save", name, text), read: (name) => ipcRenderer.invoke("backups:read", name) },
  // B183: whether this computer was set up (kept by main.cjs outside the screens' database)
  installed: { get: () => ipcRenderer.invoke("installed:get"), mark: () => ipcRenderer.invoke("installed:mark") },
  // B237: the older version's data (read by main.cjs through Chromium), and the screens' report once it is written here
  carry: { get: () => ipcRenderer.invoke("carry:get"), done: (report) => ipcRenderer.invoke("carry:done", report), when: () => ipcRenderer.invoke("carry:when") },
  // B272: a sign-out being written holds the window open until it is on disk
  writing: (busy) => ipcRenderer.send("md:writing", busy === true),
  // B275: a write of this computer's data failed (the disk is full or can't be written): main refuses every reload from now on,
  // and the screens' "Quit the program" button
  storage: { failed: () => ipcRenderer.send("md:storage-failed"), quit: () => ipcRenderer.invoke("md:quit"),
    // B323: whether the disk where the data is is (nearly) full
    low: () => ipcRenderer.invoke("md:disk-low") },
  // B321: the sign-out mark main keeps outside the database (signedOut waits until it is made); stayKept once "stay signed in"
  // was saved after a sign-in; stayOk: whether "stay signed in" may be honoured at this start
  session: { signedOut: () => ipcRenderer.sendSync("md:signed-out") === true, stayKept: () => ipcRenderer.sendSync("md:stay-kept") === true, stayOk: () => ipcRenderer.invoke("md:stay-ok") },
  library,
  // Q73 = A: the controlled-drug register printed or saved as a PDF (main.cjs loads the page with scripts off)
  print: { register: (how, html, footer, fileName) => ipcRenderer.invoke("register:print", how, html, footer, fileName) },
  // B79: the DEMO / real switch, and the shared folder (main.cjs writes only this computer's own file)
  mode: { get: () => ipcRenderer.invoke("mode:get"), set: (m) => ipcRenderer.invoke("mode:set", m) },
  share: { get: () => ipcRenderer.invoke("share:get"), pick: () => ipcRenderer.invoke("share:pick"), forget: () => ipcRenderer.invoke("share:forget"),
    list: () => ipcRenderer.invoke("share:list"), read: (name) => ipcRenderer.invoke("share:read", name), append: (text) => ipcRenderer.invoke("share:append", text),
    ...(process.argv.includes("--md-test") ? { set: (folder) => ipcRenderer.invoke("share:set", folder) } : {}) } });
