// Hostile round 3, fixer "people": B156 (date helpers never throw), B161 (names), B178 (register links), B181 (check values).
import { describe, it, expect } from "vitest";
import { todayIn, formatTimeIn, expiryStatus, formatCalendarDate, formatDayLong, safeTimeZone, trainingStatus, completionProblem, expiryFor,
  cleanPersonName, mixedAlphabetProblem, registerNamesPerson, registerNamesStock, credentialUsable, oneTimeExpired, ONE_TIME_MS } from "../src";

describe("B156 date helpers never throw", () => {
  const now = Date.UTC(2026, 10, 28, 1, 0);
  it("a time zone that doesn't exist falls back to the computer's own", () => {
    expect(() => todayIn("Mars/Base", now)).not.toThrow();
    expect(todayIn("Mars/Base", now)).toBe(todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone, now));
    expect(formatTimeIn(now, "Mars/Base")).toMatch(/^\d\d:\d\d$/);
    expect(todayIn(undefined as any, now)).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(safeTimeZone("Pacific/Port_Moresby")).toBe("Pacific/Port_Moresby");
  });
  it("a moment that isn't one gives no date instead of an error", () => {
    expect(todayIn("UTC", NaN)).toBe("");
    expect(formatTimeIn(Infinity, "UTC")).toBe("");
    expect(formatCalendarDate(undefined as any)).toBe("");
    expect(formatDayLong(42 as any)).toBe("");
  });
  it("an expiry that isn't a real date counts as no date, marked to check", () => {
    expect(expiryStatus("2027-02-31", "2026-11-28")).toEqual({ kind: "none", days: null, check: true });
    expect(expiryStatus(12345 as any, "2026-11-28")).toEqual({ kind: "none", days: null, check: true });
    expect(expiryStatus("2027-02-28", "")).toEqual({ kind: "none", days: null });
    expect(expiryStatus(null, "2026-11-28")).toEqual({ kind: "none", days: null });
    expect(expiryStatus("2026-11-29", "2026-11-28").kind).toBe("tomorrow");
  });
  it("training dates: a bad date or a bad today never throws", () => {
    expect(trainingStatus({ status: "done", expires: "2027-02-31" } as any, "2026-11-28").kind).toBe("done");
    expect(trainingStatus({ status: "done", expires: "2027-02-01" } as any, "").kind).toBe("done");
    expect(completionProblem("2026-01-01", "")).toMatch(/time zone/);
    expect(expiryFor("2026-02-31", { validMonths: 12 } as any)).toBeNull();
  });
});

describe("B161 people's names", () => {
  it("invisible characters out, spaces made one", () => {
    expect(cleanPersonName(" Dan\u200Bny\u00A0\u00A0 Ex\u202Eample\u2066 ")).toBe("Danny Example");
    expect(cleanPersonName("Ｄａｎｎｙ")).toBe("Danny");   // full-width letters made plain
  });
  it("Latin mixed with Cyrillic or Greek lookalikes is refused; one alphabet is fine", () => {
    expect(mixedAlphabetProblem("Dаnny Example")).toMatch(/Latin and Cyrillic/);
    expect(mixedAlphabetProblem("Dr L. Εxample")).toMatch(/Latin and Greek/);
    expect(mixedAlphabetProblem("Danny Example")).toBeNull();
    expect(mixedAlphabetProblem("Иван Пример")).toBeNull();
    expect(mixedAlphabetProblem("José Müller-Øster")).toBeNull();
  });
});

