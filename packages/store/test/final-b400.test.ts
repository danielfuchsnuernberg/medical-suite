// B400 (final normal-use round 6, N10 from seed 17300517, 1 Dec 2026): a restore made on Mac B archives a new item and its line (1 in
// stock). While it waits on Mac A, the Head Doctor on A marks the item controlled (and unmarks it again); newer work from B may arrive
// in between. A accepts. In 3 of these 12 variants the item ended archived, not controlled, with its line in use holding 1 (in no
// total) on both Macs. Now never: every variant ends the same on both Macs with no stock hidden. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { makeWorld, fullSync, snapshot, type World } from "./hostile5-chaos3-lib";
const MIN = 60_000;
const P = (W: World, i: number, id: string) => W.macs[i].d.get("person", id)!;
const say = (_s: string) => {};
const st = (W: World, id: string) => W.macs.map(m => `Mac${m.i}: item ${m.d.get("item", id)?.state} controlled ${m.d.get("item", id)?.controlled} | lines ${m.d.records("line").filter(l => l.itemId === id).map(l => `${l.state}:${l.qty}`).join(",")} | waiting ${m.d.waitingRestores().length} | refused ${JSON.stringify(m.d.refused().map(r => r.recordType + "/" + r.op + ": " + r.why.slice(0, 70)))}`).join("\n    ");
const hidden = (W: World, id: string) => W.macs.some(m => { const it = m.d.get("item", id); return it && it.state !== "Active" && it.controlled !== true && m.d.records("line").some(l => l.itemId === id && l.state === "Active" && Number(l.qty) > 0); });

// N10 (seed 17300517): a restore on Mac B archives a new item and its line (stock 1). While it waits on Mac A, the Head Doctor on A
// marks the item a controlled drug (and maybe unmarks it again). A accepts.
for (const byHead of [false, true]) for (const v of ["mark", "markUnmark", "markAcceptUnmark", "none", "markNewerUnmark", "newerMarkUnmark"]) {
  it(`B400 restore (by Head ${byHead}) archives item+line, A marks controlled (${v}), A accepts`, async () => {
    const W = await makeWorld(71000 + v.length, 2); const [A, B] = W.macs; const { danny, anna } = W.people;
    await fullSync(W);
    const hd = B.reg.heads()[0]; if (byHead && hd.level !== "Manage") { await B.acc.setLevel(P(W, 1, danny), hd.id, "Manage"); await fullSync(W); }
    const rb = byHead ? hd.id : danny;
    const text = B.bs.exportFile(P(W, 1, rb)).text;
    const store = B.d.records("location").find(l => l.kind === "store")!;
    W.T.v += MIN; const id = String(await B.inv.addItem(P(W, 1, anna), { name: "Roll tape N10", locationId: store.id, qty: 1 }));
    await fullSync(W);
    W.T.v += MIN; await B.d.setTransport(null); await B.bs.restore(P(W, 1, rb), text, true); await B.d.setTransport(B.t, { all: true }); await fullSync(W);
    const head = A.reg.heads()[0]; const wit = A.reg.witnesses(A.d.get("person", head.id)!).map(p => p.id)[0];
    const mark = (on: boolean) => A.reg.setControlled(A.d.get("person", head.id)!, id, on, { witness: wit, reason: "hand test", myPin: W.pins[head.id] });
    let log = `waiting on A: ${A.d.waitingRestores().length}`;
    W.T.v += MIN;
    if (v !== "none" && !v.startsWith("newer")) { try { await mark(true); log += " | marked"; } catch (e) { log += " | mark refused: " + String((e as Error).message).slice(0, 80); } }
    const newer = async () => { const g = B.d.records("line").find(l => l.state === "Active" && l.itemId !== id && B.d.get("item", String(l.itemId))?.controlled !== true)!; W.T.v += MIN; await B.inv.adjust(P(W, 1, anna), g.id, "restock", 1); await fullSync(W); log += " | newer work from B arrived"; };
    if (v === "newerMarkUnmark") { await newer(); }
    if (v !== "none" && v.startsWith("newer")) { try { await mark(true); log += " | marked"; } catch (e) { log += " | mark refused: " + String((e as Error).message).slice(0, 80); } }
    if (v === "markNewerUnmark") { await newer(); }
    if (v === "markNewerUnmark" || v === "newerMarkUnmark") { W.T.v += MIN; try { await mark(false); log += " | unmarked"; } catch (e) { log += " | unmark refused: " + String((e as Error).message).slice(0, 80); } }
    if (v === "markUnmark") { W.T.v += MIN; try { await mark(false); log += " | unmarked"; } catch (e) { log += " | unmark refused: " + String((e as Error).message).slice(0, 80); } }
    await fullSync(W);
    const h = A.d.waitingRestores()[0]; W.T.v += MIN;
    if (h) await A.d.acceptRestore(P(W, 0, danny), h.save);
    await fullSync(W);
    if (v === "markAcceptUnmark") { W.T.v += MIN; try { await mark(false); log += " | unmarked after accept"; } catch (e) { log += " | unmark after accept refused: " + String((e as Error).message).slice(0, 80); } await fullSync(W); }
    const hid = hidden(W, id); const same = snapshot(A.d) === snapshot(B.d);
    const cdShown = W.macs.map(m => m.d.get("item", id)?.controlled === true ? String(m.reg.archivedWithStock(id)) : "-");
    say(`${hid || !same ? "FAIL" : "ok  "} N10 byHead ${byHead} ${v}: ${log}; same ${same}; hidden ${hid}; register shows archived-with-stock ${cdShown}\n    ${st(W, id)}`);
    if (hid) { const ln = new Set(A.d.records("line").filter(l => l.itemId === id).map(l => l.id)); say(A.d.messages().filter(c => c.recordId === id || ln.has(c.recordId) || (c.recordType === "cdline" && (c.data as any)?.itemId === id) || (c.recordType === "event" && /restore/.test(String((c.data as any)?.what)))).map(c => `      ${new Date(c.at).toISOString().slice(11, 19)} ${c.device.slice(4, 6)} ${c.recordType}/${c.op} ${JSON.stringify(c.data).slice(0, 110)} save=${String((c as any).save ?? "").slice(-6)}`).join("\n")); }
    expect(hid || !same).toBe(false);
  }, 120_000);
}
