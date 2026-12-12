# CONTRACTS — connections between modules and to other programs

Started 12 Dec 2026 for MD9 MedFieldNote. A contract changes only through a dated line in `DECISIONS.md`. Other parts of this repo (the Medical Suite desktop app) keep their own contracts where they live; none is written here yet.

## MD9 MedFieldNote

### C1 · CSV files (Import F8, Export F9). Between the app and Numbers, Excel and Files
- **Shape:** one file = one category. UTF-8 text, with or without a byte-order mark. Line ends CR/LF or LF. First row = column names; the first column is the name column. Cells with commas, quotes or line breaks are wrapped in double quotes; a quote inside is doubled (RFC 4180).
- **File name = category name** (without `.csv`).
- **Limits:** 20 MB per file; not UTF-8 text is refused; an empty file is refused. All-or-nothing: if one file fails, nothing is saved.
- **Never run:** cell text that starts with `=`, `+`, `-` or `@` stays plain text. On export it is written as it is stored (no added characters).
- **Not in the file:** "last edited" dates. After a restore they show the import date (F9.4).
- **Owner of the code:** `FieldNoteCore` (`parseCSV`, `writeCSV`); both the app and its tests use that one place.
- **If the other side is down:** nothing to be down; a bad file gives a plain message and changes nothing.

### C2 · iCloud (sync F10). Between the app and her private iCloud
- **Container:** `iCloud.com.danielfuchs.medfieldnote`, private database only. No public or shared database.
- **Record types:** exactly the four in ARCHITECTURE.md (Category, Column, Row, Cell). The live layout can only grow: new fields are optional with a default; none is removed or changed.
- **Who may change it:** only a dated line in `DECISIONS.md`, and only additively.
- **If iCloud is off, signed out or offline:** the app works fully on the device; Settings says once "Not backed up" (F10.3). Changes sync when it returns. Same Apple ID on two devices: the later edit of a cell wins; duplicate records are merged by `id`.

### C3 · Apple TestFlight and App Store Connect (how the app reaches the doctor)
- **Account:** Danny's developer team `AT2R24XRL4`. Doctor = external tester invited by email (PLAN.md D2). Build number raised before every upload. A test build lasts 90 days: upload a fresh one about every 60 days (research).
- **Archives and uploads are Danny's** (global rule); Claude prepares the project and says exactly which buttons to press.

### C3b · Web pages (Danny's existing site)
- `https://danielfuchsnuernberg.github.io/medfieldnote/privacy.html` and `support.html`, written by Claude, pushed by Claude only on Danny's yes. Contact address on both and in About: `reachflightapps@gmail.com` (M12). The privacy page says the app collects nothing.
- The app only links to them (opens outside the app); no data goes to them.

### C4 · None
No link to the Medical Suite, EDP or any REACH app (Q10). No server, no analytics, no ads, no network calls of the app's own.
