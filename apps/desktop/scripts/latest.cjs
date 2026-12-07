// Q85 = A (7 Dec 2026, Danny): after each Mac build, release/Latest Version holds only the newest installer, the one for every Mac
// (Universal). Lists what it removes before removing it; only installer files (.dmg) the build made are touched.
const fs = require("fs"); const path = require("path"); const { execFileSync } = require("child_process");
const { version, build } = require("../package.json");
const release = path.join(__dirname, "..", "release");
const name = `${build.productName} ${version}.dmg`;
const made = path.join(release, name);
if (!fs.existsSync(made)) { console.error(`latest: ${name} was not built; Latest Version left as it was.`); process.exit(1); }
const archs = (() => { const m = fs.mkdtempSync(path.join(require("os").tmpdir(), "md-latest-")); try { execFileSync("/usr/bin/hdiutil", ["attach", "-nobrowse", "-readonly", "-mountpoint", m, made]); try { return [...new Set(execFileSync("/usr/bin/file", ["-b", path.join(m, `${build.productName}.app/Contents/MacOS/${build.productName}`)]).toString().split("\n")[0].match(/\b(x86_64|arm64)\b/g) || [])].sort(); } finally { execFileSync("/usr/bin/hdiutil", ["detach", m]); } } finally { fs.rmSync(m, { recursive: true, force: true }); } })();
if (archs.join(" ") !== "arm64 x86_64") { console.error(`latest: ${name} holds ${archs.join(" ") || "nothing"}, not both chips; Latest Version left as it was.`); process.exit(1); }
// Copies first and checks the copy; only then removes the older installers (.dmg) there, listed by name. A failed copy leaves the old ones.
function fill(dir, label, deep) {
  fs.mkdirSync(dir, { recursive: true });
  const to = path.join(dir, name);
  fs.copyFileSync(made, to);
  if (!fs.readFileSync(made).equals(fs.readFileSync(to))) throw new Error(`latest: the copy in ${label} differs from the build`);
  const old = [];
  const walk = (d, top) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory() && deep) walk(p, false); else if (e.isFile() && /\.dmg$/.test(e.name) && !(top && e.name === name)) old.push(p); } };
  walk(dir, true);
  for (const p of old) console.log(`latest: removing from ${label}:`, path.relative(dir, p));
  for (const p of old) fs.rmSync(p);
  if (deep) for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory() && !fs.readdirSync(path.join(dir, e.name)).filter(n => n !== ".DS_Store").length) fs.rmSync(path.join(dir, e.name), { recursive: true });
  console.log(`latest: ${label} now holds ${name} (Apple chip and Intel, ${archs.join(" + ")})`);
}
fill(path.join(release, "Latest Version"), "release › Latest Version", true);
// Danny (7 Dec 2026): the shared trial folder's Latest Version too, so the other Mac always finds the newest installer. Where that
// folder is comes from this Mac's own sharing setting (real trial › share.json), never from this file; the program reads only its own
// mac-….changes files there, so the installer never disturbs sharing. No sharing set up on this Mac: nothing to do.
const shareFile = path.join(require("os").homedir(), "Library/Application Support/REACH Medical Suite – real trial/share.json");
let shared = null; try { const f = JSON.parse(fs.readFileSync(shareFile, "utf8")).folder; if (typeof f === "string" && path.isAbsolute(f) && fs.statSync(f).isDirectory()) shared = f; } catch { /* none */ }
if (shared) fill(path.join(shared, "Latest Version"), "the shared folder › Latest Version", false);
else console.log("latest: no shared trial folder set up on this Mac; only release › Latest Version updated.");
// Danny (7 Dec 2026): "always install the latest Version on my Computer right away": into Applications now, or as soon as he quits it
require("child_process").execFileSync(process.execPath, [path.join(__dirname, "install-local.cjs"), "now", made, version], { stdio: "inherit" });
