# RESEARCH — REACH Medical Suite

Stage 3 of the rule book (added 8 Dec 2026). One section per part or feature, newest first.

---

## MD9 MedFieldNote (Stage 3, 12 Dec 2026, chat 1.0 Dictionary (MD9))

All sources read 12 Dec 2026. **P** = primary (Apple's own pages, the maker's own page). **S** = secondary (blogs, forums, search snippets). Pages marked *via summary* were returned as a model summary, not verbatim; check them in a browser before relying on a number.

### Sources
| # | Source | Tag | What it gave |
|---|---|---|---|
| 1 | [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) (date shown "16 Oct 2026" is unconfirmed) | P | 1.4.1 medical apps: greater scrutiny, remind users to check with a doctor. 1.4.2 drug dosage calculators must come from a manufacturer, hospital, university, insurer or similar, or have regulator approval. 2.1 final version, no placeholder text. 4.2 must be more than a repackaged website. Privacy: policy link, deletion on request (5.1.1, *via summary*) |
| 2 | [SwiftData: syncing across devices](https://developer.apple.com/documentation/swiftdata/syncing-model-data-across-a-persons-devices.md) | P | Needs iCloud + Background Modes capabilities. No unique constraints. All relationships optional. No "deny" delete rule. Production schema can only grow (no deleting or changing attributes). Private database. Page does not say what happens offline or signed out |
| 3 | [HIG: Search fields](https://developer.apple.com/design/human-interface-guidelines/search-fields.md) | P | Search at the bottom if room, inline above the list; placeholder says what can be searched; scope bar to filter between clear categories; **defaults to the broader scope**; show recent searches |
| 4 | [HIG: Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility.md) | P | iPhone/iPad control 44 pt default (28 pt minimum); text must enlarge at least 200 %; body 17 pt, never under 11 pt |
| 5 | [HIG: Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables.md) | P | Keep row text short; if items hold a lot of text, show titles and open the rest in a detail view; middle ellipsis keeps start and end |
| 6 | [TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview) (*via summary*) and [invite external testers](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers) | P | Internal testers up to 100 App Store Connect users; external up to 10,000. Outside testers need Beta App Review (first build a full review). **A build can be tested for 90 days, then it is unavailable.** An internal group must exist before an external one |
| 7 | [Tap Forms (App Store)](https://apps.apple.com/app/tap-forms-database-pro/id1527890083) | P | Database app: iPhone, iPad, Mac; custom forms; iCloud sync; CSV and XLSX import/export; now a subscription (a reviewer's note, S) |
| 8 | [Johns Hopkins ABX](https://apps.apple.com/app/id429504851), [Sanford Guide](https://apps.apple.com/app/id863196620), [Unbound Medicine](https://www.unboundmedicine.com/solutions/jhu_abx) | P (maker) / S (reviews) | Publisher-written content, paid (the vendor lists the full guide at $39.95: maker's number, not checked); sign-in complaints; **no personal notes or own entries found**; reviews thin |
| 9 | Apple developer forums: [dosage calculators](https://developer.apple.com/forums/thread/774177), [medical calculator approval](https://developer.apple.com/forums/thread/802978), [SwiftData sync broken on iOS 26](https://developer.apple.com/forums/thread/811675) | S | Developers confused what counts as a "drug dosage calculator"; Apple's answers vague. A report that sync broke on iOS 26 (unverified) |
| 10 | [CSV import pitfalls](https://hilton.org.uk/blog/csv-excel), [Excel compatibility notes (W3C)](https://www.w3.org/2013/csvw/wiki/MS_Excel_compatibility_tests.html) | S | Byte-order mark on the first column; quoted cells with line breaks split into rows by weak parsers; CR/LF endings differ |
| 11 | [Guatemala dose-app study (BMJ Innovations)](https://innovations.bmj.com/node/135462) | S (search snippet only, article not read) | Dose accuracy rose from about 65 % to 92 % with an app; clinicians still said none of its answers were "always accurate" |
| 12 | [PNG adult Standard Treatment Guidelines](https://extranet.who.int/ncdccs/Data/PNG_D1_Standard-Treatment-Guidelines-for-Common-Illness-of-Adults-in-PNG.pdf), [Burnet antimicrobial guideline project](https://burnet.edu.au/research/projects/development-of-the-papua-new-guinea-antimicrobial-guidelines) | S (snippets) | The adult guide's 6th edition is from 2012; a project to write national antimicrobial guidelines ran 2022–23; whether it was published was **not found** |

**Not verified:** how App Review treats an app that only stores the user's own dose text (no sources say); whether TestFlight's internal testers really skip review (summary only); what iCloud sync does while offline (Apple's page is silent); whether Numbers exports one CSV per sheet; any review rating of Medscape or Epocrates.

### Comparison (what exists, and what it means for MedFieldNote)
| | Publisher content | Her own notes | Offline | Cost | Fits her two scenarios |
|---|---|---|---|---|---|
| Johns Hopkins ABX / Sanford | yes (theirs) | no | yes (after download) | paid | reference, not her notes |
| Tap Forms | none | yes, any columns | yes | subscription | closest; heavy, general-purpose database |
| Apple Numbers on iPhone | none | yes (her file already) | yes | free | no category screen, search only inside a sheet |
| **MedFieldNote** | none | yes | yes | none | made for the two scenarios |

### TAKE (idea, where from)
1. **Say "your own notes, not medical advice" once** (first start + About). Apple 1.4.1 asks apps to remind users to check with a doctor; matches Q7.
2. **Describe the app to Apple as a personal note-taking reference: no calculations, no built-in medical content.** Rule 1.4.2 is about dosage *calculators*; MedFieldNote calculates nothing. Not verified how a reviewer sees a column called "Dosage": the App Review notes must say it plainly. (Apple 1.4.2, forums)
3. **Store categories, columns, rows and cells as ordinary data, not as fields of the database.** CloudKit's production schema can only grow, and her columns are free. One fixed schema for all (Apple SwiftData page).
4. **Own de-duplication and optional links** because iCloud cannot enforce unique rows (Apple SwiftData page).
5. **App works fully without iCloud; one line says "not backed up" when it is off** (said once, per design rule 13). Apple's page does not describe offline behaviour, so it is tested on real devices.
6. **Search placed inline above the list, placeholder naming what is searched ("Search names"), a scope control for names / all columns, recent searches** (HIG search fields).
7. **List rows short; long text only in the card; preview cut at one or two lines, middle ellipsis if needed** (HIG lists). Her cells are long numbered texts, so the cut matters.
8. **Targets 44 pt, text scales to 200 %, nothing under 11 pt** (HIG; same as `DESIGN-RULES.md` D6.2, D2.2).
9. **A real CSV reader:** accepts UTF-8 with and without a byte-order mark, quoted cells with line breaks, CR/LF and LF. Tested on a file shaped like hers (long, multi-line cells). (CSV sources)
10. **Show "last edited" on every card** (my idea, not from a source): a dose note she wrote a year ago should look like one.
11. **Fresh TestFlight build before the 90 days run out**, or the app stops opening for the doctor (her notes stay in iCloud).

### AVOID (and why)
1. **Her notes inside the app, or inside Git.** The repo is public; TestFlight builds reach every tester.
2. **Dose maths or built-in drug content.** That would make it a "dosage calculator" (1.4.2) and make us the publisher of medical content.
3. **A banner on every card.** Apple asks for a reminder, not repetition; ignored warnings protect nobody.
4. **Unique constraints, required relationships and "deny" delete rules in the data model** (not supported by iCloud sync).
5. **Reading the .numbers file directly.** It is a closed package; importing from CSV/Excel is safer.
6. **Trusting that sync "just works".** One report of sync breaking on iOS 26 (unverified); test two real devices, airplane mode, and a restore.

### Open questions for Danny (shown on the research page)
- D1 Build, or first try Tap Forms with her?
- D2 TestFlight testers: internal (she becomes a user in your App Store Connect) or external (no extra access; Apple reviews the first build)?
- D3 TestFlight only, or an App Store listing later?
- D4 Search default: names only (her words) or the broader scope (Apple's advice)?
- D5 "Last edited" date on every card?
- D6 Import: CSV only, or CSV and Excel?

---

## MD5 Medical Library (Stage 3, 8 Dec 2026, chat 8.0)

**Asked:** what libraries like this already exist and what works, before anything is designed. Scope: Danny's brief and the Stage 2 answers Q102–Q115 (PLAN.md › MD5).
**How:** three researchers worked in parallel on 8 Dec 2026, by web search and reading pages: (P) similar products, (M) how medical teams keep documents, rules and pitfalls, (L) layout and interaction. Some pages refused to load; findings that rest only on a search summary are marked *[summary]*. Nothing is copied: ideas only, in our own words.

### Sources (all read 8 Dec 2026)
**P — similar products**
- P1 Eclectic Light, iCloud Drive: Optimise Mac Storage or not? https://eclecticlight.co/2024/03/11/icloud-drive-in-sonoma-optimise-mac-storage-or-not/
- P2 Apple Community, Optimise Mac Storage removes files kept downloaded https://discussions.apple.com/thread/256113079 *[summary]*
- P3 Apple Community, shared folders stop syncing or vanish https://discussions.apple.com/thread/254731576 (and two Japanese-site threads 256096983, 254592400) *[summary]*
- P4 Google, Stream and mirror files with Drive for desktop https://support.google.com/drive/answer/13401938
- P5 Microsoft, OneDrive Files On-Demand https://support.microsoft.com/office/0e6860d3-d9f3-4971-b321-7092438fb38e
- P6 Microsoft Learn, version history limits https://learn.microsoft.com/en-us/SharePoint/document-library-version-history-limits
- P7 Microsoft nonprofit plans https://www.microsoft.com/en-us/microsoft-365/business/nonprofit-plans-and-pricing
- P8 Dropbox plans https://www.dropbox.com/plans · conflicted copies https://help.dropbox.com/syncing-uploads/conflicted-copy
- P9 Dropbox Forum, shared files became conflicted copies https://www.dropboxforum.com/discussions/101001013/shared-files-got-moved-and-became-copies-only-i-can-open/717634
- P10 Box, Mark for Offline https://support.box.com/hc/en-us/articles/360052805773 · pricing https://www.capterra.com/p/148766/Box/pricing/
- P11 Nextcloud forum, false conflicts https://help.nextcloud.com/t/multiple-synchronization-conflicts-after-deactivation-of-virtualfiles/135390
- P12 Seafile pricing https://seafile.com/en/pricing · private server https://seafile.com/en/product/private_server
- P13 MicroGuide (App Store) https://apps.apple.com/gb/app/microguide/id447171786 · Southampton study https://eprints.soton.ac.uk/451038/2/dlab111.pdf
- P14 MSF guidelines app https://www.msf.org/msf-releases-new-medical-guidelines-app
- P15 RLDatix PolicyStat https://rldatix.com/en-nam/products/policy-management · acknowledgements handout https://education.rldatix.com/product/PolicyStat/download/AcknowledgmentsHandout.pdf
- P16 PowerDMS reviews https://www.capterra.com/p/121513/PowerDMS/reviews/ · https://www.g2.com/products/powerdms/reviews
- P17 WHO apps https://www.who.int/news-room/apps · WHO pocketbook app https://rch.org.au/whoapp

**M — how medical teams do it, rules, pitfalls**
- M1 MSF Medical Guidelines FAQ https://medicalguidelines.msf.org/en/faq
- M2 MSF guidelines copyright notice https://medicalguidelines.msf.org/viewport/CG/english/clinical-guidelines-16686604.html *[summary]*
- M3 WHO copyright, licensing and permissions https://www.who.int/about/who-we-are/publishing-policies/copyright
- M4 Queensland Health / RFDS Primary Clinical Care Manual, 12th ed. 2025 https://www.health.qld.gov.au/orrh/clinical-manuals/primary-clinical-care-manual-pccm *[summary]*
- M5 RFDS Western Operations Clinical Manual v9.1 (2019) https://www.flyingdoctor.org.au/assets/magazine/file/Part_1_-_Clinical_Manual_-_May_2019_-_Version_9.1.pdf *[summary]*
- M6 PNG Standard Treatment Guidelines for adults (WHO-hosted) https://extranet.who.int/ncdccs/Data/PNG_D1_Standard-Treatment-Guidelines-for-Common-Illness-of-Adults-in-PNG.pdf *[summary]*
- M7 Australian High Commission PNG, 11th edition paediatric guidelines (Aug 2025) https://png.embassy.gov.au/pmsb/1444.html *[summary]*
- M8 Guideline-related medication errors, England and Wales 2016–2021 (Drug Safety, 2024) https://pmc.ncbi.nlm.nih.gov/articles/PMC10954937
- M9 ISO 9001 clause 7.5.3 summaries https://www.folderit.com/?p=68170 *[summary]*
- M10 PNG Data Governance and Data Protection Bill 2026, 5th draft https://www.ict.gov.pg/Draft%20Bill/DGDP%20Act%202026%20Fifth%20Draft_PublicConsultation.pdf *[summary]*
- M11 US trade.gov, PNG digital economy https://www.trade.gov/country-commercial-guides/papua-new-guinea-digital-economy *[summary]*
- M12 PNG Constitution s.49 (privacy), PacLII https://pacliirms.austlii.edu.au/pg/cases/PGSC/1992/17.html *[summary]*
- M13 MAF International, PNG medevacs https://mafint.org/news/2024-our-first-priority-story-behind-medevacs-png *[summary]*

**L — layout and interaction**
- L1 Apple HIG, Column views https://developer.apple.com/design/human-interface-guidelines/column-views
- L2 Apple HIG, Sidebars https://developer.apple.com/design/human-interface-guidelines/sidebars
- L3 Apple HIG, Search fields https://developer.apple.com/design/human-interface-guidelines/search-fields
- L4 Apple HIG, File management (Quick Look) https://developer.apple.com/design/human-interface-guidelines/file-management
- L5 Apple, Change how folders are displayed in the Finder https://support.apple.com/guide/mac-help/mchldaafb302
- L6 iMore, Customizing Finder window content https://www.imore.com/customizing-finder-window-content
- L7 Microsoft Learn, BreadcrumbBar https://learn.microsoft.com/en-us/windows/apps/design/controls/breadcrumbbar
- L8 Microsoft, What do the OneDrive icons mean https://support.microsoft.com/en-us/office/what-do-the-onedrive-icons-mean-11143026-8000-44f8-aaa9-67c985aa49b3
- L9 Microsoft Tech Community and Windows 11 Explorer guides (two green ticks; Compact view) *[summary]*
- L10 Google Drive Help, upload https://support.google.com/drive/answer/2424368 · https://support.google.com/drive/answer/2375091
- L11 Dropbox, recover older versions https://help.dropbox.com/delete-restore/recover-older-versions *[summary]*
- L12 Box version history (university IT guides, Box Community) *[summary]*
- L13 NN/g, Breadcrumbs https://www.nngroup.com/articles/breadcrumbs/
- L14 NN/g, Search is not enough https://www.nngroup.com/articles/search-not-enough/
- L15 NN/g, Icon usability https://www.nngroup.com/articles/icon-usability/
- L16 NN/g, Empty states https://www.nngroup.com/articles/empty-state-interface-design/
- L17 NN/g, Card view vs list view https://www.nngroup.com/videos/card-view-vs-list-view/ *[video summary]*
- L18 W3C, SC 2.5.7 Dragging Movements https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
- L19 W3C, SC 2.5.8 Target Size https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- L20 W3C, SC 2.4.11 Focus Not Obscured https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html

### Comparison
| Product | Offline | Editions | Review dates | Preview | Search inside | Cost | Main complaint |
|---|---|---|---|---|---|---|---|
| iCloud Drive (shared folder) | macOS may remove files to save space, even ones marked to keep | barely | no | Quick Look | Spotlight, not for removed files | Apple storage plan | files removed; shared folders stop or vanish (P1–P3) |
| Dropbox | per file or folder | 180 days – 1 year | no | yes | paid plans | ~$15–24 / user / month | thousands of "conflicted copy" files (P9) |
| OneDrive / SharePoint | "Always keep on this device" per file | up to 500, set by admin | only via retention | yes | yes | Basic free for nonprofits | heavy to set up; grants changed (P7) |
| Google Drive for desktop | mirror all, or stream + mark offline | yes | no | yes | yes | Workspace plan | shared drives stream only (P4) |
| Box | whole folders only; logout deletes offline copies | 50 on lower plans | higher plans | yes | yes | ~$15–20 / user / month | (P10) |
| Nextcloud (own server) | virtual files or full sync | yes | no | yes | add-on | free + a server | false conflicts, sync stops (P11) |
| Seafile (own server) | virtual drive or full sync | yes | no | yes | Pro edition | Pro free for 3 users; Linux server | needs someone to run it (P12) |
| MicroGuide | stored on device, updates in background | publisher's | not found | built in | full text | app free; publishing paid | download failures (P13) |
| MSF Medical Guidelines | download high or low quality | MSF edits | no | built in | yes | free | offline unreliable at times (P14, M1) |
| PolicyStat | web | full history: who, what, why | yes, reminders before due | yes | yes | on request | version naming unclear (P15) |
| PowerDMS | web and mobile | new upload = new version | yes | yes | yes | on request | search shows non-matches; rigid (P16) |

**How remote medical teams do it:** the Queensland Health / RFDS manual has one owner (a committee), an edition number, a 3-year review, and "the online copy is the controlled one, printed copies are uncontrolled" (M4). RFDS West's manual says "make sure you are using the latest version" (M5). PNG's national guidelines come as numbered printed books: adults 6th ed. (~2012), children 11th ed. (Aug 2025), HIV 2019 (M6, M7). MAF and Samaritan's Purse publish no document system (M13).

**Biggest finding on safety (M8):** of 642 incident reports where a guideline was used wrongly, the most common cause was **staff could not find the right guideline** (300), then could not understand it (176), then could not find the information inside it (166); 88 involved outdated content. Findability matters more than features.

**Rules:** WHO material since ~2017 is CC BY-NC-SA 3.0 IGO: copying for non-commercial use is allowed with WHO's citation line (M3). MSF guidelines are "all rights reserved": link to them or ask MSF in writing (M2). Commercial books, courses and videos: assume not allowed in a shared library unless the licence says so. PNG has **no general data protection law in force**; a 2024 policy and a 2026 draft bill exist; the Constitution s.49 gives a right to privacy (M10–M12). Keeping patient files out (Q102 = A) is the safe course either way.

### Take (idea · where from)
1. The program keeps its own copy of each Library file and its own list of what is on each computer; the iCloud folder only carries files between Macs (P1–P3).
2. Offline status in words next to the icon: "On this computer" / "Downloads when opened · 1.2 GB" (L8, L9, L15).
3. An edition line on every file: "Edition 3 · 8 Dec 2026 · latest"; earlier editions stamped "Superseded" on screen and in print (M4, M5, M9, P13).
4. An owner per file: the person who reviews it (M4, P15).
5. Check-by date suggested at 3 years from adding, can be changed or cleared (M4).
6. Printing from the Library adds "Uncontrolled when printed · printed <date>" (M4).
7. A "Source and licence" note per file (own document · WHO free · link only) (M3).
8. A link can be a Library item: MSF and other protected guides are linked, not copied (M2).
9. Keynote and Pages files get a PDF copy made on the Mac when added, so Windows can show and search them (L4; open question in P).
10. Search shows results as you type, remembers recent searches, and can be narrowed to "this folder" (L3, L14).
11. Narrow windows: the view switch becomes one menu, the breadcrumb hides its left part behind "…", column view only on wide Mac windows (L1, L5, L7).
12. A preview pane on the right that can be closed, with the details: edition, owner, check-by, offline status, earlier versions (L4, L6, L10).
13. Every drag has a button too: "Add files", and "Move to…" in each file's "…" menu (L18).
14. An empty folder says so and offers "Add files" / "New folder" (L16).
15. Two people adding a new edition of the same file while offline: both kept as editions, the newest is current, Manage is told; never a silent duplicate (P9, P11).
16. Earlier versions open from the file's menu and can be previewed before bringing one back (L11, L12).

**Later (written down, not now):** read-and-confirm a new edition per person (P15, P16); a low-quality copy of big videos for weak links (M1); text recognition for scanned PDFs (M8, general); Seafile or Nextcloud under the REACH server instead of our own file sync (P12, decide at the server stage); "Group by" (L6).

### Avoid (reason · where from)
- Relying on iCloud's own "Optimise Mac Storage": files disappear even when marked to keep, and search can't see them (P1, P2).
- Silent "conflicted copy" files: users of Dropbox and Nextcloud lost files among thousands of them (P9, P11).
- Deleting offline copies on sign-out (Box): on an airstrip that leaves nothing (P10).
- Icon-only status: OneDrive's two green ticks confuse people (L9, L15); hover-only labels fail on iPad (L15).
- An old edition shown without a warning (M8, M9); a document with no owner, which is never reviewed (M4).
- Uploading MSF or commercial books and videos without permission (M2).
- Column view on iPad or narrow windows (L1); tiles that hide file names (L5); a sidebar deeper than two levels (L2).
- Per-user subscriptions as the backbone: grants change (P7).

### Buy or build
No product does all of it: the file-sync products lack review dates, our View/Work/Manage levels and the offline rules; the policy products have review dates but are web-first, priced per user on request, and keep the data with the vendor (P, comparison). **Recommendation: build it inside REACH Medical Suite.** The one real alternative is Microsoft 365 for nonprofits (Business Basic free): it has offline pins and versions, but no review dates, heavy set-up, and the data sits with Microsoft. Whether REACH already uses Microsoft 365 or Google Workspace is asked on the research page.

### Open questions (from the research)
- Does REACH already use Microsoft 365 or Google Workspace? (changes buy vs build) → on the page.
- Which national guidelines and editions does the team use today (adults 6th, children 11th, HIV 2019)? → a fact for Danny, on the page.
- Who owns which kind of document (medical director for protocols, a manager for forms)? → on the page.
- MSF material: link to MSF, or ask MSF for written permission? → idea 8 proposes link.
- Searching inside Pages, Numbers and Keynote files offline: those files are bundles; to be tested at Stage 6 (idea 9 covers Pages and Keynote).
