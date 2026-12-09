// F20.5: the pane beside the list: preview, the facts, what can be done, and the editions. It can be closed; on narrow
// windows it covers the list.
import { useEffect, useRef, useState } from "react";
import { editionsOf, extraOf, formatCalendarDate, todayIn, sizeWords, isCheckDue, mayChange, mayManageLibrary, whyNotChange, printFooter, kindOfExt, OFFICE_OR_APPLE, folderLabel } from "@md/core";
import { hereWords, isBigVideo } from "../../state/useLibrary.js";
import KindIcon from "./KindIcon.jsx";

const words = (e) => String(e?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
const SHOW_PAGES = 30;

function PdfPreview({ hash }) {
  const box = useRef(null);
  const [note, setNote] = useState("Opening…");
  useEffect(() => {
    let off = false, close = () => {};
    (async () => {
      try {
        const { openPdf, drawPage } = await import("./pdf.js");
        const got = await openPdf(await window.md.library.read(hash));
        close = got.close;
        if (off) return;
        box.current.replaceChildren();
        const n = got.doc.numPages;
        for (let i = 1; i <= Math.min(n, SHOW_PAGES) && !off; i++) {
          const c = await drawPage(got.doc, i, 580);
          if (off) return;
          c.setAttribute("aria-label", `Page ${i} of ${n}`);
          box.current.appendChild(c);
          if (i === 1) setNote("");
        }
        setNote(n > SHOW_PAGES ? `The first ${SHOW_PAGES} of ${n} pages. Open it in its own app to see all.` : "");
      } catch { if (!off) setNote("No preview: open it in its own app."); }
    })();
    return () => { off = true; close(); };
  }, [hash]);
  return <><div ref={box} className="pv-pages" data-testid="pv-pdf" />{note ? <p className="pv-note">{note}</p> : null}</>;
}
function TextPreview({ hash }) {
  const [text, setText] = useState(null);
  useEffect(() => { let off = false; window.md.library.read(hash).then(b => { if (!off) setText(new TextDecoder().decode(b).slice(0, 20000)); }).catch(() => { if (!off) setText(""); }); return () => { off = true; }; }, [hash]);
  return <pre className="pv-text" data-testid="pv-text">{text ?? "Opening…"}</pre>;
}
function Preview({ item, edition, pdfHash, copyAway, here, checking, making, why, onFetch }) {
  if (item.kind === "link") return <p className="pv-note">A web page. “Open link” shows it in your web browser.<br /><span className="pv-url">{item.url}</span></p>;
  if (!here && checking) return <div className="pv-note"><p>Checking…</p></div>;
  if (!here) return <div className="pv-note" data-testid="pv-away"><p>{why || (isBigVideo(edition) ? `A big video (${sizeWords(edition.size)}): it downloads when first opened.` : "Not on this computer yet.")}</p><button type="button" className="btn small" onClick={onFetch}>{isBigVideo(edition) ? "Download and play" : "Download now"}</button></div>;
  const ext = edition.ext, kind = kindOfExt(ext), src = `libfile://f/${edition.hash}.${ext}`;
  if (ext === "pdf") return <PdfPreview hash={edition.hash} />;
  if (kind === "Photo" && ext !== "heic") return <img className="pv-img" src={src} alt={item.name} data-testid="pv-photo" />;
  if (kind === "Video") return <video className="pv-img" src={src} controls preload="metadata" data-testid="pv-video" />;
  if (kind === "Audio") return <audio src={src} controls data-testid="pv-audio" />;
  if (kind === "Text" && ext !== "rtf") return <TextPreview hash={edition.hash} />;
  if (pdfHash && copyAway) return <p className="pv-note">The PDF copy isn't here yet: open it in its own app.</p>;
  if (pdfHash) return <PdfPreview hash={pdfHash} />;
  return <p className="pv-note">{making && OFFICE_OR_APPLE.has(ext) ? "Making a PDF copy…" : "No preview: open it in its own app."}</p>;
}

export default function FilePane({ item, model, me, door, store, library, timeZone, dateStyle, today, starred, onClose, onDialog, toast }) {
  const [shown, setShown] = useState("");          // an earlier edition's id, while it is looked at
  const [why, setWhy] = useState("");
  const editions = editionsOf(model.editions, item.id);
  const current = editions[editions.length - 1] ?? null;
  const edition = editions.find(e => e.id === shown) ?? current;
  const old = !!edition && edition !== current;
  const extra = edition ? extraOf(model.extras, edition.id) : { pdfHash: "", textHash: "" };
  const here = !!edition && model.status[edition.hash] === "here";
  const copyAway = !!extra.pdfHash && model.status[extra.pdfHash] !== "here";   // the PDF copy travels on its own
  const row = { item, kind: item.kind === "link" ? "Link" : kindOfExt(current?.ext ?? "") ?? "Text", edition: current };
  const name = (id) => String(door.get("person", id)?.name ?? "someone");
  const date = (at) => formatCalendarDate(todayIn(timeZone, at), dateStyle);
  const change = mayChange(me, item), manage = mayManageLibrary(me);
  const archived = item.state !== "Active";
  useEffect(() => { setShown(""); setWhy(""); }, [item.id]);

  const attempt = async (fn) => { try { await fn(); } catch (e) { toast(words(e), "danger"); } };
  const ensure = async (hash) => {
    const r = await window.md.library.fetch(hash);
    if (!r.ok) { setWhy(r.why); toast(r.why, "danger"); return false; }
    setWhy(""); model.refresh(); return true;
  };
  const withFile = (fn) => () => attempt(async () => { if (await ensure(edition.hash)) await fn(); });
  const kind = edition ? kindOfExt(edition.ext) : null;
  const printable = edition && (edition.ext === "pdf" || extra.pdfHash || (kind === "Photo" && edition.ext !== "heic") || (kind === "Text" && edition.ext !== "rtf"));
  const whyNoPrint = item.kind === "link" ? "Print a link from the web page itself." : printable ? "" : kind === "Video" || kind === "Audio" ? "A video or sound can't be printed." : "No PDF copy to print: open it in its own app.";
  const print = withFile(async () => {
    const footer = printFooter(today, edition.n, dateStyle), job = { footer, superseded: old };
    if (edition.ext === "pdf" || extra.pdfHash) {
      const hash = edition.ext === "pdf" ? edition.hash : extra.pdfHash;
      if (!(await ensure(hash))) return;
      const { pdfPages } = await import("./pdf.js");
      const r = await pdfPages(await window.md.library.read(hash));
      if (r.total > r.pages.length) toast(`Only the first ${r.pages.length} of ${r.total} pages print here.`, "danger");
      Object.assign(job, { pages: r.pages, landscape: r.landscape });
    } else if (kind === "Photo") {
      const img = new Image(); img.crossOrigin = "anonymous";
      const bytes = await window.md.library.read(edition.hash);
      const url = URL.createObjectURL(new Blob([bytes]));
      img.src = url; await img.decode();
      const c = document.createElement("canvas"), k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      Object.assign(job, { pages: [c.toDataURL("image/jpeg", 0.9)], landscape: c.width > c.height });
    } else job.text = new TextDecoder().decode(await window.md.library.read(edition.hash)).slice(0, 2_000_000);
    await window.md.library.print(job);
  });
  const openOwn = item.kind === "link" ? () => attempt(() => window.md.library.openLink(item.url)) : withFile(() => window.md.library.open(edition.hash, item.name, edition.ext));
  const saveCopy = withFile(async () => { const r = await window.md.library.saveCopy(edition.hash, item.name, edition.ext); if (r.done) toast(`Saved a copy: ${r.file}`, "success"); });

  return (
    <aside className="lib-pane" aria-label={`About ${item.name}`} data-testid="lib-pane">
      <div className="pane-head"><KindIcon kind={row.kind} /><h2>{item.name}</h2><button type="button" className="btn small" onClick={onClose} aria-label="Close the pane" title="Close">✕</button></div>
      <div className={`pv${old ? " superseded" : ""}`} data-testid="pv">
        {/* the key starts the preview afresh for every file and edition: one file's pages must never stand under another's name */}
        <Preview key={`${item.id}|${edition?.hash ?? ""}|${extra.pdfHash}`} item={item} edition={edition} pdfHash={extra.pdfHash} copyAway={copyAway} here={item.kind === "link" || here} checking={!!edition && model.status[edition.hash] === undefined} making={!!(edition && model.busy[edition.id])} why={why} onFetch={() => attempt(async () => { if (await ensure(edition.hash) && extra.pdfHash) await ensure(extra.pdfHash); })} />
        {old ? <span className="stamp" data-testid="stamp">Superseded</span> : null}
      </div>
      <div className="pane-acts">
        <button type="button" className="btn small primary" onClick={openOwn}>{item.kind === "link" ? "Open link" : "Open in its own app"}</button>
        {item.kind !== "link" ? <button type="button" className="btn small" onClick={saveCopy}>Save a copy</button> : null}
        <button type="button" className="btn small" disabled={!!whyNoPrint} onClick={print}>Print</button>
        {!archived ? <button type="button" className="btn small" aria-pressed={starred} onClick={() => attempt(() => store.star(me, item.id, !starred))}>{starred ? "★ Unstar" : "☆ Star"}</button> : null}
      </div>
      {whyNoPrint ? <p className="lib-why">{whyNoPrint}</p> : null}
      <dl className="facts">
        {edition ? <><dt>Edition</dt><dd>{edition.n}{old ? " (superseded)" : ""} · {date(edition.at)} · {name(edition.by)}</dd></> : null}
        <dt>Owner</dt><dd>{name(item.ownerId)}</dd>
        <dt>Check by</dt><dd>{item.checkBy ? formatCalendarDate(item.checkBy, dateStyle) : "No check date"} {isCheckDue(item, today) ? <span className="badge b-warning nodot">Check due</span> : null}</dd>
        <dt>Source</dt><dd>{item.source || "—"}{item.licence ? ` · ${item.licence}` : ""}</dd>
        <dt>Folder</dt><dd>{folderLabel(model.folders, String(item.folderId ?? ""))}</dd>
        <dt>On this computer</dt><dd data-testid="pane-here">{(() => { const w = hereWords(row, model.status, model.kept); return w === "On this computer" ? "Yes" : w; })()}{edition ? <> · <span className="nw">{sizeWords(edition.size)}</span></> : null}</dd>
      </dl>
      {current && isBigVideo(current) ? <label className="lib-tick"><input type="checkbox" checked={model.kept.has(item.id)} onChange={(e) => attempt(() => model.keepOnThisComputer(item.id, e.target.checked))} /> Keep on this computer</label> : null}
      <div className="pane-acts">
        {archived ? (
          <button type="button" className="btn small" disabled={!manage} onClick={() => attempt(async () => { const name = await store.restore(me, item.id); toast(name === item.name ? `${name} is back in the Library.` : `Back in the Library as “${name}”: “${item.name}” is taken.`, "success"); })}>Bring back</button>
        ) : <>
          {item.kind === "file" ? <button type="button" className="btn small" disabled={!change} onClick={() => onDialog({ kind: "edition", item, current })}>New edition…</button> : null}
          <button type="button" className="btn small" disabled={!change} onClick={() => onDialog({ kind: "checkby", item })}>Set check date…</button>
          <button type="button" className="btn small" disabled={!change} onClick={() => onDialog({ kind: "move", item })}>Move or rename…</button>
          <button type="button" className="btn small" disabled={!manage} onClick={() => attempt(() => store.pin(me, item.id, !item.pinned))}>{item.pinned ? "Unpin from shelf" : "Pin for all"}</button>
          <button type="button" className="btn small danger" disabled={!change} onClick={() => onDialog({ kind: "archive", item })}>Archive…</button>
        </>}
      </div>
      {!change ? <p className="lib-why" data-testid="pane-why">{whyNotChange(me, item, name(item.createdBy))}</p> : !manage ? <p className="lib-why">Only a manager pins files for everyone.</p> : null}
      {editions.length ? (
        <div className="editions" data-testid="editions">
          <h3>Editions</h3>
          <ul>
            {editions.slice().reverse().map(e => (
              <li key={e.id} className={e === edition ? "on" : ""}>
                <span><b>Edition {e.n}</b> · {date(e.at)} · {name(e.by)}<br /><span className="ednote">{e.note}</span></span>
                {e === current ? <span className="badge b-success nodot">Current</span> : <button type="button" className="btn small" onClick={() => setShown(e.id)}>Preview</button>}
              </li>
            ))}
          </ul>
          {old ? <div className="pane-acts"><button type="button" className="btn small" onClick={() => setShown("")}>Back to the current edition</button>
            {!archived ? <button type="button" className="btn small" disabled={!change} onClick={() => attempt(async () => { await store.bringBack(me, item.id, edition.id); setShown(""); toast(`Edition ${edition.n} is current again, as a new edition.`, "success"); })}>Bring edition {edition.n} back</button> : null}</div> : null}
        </div>
      ) : null}
    </aside>
  );
}
