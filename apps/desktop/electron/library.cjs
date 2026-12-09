// MD5 Medical Library (F20): the shelf. The files themselves, kept by this program and never by iCloud alone:
//   userData/library/files/<sha256>   this computer's copy, read-only
//   <shared folder>/library/<sha256>  one copy for the other computers, written once
// A file is named by the SHA-256 of its bytes, so a damaged or swapped copy is noticed before it is used. The screens
// never pass a path: files come in as the File objects a person picked or dropped (preload.cjs), and go out by hash.
// Nothing here loads Electron until `register` is called, so the sorting rules can be unit tested.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MAX_FILE = 4 * 1000 * 1000 * 1000;
const MAX_READ = 220 * 1000 * 1000;     // handed to the screens whole (PDF pages, words, printing); bigger only streams
const MAX_BYTES_IN = 8 * 1000 * 1000;   // words of a file, sent by the screens
const HASH = /^[0-9a-f]{64}$/;
const MIME = {
  pdf: "application/pdf", mp4: "video/mp4", m4v: "video/mp4", mov: "video/mp4", webm: "video/webm", jpg: "image/jpeg", jpeg: "image/jpeg",
  png: "image/png", gif: "image/gif", webp: "image/webp", heic: "image/heic", mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav",
};
const ZIPPED = new Set(["docx", "xlsx", "pptx", "pages", "numbers", "key"]);
const OLD_OFFICE = new Set(["doc", "xls", "ppt"]);
const TEXT = new Set(["txt", "csv", "rtf"]);
const APP_FOR = { doc: "Pages", docx: "Pages", pages: "Pages", xls: "Numbers", xlsx: "Numbers", numbers: "Numbers", ppt: "Keynote", pptx: "Keynote", key: "Keynote" };

const extOf = (name) => { const m = /\.([a-z0-9]{1,8})$/i.exec(String(name)); return m ? m[1].toLowerCase() : ""; };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);   // never "constructor" or "__proto__" (B458)
const allowed = (ext) => own(MIME, ext) || ZIPPED.has(ext) || OLD_OFFICE.has(ext) || TEXT.has(ext);

