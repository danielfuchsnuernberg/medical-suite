// B76 (A7, Q42 = A): the people of the archived June app, for the real-data trial on this Mac only.
// Read: name (with title), job, email. Not read: the June training records and departments: the June app made those up
// each time it opened (dates counted from “today”, a hospital template's wards), so they are not REACH's real records.
// The “System Administrator” placeholder is left out.
// B105: quotes of either kind, spaces around “:”, brackets inside names; “Dr.” written as “Dr” (so it matches an existing
// “Dr …”); a title alone is no person; a profession only from clear job words (Physician/Doctor/Medical officer → Doctor;
// Nurse/Midwife → Nurse; never “assistant”, “driver”, “admin”, “not a …”).

import { cleanItemName } from "./names";

export interface JunePerson { juneId: string; name: string; job: string; email: string; profession: "Doctor" | "Nurse" | "Other" }

// B140: the list is found in the code itself, never in a comment or in quoted text; only an entry's own fields count
// (a nested training list's “title” or “id” is not the person's); keys in quotes and `backtick` values are read; more job
// titles are known (“Medical Doctor”, “Flight Doctor”, “General Practitioner”, “Nursing officer”, “RN”; “Registered Nurse,
// not a doctor” is a nurse).

export function professionFromJob(job: string): JunePerson["profession"] {
  const j = job.toLowerCase().replace(/\bnot an? [a-z ]+/g, " ");                  // “…, not a doctor” says what they are not
  if (/\b(assistant|aide|driver|admin|administrator|non-clinical|student)\b|\bdoctor's\b/.test(j)) return "Other";
  if (/\b(physician|doctor|medical officer|general practitioner|gp|dr)\b/.test(j)) return "Doctor";
  if (/\b(nurse|midwife|nursing officer|rn)\b/.test(j)) return "Nurse";
  return "Other";
}

/** The code with every comment blanked to spaces and the inside of every quoted text or regular expression blanked to
 *  “_”, the same length, so positions found in it are the same in the original. */
function blank(src: string): string {
  const out = src.split("");
  let i = 0, prev = "";                                                          // prev: the last code character seen
  const fill = (from: number, to: number, ch: string) => { for (let k = from; k < to && k < out.length; k++) if (out[k] !== "\n") out[k] = ch; };
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (c === "/" && n === "/") { const e = src.indexOf("\n", i); const end = e < 0 ? src.length : e; fill(i, end, " "); i = end; continue; }
    if (c === "/" && n === "*") { const e = src.indexOf("*/", i + 2); const end = e < 0 ? src.length : e + 2; fill(i, end, " "); i = end; continue; }
    if (c === "'" || c === '"' || c === "`" || (c === "/" && (prev === "" || /[(,=:[!&|?{};]/.test(prev)))) {
      let k = i + 1, cls = false;
      for (; k < src.length; k++) {
        const ch = src[k];
        if (ch === "\\") { k++; continue; }
        if (c === "/" && ch === "[") cls = true; else if (c === "/" && ch === "]") cls = false;
        else if (ch === c && !cls) break;
        else if (c !== "`" && ch === "\n") break;
      }
      fill(i + 1, k, "_"); prev = c; i = k + 1; continue;
    }
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  return out.join("");
}

/** The [start, end) of the text between the brackets of `personnel = [ … ]`, found in the blanked code. */
function listBlock(code: string): [number, number] | null {
  const m = /\bpersonnel\s*=\s*\[/.exec(code);
  if (!m) return null;
  const from = m.index + m[0].length - 1;
  let depth = 0;
  for (let i = from; i < code.length; i++) {
    if (code[i] === "[") depth++;
    else if (code[i] === "]") { depth--; if (depth === 0) return [from + 1, i]; }
  }
  return null;
}
const decode = (s: string) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\(['"`\\])/g, "$1");

/** The entry's own fields (depth 0 of its { … }), read from the original text at the positions found in the blanked one. */
function fields(src: string, code: string, from: number, to: number): Map<string, string> {
  const out = new Map<string, string>();
  let depth = 0;
  for (let i = from; i < to; i++) {
    const ch = code[i];
    if (ch === "{" || ch === "[" || ch === "(") { depth++; continue; }
    if (ch === "}" || ch === "]" || ch === ")") { depth--; continue; }
    if (depth !== 0) continue;
    const m = /^(?:(['"])([A-Za-z_$][\w$]*)\1|([A-Za-z_$][\w$]*))\s*:\s*(['"`])/.exec(code.slice(i, i + 80));
    if (!m || (i > from && /[\w$]/.test(code[i - 1]))) continue;
    const key = m[3] ?? src.slice(i + 1, i + 1 + m[2].length);
    const q = i + m[0].length - 1;                                               // the value's opening quote
    const close = code.indexOf(m[4], q + 1);
    if (close < 0) break;
    if (!out.has(key)) out.set(key, decode(src.slice(q + 1, close)).trim());
    i = close;
  }
  return out;
}

/** B160: the first name without the title in front (“Dr. Ben” with title “Dr” → “Ben”), compared as plain text, never as a
 *  pattern (a title such as “Dr(” or “(a+)+” is just text). */
function withoutTitle(first: string, title: string): string {
  if (!title || first.slice(0, title.length).toLowerCase() !== title.toLowerCase()) return first;
  const rest = first.slice(title.length);
  const m = /^\.?\s+/.exec(rest);
  return m ? rest.slice(m[0].length) : first;
}

/** The June app's people list, or [] when the file isn't the June app. */
export function juneStaff(html: string): JunePerson[] {
  const code = blank(html);
  const block = listBlock(code);
  if (!block) return [];
  const out: JunePerson[] = [];
  const re = /\bp\s*\(\s*\{/g; re.lastIndex = block[0];
  for (let m = re.exec(code); m && m.index < block[1]; m = re.exec(code)) {
    const open = m.index + m[0].length - 1;
    let depth = 0, end = open;
    for (; end < block[1]; end++) { if (code[end] === "{") depth++; else if (code[end] === "}") { depth--; if (depth === 0) break; } }
    const f = fields(html, code, open + 1, end);
    const get = (k: string) => cleanItemName(f.get(k) ?? "").replace(/\s+/g, " ").trim();   // B161: invisible characters out
    const first = get("firstName"), last = get("lastName").replace(/\.$/, "");
    let title = get("title").replace(/\.$/, "");
    if (/^dr$/i.test(title)) title = "Dr";
    re.lastIndex = Math.max(re.lastIndex, end);                                     // B160: never the same entry's text again
    if (!first && !last) continue;                                       // a title alone is no person
    if (/^system administrator$/i.test(`${first} ${last}`.trim())) continue;
    const firstClean = withoutTitle(first, title);                                  // “Dr” and “Dr. Ben”: one Dr
    const name = [title, firstClean, last].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    const job = get("jobRole");
    out.push({ juneId: get("id"), name, job, email: get("email"), profession: professionFromJob(job) });
    re.lastIndex = end;
  }
  return out;
}
