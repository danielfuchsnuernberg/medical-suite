// MD5 Medical Library, hostile round 2 (Stage 8): B452 said a file or folder is never out of sight "in all three views".
// The Columns view is drawn here to a string (no window), with a file whose folder was archived on another computer.
import { describe, it, expect } from "vitest";
import * as React from "react";
const { createElement } = React;
import { renderToStaticMarkup } from "react-dom/server";
import { rowsOf } from "../src";
(globalThis as any).React = React;   // the screens are written for the program's own JSX setting
// @ts-ignore: a screen part of the desktop program
const ColumnsView = (await import("../../../apps/desktop/src/components/library/ColumnsView.jsx")).default;

const T0 = Date.UTC(2026, 11, 9, 1, 0);
const rec = (o: any) => ({ state: "Active", createdAt: T0, createdBy: "w", changedAt: T0, changedBy: "w", ...o });
const draw = (folders: any[], items: any[], editions: any[], folderId = "") => renderToStaticMarkup(createElement(ColumnsView, {
  folders, rows: rowsOf(items, editions), folderId, sel: undefined, onSelect: () => {}, onOpenFolder: () => {}, status: {}, kept: new Set(), stars: new Set(), today: "2026-12-09",
}));

describe("ATTACK on B452: the Columns view", () => {
  it("a file whose folder was archived meanwhile (on another computer) shows at the top, as in List and Tiles", () => {
    const folders = [rec({ id: "f", name: "Old forms", parentId: "", state: "Archived" })];
    const items = [rec({ id: "i", name: "Neonatal resuscitation", kind: "file", folderId: "f" })];
    const eds = [rec({ id: "e", itemId: "i", ext: "pdf", size: 1, hash: "a".repeat(64) })];
    expect(draw(folders, items, eds)).toContain("Neonatal resuscitation");
  });
  it("HOLDS: a folder whose parent was archived shows at the top (1)", () => {
    const folders = [rec({ id: "f", name: "Old forms", parentId: "", state: "Archived" }), rec({ id: "g", name: "Neonates", parentId: "f" })];
    expect(draw(folders, [], [])).toContain("Neonates");
  });
});
