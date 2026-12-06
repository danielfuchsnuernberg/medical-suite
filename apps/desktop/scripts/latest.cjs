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
const dir = path.join(release, "Latest Version");
fs.mkdirSync(dir, { recursive: true });
const old = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.dmg$/.test(e.name)) old.push(p); } };
walk(dir);
for (const p of old) console.log("latest: removing", path.relative(release, p));
for (const p of old) fs.rmSync(p);
for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory() && !fs.readdirSync(path.join(dir, e.name)).filter(n => n !== ".DS_Store").length) fs.rmSync(path.join(dir, e.name), { recursive: true });
fs.copyFileSync(made, path.join(dir, name));
if (!fs.readFileSync(made).equals(fs.readFileSync(path.join(dir, name)))) { console.error("latest: the copy differs from the build"); process.exit(1); }
console.log(`latest: Latest Version now holds ${name} (Apple chip and Intel, ${archs.join(" + ")})`);
