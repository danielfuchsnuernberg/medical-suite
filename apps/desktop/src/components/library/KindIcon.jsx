// The kind of a file as a small coloured tile with its short name (never colour alone: the letters say it).
const SHORT = { PDF: "PDF", Word: "DOC", Excel: "XLS", PowerPoint: "PPT", Pages: "PGS", Numbers: "NUM", Keynote: "KEY", Video: "VID", Photo: "IMG", Audio: "AUD", Text: "TXT", Link: "WEB" };

export default function KindIcon({ kind, folder = false }) {
  if (folder) return <span className="kicon k-folder" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /></svg></span>;
  return <span className={`kicon k-${String(kind).toLowerCase()}`} aria-hidden="true">{SHORT[kind] ?? "?"}</span>;
}
