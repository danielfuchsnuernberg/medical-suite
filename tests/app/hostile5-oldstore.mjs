// Program tests only (round 5, B237/B240): writes an older version's store (under file://) into data folder d, adding to what
// is there, by running hostile5-oldstore.cjs with the dev Electron. data: { changes: [], outbox: [ids], meta: {} }.
import path from "node:path"; import fs from "node:fs"; import os from "node:os";
import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ELECTRON = createRequire(import.meta.url)("electron");
export function writeOldStore(d, data) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "md-h5-olddata-")), "data.json"); fs.writeFileSync(f, JSON.stringify(data));
  const env = { ...process.env }; for (const k of Object.keys(env)) if (/^MD_/.test(k)) delete env[k];
  const r = spawnSync(ELECTRON, [path.join(HERE, "hostile5-oldstore.cjs"), "-ApplePersistenceIgnoreState", "YES", d, f], { env, encoding: "utf8", timeout: 60000 });
  if (r.status !== 0) throw new Error("the old store wasn't written: " + r.stdout + r.stderr);
}
