// B79 (A10, Q1 = A): a shared folder (Danny's iCloud) as a stand-in for the server, until REACH SD2.
// Each computer appends its own change messages to its own file and reads every computer's file. A message is the same
// as one sent to a server, so the door's rules (counted once, two computers offline, frozen records) apply unchanged.
// The file access itself is done by the program's main process (electron/main.cjs), which writes only this computer's file.
import type { Change } from "@md/core";
import type { Transport } from "./transport";
import { FORMAT } from "./incoming";

export interface FolderIO {
  list(): Promise<string[]>;                 // the *.changes files in the folder
  read(name: string): Promise<string>;
  append(text: string): Promise<void>;       // to this computer's own file
}
export interface OtherComputer { file: string; messages: number; lastAt: number | null }

/** B92/B127: one change is one line in the folder, at most this many characters (main.cjs and the reading side use the same). */
export const MAX_CHANGE_CHARS = 1_000_000;
/** B127: one write to the folder at most this many characters (main.cjs refuses more); the waiting list goes in pieces under it. */
export const MAX_WRITE_CHARS = 4_000_000;
/** B127: the plain reason when one change can't go through the shared folder (null when it fits). */
export function tooBigToShare(c: Change): string | null {
  const n = JSON.stringify(c).length;
  return n > MAX_CHANGE_CHARS ? `Too big to share: this one change is ${n.toLocaleString("en")} characters; the shared folder takes at most ${MAX_CHANGE_CHARS.toLocaleString("en")} per change. Split it into smaller steps.` : null;
}
export interface TooBig { messageId: string; recordType: string; op: string; why: string }
/** B158: one computer's file is read up to this many characters (main.cjs refuses a file over 64 MB the same way); years of real
 *  use stay far below it. A bigger file is not read at all, and Settings › Sharing names it. */
export const MAX_FILE_CHARS = 64_000_000;
/** B158: all files together, per sync, at most this many characters; the rest waits and is named. */
export const MAX_SYNC_CHARS = 256_000_000;
/** B158: a file in the folder that was not read this time, and why (for Settings › Sharing). */
export interface Unread { file: string; why: string }
/** B350: the words main.cjs uses when a file is only an iCloud placeholder for now ("… is still being downloaded from iCloud."). */
export const DOWNLOADING = /still being downloaded/i;
const mb = (n: number) => `${Math.ceil(n / 1e6).toLocaleString("en")} MB`;

const isChange = (c: any): c is Change => !!c && typeof c === "object" && typeof c.messageId === "string" && typeof c.recordType === "string" && typeof c.op === "string" && typeof c.recordId === "string";

