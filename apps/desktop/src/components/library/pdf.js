// MD5: reading PDFs (preview pages, words for search, pages to print) with pdf.js. Nothing inside a PDF is ever run:
// pdf.js only draws it and reads its text (no scripting, no code built from the file).
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { MAX_WORDS } from "@md/core";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export const openPdf = (bytes) => {
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes).slice(), isEvalSupported: false, useWasm: false, disableAutoFetch: true, stopAtErrors: false });
  return task.promise.then(doc => ({ doc, close: () => task.destroy() }));
};
export async function drawPage(doc, n, width) {
  const page = await doc.getPage(n);
  const one = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(4, width / one.width) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport }).promise;
  return canvas;
}
export async function pdfWords(bytes) {
  const { doc, close } = await openPdf(bytes);
  try {
    let out = "";
    for (let i = 1; i <= Math.min(doc.numPages, 2000) && out.length < MAX_WORDS; i++) {
      const t = await (await doc.getPage(i)).getTextContent();
      out += t.items.map(x => (x.str ?? "") + (x.hasEOL ? " " : "")).join("") + " ";
    }
    return out.replace(/\s+/g, " ").trim().slice(0, MAX_WORDS);
  } finally { close(); }
}
/** Every page as a picture, for printing (at most 300 pages). */
export async function pdfPages(bytes) {
  const { doc, close } = await openPdf(bytes);
  try {
    const pages = []; let landscape = false;
    for (let i = 1; i <= Math.min(doc.numPages, 300); i++) {
      const c = await drawPage(doc, i, 1600);
      if (i === 1) landscape = c.width > c.height;
      pages.push(c.toDataURL("image/jpeg", 0.85));
      c.width = c.height = 0;
    }
    return { pages, landscape, total: doc.numPages };
  } finally { close(); }
}
