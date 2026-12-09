// MD5 Medical Library, hostile round 3 (Stage 8): the pane beside the list, drawn without Electron (React's static
// rendering, nothing opened). Made-up file and people. States the CORRECT behaviour.
import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const H = (c: string) => c.repeat(64);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("ATTACK: a Word file that is here, while its PDF copy (made on a Mac) has not arrived yet", () => {
  it("the pane never says “Not on this computer yet” for a file it also calls “On this computer”, and offers no download of a file that is here", async () => {
    (globalThis as any).React = React;
    const { default: FilePane } = await import("../../../apps/desktop/src/components/library/FilePane.jsx");
    const item = { id: "i1", kind: "file", name: "Burns dressing guide", state: "Active", folderId: "", ownerId: "demo-p1", createdBy: "demo-p1", checkBy: "", source: "Own document", licence: "" };
    const edition = { id: "e1", itemId: "i1", hash: H("a"), ext: "docx", size: 20000, n: 1, at: Date.UTC(2026, 11, 9), by: "demo-p1", note: "First edition" };
    const model = {
      editions: [edition], extras: [{ editionId: "e1", pdfHash: H("p"), textHash: "" }], folders: [],
      status: { [H("a")]: "here", [H("p")]: "missing" }, busy: {}, kept: new Set(), refresh: () => {}, keepOnThisComputer: async () => {},
    };
    const me = { id: "demo-p1", name: "Anna", level: "Work", job: "Nurse", state: "Active" };
    const door = { get: (_t: string, id: string) => (id === "demo-p1" ? me : undefined) };
    const html = renderToStaticMarkup(React.createElement(FilePane, {
      item, model, me, door, store: {}, library: {}, timeZone: "Pacific/Port_Moresby", dateStyle: "long", today: "2026-12-09",
      starred: false, onClose: () => {}, onDialog: () => {}, toast: () => {},
    }));
    const t = text(html);
    const saysHere = /On this computer\s+Yes/.test(t), saysAway = t.includes("Not on this computer yet");
    expect({ saysHere, saysAway, offersDownload: t.includes("Download now") }).toEqual({ saysHere: true, saysAway: false, offersDownload: false });
  });
});
