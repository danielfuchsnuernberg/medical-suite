// MD5 Medical Library, hostile round 1 (Stage 8): attacks on the file shelf (apps/desktop/electron/library.cjs), run without
// Electron: the shelf is registered with stand-ins for the parts of Electron it uses, in TEST mode (nothing is opened,
// printed or shown). Temporary folders only, made-up files only. Each test states the CORRECT behaviour.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const shelfModule = createRequire(import.meta.url)("../../../apps/desktop/electron/library.cjs");
const { sniffProblem, safeName } = shelfModule;
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n" + "x".repeat(200), "latin1");
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(100, 1)]);
const sha = (b: Buffer) => crypto.createHash("sha256").update(b).digest("hex");

let root = "";
function makeShelf() {
  const handlers = new Map<string, Function>();
  let serve: any = null;
  const app = { getPath: (k: string) => { const d = path.join(root, k); fs.mkdirSync(d, { recursive: true }); return d; } };
  const share = path.join(root, "share");
  fs.mkdirSync(share, { recursive: true });
  const reg = shelfModule.register({
    app, ipcMain: { handle: (n: string, fn: Function) => handlers.set(n, fn) }, protocol: { handle: (_s: string, fn: any) => { serve = fn; } },
    shell: { openPath: async () => "", openExternal: async () => {} }, dialog: {}, BrowserWindow: {},
    realOnly: (fn: Function) => fn, shareInfo: () => ({ folder: share }), TEST: true,
  });
  reg.ready();
  const call = (n: string, ...a: unknown[]) => Promise.resolve().then(() => handlers.get("library:" + n)!({ sender: null }, ...a));
  const get = (url: string, headers: Record<string, string> = {}) => serve({ url, headers: new Headers(headers) }) as Promise<Response>;
  const shelfDir = path.join(root, "userData", "library", "files");
  const sharedDir = path.join(share, "library");
  return { call, get, shelfDir, sharedDir, share };
}
const tmpFile = (name: string, bytes: Buffer | string) => { const d = fs.mkdtempSync(path.join(root, "in-")); const p = path.join(d, name); fs.writeFileSync(p, bytes); return p; };

beforeEach(() => { root = fs.mkdtempSync(path.join(process.env.MD_SCRATCH || os.tmpdir(), "md5-attack1-")); delete process.env.MD_TEST_PDFCOPY; });
afterEach(() => { try { for (const f of walk(root)) fs.chmodSync(f, 0o600); fs.rmSync(root, { recursive: true, force: true }); } catch { /* temp */ } });
function walk(d: string): string[] { const out: string[] = []; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) out.push(...walk(p)); else out.push(p); } return out; }

// ─────────────────────────────────────────────────────────────────────────────
describe("ATTACK: names of the copies handed to other apps", () => {
  it("HOLDS: “Open in its own app” works for a file named in Chinese or Thai letters (a name the Library takes: 120 letters)", async () => {
    const s = makeShelf();
    const { hash } = await s.call("storeBytes", PDF) as any;
    const name = "医".repeat(120);
    await expect(s.call("open", hash, name, "pdf")).resolves.toBe(true);
    expect(fs.existsSync((globalThis as any).__mdLibOpened)).toBe(true);
  });
  it("HOLDS: “Save a copy” works for a long name with emoji, and never says the disk can't store it", async () => {
    const s = makeShelf();
    const { hash } = await s.call("storeBytes", PDF) as any;
    await expect(s.call("saveCopy", hash, "🩺".repeat(110), "pdf")).resolves.toMatchObject({ done: true });
  });
  it("a copy's name is never a Windows device name (CON, NUL, COM1 …): Windows can't open or save those", () => {
    for (const n of ["CON", "nul", "Aux", "COM1", "LPT9", "prn.backup"]) expect(/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(safeName(n).split(".")[0]), n).toBe(false);
  });
  it("a copy's name carries no right-to-left override or invisible letters (Finder would show “…exe.pdf” as “…fdp.exe”)", () => {
    expect(safeName("Report‮fdp.exe")).not.toMatch(/[​-‏‪-‮⁠-⁩﻿]/);
  });
  it("HOLDS: slashes, dots and colons never leave the program's own folder (4)", async () => {
    const s = makeShelf();
    const { hash } = await s.call("storeBytes", PDF) as any;
    for (const n of ["../../../../tmp/evil", "..", "a/b\\c:d", "\u0000x"]) {
      await s.call("open", hash, n, "pdf");
      const p = path.resolve((globalThis as any).__mdLibOpened);
      expect(p.startsWith(path.join(root, "userData", "library", "open") + path.sep), n).toBe(true);
    }
  });
});

