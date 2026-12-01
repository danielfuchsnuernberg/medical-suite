// B386 (final normal-use round 5, 30 Nov 2026): Bag 1 holds Adrenaline 3 (required 3, no lot). Pia dispenses 1, then restocks the bag
// the normal way from the Store, whose Adrenaline line has lot AD-8: the move starts a second Bag 1 line (lot and expiry are tracked
// per line) without a required amount. Judged per line, the full bag read "Short · 1 short · 1 with no required amount", the item
// list "Short somewhere". Now an item is judged per place over all its lines (sum, against the amount set on any of them; expiry of
// the lines that hold stock), so the bag is Ready, the item list "In stock", the Overview and the line badges agree. The lines stay
// separate (lot tracking unchanged); controlled drugs keep register = shelves. Invented names only.
import { it, expect, vi } from "vitest";
vi.mock("@md/core", async (orig) => {
  const m: any = await orig();
  const h = (s: string) => { let o = ""; const t = ("pw:" + s).padEnd(32, "\u0001"); for (let i = 0; i < 32; i++) o += (t.charCodeAt(i) & 0xff).toString(16).padStart(2, "0"); return o; };
  return { ...m,
    makeCredential: async (pw: string, o: any) => ({ salt: "00112233445566778899aabbccddeeff", hash: h(String(pw)), iterations: m.PASSWORD_ITERATIONS, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy }),
    verifyPassword: async (c: any, pw: string) => c.hash === h(String(pw)) };
});
import { readiness, readinessLine, overview, itemRows, listLines, placeStatus, stockStatus, type StockLine } from "@md/core";
import { makeWorld, fullSync, snapshot } from "./hostile5-chaos3-lib";

const today = "2026-11-30" as any;
const L = (id: string, itemId: string, locationId: string, qty: number, required: number | null, expiry: string | null = "2027-12-01", lot = ""): StockLine & { lot: string } =>
  ({ id, itemId, locationId, qty, required, expiry: expiry as any, lot });

it("B386 an item is judged per place over all its lines: the restocked bag is Ready everywhere", () => {
  const lines = [L("s", "adr", "store", 9, null, "2027-12-01", "AD-8"), L("b1", "adr", "bag1", 2, 3), L("b2", "adr", "bag1", 1, null, "2027-12-01", "AD-8"), L("g", "gauze", "bag1", 4, 4)];
  const bag = lines.filter(l => l.locationId === "bag1");
  const r = readiness(bag, today);
  expect(r.verdict).toBe("ready");
  expect(readinessLine(r, false)).toBe("2 of 2 at or above required");
  const ps = placeStatus(lines, id => id === "store");
  expect([ps.get("b1"), ps.get("b2")]).toEqual(["ok", "ok"]);   // both line badges: at or above required
  const o = overview(lines, today);
  expect([o.out, o.low, o.none]).toEqual([0, 0, 1]);            // only the Store's line (no reorder level), never the bag's new lot
  const row = itemRows([{ id: "adr", name: "Adrenaline", state: "Active" }], lines, id => id === "store", today)[0];
  expect(row.status).toBe("ok");
  expect(listLines(lines, [], { stock: "low" }, today, () => ({ name: "x" }))).toEqual([]);
  expect(listLines(lines, [], { stock: "none" }, today, () => ({ name: "x" })).map(l => l.id)).toEqual(["s"]);
});