describe("B178 register links", () => {
  const lines = [{ id: "c1", itemId: "i1", kind: "out" as const, qty: 1, lineId: "l1", witness: "p-w", doctor: "p-d", createdBy: "p-n" }, { id: "c2", itemId: "i2", kind: "moved" as const, qty: 1, fromLineId: "l2", toLineId: "l3", askedDoctor: "p-a" }];
  it("people named anywhere in the register", () => {
    for (const p of ["p-w", "p-d", "p-n", "p-a"]) expect(registerNamesPerson(lines, [], p)).toBe(true);
    expect(registerNamesPerson(lines, [{ cdlineId: "c1", decision: "approve", createdBy: "p-x" }], "p-x")).toBe(true);
    expect(registerNamesPerson(lines, [], "p-other")).toBe(false);
  });
  it("items with a register, and lines a register line names", () => {
    expect(registerNamesStock(lines, "item", "i2")).toBe(true);
    for (const l of ["l1", "l2", "l3"]) expect(registerNamesStock(lines, "line", l)).toBe(true);
    expect(registerNamesStock(lines, "line", "l9")).toBe(false);
  });
});

describe("B181 check values", () => {
  it("a damaged check value is recognised before it is used", () => {
    const good = { salt: "00112233445566778899aabbccddeeff", hash: "a".repeat(64), iterations: 600000, mustChange: false, setAt: 1, setBy: "x" };
    expect(credentialUsable(good)).toBe(true);
    for (const bad of [{ ...good, iterations: 0 }, { ...good, iterations: 1e12 }, { ...good, salt: "zz" }, { ...good, hash: "" }, null, "x"]) expect(credentialUsable(bad)).toBe(false);
  });
  it("one-time passwords run out after 72 hours", () => {
    expect(oneTimeExpired({ mustChange: true, setAt: 0 }, ONE_TIME_MS)).toBe(false);
    expect(oneTimeExpired({ mustChange: true, setAt: 0 }, ONE_TIME_MS + 1)).toBe(true);
    expect(oneTimeExpired({ mustChange: false, setAt: 0 }, ONE_TIME_MS * 10)).toBe(false);
  });
});

import { visibleFields, visiblePerson, mayseePinAlerts, pinProblem, witnessProblem } from "../src";
describe("B171 (Q61 = A) what each person may see; B184 PIN length; B180 witnesses", () => {
  const p = { id: "p1", name: "Anna Example", profession: "Nurse", level: "Work", email: "a@example.org", staffNo: "S-001", medicalCode: "X", phone: "1" };
  it("Work level sees name, profession, level; email, staff number, medical code only Manage and the person", () => {
    const work = visiblePerson({ id: "p2", level: "Work", state: "Active" }, p);
    expect(work).toMatchObject({ name: "Anna Example", profession: "Nurse", level: "Work" });
    expect(work).not.toHaveProperty("email"); expect(work).not.toHaveProperty("staffNo"); expect(work).not.toHaveProperty("medicalCode"); expect(work).not.toHaveProperty("phone");
    expect(visibleFields({ id: "p3", level: "Manage", state: "Active" }, p).has("email")).toBe(true);
    expect(visibleFields({ id: "p1", level: "View", state: "Active" }, p).has("medicalCode")).toBe(true);
  });
  it("PIN alerts only for the doctor and the Head Doctor", () => {
    expect(mayseePinAlerts({ id: "d1", state: "Active" }, "d1", ["h1"])).toBe(true);
    expect(mayseePinAlerts({ id: "h1", state: "Active" }, "d1", ["h1"])).toBe(true);
    expect(mayseePinAlerts({ id: "n1", state: "Active", level: "Manage" }, "d1", ["h1"])).toBe(false);
  });
  it("new PINs 6 to 8 digits; witnesses doctors or nurses at Work or Manage", () => {
    expect(pinProblem("4826")).toMatch(/6 to 8/); expect(pinProblem("482613")).toBeNull();
    expect(witnessProblem({ state: "Active", level: "View", profession: "Nurse" })).toMatch(/View level/);
    expect(witnessProblem({ state: "Active", level: "Manage", profession: "Other" })).toMatch(/doctor or nurse/);
    expect(witnessProblem({ state: "Active", level: "Work", profession: "Doctor" })).toBeNull();
  });
});
