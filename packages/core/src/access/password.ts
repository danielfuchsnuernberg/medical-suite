// Passwords on this computer, until the server exists (Stage 5, Q22 = A).
// Never stored as typed: only a salted PBKDF2 check value. They stay on this computer and are never synced.
export interface Credential { salt: string; hash: string; iterations: number; mustChange: boolean; setAt: number; setBy: string }
export const MIN_PASSWORD = 8;
/** Security gate 3 (OWASP 2023, PBKDF2-SHA256): new check values use 600,000 rounds. Older ones keep their own count and are
 *  made again at this count the next time the person signs in (accounts.ts). */
export const PASSWORD_ITERATIONS = 600_000;
const ITERATIONS = PASSWORD_ITERATIONS;
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const unhex = (s: string): Uint8Array<ArrayBuffer> => new Uint8Array((s.match(/../g) || []).map(h => parseInt(h, 16)));

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
}

export async function makeCredential(password: string, o: { mustChange: boolean; setBy: string; at: number; iterations?: number }): Promise<Credential> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const n = o.iterations ?? ITERATIONS;
  return { salt: hex(salt), hash: await derive(password, salt, n), iterations: n, mustChange: o.mustChange, setAt: o.at, setBy: o.setBy };
}

/** An older check value (fewer rounds) that should be made again after the next right password. */
export const needsRehash = (c: Credential) => !(Number(c.iterations) >= ITERATIONS);

/** B181: a one-time starting password works for 72 hours after it was given (on this computer's clock); then Management gives a new one. */
export const ONE_TIME_HOURS = 72, ONE_TIME_MS = ONE_TIME_HOURS * 3600 * 1000;
/** B181: has this one-time password run out? (A clock set back never makes it older; only the time since it was given counts.) */
export const oneTimeExpired = (c: Pick<Credential, "mustChange" | "setAt">, now: number) => c.mustChange === true && Number.isFinite(Number(c.setAt)) && now - Number(c.setAt) > ONE_TIME_MS;
/** B212 (hostile round 4): a one-time password given while the clock was ahead by more than this has a time in the future once
 *  the clock is put right: it has run out (Management gives a new one), so it can never last for months. */
export const CLOCK_SLACK_MS = 10 * 60 * 1000;
/** B212: has this one-time password run out, whatever the clock does? `lastSeen` is the latest time this computer saw while this
 *  same password was being checked (a clock set back never makes it younger). Its time in the future (given while the clock
 *  was ahead) also counts as run out. Own passwords never run out. */
export function oneTimeOver(c: Pick<Credential, "mustChange" | "setAt">, now: number, lastSeen = now): boolean {
  if (c.mustChange !== true) return false;
  const at = Number(c.setAt); if (!Number.isFinite(at)) return false;
  if (at > now + CLOCK_SLACK_MS) return true;
  return Math.max(now, Number(lastSeen) || 0) - at > ONE_TIME_MS;
}
/** B181: can this stored check value be checked at all? A damaged one (rounds 0 or absurd, salt or hash not hex) is never fed to
 *  the checker, which would stop with a technical error (or run for ever). */
export function credentialUsable(c: unknown): c is Credential {
  const x = c as Partial<Credential> | null;
  return !!x && typeof x === "object" && Number.isInteger(x.iterations) && (x.iterations as number) >= 1000 && (x.iterations as number) <= 10_000_000
    && typeof x.salt === "string" && /^(?:[0-9a-f]{2}){8,64}$/.test(x.salt) && typeof x.hash === "string" && /^[0-9a-f]{64}$/.test(x.hash);
}

export async function verifyPassword(c: Credential, password: string): Promise<boolean> {
  const h = await derive(password, unhex(c.salt), c.iterations);
  if (h.length !== c.hash.length) return false;
  let diff = 0; for (let i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ c.hash.charCodeAt(i);
  return diff === 0;
}

/** Why a new own password isn't accepted, or null. */
export function passwordProblem(pw: string, repeat?: string): string | null {
  if (pw.length < MIN_PASSWORD) return `At least ${MIN_PASSWORD} characters.`;
  if (pw.replace(/\s/g, "").length < MIN_PASSWORD) return `At least ${MIN_PASSWORD} characters that aren't spaces.`;   // B44
  if (repeat !== undefined && pw !== repeat) return "The two passwords are not the same.";
  return null;
}

// No 0/O, 1/I/L: easy to read off paper.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/** A one-time starting password like "47K-P9X", given by a Manage-level person (Q22 = A). */
export function oneTimePassword(): string {
  const r = crypto.getRandomValues(new Uint8Array(6));
  const s = [...r].map(x => ALPHABET[x % ALPHABET.length]).join("");
  return `${s.slice(0, 3)}-${s.slice(3)}`;
}
/** People type one-time passwords from paper: ignore case, spaces and the dash. */
export const normaliseOneTime = (s: string) => s.toUpperCase().replace(/[\s-]/g, "");
