// MD5 Medical Library, hostile round 3 (Stage 8): the 3-day wipe of files deleted for good (B463, B464), attacked through
// the shelf (apps/desktop/electron/library.cjs) with stand-ins for Electron, in TEST mode. Temporary folders and made-up
// bytes only. Each test states the CORRECT behaviour.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const shelfModule = createRequire(import.meta.url)("../../../apps/desktop/electron/library.cjs");
const PDF = (n: number) => Buffer.from(`%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n${"x".repeat(200)}${n}`, "latin1");
const DAY = 24 * 60 * 60 * 1000;

let root = "";
let shareFolder: string | null = null;
function makeShelf() {
  const handlers = new Map<string, Function>();
  const app = { getPath: (k: string) => { const d = path.join(root, k); fs.mkdirSync(d, { recursive: true }); return d; } };
  const reg = shelfModule.register({
    app, ipcMain: { handle: (n: string, fn: Function) => handlers.set(n, fn) }, protocol: { handle: () => {} },
    shell: { openPath: async () => "", openExternal: async () => {} }, dialog: {}, BrowserWindow: {},
    realOnly: (fn: Function) => fn, shareInfo: () => ({ folder: shareFolder }), TEST: true,
  });
  reg.ready();
  const call = (n: string, ...a: unknown[]) => Promise.resolve().then(() => handlers.get("library:" + n)!({ sender: null }, ...a));
  return { call, shelfDir: path.join(root, "userData", "library", "files"), sharedDir: path.join(root, "share", "library") };
}
const goneAt = () => path.join(root, "userData", "library", "gone.json");
const age = (days: number) => { const g = JSON.parse(fs.readFileSync(goneAt(), "utf8")); for (const h of Object.keys(g)) g[h] -= days * DAY; fs.writeFileSync(goneAt(), JSON.stringify(g)); };
const both = (s: ReturnType<typeof makeShelf>, h: string) => [fs.existsSync(path.join(s.shelfDir, h)), fs.existsSync(path.join(s.sharedDir, h))];
async function stored(n = 1) { const first = makeShelf(); return (await first.call("storeBytes", PDF(n)) as any).hash as string; }

beforeEach(() => { root = fs.mkdtempSync(path.join(process.env.MD_SCRATCH || os.tmpdir(), "md5-attack3-")); shareFolder = path.join(root, "share"); fs.mkdirSync(shareFolder); });
afterEach(() => { vi.useRealTimers(); try { for (const f of walk(root)) fs.chmodSync(f, 0o600); fs.rmSync(root, { recursive: true, force: true }); } catch { /* temp */ } });
function walk(d: string): string[] { const out: string[] = []; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) out.push(...walk(p)); else out.push(p); } return out; }

describe("ATTACK: gone.json damaged, odd or hostile", () => {
  it("HOLDS: a damaged, empty, list-shaped or wrong-typed gone.json never wipes at once; the 3 days start again (6)", async () => {
    const h = await stored();
    for (const bad of ["{\"" + h + "\":", "", "[]", "null", "42", JSON.stringify({ [h]: "soon" })]) {
      fs.mkdirSync(path.dirname(goneAt()), { recursive: true }); fs.writeFileSync(goneAt(), bad);
      const s = makeShelf();
      await s.call("forget", [h]);
      expect(both(s, h), bad).toEqual([true, true]);
    }
  });
  it("HOLDS: a date in the future (clock was set forward, now right again) restarts the 3 days, never wipes (1)", async () => {
    const h = await stored();
    fs.mkdirSync(path.dirname(goneAt()), { recursive: true }); fs.writeFileSync(goneAt(), JSON.stringify({ [h]: Date.now() + 30 * DAY }));
    const s = makeShelf();
    await s.call("forget", [h]);
    expect(both(s, h)).toEqual([true, true]);
    expect(JSON.parse(fs.readFileSync(goneAt(), "utf8"))[h]).toBeLessThanOrEqual(Date.now());
  });
  it("HOLDS: names in gone.json that are paths or the object's own parts are never acted on (4)", async () => {
    const h = await stored();
    fs.mkdirSync(path.dirname(goneAt()), { recursive: true });
    fs.writeFileSync(goneAt(), JSON.stringify({ "../files": 1, "__proto__": 1, constructor: 1, [h.toUpperCase()]: 1 }));
    const s = makeShelf();
    expect(await s.call("forget", ["../files", "__proto__", "constructor", h.toUpperCase()])).toBe(0);
    expect(both(s, h)).toEqual([true, true]);
    expect(fs.existsSync(s.shelfDir)).toBe(true);
  });
  it("HOLDS: a list of 50,000 hashes is cut at 20,000 and answers quickly (1)", async () => {
    const s = makeShelf();
    const many = Array.from({ length: 50000 }, (_, i) => i.toString(16).padStart(64, "0"));
    const t = Date.now(); await s.call("forget", many);
    expect(Object.keys(JSON.parse(fs.readFileSync(goneAt(), "utf8"))).length).toBe(20000);
    expect(Date.now() - t).toBeLessThan(5000);
  });
});

