// MD5 (F20): what the Library screens read, and the quiet work behind them: which files are on this computer, fetching
// the ones that aren't (two at a time, big videos only when asked for), putting lost copies back into the shared folder,
// and making the words and PDF copies of new files. It runs whoever is signed in, so offline copies are always complete.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { rowsOf, mayAdd, extraOf, deletedHashes, BIG_VIDEO_BYTES, OFFICE_OR_APPLE, kindOfExt } from "@md/core";

const api = () => window.md && window.md.library;
let worker = null, nextId = 0;
const waiting = new Map();
function officeText(bytes, ext) {
  if (!worker) {
    worker = new Worker(new URL("../components/library/textWorker.js", import.meta.url), { type: "module" });
    worker.onmessage = (e) => { const r = waiting.get(e.data.id); waiting.delete(e.data.id); if (r) r(e.data.words); };
  }
  return new Promise((res) => { const id = ++nextId; waiting.set(id, res); worker.postMessage({ id, bytes, ext }); setTimeout(() => { if (waiting.delete(id)) res(""); }, 120000); });
}
const isBigVideo = (ed) => ed && kindOfExt(ed.ext) === "Video" && ed.size > BIG_VIDEO_BYTES;

export default function useLibrary(door, store, tick, me) {
  const [status, setStatus] = useState({});
  const [texts, setTexts] = useState({});        // textHash → words
  const [busy, setBusy] = useState({});          // editionId → true while its words / PDF copy are being made
  const [round, setRound] = useState(0);
  const tried = useRef(new Set());
  const running = useRef(false), again = useRef(false);
  const meRef = useRef(me); meRef.current = me;
  const again_ = useCallback(() => setRound(n => n + 1), []);

  const data = useMemo(() => {
    if (!store) return { folders: [], items: [], editions: [], extras: [], rows: [] };
    const folders = store.folders(), items = store.items(), editions = store.allEditions(), extras = store.extras();
    return { folders, items, editions, extras, rows: rowsOf(items, editions) };
  }, [store, tick]);   // eslint-disable-line react-hooks/exhaustive-deps
  const dataRef = useRef(data); dataRef.current = data;
  const [keptList, setKeptList] = useState(null);   // shown at once; the database keeps it
  const keptRef = useRef(new Set());
  keptRef.current = new Set(keptList ?? door?.local("libkeep") ?? []);

  const work = useCallback(async () => {
    const lib = api(); if (!lib || !door) return;
    // deleted for good (here or elsewhere): the shelf wipes those files after 3 days (read fresh, never an older picture)
    if (store) await lib.forget(deletedHashes(store.items(), store.allEditions(), store.extras())).catch(() => {});
    const { editions, extras, items } = dataRef.current;
    const alive = new Set(items.map(i => i.id));
    const eds = editions.filter(e => alive.has(e.itemId));
    const extrasBy = new Map(eds.map(e => [e.id, extraOf(extras, e.id)]));
    const all = [...new Set(eds.flatMap(e => [e.hash, extrasBy.get(e.id).pdfHash, extrasBy.get(e.id).textHash]).filter(Boolean))];
    if (!all.length) return;
    let st = await lib.status(all);
    // fetch what is missing: every file except big videos nobody asked to keep
    const keep = keptRef.current;
    const skip = new Set(eds.filter(e => isBigVideo({ ...e }) && !keep.has(e.itemId)).map(e => e.hash));
    const queue = all.filter(h => (st[h] === "shared" || st[h] === "cloud") && !skip.has(h));
    const fetchOne = async () => { for (let h = queue.shift(); h; h = queue.shift()) if ((await lib.fetch(h).catch(() => null))?.ok) setStatus(s => ({ ...s, [h]: "here" })); };   // said as soon as it is here
    if (queue.length) { await Promise.all([fetchOne(), fetchOne()]); st = await lib.status(all); }
    setStatus(st);
    await lib.push(all.filter(h => st[h] === "here")).catch(() => {});
    // the words of each file, for search
    const dec = new TextDecoder();
    const found = {};
    for (const x of extrasBy.values()) if (x.textHash && st[x.textHash] === "here" && !tried.current.has("t" + x.textHash)) {
      try { found[x.textHash] = dec.decode(await lib.read(x.textHash)); tried.current.add("t" + x.textHash); } catch { /* next round */ }
    }
    if (Object.keys(found).length) setTexts(t => ({ ...t, ...found }));
    // new files: a PDF copy (Office and Apple files, on a Mac) and their words
    const who = meRef.current;
    if (!who || !mayAdd(who)) return;
    const canPdf = await lib.canMakePdf().catch(() => false);
    for (const e of eds) {
      if (meRef.current?.id !== who.id) break;       // signed out or someone else now: nothing more in the first one's name
      const x = extrasBy.get(e.id);
      if (st[e.hash] !== "here" || isBigVideo(e)) continue;
      const kind = kindOfExt(e.ext);
      const wantPdf = canPdf && OFFICE_OR_APPLE.has(e.ext) && !x.pdfHash && !tried.current.has("p" + e.id);
      const wantText = !x.textHash && ["PDF", "Word", "Excel", "PowerPoint", "Pages", "Numbers", "Keynote", "Text"].includes(kind) && !tried.current.has("w" + e.id + (x.pdfHash ? "+" : ""));
      if (!wantPdf && !wantText) continue;
      setBusy(b => ({ ...b, [e.id]: true }));
      try {
        let pdfHash = x.pdfHash;
        if (wantPdf) {
          tried.current.add("p" + e.id);
          const r = await lib.makePdf(e.hash, e.ext);
          if (r.ok) { pdfHash = r.hash; await store.addExtra(who, e.id, { pdfHash }); }
        }
        if (!x.textHash) {
          tried.current.add("w" + e.id + (pdfHash ? "+" : ""));
          let words = "";
          if (["docx", "xlsx", "pptx"].includes(e.ext)) words = await officeText(await lib.read(e.hash), e.ext);
          else if (e.ext === "pdf" || pdfHash) words = await (await import("../components/library/pdf.js")).pdfWords(await lib.read(e.ext === "pdf" ? e.hash : pdfHash));
          else if (kind === "Text") words = dec.decode(await lib.read(e.hash)).slice(0, 2_000_000);
          if (words.trim()) {
            let bytes = new TextEncoder().encode(words);
            if (bytes.length > 7_900_000) bytes = bytes.slice(0, 7_900_000);
            const r = await lib.storeBytes(bytes);
            await store.addExtra(who, e.id, { textHash: r.hash });
          }
        }
      } catch { /* a file that can't be read: found by its name; no copy */ }
      setBusy(b => { const n = { ...b }; delete n[e.id]; return n; });
    }
  }, [door, store]);

  useEffect(() => {
    if (!door) return;
    const t = setTimeout(async () => {
      if (running.current) { again.current = true; return; }
      running.current = true;
      try { await work(); } catch { /* tried again at the next change */ }
      running.current = false;
      if (again.current) { again.current = false; again_(); }
    }, 150);
    return () => clearTimeout(t);
  }, [door, tick, round, work, me?.id, again_]);
  // files arriving through iCloud don't change any record, so look again now and then
  useEffect(() => { const t = setInterval(again_, 60000); return () => clearInterval(t); }, [again_]);

  // a file just added is looked for at once, not only when the quiet work gets round to it (B469)
  useEffect(() => {
    const lib = api(); if (!lib) return;
    const unknown = [...new Set([...data.editions.map(e => e.hash), ...data.extras.map(x => x.pdfHash)].filter(h => h && status[h] === undefined))];
    if (unknown.length) lib.status(unknown).then(st => setStatus(old => ({ ...st, ...old }))).catch(() => {});
  }, [data]);   // eslint-disable-line react-hooks/exhaustive-deps
  /** The words of an item's current edition, for search. */
  const textOf = useCallback((editionId) => texts[extraOf(data.extras, editionId).textHash] ?? "", [texts, data.extras]);
  const keepOnThisComputer = async (itemId, on) => {
    const k = new Set(keptRef.current); if (on) k.add(itemId); else k.delete(itemId);
    keptRef.current = k; setKeptList([...k]);
    await door.setLocal("libkeep", [...k]); again_();
  };
  return { ...data, status, busy, textOf, refresh: again_, kept: keptRef.current, keepOnThisComputer };
}

/** F20.3: said in words, never by an icon alone. */
export function hereWords(row, status, kept) {
  if (row.kind === "Link") return "Link · needs internet";
  const h = row.edition?.hash;
  if (status[h] === "here") return kept.has(row.item.id) ? "On this computer · kept" : "On this computer";
  if (isBigVideo(row.edition)) return "Downloads when opened";
  if (status[h] === undefined) return "Checking…";
  return status[h] === "shared" || status[h] === "cloud" ? "Downloading…" : "Not here yet";
}
export { isBigVideo };
