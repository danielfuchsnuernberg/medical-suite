// B359 (final round, 30 Nov 2026): the words of the "Archive <name>?" box, the same in Settings › People and access and on the
// person's page. Archiving someone takes their Head Doctor mark and their doctors' right (Accounts._archive, B97/B124), so the
// box says who is Head Doctor afterwards (core headDoctors on the list as it will be), or that nobody is.
import { headDoctors, mayApprove } from "@md/core";

/** `people`: everyone on the list (archived too). Returns { text, head } — head: the sentence about the Head Doctor, or null. */
export function archiveWords(p, people) {
  const name = String(p.name);
  const text = `${name} can't sign in any more and leaves the counts. Everything they did stays in the history, and Manage level can restore them.`;
  const isHead = headDoctors(people).some(h => h.id === p.id);
  if (isHead) {
    const after = headDoctors(people.map(x => x.id === p.id ? { ...x, state: "Archived", headDoctor: false, cdRight: false } : x));
    return { text, head: after.length
      ? `${name} is the Head Doctor. After this, ${String(after[0].name)} is Head Doctor.`
      : `${name} is the Head Doctor. After this, nobody is Head Doctor until Management names one in Settings › People and access (doctors still mark drugs controlled).` };
  }
  if (mayApprove(p)) return { text, head: `${name} also leaves the doctors' list (approving controlled drugs); restoring them doesn't give that back.` };
  return { text, head: null };
}