describe("ATTACK: the clock and the calendar", () => {
  it("HOLDS: closed for weeks: on the next start a file seen gone weeks ago goes; one never seen before waits 3 days (2)", async () => {
    const old = await stored(1), seenNow = await stored(2);
    let s = makeShelf();
    await s.call("forget", [old]);
    age(21);
    s = makeShelf();
    await s.call("forget", [old, seenNow]);
    expect(both(s, old)).toEqual([false, false]);
    expect(both(s, seenNow)).toEqual([true, true]);
  });
  it("HOLDS: the clock jumping back a year in the middle restarts the wait, never wipes early (1)", async () => {
    const h = await stored();
    const s = makeShelf();
    await s.call("forget", [h]);
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(Date.now() - 365 * DAY);
    await s.call("forget", [h]);
    vi.setSystemTime(Date.now() + 2 * DAY);
    await s.call("forget", [h]);
    expect(both(s, h)).toEqual([true, true]);
  });
});

describe("ATTACK: the shared folder missing at the moment of the wipe", () => {
  it("HOLDS: this computer's copy goes; the shared copy goes at a later round once the folder is back (it is never forgotten) (1)", async () => {
    const h = await stored();
    let s = makeShelf();
    await s.call("forget", [h]);
    age(4);
    shareFolder = null;                                   // no shared folder set (or not reachable)
    s = makeShelf();
    await s.call("forget", [h]);
    expect(fs.existsSync(path.join(s.shelfDir, h))).toBe(false);
    shareFolder = path.join(root, "share");
    s = makeShelf();
    await s.call("forget", [h]);
    age(4);
    await s.call("forget", [h]);
    expect(fs.existsSync(path.join(s.sharedDir, h))).toBe(false);
  });
  it("HOLDS: a shared copy that can't be removed now (folder read-only) is tried again, not forgotten (1)", async () => {
    const h = await stored();
    const s = makeShelf();
    await s.call("forget", [h]);
    age(4);
    fs.chmodSync(s.sharedDir, 0o500);
    try { await s.call("forget", [h]); } finally { fs.chmodSync(s.sharedDir, 0o700); }
    expect(fs.existsSync(path.join(s.sharedDir, h))).toBe(true);
    expect(Object.keys(JSON.parse(fs.readFileSync(goneAt(), "utf8")))).toContain(h);
    await s.call("forget", [h]);
    expect(both(s, h)).toEqual([false, false]);
  });
});

describe("ATTACK: two rounds at once", () => {
  it("HOLDS: two windows asking at the same moment: one wipe, no error, gone.json still readable (1)", async () => {
    const h = await stored();
    const s = makeShelf(), t = makeShelf();
    await s.call("forget", [h]);
    age(4);
    const [a, b] = await Promise.all([s.call("forget", [h]), t.call("forget", [h])]);
    expect(Number(a) + Number(b)).toBe(2);               // this computer's copy and the shared copy, each once
    expect(both(s, h)).toEqual([false, false]);
    expect(() => JSON.parse(fs.readFileSync(goneAt(), "utf8"))).not.toThrow();
  });
});