describe("ATTACK gate 4: what is checked must be what is kept", () => {
  it("a file swapped for a program between “choose” and “Add” is refused (the shelf keeps exactly the bytes it checked)", async () => {
    const s = makeShelf();
    const p = tmpFile("Burns protocol.pdf", PDF);
    const [g] = await s.call("stage", [p]) as any[];
    expect(g.token).toBeTruthy();
    fs.writeFileSync(p, Buffer.concat([Buffer.from([0xcf, 0xfa, 0xed, 0xfe]), Buffer.alloc(400, 7)]));   // a Mac program
    await expect(s.call("store", g.token)).rejects.toBeTruthy();
  });
  it("a file emptied between “choose” and “Add” is refused, not kept as an empty edition", async () => {
    const s = makeShelf();
    const p = tmpFile("Burns protocol.pdf", PDF);
    const [g] = await s.call("stage", [p]) as any[];
    fs.writeFileSync(p, "");
    await expect(s.call("store", g.token)).rejects.toBeTruthy();
  });
  it("names of the object's own parts (constructor, __proto__) are not kinds of file the Library takes", async () => {
    expect(sniffProblem("constructor", Buffer.from("hello"))).toBeTruthy();
    const s = makeShelf();
    const { hash } = await s.call("storeBytes", PDF) as any;
    await expect(s.call("open", hash, "Burns", "__proto__")).rejects.toThrow(/Not a Library file/);
    await expect(s.call("makePdf", hash, "constructor")).resolves.toMatchObject({ ok: false });
  });
  it("HOLDS: programs and wrong insides are refused at the door (8)", async () => {
    const s = makeShelf();
    const files = [
      tmpFile("Protocol.pdf", Buffer.from("MZ\x90\x00" + "x".repeat(100), "latin1")),
      tmpFile("notes.txt", "#!/bin/sh\nrm -rf ~\n"),
      tmpFile("photo.jpg", "<html><script>alert(1)</script>"),
      tmpFile("tool.exe", "MZ"),
      tmpFile("page.html", "<b>x</b>"),
      tmpFile("empty.pdf", ""),
      tmpFile("noending", "%PDF-1.4"),
    ];
    const dir = path.join(root, "Slides.key"); fs.mkdirSync(dir);
    const got = await s.call("stage", [...files, dir]) as any[];
    expect(got.every(g => g.why && !g.token), JSON.stringify(got)).toBe(true);
  });
  it("HOLDS: more than 200 files, or not a list, is refused (2)", async () => {
    const s = makeShelf();
    await expect(s.call("stage", Array(201).fill("/x"))).rejects.toThrow(/200/);
    await expect(s.call("stage", "/etc/passwd")).rejects.toBeTruthy();
  });
});

