// Stage 8, round 1: what the fixes added beyond the attack tests (B452 cycles, B463 delete for good on every computer).
import { describe, it, expect } from "vitest";
import { childFolders, deletedHashes, looksLikePatientFile } from "../src";

const f = (id: string, parentId: string, state = "Active") => ({ id, name: id, parentId, state }) as any;
const reach = (folders: any[]) => { const seen = new Set<string>(); const walk = (id: string) => { for (const c of childFolders(folders, id)) if (!seen.has(c.id)) { seen.add(c.id); walk(c.id); } }; walk(""); return [...seen].sort(); };

describe("folders are never out of sight", () => {
  it("two folders moved into each other on two computers, and the folder inside one of them", () => {
    expect(reach([f("a", "b"), f("b", "a"), f("c", "a")])).toEqual(["a", "b", "c"]);
  });
});
describe("delete for good: which files every computer removes", () => {
  const items = [{ id: "kept" }] as any[];
  const editions = [{ id: "e1", itemId: "kept", hash: "same" }, { id: "e2", itemId: "gone", hash: "same" }, { id: "e3", itemId: "gone", hash: "only" }] as any[];
  const extras = [{ editionId: "e3", pdfHash: "pdf", textHash: "words" }, { editionId: "e1", textHash: "mine" }] as any[];
  it("the deleted entry's files, its PDF copy and its words, never one another entry still uses", () => {
    expect(deletedHashes(items, editions, extras).sort()).toEqual(["only", "pdf", "words"]);
  });
  it("nothing deleted, nothing removed", () => { expect(deletedHashes(items, [editions[0]], [extras[1]])).toEqual([]); });
});
describe("the patient check does not stop ordinary protocols", () => {
  it("capitals and small letters without a person", () => {
    for (const n of ["BURNS PROTOCOL.pdf", "snake bite day 3 checklist.pdf", "ECG GUIDE.pdf", "e.g. wound care.pdf", "SOP 4 Snake bite.pdf", "Mrna vaccines.pdf"]) expect(looksLikePatientFile(n), n).toBe(false);
  });
});