export class FolderTransport implements Transport {
  /** What the last read found from the other computers (for Settings › Sharing). */
  others: OtherComputer[] = [];
  lastReadAt: number | null = null;
  /** B127: changes that can never go through the folder (each over the per-change limit). They stay on this computer and
   *  never hold back the others. Settings › Sharing can name them. */
  tooBig: TooBig[] = [];
  /** B158: files left unread at the last read (too big, or over the per-sync limit). */
  unread: Unread[] = [];
  /** B154: the file each change of the last read came from, in the order pull() returned them (the door reads it). */
  lastFrom: string[] = [];
  /** B154: the other computers' files of the last read, with the time of each one's newest change. */
  lastFiles = new Map<string, number | null>();
  /** B337 (hostile round 8): every file in the folder at the last read, and the ones read whole then (the door relays the changes of a
   *  computer whose file is gone, and Settings names it). */
  lastListed: string[] = [];
  lastReadWhole = new Set<string>();
  /** B224: the ids already in this computer's own file (from the last read, or read once before the first write). */
  private ownIds: Set<string> | null = null;
  constructor(private io: FolderIO, private ownFile: string, private now: () => number = Date.now) {}
  /** B350: null when this computer's own file is in the folder but can't be read now (iCloud keeps it in the cloud: only its
   *  placeholder is here): nothing is written into it until it is back, so its history is never written twice. */
  private async knownOwn(): Promise<Set<string> | null> {
    if (this.ownIds) return this.ownIds;
    const ids = new Set<string>();
    try {
      if ((await this.io.list()).includes(this.ownFile)) {
        let text: unknown;
        try { text = await this.io.read(this.ownFile); } catch (e) { if (DOWNLOADING.test(String((e as Error)?.message ?? e))) return null; throw e; }
        if (typeof text === "string") for (const raw of text.split("\n")) { const line = raw.replace(/^\uFEFF/, ""); if (!line.trim() || line.length > MAX_CHANGE_CHARS) continue; try { const c = JSON.parse(line); if (isChange(c)) ids.add(c.messageId); } catch { /* a half line */ } }
      }
    } catch { /* can't read it now: nothing is taken as there, so nothing is lost (at worst written twice, kept once) */ return ids; }
    this.ownIds = ids;
    return ids;
  }
  online() { return true; }                   // a folder that can't be reached throws; the door then shows “offline”
  /** B127: written in pieces, each under the per-write limit; one change over the per-change limit is left out (and listed in
   *  tooBig) so it can never stop this computer's sharing. Returns the ids that are now in the folder. */
  async push(changes: Change[]): Promise<string[]> {
    const done: string[] = []; const tooBig: TooBig[] = [];
    // B224: a change already in this computer's own file (e.g. a backup put back on the recovery screen, all to the outbox) is
    // done without being written again
    const own = await this.knownOwn();
    if (!own) return done;   // B350: its own file is still being downloaded: sent at a later sync
    changes = changes.filter(c => { if (own.has(c.messageId)) { done.push(c.messageId); return false; } return true; });
    let piece: string[] = [], ids: string[] = [], size = 0;
    const flush = async () => { if (!piece.length) return; await this.io.append(piece.join("\n") + "\n"); for (const id of ids) { done.push(id); own.add(id); } piece = []; ids = []; size = 0; };   // B195: a loop, never a spread of a big list into a call
    for (const c of changes) {
      const line = JSON.stringify(c);
      if (line.length > MAX_CHANGE_CHARS) { tooBig.push({ messageId: c.messageId, recordType: c.recordType, op: c.op, why: tooBigToShare(c)! }); continue; }
      if (size + line.length + 1 > MAX_WRITE_CHARS) await flush();
      piece.push(line); ids.push(c.messageId); size += line.length + 1;
    }
    await flush();
    this.tooBig = tooBig;
    return done;
  }
  /** Reads every file each time (the door keeps each message once). A half-synced last line is skipped and read next time. */
  async pull(): Promise<{ changes: Change[]; cursor: number }> {
    const names = (await this.io.list()).sort();
    const all: Change[] = []; const others: OtherComputer[] = []; const unread: Unread[] = []; const from: string[] = []; const files = new Map<string, number | null>();
    let total = 0; const mine = new Set<string>(); let ownRead = false; const whole = new Set<string>();
    for (const name of names) {
      if (total >= MAX_SYNC_CHARS) { unread.push({ file: name, why: `not read this time: the folder holds more than ${mb(MAX_SYNC_CHARS)} in all` }); continue; }
      let text: unknown = "";
      try { text = await this.io.read(name); }
      catch (e) {
        const m = String((e as Error)?.message ?? e);
        if (/too big/i.test(m)) unread.push({ file: name, why: m.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") });
        // B350: iCloud keeps the file in the cloud for now: it is there (listed, never taken as removed), read at a later sync
        else if (DOWNLOADING.test(m)) unread.push({ file: name, why: "still being downloaded from iCloud: read at a later sync" });
        continue;
      }   // still downloading: next time
      if (typeof text !== "string") continue;
      if (text.length > MAX_FILE_CHARS) { unread.push({ file: name, why: `not read: ${mb(text.length)}, more than the ${mb(MAX_FILE_CHARS)} one computer's file may have` }); continue; }
      if (total + text.length > MAX_SYNC_CHARS) { unread.push({ file: name, why: `not read this time: the folder holds more than ${mb(MAX_SYNC_CHARS)} in all` }); total = MAX_SYNC_CHARS; continue; }
      total += text.length;
      if (name === this.ownFile) ownRead = true;
      let n = 0, lastAt: number | null = null;
      for (const raw of text.split("\n")) {
        const line = raw.replace(/^\uFEFF/, "");                              // B87: a byte-order mark (e.g. Notepad)
        if (!line.trim() || line.length > MAX_CHANGE_CHARS) continue;         // B92: at most 1 MB per change
        let c: unknown; try { c = JSON.parse(line); } catch { continue; }
        if (!isChange(c)) continue;
        all.push(c); from.push(name); n++;
        if (name === this.ownFile) mine.add((c as Change).messageId);
        // B294 (hostile round 6): a file's newest time only from lines this version can read (a newer format's lines wait here)
        const fmt = (c as any).format;
        const at = Number((c as any).at); if (Number.isFinite(at) && !(typeof fmt === "number" && fmt > FORMAT)) lastAt = Math.max(lastAt ?? at, at);
      }
      if (name !== this.ownFile) { others.push({ file: name, messages: n, lastAt }); files.set(name, lastAt); }
      whole.add(name);
    }
    if (ownRead) this.ownIds = mine; else if (!names.includes(this.ownFile)) this.ownIds = new Set();   // B224
    this.lastListed = names; this.lastReadWhole = whole;
    this.others = others; this.unread = unread; this.lastFrom = from; this.lastFiles = files; this.lastReadAt = this.now();
    return { changes: all, cursor: 0 };
  }
}
