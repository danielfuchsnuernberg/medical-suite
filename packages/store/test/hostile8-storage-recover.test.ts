// Hostile round 8, B336 (from attacker chaos4): a Mac whose store is damaged, recovered on the recovery screen (DataLost: its own backup, or the shared folder),
// takes its own changes from the folder as "another computer using this computer's name". Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, CrashBackend } from "./hostile5-chaos3-lib";
import { Door, checkBackup, Accounts, InventoryStore, RegisterStore, SettingsStore, BackupStore, MemoryFiles, TrainingStore } from "../src";
// the recovery screen (DataLost.jsx) writes this note after putting back the backup
import { ownAfterRestore } from "../../../apps/desktop/src/state/recoverOwn.js";

async function recover(w: any, B: any, how: "backup" | "folder", text?: string) {
  B.t.dead = true;
  const be = new CrashBackend(); const t = w.mkT(B.i);
  for (const [f, l] of w.files) w.vis[B.i].set(f, l.length);
  if (how === "backup") { const c: any = checkBackup(text!, undefined, { real: true }); expect(c.ok).toBe(true); await be.replace(c.messages, { toOutbox: true }); await be.setMeta({ schemaVersion: c.dataVersion, seeded: true }); const own = ownAfterRestore(c.messages, (w.files.get(B.dev + ".changes") ?? []).join("\n"), B.dev); if (own) await be.setMeta({ own }); }
  const d = await Door.open({ backend: be, transport: null, device: B.dev, now: w.nowFor(B.i), real: true });   // the program's start after DataLost
  expect(await d.folderProblem(t)).toBeFalsy();
  await d.setTransport(t); for (let k = 0; k < 3; k++) await d.sync();                                        // connectShared / refillFromFolder
  Object.assign(B, { be, d, t, acc: new Accounts(d), inv: new InventoryStore(d, { trial: true }), reg: new RegisterStore(d), set: new SettingsStore(d), bs: new BackupStore(d, new MemoryFiles()), tr: new TrainingStore(d) });
  return d;
}
for (const how of ["backup", "folder"] as const) for (const twice of [false, true]) it(`recovered from ${how}${twice ? ", twice" : ""}: its own changes are not another computer's`, async () => {
  const w = await makeWorld(11, 2); const [A, B] = w.macs; const { drL, anna } = w.people;
  const P = (M: any, id: string) => M.d.get("person", id)!;
  let text = B.bs.exportFile(P(B, drL)).text;                         // B's nightly backup
  const gauze = B.d.records("line").find((l: any) => B.d.get("item", l.itemId)?.name === "Gauze (example)" && l.qty === 40);
  await B.inv.adjust(P(B, anna), gauze.id, "dispense", 2);             // work on B after the backup, shared
  await fullSync(w);
  await recover(w, B, how, text);
  if (twice) {
    await B.acc.setUp({ personId: drL }, "new-pass-1", "new-pass-1");  // a Manager sets a new password (DataLost)
    await B.inv.adjust(P(B, anna), gauze.id, "dispense", 1); await fullSync(w);
    if (how === "backup") text = B.bs.exportFile(P(B, drL)).text; else text = text;
    await B.inv.adjust(P(B, anna), gauze.id, "dispense", 1); await fullSync(w);
    await recover(w, B, how, text);
  }
  await fullSync(w);
  const clones = B.d.sameNameChanges();
  const qa = A.d.get("line", gauze.id)?.qty, qb = B.d.get("line", gauze.id)?.qty;
  console.log(`${how}${twice ? " twice" : ""}: sameNameChanges on B = ${clones}; gauze A ${qa} B ${qb}; B refused ${B.d.refused().length}; B waiting restores ${B.d.waitingRestores().length}; setUp offered ${B.acc.needsSetUp()}`);
  expect(clones).toBe(0);
  expect(qb).toBe(qa);
}, 60_000);
for (const who of ["A restores, B accepts", "B restores"] as const) it(`recovered from an older own backup after "${who}": restore answers and restores stay as they were`, async () => {
  const w = await makeWorld(12, 2); const [A, B] = w.macs; const { drL, danny, anna } = w.people;
  const P = (M: any, id: string) => M.d.get("person", id)!;
  const old = B.bs.exportFile(P(B, drL)).text;                         // B's nightly backup (before)
  const gauze = B.d.records("line").find((l: any) => B.d.get("item", l.itemId)?.name === "Gauze (example)" && l.qty === 40);
  const R = who === "B restores" ? B : A; const mg = who === "B restores" ? drL : danny;
  const bk = R.bs.exportFile(P(R, mg)).text;
  await R.inv.adjust(P(R, anna), gauze.id, "dispense", 5); await fullSync(w);
  await R.d.setTransport(null); await R.bs.restore(P(R, mg), bk, true); await R.d.setTransport(R.t, { all: true });
  await fullSync(w);
  const O = R === A ? B : A; const h = O.d.waitingRestores()[0]; expect(h).toBeTruthy();
  await O.d.acceptRestore(P(O, O === A ? danny : drL), h.save); await fullSync(w);
  const before = { a: A.d.get("line", gauze.id)?.qty, b: B.d.get("line", gauze.id)?.qty, wa: A.d.waitingRestores().length, wb: B.d.waitingRestores().length };
  await recover(w, B, "backup", old); await fullSync(w);
  const after = { a: A.d.get("line", gauze.id)?.qty, b: B.d.get("line", gauze.id)?.qty, wa: A.d.waitingRestores().length, wb: B.d.waitingRestores().length, clones: B.d.sameNameChanges() };
  console.log(who, "before", JSON.stringify(before), "after recovery", JSON.stringify(after), "B waiting:", JSON.stringify(B.d.waitingRestores().map((x: any) => ({ by: String(B.d.get("person", x.by)?.name), device: x.device }))));
  expect(after.wb).toBe(0); expect(after.b).toBe(after.a); expect(after.clones).toBe(0);
}, 60_000);
