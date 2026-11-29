// B336 (hostile round 8): after the recovery screen puts back this computer's own (older) backup, the door must know how much
// this computer itself wrote, or its own later changes in its own folder file look like "another computer using this name".
// This counts this computer's own changes in the backup and in its own folder file (each message once) and gives the store's
// "own" note ({ n, last }): with more of its own in the file than in the backup, the door takes its own changes back from the
// folder (as after a lost store), dated no later than the newest it wrote there.
// Plain JavaScript without the screens, so the store's unit tests can use it too.
export function ownAfterRestore(messages, fileText, device) {
  if (typeof device !== "string" || !device) return null;
  const at = new Map();
  const take = (c) => { if (c && typeof c === "object" && c.device === device && typeof c.messageId === "string" && typeof c.at === "number" && Number.isFinite(c.at)) at.set(c.messageId, c.at); };
  for (const m of Array.isArray(messages) ? messages : []) take(m);
  if (typeof fileText === "string") for (const raw of fileText.split("\n")) {
    const line = raw.replace(/^\uFEFF/, "");
    if (!line.trim()) continue;
    try { take(JSON.parse(line)); } catch { /* a half line */ }
  }
  let last = 0; for (const t of at.values()) if (t > last) last = t;
  return { n: at.size, last };
}

// B338 (hostile round 8): the shared folder holds changes, but even the oldest is dated more than 10 minutes after this computer's
// clock: nothing can be taken (a change ahead of the clock waits), and the reason is this computer's date and time, not iCloud.
// texts: the folder's files' contents. Returns how far ahead the oldest change is (ms), or 0.
export const AHEAD_MS = 10 * 60 * 1000;
export function clockBehindBy(texts, now) {
  let first = Infinity;
  for (const text of Array.isArray(texts) ? texts : []) if (typeof text === "string") for (const raw of text.split("\n")) {
    const line = raw.replace(/^\uFEFF/, "");
    if (!line.trim()) continue;
    try { const c = JSON.parse(line); if (c && typeof c.at === "number" && Number.isFinite(c.at) && typeof c.messageId === "string" && c.at < first) first = c.at; } catch { /* a half line */ }
  }
  return Number.isFinite(first) && first - now > AHEAD_MS ? first - now : 0;
}
