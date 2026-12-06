// B122: the installed program (as built by `npm run dist:mac -w apps/desktop`) gives nobody at the keyboard control through a
// debugging switch, Node mode or an edited app file; and (Gate 6) a test switch never points it at a real data folder.
// Skipped when no app has been built. Every start uses a throwaway data folder in the temporary folder.
import { test, expect } from "@playwright/test";
import path from "node:path"; import fs from "node:fs"; import os from "node:os"; import net from "node:net";
import { spawn, execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const APP = process.env.MD_B122_APP || path.join(ROOT, "apps/desktop/release/mac-universal/REACH Medical Suite.app");   // MD_B122_APP: only to prove the test fails on an app without the fix
const EXE = (app = APP) => path.join(app, "Contents/MacOS/REACH Medical Suite");
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
test.skip(!fs.existsSync(APP), "no packaged app built");
test.setTimeout(60000);

/** Starts the app, waits up to `ms`, then stops it. Returns its output, whether it ended by itself, and its exit code. */
function run(args, env, ms, exe = EXE()) {
  return new Promise((res) => {
    const p = spawn(exe, args, { env: { ...process.env, MD_USER_DATA: tmp("md-b122-"), ...env }, detached: true });
    let out = "", ended = false, code = null;
    p.stdout.on("data", d => (out += d)); p.stderr.on("data", d => (out += d));
    p.on("exit", (c) => { ended = true; code = c; });
    const done = () => { if (!ended) { try { process.kill(-p.pid, "SIGKILL"); } catch { /* gone */ } } setTimeout(() => res({ out, ended, code }), 300); };
    const t = setTimeout(done, ms); p.on("exit", () => { clearTimeout(t); done(); });
  });
}
const listening = (port) => new Promise((res) => { const s = net.connect(port, "127.0.0.1"); s.on("connect", () => { s.destroy(); res(true); }); s.on("error", () => res(false)); });
const freePort = () => new Promise((res) => { const s = net.createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => res(port)); }); });
async function startAndProbe(args, env, port) {
  const p = run(args, env, 5000);
  let seen = false;
  for (let i = 0; i < 20 && !seen; i++) { await new Promise(r => setTimeout(r, 200)); seen = await listening(port); }
  return { ...(await p), seen };
}

test("B122 the fuses are set in the built app", async () => {
  const { getCurrentFuseWire, FuseV1Options } = createRequire(import.meta.url)("@electron/fuses");
  const w = await getCurrentFuseWire(APP);
  const OFF = 48, ON = 49;
  expect({
    runAsNode: w[FuseV1Options.RunAsNode], nodeOptions: w[FuseV1Options.EnableNodeOptionsEnvironmentVariable], inspect: w[FuseV1Options.EnableNodeCliInspectArguments],
    asarIntegrity: w[FuseV1Options.EnableEmbeddedAsarIntegrityValidation], onlyAsar: w[FuseV1Options.OnlyLoadAppFromAsar], cookies: w[FuseV1Options.EnableCookieEncryption],
  }).toEqual({ runAsNode: OFF, nodeOptions: OFF, inspect: OFF, asarIntegrity: ON, onlyAsar: ON, cookies: ON });
});

test("B122 ELECTRON_RUN_AS_NODE=1 does not run code as plain Node", async () => {
  const r = await run(["-e", "console.log('RAN' + '-AS-NODE')"], { ELECTRON_RUN_AS_NODE: "1" }, 4000);
  expect(r.out).not.toContain("RAN-AS-NODE");
});

test("B122 --remote-debugging-port: the app refuses to start and nothing listens", async () => {
  const port = await freePort();
  const r = await startAndProbe([`--remote-debugging-port=${port}`], {}, port);
  expect(r.seen).toBe(false);
  expect(r.ended).toBe(true); expect(r.code).toBe(1);
  expect(r.out).toContain("does not start with a debugging switch");
});

test("B122 --inspect: the app refuses to start and no Node debugger listens", async () => {
  const port = await freePort();
  const r = await startAndProbe([`--inspect=${port}`], {}, port);
  expect(r.seen).toBe(false);
  expect(r.out).not.toMatch(/Debugger listening/);
  expect(r.ended).toBe(true); expect(r.code).toBe(1);
});

test("B122 NODE_OPTIONS=--inspect is ignored (no debugger)", async () => {
  const port = await freePort();
  const r = await startAndProbe([], { NODE_OPTIONS: `--inspect=${port}` }, port);
  expect(r.seen).toBe(false);
  expect(r.out).not.toMatch(/Debugger listening/);
});

test("B122 an edited app file (app.asar) is refused; an unpacked app folder is never loaded", async () => {
  const copy = path.join(tmp("md-b122-app-"), "REACH Medical Suite.app");
  execFileSync("/usr/bin/ditto", [APP, copy]);
  const asar = path.join(copy, "Contents/Resources/app.asar");
  const buf = fs.readFileSync(asar); const i = buf.indexOf(Buffer.from("REACH Medical Suite does not start"));
  expect(i).toBeGreaterThan(0);
  buf.write("X", i); fs.writeFileSync(asar, buf);                                   // one letter changed in main.cjs
  const edited = await run([], {}, 6000, EXE(copy));
  expect(edited.ended).toBe(true); expect(edited.code).not.toBe(0);
  // the app file taken away and a folder 'app' put in its place: not loaded
  fs.rmSync(asar); fs.mkdirSync(path.join(copy, "Contents/Resources/app"));
  fs.writeFileSync(path.join(copy, "Contents/Resources/app/package.json"), JSON.stringify({ name: "x", main: "main.js" }));
  fs.writeFileSync(path.join(copy, "Contents/Resources/app/main.js"), "console.log('UNPACKED-' + 'LOADED'); process.exit(0);");
  const unpacked = await run([], {}, 6000, EXE(copy));
  expect(unpacked.out).not.toContain("UNPACKED-LOADED");
});

test("Gate 6 the built app refuses a test data folder outside the temporary folder (never real data)", async () => {
  const outside = path.join(ROOT, "apps/desktop");                                    // any folder outside the temporary folder
  const r1 = await run([], { MD_TEST: "1", MD_USER_DATA: outside }, 5000);
  expect(r1.ended).toBe(true); expect(r1.code).toBe(1); expect(r1.out).toContain("MD_USER_DATA is for program tests");
  const r2 = await run([], { MD_TEST: "1", MD_APPDATA: os.tmpdir() }, 5000);          // the temporary folder itself: not a throwaway folder
  expect(r2.ended).toBe(true); expect(r2.code).toBe(1); expect(r2.out).toContain("MD_APPDATA is for program tests");
});
