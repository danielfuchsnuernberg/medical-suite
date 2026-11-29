# SECURITY.md — Standard Security Gates

> **STANDARD OPERATING PROCEDURE — MANDATORY**
> This file applies to every project, every build and every bug fix, without
> being asked. It is not optional and does not need to be requested again.
> Read it at the start of every session before doing any work. Only Danny can
> waive a gate, in writing, and the waiver must be recorded in HANDOVER.

Applies to every app Danny builds. Danny is not a coder: explain every finding
in plain language, and never mark a gate green without showing the evidence.

Based on the OWASP Top 10:2025 (web) and OWASP Mobile Top 10 (2024).

## How to use this file

- Stage 1-2 (plan / Q&A): state which gates apply to this app and why any do not.
- Stage 5 (architecture): show where each applicable gate is handled in the design.
- Stage 6 (build): follow the rules below while writing code.
- Stage 7 (adversarial testing): attack each gate; record what was tried and the result.
- Stage 8 (audit): fill in the checklist at the bottom. All applicable gates must be
  green, with evidence, before the stage passes.
- Stage 9: record the gate results in HANDOVER and CHANGELOG.

If a gate cannot be met, stop and tell Danny. Do not ship around it quietly.

## The 20 gates

### 1. Access control — "every room has its own lock"
- Check permission on the server for every request, never only in the UI.
- A user can only read or change their own records (test by swapping IDs).
- Deny by default; admin functions need an explicit role check.

### 2. Secrets — "no key under the doormat"
- No API keys, passwords or tokens in code, in the repo, or in a shipped app bundle.
- Secrets live in environment variables or a secret manager; `.env` is git-ignored.
- Anything in a mobile or browser app is public: keys that must stay secret go
  behind a server.
- Run a secret scan before every commit. If a secret was ever committed, rotate it.

### 3. Login — "secret handshake plus a second proof"
- Use a proven auth provider or library; never hand-roll password storage.
- Passwords hashed (argon2 or bcrypt), never stored or logged in plain text.
- Rate-limit and lock out repeated failed logins; offer multi-factor where there
  is sensitive data.
- Sessions expire, and logout actually ends them on the server.

### 4. Input — "check every parcel at the door"
- Validate all input on the server: type, length, format, allowed values.
- Parameterised queries only; never build SQL or shell commands from strings.
- Escape output to prevent script injection (XSS); no raw HTML from users.
- File uploads: limit type and size, rename, store outside the web root.

### 5. Data protection — "private notes in secret code"
- HTTPS/TLS everywhere; no plain-HTTP fallbacks.
- Encrypt sensitive data at rest. On phones use Keychain / Keystore
  (e.g. expo-secure-store), not plain storage.
- Collect and keep only the data the app needs.
- Use standard crypto libraries; never invent encryption.

### 6. Safe settings — "no doors left open from the factory"
- Debug mode, test accounts, sample data and default passwords removed in production.
- Database and storage rules locked down (no public read/write by default).
- Security headers set; CORS limited to known origins.
- Each service runs with the least permissions it needs.

### 7. Borrowed parts — "check every Lego brick"
- Before adding a package, confirm it exists, is maintained, and is the real one
  (no look-alike names).
- Lock dependency versions; run the audit tool (`npm audit` or equivalent) and
  fix high/critical findings.
- Remove packages that are no longer used.

### 8. Failing safely — "when something breaks, the door stays locked"
- Handle every error; on failure the app denies access rather than allowing it.
- Users see a friendly message; stack traces and internal details stay in server logs.
- Timeouts and limits on anything that calls outside services.

### 9. Logging and alerts — "guest book with an alarm bell"
- Log logins, failed logins, permission denials and changes to sensitive data.
- Never log passwords, tokens or personal data.
- Rate-limit public endpoints; alert on unusual spikes.

### 10. Burglar test — "try to break in before opening day"
- Stage 7 must attempt: accessing another user's data, skipping login, injecting
  into every input, replaying or tampering with requests, and abusing rate limits.
- Run a static security scan and a dependency scan; fix or explicitly accept
  each finding with Danny's approval.
- For apps handling medical, operational or personal data: recommend an
  independent review before going public.

### 11. Traffic limits — "only so many kids on the slide at once"
- Rate-limit every public endpoint per user and per IP, strictest on login,
  signup, password reset and search.
- Search and list endpoints: cap query length, page size and result count;
  always paginate; set a query timeout; index the searched columns.
- Cap request body size and upload size; reject anything larger.

### 12. Robot check — "make sure the visitor is a real person"
- Bot protection (CAPTCHA or equivalent) on signup, login after failures,
  password reset and public forms.
- Verify email (or phone) before an account can do anything that matters.