describe("ATTACK: the shared folder (another computer or a tampered file)", () => {
  it("HOLDS: a damaged copy in the shared folder is never taken (1)", async () => {
    const s = makeShelf();
    fs.mkdirSync(s.sharedDir, { recursive: true });
    const hash = sha(PDF);
    fs.writeFileSync(path.join(s.sharedDir, hash), Buffer.concat([PDF, Buffer.from("tampered")]));
    expect(await s.call("fetch", hash)).toMatchObject({ ok: false });
    expect(fs.existsSync(path.join(s.shelfDir, hash))).toBe(false);
    expect(fs.readdirSync(s.shelfDir).filter(n => n.startsWith(".tmp"))).toEqual([]);
  });
  it("HOLDS: a link planted in the shared folder is never followed (2)", async () => {
    const s = makeShelf();
    fs.mkdirSync(s.sharedDir, { recursive: true });
    const outside = tmpFile("secret.pdf", PDF), hash = sha(PDF);
    fs.symlinkSync(outside, path.join(s.sharedDir, hash));
    expect(await s.call("status", [hash])).toEqual({ [hash]: "missing" });
    expect(await s.call("fetch", hash)).toMatchObject({ ok: false });
  });
  it("HOLDS: the shared Library folder replaced by a link elsewhere is not used (1)", async () => {
    const s = makeShelf();
    const elsewhere = fs.mkdtempSync(path.join(root, "elsewhere-"));
    fs.symlinkSync(elsewhere, s.sharedDir);
    const { hash } = await s.call("storeBytes", PDF) as any;
    expect(fs.readdirSync(elsewhere)).toEqual([]);
    expect((await s.call("status", [hash]) as any)[hash]).toBe("here");
  });
  it("HOLDS: this computer's copy changed on disk is noticed and never shown (2)", async () => {
    const s = makeShelf();
    const { hash } = await s.call("storeBytes", PDF) as any;
    const p = path.join(s.shelfDir, hash);
    fs.chmodSync(p, 0o600); fs.writeFileSync(p, Buffer.concat([PDF, Buffer.from("changed")]));
    await expect(s.call("read", hash)).rejects.toThrow(/isn't on this computer/);
    expect(fs.existsSync(p)).toBe(false);
  });
  it("HOLDS: hashes that are paths are refused everywhere (6)", async () => {
    const s = makeShelf();
    for (const h of ["../../../etc/passwd", "A".repeat(64), "a".repeat(63), { toString: () => "a".repeat(64) }]) await expect(s.call("read", h), String(h)).rejects.toBeTruthy();
    expect(await s.call("status", ["../x", "a".repeat(64) + "/.."])).toEqual({});
    expect(await s.call("forget", ["../../x", "*", "a".repeat(63)])).toBe(0);
  });
  it("HOLDS: storeBytes takes neither nothing nor too much (2)", async () => {
    const s = makeShelf();
    await expect(s.call("storeBytes", new Uint8Array(0))).rejects.toBeTruthy();
    await expect(s.call("storeBytes", new Uint8Array(8_000_001))).rejects.toBeTruthy();
  });
});

describe("ATTACK: libfile:// and printing", () => {
  it("HOLDS: libfile serves only a whole hash with a known media ending, read-only (6)", async () => {
    const s = makeShelf();
    const { hash } = await s.call("storeBytes", PNG) as any;
    expect((await s.get(`libfile://f/${hash}.png`)).status).toBe(200);
    expect((await s.get(`libfile://f/${hash}.png`)).headers.get("x-content-type-options")).toBe("nosniff");
    for (const u of [`libfile://f/${hash}.html`, `libfile://f/%2e%2e%2f${hash}.png`, `libfile://f/${hash.toUpperCase()}.png`, `libfile://x/${hash}.png`]) expect((await s.get(u)).status, u).toBe(404);
    expect((await s.get(`libfile://f/${hash}.png`, { range: "bytes=999999-" })).status).toBe(416);
  });
  it("HOLDS: libfile://print without the right token shows nothing (1)", async () => {
    const s = makeShelf();
    expect((await s.get("libfile://print/" + "0".repeat(24))).status).toBe(404);
  });
  it("HOLDS: the print page never runs or loads what a name or text carries (4)", async () => {
    const s = makeShelf();
    await s.call("print", { text: "</pre><img src=x onerror=alert(1)><script>alert(2)</script>", footer: "<script>alert(3)</script>" });
    const html = (globalThis as any).__mdLibPrint.html as string;
    expect(html).not.toMatch(/<script|<img src=x/);
    await expect(s.call("print", { pages: ["javascript:alert(1)"], footer: "x" })).rejects.toBeTruthy();
    await expect(s.call("print", { pages: ['data:image/png;base64,AAAA" onerror="alert(1)'], footer: "x" })).rejects.toBeTruthy();
    await expect(s.call("print", { text: "x", footer: { toString: () => "x" } })).rejects.toBeTruthy();
  });
  it("HOLDS: links open only as https, without a password in them (4)", async () => {
    const s = makeShelf();
    for (const u of ["javascript:alert(1)", "http://a.org", "https://u:p@a.org", "file:///etc/passwd"]) await expect(s.call("openLink", u), u).rejects.toBeTruthy();
  });
});

describe("delete for good: wiped after 3 days, never at once (B463, B464)", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const goneAt = () => path.join(root, "userData", "library", "gone.json");
  const age = (days: number) => { const g = JSON.parse(fs.readFileSync(goneAt(), "utf8")); for (const h of Object.keys(g)) g[h] -= days * DAY; fs.writeFileSync(goneAt(), JSON.stringify(g)); };
  const both = (s: ReturnType<typeof makeShelf>, h: string) => [fs.existsSync(path.join(s.shelfDir, h)), fs.existsSync(path.join(s.sharedDir, h))];
  const before = async () => { const first = makeShelf(); return (await first.call("storeBytes", PDF) as any).hash as string; };

  it("stays for 3 days, then goes from this computer and the shared folder", async () => {
    const old = await before();
    const s = makeShelf();                                  // the next start
    expect(await s.call("forget", [old])).toBe(0);
    age(2.9);
    expect(await s.call("forget", [old])).toBe(0);
    expect(both(s, old)).toEqual([true, true]);
    age(0.2);
    await s.call("forget", [old]);
    expect(both(s, old)).toEqual([false, false]);
  });
  it("an entry that comes back starts the 3 days again", async () => {
    const old = await before();
    const s = makeShelf();
    await s.call("forget", [old]);
    age(2);
    await s.call("forget", []);                             // back in the Library
    await s.call("forget", [old]);                          // deleted again
    age(2);
    await s.call("forget", [old]);
    expect(both(s, old)).toEqual([true, true]);
  });
  it("never a file added in this run (its record may not be saved yet), and never a path", async () => {
    const old = await before();
    const s = makeShelf();
    const { hash: fresh } = await s.call("storeBytes", PNG) as any;
    await s.call("forget", [old, fresh, "../../x"]);
    age(4);
    await s.call("forget", [old, fresh, "../../x"]);
    expect(fs.existsSync(path.join(s.shelfDir, old))).toBe(false);
    expect(fs.existsSync(path.join(s.shelfDir, fresh))).toBe(true);
  });
});
