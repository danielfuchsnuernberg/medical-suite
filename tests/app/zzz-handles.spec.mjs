// B426 (8 Dec 2026): runs last in a full run (files run in name order, one worker). A program a test started and never closed
// keeps the test worker alive, and the run then ends with "Worker teardown timeout". This names it instead.
import { test, expect } from "@playwright/test";
test("B426 no program a test started is still open at the end of the run", async () => {
  const left = process._getActiveHandles().filter(h => h && h.constructor && h.constructor.name === "ChildProcess" && h.exitCode === null && h.signalCode === null);
  expect(left.map(h => `pid ${h.pid}: ${String(h.spawnargs.slice(-3).join(" "))}`)).toEqual([]);
});