it("B386 still short when the lines together are short; an emptied expired lot doesn't count once a new lot holds the item; one line as before", () => {
  // 1 + 1 of required 3: short, both lines say so
  const short = [L("b1", "adr", "bag1", 1, 3), L("b2", "adr", "bag1", 1, null, "2027-12-01", "AD-8")];
  expect(readiness(short, today).verdict).toBe("short");
  expect([...placeStatus(short).values()]).toEqual(["low", "low"]);
  // Bag 2: the expired Ceftriaxone dispensed (0, required 2, old date), a new lot moved in from the Store (2)
  const replaced = [L("c1", "cef", "bag2", 0, 2, "2026-11-30"), L("c2", "cef", "bag2", 2, null, "2027-09-01", "CF-2")];
  const r2 = readiness(replaced, today);
  expect([r2.verdict, r2.expired, r2.out]).toEqual(["ready", 0, 0]);
  // expired stock still held: Not ready
  expect(readiness([L("c1", "cef", "bag2", 1, 2, "2026-11-29"), L("c2", "cef", "bag2", 2, null, "2027-09-01", "CF-2")], today).verdict).toBe("notReady");
  // a single line is judged exactly as before
  for (const l of [L("x", "a", "b", 0, 2), L("x", "a", "b", 1, 2), L("x", "a", "b", 2, 2), L("x", "a", "b", 2, null), L("x", "a", "b", 0, 0), L("x", "a", "b", 1, 1, "2026-11-01")]) {
    const one = readiness([l], today);
    const was = stockStatus(l);
    expect(placeStatus([l]).get("x")).toBe(was);
    expect(one.verdict).toBe(l.expiry && l.expiry < today ? "notReady" : was === "out" ? "notReady" : was === "low" ? "short" : was === "none" ? "notSetUp" : "ready");
  }
});

it("B386 the real store: dispense 1, restock from the Store's lot: a second line, and the bag is Ready; register = shelves unchanged", async () => {
  const W = await makeWorld(38600, 2); const [A, B] = W.macs; const { danny, bob, drL } = W.people;
  const P = (i: number, id: string) => W.macs[i].d.get("person", id)!;
  const store = A.d.records("location").find(l => l.kind === "store")!.id;
  const bag = A.d.records("location").find(l => l.kind !== "store" && l.state === "Active")!.id;
  const adr = String(await A.inv.addItem(P(0, drL), { name: "Adrenaline (R5)", locationId: store, qty: 9 }));
  const sLine = A.d.records("line").find(l => l.itemId === adr)!.id;
  await A.inv.editLine(P(0, drL), sLine, { qty: 9, required: "", lot: "AD-8", expiry: "2027-12-01" });
  const bLine = String(await A.inv.addLine(P(0, drL), adr, bag, { qty: 3, required: 3, lot: "", expiry: "2027-12-01" }));
  await fullSync(W);
  await B.inv.adjust(P(1, bob), bLine, "dispense", 1);
  const lines = () => B.d.records("line").filter(l => l.state === "Active") as any[];
  expect(readiness(lines().filter(l => l.locationId === bag && l.itemId === adr), today).verdict).toBe("short");
  const moved = await B.inv.move(P(1, bob), sLine, bag, 1);
  expect(moved.joined).toBe(false);   // the lot differs: its own line (lot tracking unchanged)
  const inBag = lines().filter(l => l.locationId === bag && l.itemId === adr);
  expect(inBag.map(l => [Number(l.qty), l.required ?? null, l.lot]).sort()).toEqual([[1, null, "AD-8"], [2, 3, ""]]);
  expect(readiness(inBag, today).verdict).toBe("ready");
  expect(itemRows([B.d.get("item", adr)!], lines(), id => id === store, today)[0].status).not.toBe("low");
  await fullSync(W);
  expect(snapshot(A.d)).toBe(snapshot(B.d));
  // controlled drugs: nothing in the stock or the register changed by this (readiness is how lines are shown, not what they hold)
  for (const m of W.macs) {
    expect(m.d.refused()).toEqual([]);
    for (const it of m.d.records("item").filter(i => i.controlled === true)) expect(m.reg.onShelves(it.id)).toBe(m.reg.balance(it.id));
    // Morphine in Bag 1 is judged over its lines too, and its lines are untouched
    const mo = m.d.records("item").find(i => i.controlled === true)!;
    const ml = m.d.records("line").filter(l => l.itemId === mo.id && l.locationId === bag && l.state === "Active") as any[];
    expect(readiness(ml, today).verdict).toBe(ml.reduce((s, l) => s + Number(l.qty), 0) >= 5 ? "ready" : "short");
  }
  void danny;
}, 120_000);