/** Gate 4: the first bytes must be what the name says, and never a program. Returns why not, or null. */
function sniffProblem(ext, head) {
  if (!allowed(ext)) return ext ? `The Library doesn't take .${ext} files (no programs, scripts or installers).` : "A file without an ending (like .pdf) can't be added.";
  const at = (i, s) => head.length >= i + s.length && head.subarray(i, i + s.length).toString("latin1") === s;
  const hex = head.subarray(0, 4).toString("hex");
  if (at(0, "MZ") || at(0, "#!") || at(0, "\x7fELF") || ["feedface", "feedfacf", "cefaedfe", "cffaedfe", "cafebabe"].includes(hex)) return "This is a program, not a document. The Library doesn't take programs.";
  let ok;
  if (ext === "pdf") ok = at(0, "%PDF-");
  else if (ZIPPED.has(ext)) ok = at(0, "PK\x03\x04");
  else if (OLD_OFFICE.has(ext)) ok = hex === "d0cf11e0";
  else if (["mp4", "m4v", "m4a", "heic"].includes(ext)) ok = at(4, "ftyp");
  else if (ext === "mov") ok = ["ftyp", "moov", "mdat", "wide", "free", "skip"].some(s => at(4, s));
  else if (ext === "webm") ok = hex === "1a45dfa3";
  else if (ext === "jpg" || ext === "jpeg") ok = hex.startsWith("ffd8ff");
  else if (ext === "png") ok = hex === "89504e47";
  else if (ext === "gif") ok = at(0, "GIF8");
  else if (ext === "webp") ok = at(0, "RIFF") && at(8, "WEBP");
  else if (ext === "wav") ok = at(0, "RIFF") && at(8, "WAVE");
  else if (ext === "mp3") ok = at(0, "ID3") || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0);
  else if (ext === "rtf") ok = at(0, "{\\rtf");
  else ok = !head.includes(0) || hex.startsWith("fffe") || hex.startsWith("feff");   // txt, csv
  return ok ? null : `This isn't really a .${ext} file: what is inside doesn't match the name.`;
}
/** A name that is safe as a file name on Mac and Windows. */
const safeName = (name) => {
  const n = String(name).replace(/(?![\u200c\u200d])[\p{Cf}\u2028\u2029\u034f\u115f\u1160\u17b4\u17b5\u2800\u3164\uffa0]/gu, "")
    .replace(/[\u0000-\u001f\u007f-\u009f/\\:*?"<>|]+/g, " ").replace(/\s+/g, " ").replace(/^[. ]+/, "").trim().slice(0, 100) || "file";
  return /^(con|prn|aux|nul|com\d|lpt\d) *(\.|$)/i.test(n) ? `_${n}` : n;   // names Windows keeps for itself
};

function register({ app, ipcMain, protocol, shell, dialog, BrowserWindow, realOnly, shareInfo, TEST }) {
  const base = () => path.join(app.getPath("userData"), "library");
  const shelf = () => { const d = path.join(base(), "files"); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); return d; };
  const mine = (hash) => path.join(shelf(), hash);
  const shared = () => {
    const { folder } = shareInfo(); if (!folder) return null;
    const d = path.join(folder, "library");
    try { fs.mkdirSync(d, { recursive: true }); return fs.lstatSync(d).isDirectory() ? d : null; } catch { return null; }
  };
  const plain = (p) => { try { const s = fs.lstatSync(p); return s.isFile() ? s : null; } catch { return null; } };
  const needHash = (h) => { if (typeof h !== "string" || !HASH.test(h)) throw new Error("Not a Library file."); return h; };
  const handle = (name, fn) => ipcMain.handle("library:" + name, realOnly(fn));
  const words = (e) => e && e.code === "ENOSPC" ? "This computer's disk is full. Free some space, then try again." : "This computer couldn't store the file.";

  /** Copies `from` to `to` through a temporary file, working out the hash of the bytes written. */
  async function copyHashed(from, toDir, name) {
    const tmp = path.join(toDir, `.tmp-${crypto.randomBytes(6).toString("hex")}`);
    const hash = crypto.createHash("sha256");
    const { Transform } = require("stream"), { pipeline } = require("stream/promises");
    let size = 0;
    try {
      await pipeline(fs.createReadStream(from, { flags: fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0) }),
        new Transform({ transform(c, _e, cb) { size += c.length; if (size > MAX_FILE) return cb(new Error("too big")); hash.update(c); cb(null, c); } }),
        fs.createWriteStream(tmp, { flags: "wx", mode: 0o600 }));
      const h = hash.digest("hex");
      const to = path.join(toDir, name ?? h);
      return { tmp, to, hash: h, size };
    } catch (e) { try { fs.unlinkSync(tmp); } catch { /* none */ } throw e; }
  }
  const keep = (tmp, to) => {
    if (plain(to)) { fs.unlinkSync(tmp); return; }                     // written once
    fs.chmodSync(tmp, 0o400); fs.renameSync(tmp, to);
  };
  // a copy is checked against its name once per run, and again whenever it changed on disk
  const checked = new Map();
  async function isGood(hash) {
    const p = mine(hash), s = plain(p); if (!s) return false;
    const mark = `${s.size}:${s.mtimeMs}`;
    if (checked.get(hash) === mark) return true;
    const h = crypto.createHash("sha256");
    for await (const c of fs.createReadStream(p)) h.update(c);
    if (h.digest("hex") !== hash) { try { fs.chmodSync(p, 0o600); fs.unlinkSync(p); } catch { /* left; never used */ } checked.delete(hash); return false; }
    checked.set(hash, mark); return true;
  }
  async function send(hash) {
    const d = shared(); if (!d || !plain(mine(hash))) return false;
    const to = path.join(d, hash);
    if (plain(to) || plain(path.join(d, `.${hash}.icloud`))) return false;
    const c = await copyHashed(mine(hash), d, hash);
    if (c.hash !== hash) { fs.unlinkSync(c.tmp); return false; }
    fs.renameSync(c.tmp, to);
    return true;
  }

  // ── coming in ──
  const staged = new Map();
  const added = new Set();   // stored by this run: its record may not be saved yet, so "forget" leaves it alone
  const headOf = (file, size) => { const head = Buffer.alloc(Math.min(4096, size)); const fd = fs.openSync(file, "r"); try { fs.readSync(fd, head, 0, head.length, 0); } finally { fs.closeSync(fd); } return head; };
  handle("stage", (_e, paths) => {
    if (!Array.isArray(paths) || paths.length > 200) throw new Error("At most 200 files at once.");
    return paths.map(p => {
      const name = path.basename(String(p || ""));
      const no = (why) => ({ name, why });
      let real, st;
      try { real = fs.realpathSync(p); st = fs.statSync(real); } catch { return no("This file can't be read."); }
      const ext = extOf(name);
      if (st.isDirectory()) return no(own(APP_FOR, ext) ? `Save this as a single file first: open it in ${APP_FOR[ext]}, then File › Advanced › Change File Type › Single File.` : "A folder can't be added; add the files in it.");
      if (!st.isFile()) return no("This file can't be read.");
      if (st.size === 0) return no("This file is empty.");
      if (st.size > MAX_FILE) return no("Files over 4 GB can't be added.");
      let head; try { head = headOf(real, st.size); } catch { return no("This file can't be read."); }
      const why = sniffProblem(ext, head); if (why) return no(why);
      const token = crypto.randomBytes(12).toString("hex");
      staged.set(token, { real, name, ext });
      return { token, name, ext, size: st.size };
    });
  });
  handle("store", async (_e, token) => {
    const s = staged.get(token); if (!s) throw new Error("Pick the file again.");
    let c, why;
    try {
      c = await copyHashed(s.real, shelf());
      // what is kept is what is checked: the file may have changed since it was chosen (B455)
      why = c.size === 0 ? "This file is empty now." : sniffProblem(s.ext, headOf(c.tmp, c.size));
      if (why) fs.unlinkSync(c.tmp);
      else { added.add(c.hash); keep(c.tmp, c.to); await send(c.hash).catch(() => false); }   // not reachable now: sent after the next sync
    } catch (e) { throw new Error(words(e)); }
    if (why) throw new Error(why);
    return { hash: c.hash, size: c.size };
  });
  async function storeBytes(bytes) {
    const hash = crypto.createHash("sha256").update(bytes).digest("hex");
    const to = mine(hash);
    added.add(hash);
    if (!plain(to)) { const tmp = to + ".tmp-" + crypto.randomBytes(4).toString("hex"); fs.writeFileSync(tmp, bytes, { flag: "wx", mode: 0o600 }); keep(tmp, to); }
    await send(hash).catch(() => false);
    return { hash, size: bytes.length };
  }
  handle("storeBytes", (_e, data) => {
    const bytes = Buffer.from(data);
    if (!bytes.length || bytes.length > MAX_BYTES_IN) throw new Error("Not a file to keep.");
    return storeBytes(bytes);
  });

  // ── where is it, and fetching ──
  const where = (hash) => {
    if (plain(mine(hash))) return "here";
    const d = shared(); if (!d) return "nofolder";
    if (plain(path.join(d, hash))) return "shared";
    return plain(path.join(d, `.${hash}.icloud`)) ? "cloud" : "missing";
  };
  handle("status", (_e, hashes) => Object.fromEntries((Array.isArray(hashes) ? hashes : []).slice(0, 20000).filter(h => HASH.test(String(h))).map(h => [h, where(h)])));
  handle("fetch", async (_e, h) => {
    const hash = needHash(h);
    if (await isGood(hash)) return { ok: true };
    const at = where(hash);
    if (at === "nofolder") return { ok: false, why: "This file isn't on this computer yet, and the shared folder can't be reached. Connect to the internet, then open it again." };
    if (at === "cloud") {
      if (process.platform === "darwin") require("child_process").execFile("/usr/bin/brctl", ["download", path.join(shared(), `.${hash}.icloud`)], () => {});
      return { ok: false, why: "This file is still in iCloud. With internet it downloads now; open it again in a minute." };
    }
    if (at !== "shared") return { ok: false, why: "This file hasn't arrived yet. It comes from the computer that added it, once that computer is online." };
    try {
      const c = await copyHashed(path.join(shared(), hash), shelf(), hash);
      if (c.hash !== hash) { fs.unlinkSync(c.tmp); return { ok: false, why: "The copy in the shared folder is damaged or still arriving. Try again later." }; }
      keep(c.tmp, c.to);
      return { ok: true };
    } catch (e) { return { ok: false, why: e && e.code === "ENOSPC" ? words(e) : "This file can't be read from the shared folder now. Check the internet, then open it again." }; }
  });
  /** After each sync: put back into the shared folder what it has lost (or never got). */
  handle("push", async (_e, hashes) => {
    let n = 0;
    for (const h of (Array.isArray(hashes) ? hashes : []).slice(0, 20000)) if (HASH.test(String(h)) && plain(mine(h))) n += (await send(h).catch(() => false)) ? 1 : 0;
    return n;
  });
  handle("size", () => fs.readdirSync(shelf()).reduce((n, f) => n + (HASH.test(f) ? plain(path.join(shelf(), f))?.size ?? 0 : 0), 0));

  // ── going out ──
  const good = async (h) => { const hash = needHash(h); if (!(await isGood(hash))) throw new Error("This file isn't on this computer."); return hash; };
  handle("read", async (_e, h) => {
    const hash = await good(h);
    if (plain(mine(hash)).size > MAX_READ) throw new Error("This file is too big to show here. Open it in its own app.");
    return fs.promises.readFile(mine(hash));
  });
  const named = (name, ext) => { const e = String(ext).toLowerCase(); if (!allowed(e)) throw new Error("Not a Library file."); return `${safeName(name)}.${e}`; };
  /** "Open in its own app": a copy with its real name, in the program's own folder (cleared at every start). */
  handle("open", async (_e, h, name, ext) => {
    const hash = await good(h), file = named(name, ext);
    const dir = path.join(base(), "open", hash.slice(0, 12)); fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const to = path.join(dir, file);
    if (!plain(to)) { await fs.promises.copyFile(mine(hash), to); fs.chmodSync(to, 0o400); }
    if (TEST) { global.__mdLibOpened = to; return true; }
    const err = await shell.openPath(to);
    if (err) throw new Error(`No app on this computer opens .${ext} files. Use “Save a copy”.`);
    return true;
  });
  handle("openLink", async (_e, url) => {
    const u = new URL(String(url));
    if (u.protocol !== "https:" || u.username || u.password) throw new Error("Only https links open.");
    if (TEST) { global.__mdLibLink = u.href; return true; }
    await shell.openExternal(u.href); return true;
  });
  handle("saveCopy", async (e, h, name, ext) => {
    const hash = await good(h), file = named(name, ext);
    let to;
    if (TEST) { const d = path.join(app.getPath("userData"), "downloads"); fs.mkdirSync(d, { recursive: true }); to = path.join(d, file); }
    else {
      const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender), { title: "Save a copy", defaultPath: path.join(app.getPath("documents"), file) });
      if (r.canceled || !r.filePath) return { done: false };
      to = r.filePath;
    }
    try { fs.rmSync(to, { force: true }); await fs.promises.copyFile(mine(hash), to); fs.chmodSync(to, 0o600); } catch (err) { throw new Error(words(err)); }
    return { done: true, file: path.basename(to) };
  });

  // ── printing: the screens draw each page; the footer (and the "Superseded" stamp) is printed with it ──
  const printPages = new Map();
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  handle("print", async (_e, job) => {
    const { pages, text, footer, superseded, landscape } = job || {};
    if (typeof footer !== "string" || footer.length > 300) throw new Error("Not a footer.");
    const imgs = Array.isArray(pages) ? pages : [];
    if (imgs.length > 300 || imgs.some(p => typeof p !== "string" || !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(p))) throw new Error("Not pages to print.");
    if (!imgs.length && (typeof text !== "string" || text.length > 2_000_000)) throw new Error("Nothing to print.");
    const stamp = superseded ? `<div class="stamp">Superseded</div>` : "";
    const foot = `<div class="foot">${esc(footer)}</div>`;
    const body = imgs.length ? imgs.map(p => `<section><div class="sheet"><img src="${p}" alt="">${stamp}</div>${foot}</section>`).join("") : `<div class="text">${stamp}<pre>${esc(text)}</pre></div><div class="foot fixed">${esc(footer)}</div>`;
    const html = `<!doctype html><meta charset="utf-8"><title>Print</title><style>
@page{size:A4 ${landscape ? "landscape" : "portrait"};margin:8mm}*{margin:0;padding:0}body{font:9pt -apple-system,system-ui,sans-serif;color:#000}
section{height:${landscape ? "190mm" : "277mm"};display:flex;flex-direction:column;break-after:page;overflow:hidden}section:last-child{break-after:auto}
.sheet{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;position:relative}img{max-width:100%;max-height:100%;object-fit:contain}
.foot{text-align:center;font-size:8pt;padding-top:2mm}.fixed{position:fixed;bottom:0;left:0;right:0}pre{white-space:pre-wrap;word-break:break-word;font:10pt ui-monospace,monospace;padding-bottom:10mm}
.stamp{position:absolute;top:40%;left:0;right:0;text-align:center;font-size:56pt;font-weight:700;color:rgba(200,0,0,.45);transform:rotate(-24deg);text-transform:uppercase}</style><body>${body}`;
    if (TEST) { global.__mdLibPrint = { pages: imgs.length, footer, superseded: !!superseded, html: html.replace(/data:image[^"]+/g, "data:…") }; return { done: true }; }
    const token = crypto.randomBytes(12).toString("hex");
    printPages.set(token, html);
    const w = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, devTools: false } });
    try {
      await w.loadURL(`libfile://print/${token}`);
      const r = await new Promise((res) => w.webContents.print({ silent: false, printBackground: true, landscape: !!landscape }, (ok, why) => res({ ok, why })));
      return { done: r.ok === true, why: r.ok ? "" : String(r.why || "") };
    } finally { printPages.delete(token); try { if (!w.isDestroyed()) w.destroy(); } catch { /* gone */ } }
  });

  // ── PDF copies of Office and Apple files, made by Pages, Numbers and Keynote on a Mac ──
  let making = Promise.resolve();
  const canMakePdf = () => TEST ? process.env.MD_TEST_PDFCOPY !== "none" : process.platform === "darwin" && ["Pages", "Numbers", "Keynote"].every(a => [a, `${a} Creator Studio`].some(n => fs.existsSync(`/Applications/${n}.app`)));   // either generation of Apple's apps
  handle("canMakePdf", () => canMakePdf());
  handle("makePdf", (_e, h, ext) => {
    const job = making.then(async () => {
      const hash = await good(h), appName = own(APP_FOR, String(ext)) ? APP_FOR[String(ext)] : null;
      if (!appName || !canMakePdf()) return { ok: false };
      if (TEST) {                                   // program tests never drive Pages, Numbers or Keynote
        if (process.env.MD_TEST_PDFCOPY === "fail") return { ok: false };
        return { ok: true, ...(await storeBytes(Buffer.from(TEST_PDF))) };
      }
      const dir = fs.mkdtempSync(path.join(app.getPath("temp"), "md-pdf-"));
      try {
        // a name of its own, so the program finds (and closes) only its own document, never one of the user's
        const stem = `md-copy-${hash.slice(0, 16)}`, from = path.join(dir, `${stem}.${ext}`), to = path.join(dir, "copy.pdf");
        await fs.promises.copyFile(mine(hash), from); fs.chmodSync(from, 0o600);
        const run = (cmd, args, timeout) => new Promise((res, rej) => require("child_process").execFile(cmd, args, { timeout }, (err) => err ? rej(err) : res()));
        const osa = (lines, args, timeout) => run("/usr/bin/osascript", [...lines.flatMap(l => ["-e", l]), ...args], timeout);
        // Found with the real apps (9 Dec): AppleScript's own "open" can't start a closed app and gives no document back,
        // so macOS opens the file (like a double click, in the background) and the script waits for it to appear.
        await run("/usr/bin/open", ["-g", "-a", appName, from], 30000);
        try {
          await osa(["on run argv", "set t to POSIX file (item 1 of argv)", "set stem to item 2 of argv", `tell application "${appName}"`,
            "set d to missing value", "repeat 150 times", "repeat with x in documents", "if (name of x) starts with stem then set d to contents of x", "end repeat",
            "if d is not missing value then exit repeat", "delay 0.4", "end repeat", 'if d is missing value then error "the file did not open"',
            "export d to t as PDF", "close d saving no", "end tell", "end run"], [to, stem], 100000);
        } catch (err) {      // never leave the copy open behind
          await osa(["on run argv", "with timeout of 5 seconds", `tell application "${appName}" to close (every document whose name starts with (item 1 of argv)) saving no`, "end timeout", "end run"], [stem], 8000).catch(() => {});
          throw err;
        }
        const bytes = await fs.promises.readFile(to);
        if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-" || bytes.length > MAX_READ) return { ok: false };
        return { ok: true, ...(await storeBytes(bytes)) };
      } catch { return { ok: false }; } finally { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temp */ } }
    });
    making = job.catch(() => {});
    return job;
  });

  /** F20.10, B463, B464 (Danny, 9 Dec: A): the files of entries deleted for good are wiped 3 days after this computer
   *  first saw them gone, because the records can still take a delete back. `hashes` is the whole list as it is now (the
   *  store works it out): one that has left the list (the entry is back) starts again from nothing. Nothing else removes. */
  const WIPE_AFTER = 3 * 24 * 60 * 60 * 1000;
  const goneFile = () => path.join(base(), "gone.json");
  handle("forget", (_e, hashes) => {
    let seen = {}; try { seen = JSON.parse(fs.readFileSync(goneFile(), "utf8")) || {}; } catch { /* none yet */ }
    const next = {}, now = Date.now();
    let d;                                  // looked up only to wipe: looking makes the folder
    let n = 0;
    for (const h of (Array.isArray(hashes) ? hashes : []).slice(0, 20000)) {
      if (!HASH.test(String(h))) continue;
      const since = Number(seen[h]) > 0 && Number(seen[h]) <= now ? Number(seen[h]) : now;
      if (added.has(h) || now - since < WIPE_AFTER) { next[h] = since; continue; }
      try { fs.rmSync(path.join(base(), "open", h.slice(0, 12)), { recursive: true, force: true }); } catch { /* in use; cleared at the next start */ }
      if (d === undefined) d = shared();
      for (const p of [mine(h), d && path.join(d, h)]) if (p && plain(p)) { try { fs.chmodSync(p, 0o600); fs.unlinkSync(p); n++; } catch { next[h] = since; } }
      checked.delete(h);
    }
    if (JSON.stringify(next) !== JSON.stringify(seen)) { fs.mkdirSync(base(), { recursive: true }); fs.writeFileSync(goneFile(), JSON.stringify(next)); }
    return n;
  });

  /** libfile://f/<hash>.<ext>: this computer's copy, read-only, for the photo, video and sound previews. */
  const serve = async (req) => {
    const no = (status) => new Response("", { status });
    let u; try { u = new URL(req.url); } catch { return no(400); }
    if (u.host === "print") {
      const html = printPages.get(u.pathname.slice(1));
      return html ? new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'", "Cache-Control": "no-store" } }) : no(404);
    }
    const m = /^\/([0-9a-f]{64})\.([a-z0-9]{1,8})$/.exec(u.pathname);
    if (u.host !== "f" || !m || !MIME[m[2]]) return no(404);
    try { realOnly(() => true)(); } catch { return no(403); }
    if (!(await isGood(m[1]))) return no(404);
    const file = mine(m[1]), size = plain(file).size;
    const headers = { "Content-Type": MIME[m[2]], "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'", "Accept-Ranges": "bytes", "Cache-Control": "no-store" };
    const { Readable } = require("stream");
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
    if (range && (range[1] || range[2])) {
      const from = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      const to = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      if (from > to || from >= size) return new Response("", { status: 416, headers: { "Content-Range": `bytes */${size}` } });
      return new Response(Readable.toWeb(fs.createReadStream(file, { start: from, end: to })), { status: 206, headers: { ...headers, "Content-Range": `bytes ${from}-${to}/${size}`, "Content-Length": String(to - from + 1) } });
    }
    return new Response(Readable.toWeb(fs.createReadStream(file)), { status: 200, headers: { ...headers, "Content-Length": String(size) } });
  };

  return {
    ready() {
      protocol.handle("libfile", serve);
      try { fs.rmSync(path.join(base(), "open"), { recursive: true, force: true }); } catch { /* in use */ }   // our own copies made for "Open in its own app"
    },
  };
}
// the stand-in copy of program tests: a one-page PDF that says what it is
const TEST_PDF = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>endobj\n4 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n5 0 obj<</Length 44>>stream\nBT /F1 12 Tf 20 100 Td (PDF copy) Tj ET\nendstream\nendobj\ntrailer<</Root 1 0 R>>\n%%EOF\n";

module.exports = { register, sniffProblem, safeName, extOf };