### 13. Lost-key procedure — "getting a new key must be as safe as the lock"
- Password reset uses a one-time link that expires quickly and dies after use.
- Never reveal whether an email address has an account ("if this address
  exists, we sent a link").
- Changing email or password requires the current password and notifies the
  old address.

### 14. Wristbands — "the pass that proves you already came in"
- Session cookies are HttpOnly, Secure and SameSite; tokens never go in URLs
  or browser local storage.
- CSRF protection on every state-changing request.
- Access tokens are short-lived; refresh tokens rotate and can be revoked.

### 15. Spare copy — "a photocopy kept in another building"
- Automatic, encrypted backups stored separately from the live system.
- A restore has actually been tested, not just assumed.
- Destructive actions use soft delete or need a second confirmation.

### 16. Pocket-money limit — "nobody can spend more than the allowance"
- Hard spending caps and billing alerts on cloud, database, SMS, email and
  AI APIs.
- Per-user quotas on anything that costs money per use.

### 17. AI features — "the helper can be tricked by a note"
- Treat everything an AI model reads (user text, files, web pages) as
  untrusted, and everything it writes as untrusted input to the app.
- The model gets no secrets and only the minimum tools; anything that sends,
  deletes or spends needs a human confirmation.
- Per-user limits on AI calls.

### 18. The builders' own keys — "the workshop needs locks too"
- Multi-factor login on GitHub, hosting, database, Apple/Google developer
  accounts, domain registrar and email.
- Production and test are separate, with separate keys and separate data.
- Protect the main branch; no real user data in test environments.

### 19. Privacy — "only keep what you need, and give it back when asked"
- Privacy policy matches what the app really collects.
- Users can delete their account and data from inside the app (app stores
  require this) and export their data.
- Medical or patient data: identify the rules that apply before building,
  and keep an access log of who viewed what.

### 20. Fire drill — "know what to do when the alarm rings"
- A written incident plan: how to shut a feature off, rotate every key,
  force users to log in again, and who must be told.
- A way to force old mobile app versions to update.
- A regular schedule for dependency and platform updates.

## Mobile-specific additions
- Assume the app can be opened up and read by anyone who installs it.
- No secrets, hidden admin switches or test endpoints in the app bundle.
- All real rules are enforced on the server, not in the app.

## Break-and-fix cycle (mandatory, stage 7)

Danny's instruction: come up with multiple tests that try to break your own
gates. Find the bugs in your security checks and fix them. Repeat this cycle
until you cannot find any more bugs.

How to run it:
1. For every applicable gate, write several attack tests that try to get past
   it (at least three per gate, each using a different approach).
2. Run them. Every test that gets through is a bug: write it down in
   `SECURITY-LOG.md` with the gate number, what was tried and what happened.
3. Fix each bug, touching only the code that needs to change.
4. Re-run ALL tests, old and new, to prove the fix works and nothing else broke.
5. Invent new attacks that are different from the ones already tried, and go
   back to step 2.
6. The cycle ends only when a complete round of new attacks finds zero bugs
   and every earlier test still passes.

Rules:
- Never weaken, delete or skip a test to make it pass.
- Keep every attack test in the project so it runs again after future changes.
- Report each round to Danny in plain language: round number, attacks tried,
  bugs found, bugs fixed.
- If a bug cannot be fixed, stop and tell Danny. Do not mark the gate GREEN.

## Audit checklist (copy into the stage 8 report)

| # | Gate | Applies? | Status | Evidence (test, file, scan output) |
|---|------|----------|--------|------------------------------------|
| 1 | Access control | | | |
| 2 | Secrets | | | |
| 3 | Login | | | |
| 4 | Input | | | |
| 5 | Data protection | | | |
| 6 | Safe settings | | | |
| 7 | Borrowed parts | | | |
| 8 | Failing safely | | | |
| 9 | Logging and alerts | | | |
| 10 | Burglar test | | | |
| 11 | Traffic limits | | | |
| 12 | Robot check | | | |
| 13 | Lost-key procedure | | | |
| 14 | Wristbands (sessions) | | | |
| 15 | Spare copy (backups) | | | |
| 16 | Pocket-money limit (cost caps) | | | |
| 17 | AI features | | | |
| 18 | Builders' own keys | | | |
| 19 | Privacy | | | |
| 20 | Fire drill | | | |

Status is one of: GREEN (proven), RED (failing), N/A (with reason approved by Danny).

## One-time setup (for Danny)

1. Save this file as `~/Projects/SECURITY.md`.
2. Paste the block below once into any Claude Code chat.

```
Add this section to my global ~/.claude/CLAUDE.md, show me the diff, and wait for my approval before saving:

## Security gates (STANDARD OPERATING PROCEDURE - mandatory)
- This is standard operating procedure for every project, build and bug fix. Follow it without being asked. Read SECURITY.md at the start of every session. Only I can waive a gate, in writing.
- Every project must have SECURITY.md in its root. If it is missing, copy it from ~/Projects/SECURITY.md before any work starts.
- Stage 1-2: state which of the 20 gates apply to this app.
- Stage 5: show where each gate is handled in the design.
- Stage 7: attack every applicable gate and record the results.
- Stage 7: run the break-and-fix cycle from SECURITY.md. Keep attacking and fixing until a full round of new attacks finds zero bugs.
- Stage 8: fill in the SECURITY.md audit checklist. No gate may be marked GREEN without evidence. Any RED gate blocks the stage.
- Stage 9: record the gate results in HANDOVER and CHANGELOG.
- If a gate cannot be met, stop and tell me in plain language.
```
