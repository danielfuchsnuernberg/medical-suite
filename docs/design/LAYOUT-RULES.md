# Design rules — REACH Medical Suite (7 Dec 2026; part 1 and part 2 built after Danny's GO)

**Why:** Danny, 7 Dec 2026: "the Program itself looks still a little clunky. text sometimes in 2 lines … I am looking more for a generic
professional Rules." This is that rule book: short, general, and checkable. It follows the ideas of Apple's Human Interface Guidelines
for Mac apps (clear hierarchy, consistency, alignment, content that adapts to the window, readable text, controls you can hit, nothing
told by colour alone), plus the WCAG 2.2 AA measures for contrast and target size. Written in our own words for this program.

**General rule book:** this file is the Medical Suite version of Danny's general design rules (`~/.claude/DESIGN-RULES.md`, rules D1–D11, used for every app). The numbers here (R…) follow the same areas; the values (sizes, widths) are this program's.

**Scope:** how things are sized, spaced, lined up and worded on screen. **Not** colours or the REACH-wide look: that is EDP F53, decided
later together with EDP. Program rules (who may do what) never change because of a design rule.

**How it is kept:** every rule has a measure. A program test (the screen check) photographs every screen at three window widths and
measures them, so a later change can't quietly break a rule.

---

## 1 · Hierarchy: each screen answers "where am I, what needs me"
- **R1.1** One page title per screen, top left. Section headings below it; nothing else looks like a heading.
- **R1.2** What needs attention comes first (red and yellow notices on top), then the content, then the rarely used actions.
- **R1.3** One primary (filled) button per area at most: the thing you most likely do there. Everything else is a plain button.

## 2 · Text sizes: six, no more
| Use | Size | Weight |
|---|---|---|
| Big numbers (Overview tiles) | 26 px | 700 |
| Page title | 19 px | 700 |
| Section heading | 15 px | 600 |
| Body text, table cells, buttons | 14 px | 400 / 600 |
| Secondary text (lot, place under a name) | 13 px | 400 |
| Labels, column headings, pills, captions | 12 px | 600 |
- **R2.1** Only these six sizes (they are the program's own tokens `--fs-*`). No size typed by hand.
- **R2.2** Nothing smaller than 12 px.
- **R2.3** Numbers that are compared (stock, balances) use even-width digits, right-aligned in tables.

## 3 · Spacing: a 4-pixel grid
- **R3.1** Every gap, margin and padding is one of 4 · 8 · 12 · 16 · 24 · 32 · 48 px (the tokens `--sp-*`). A 2 px nudge inside a pill or
  badge is the only exception.
- **R3.2** The same thing has the same spacing everywhere: all cards the same padding, all table rows the same height, all forms the same
  gap between fields.

## 4 · Alignment
- **R4.1** Left edges line up down the page: title, notices, cards and tables start on the same line.
- **R4.2** In tables: text left, numbers right, status pills in a column of fixed width, so pills line up row under row.
- **R4.4** (D4.4, 11 Dec 2026) Table rows read along one line: cells top-aligned, short values whole, long notes as pill + detail line, columns fold under one another when room is short. Built and measured on the controlled-drug register (folds below 1240 px of table).
- **R4.5** (B514, 11 Dec 2026) A setting that changes how a record is treated is a button saying what happens, with the record's other actions, then a confirm box; no tick box that only opens a question.
- **R4.3** A label sits above its field (forms) or left of its value (profile facts), the same way on every screen.

## 5 · Words on screen
- **R5.1** Short labels never break onto two lines: buttons, column headings, menu entries, status pills, dates, a number with its unit
  ("42 pack"). If it doesn't fit, the layout makes room (§8), never the label.
- **R5.2** The program's name stays on one line in the menu.
- **R5.3** Summaries made of parts break between parts, never inside one ("1 out · 1 expired", not "1 / out").
- **R5.4** Sentence case ("Show archived", not "Show Archived"); labels of three words or fewer where possible; one date style everywhere
  (the one set in Settings).
- **R5.5** Long sentences and item names may wrap: they are content, not labels.

## 6 · Buttons and other controls
- **R6.1** Two button heights only: regular (32 px) and small (26 px, in tables and toolbars).
- **R6.2** Everything you click or tick is at least 24 × 24 px, including the clickable area of a tick box with its label. A link inside a
  sentence is the exception.
- **R6.3** Something that deletes, archives or can't be undone asks first and names what happens; its button says the action
  ("Archive item"), never "OK".
- **R6.4** A button that can't be used says why next to it, rather than just looking grey.

## 7 · Tables
- **R7.1** Column headings on one line, short.
- **R7.2** A table that no longer fits gives way in a planned order (Q88), never by squeezing every column.
- **R7.3** The whole row opens the item; its name is the visible link.

- **Content overflow (B507, 11 Dec 2026):** no label, pill or number leaves its box or covers its neighbour. Measure: every pill and label lies inside its own cell, at all three widths, with long data.

## 8 · Window sizes
- **R8.1** Every screen works at three widths: wide (1470 px: a 13–14-inch Mac full screen), normal (1240 px: the program's start size)
  and narrow (900 px: half a large screen). Nothing is cut, nothing runs sideways out of the window.
- **R8.2** The page title is never cut. In a narrow window the search box moves to its own row first.
- **R8.3** Tiles and cards move to a new row before their text breaks.

## 9 · Notices and colour meaning
- **R9.1** One meaning per colour: red = act now, yellow = needs attention, blue = information, green = all good. (The colours themselves are
  F53's; the meanings are fixed here.)
- **R9.2** Colour is never the only signal: every pill and notice says it in words too.
- **R9.3** Information notices can be closed (✕, Q86 = A); jobs and red warnings stay until done.

## 10 · Readable for everyone
- **R10.1** Text contrast at least 4.5 : 1 (large text 3 : 1) on its real background.
- **R10.2** Every control can be reached with the keyboard and shows a clear focus ring.
- **R10.3** Movement is short (under 0.2 s) and only to show what changed; none when the Mac is set to reduce motion.

## 12 · Steady frame (Q92 = A, Q96 = GO, 7 Dec 2026)
- **R12.1** The top bar and the menu stay put: Sign out and the sync light sit in the same place on every screen at a given width.
- **R12.2** The top bar names the screen ("Item"), never the item's own name; the item's name is the page's heading, once.

## 13 · Say it once (Q93 = A)
- **R13.1** A fact or a name appears once per screen; no heading repeats the title.
- **R13.2** "You can't change stock" is said once, on Home, as a note you can close (✕); next to a greyed-out control it says why (R6.4).
  Count a bag keeps its short reason next to the greyed-out boxes.
- **R13.4** One search box per screen (B441, Q97 = A): on a list screen the top-bar box searches that list; it empties when you change screen (Q98 = A). Measured by the screen check.
- **R13.3** In an item's own list of changes, lines say "this item" and "in Store", not the item's name again.

## 14 · No builder words (Q94 = A)
- **R14.1** No plan codes (F17, Q38, B94, release 2), no notes on how the program was built, no empty "comes later" boxes on screen.

---

## Where the program stands (measured 7 Dec 2026, demo data, 15 screens)
| Rule | Measured | Status |
|---|---|---|
| R2.1 six text sizes | **19** different sizes on screen (10, 10.5, 11, 11.5, 12, 12.5, 13, 13.3, 13.5, 14, 14.5, 15, 17, 18, 19, 20, 22, 24, 30 px) | ✗ |
| R2.2 nothing under 12 px | 151 texts at 10–11.5 px | ✗ |
| R3.1 4-px grid | spacing of 3, 5, 7, 9, 10, 11, 13, 14, 18 or 22 px: 1,496 times (1 px nudges not counted) | ✗ |
| R5.1–R5.3 labels on one line | 100 breaks at three widths (35 different labels) | ✗ |
| R6.1 two button heights | 4 heights (24, 25, 31, 35 px) | ✗ |
| R6.2 targets ≥ 24 px | 5 real misses: three tick boxes (18–19 px), the search field (22 px) | ✗ |
| R8.2 title never cut / top bar | at 900 px your name and status drop under the title | ✗ |
| R10.1 contrast | 0 texts below 4.5 : 1 | ✓ |
| R9.2 not by colour alone | every pill and notice has words | ✓ |
| R6.3 confirm before archive/delete, R6.4, R10.2, R10.3 | not measured in this check; checked in the build | – |

**Trial (test window only):** rules R5.1–R5.3, R7.2, R8.2, R8.3 as CSS (`layout-trial.css`) took the label breaks from 100 to 17 (mostly
item names, allowed by R5.5). The text-size, spacing and button-height rules were not tried yet.

**Part 1 built (7 Dec 2026, Danny's GO, Q88 = A):** R5.1–R5.3, R7.1, R7.2, R8.1–R8.3. Kept by tests/app/layout-rules.spec.mjs: every screen
(three people, 40 screens) at 1470, 1240 and 900 px: 0 broken short labels, 0 headings running over, nothing sideways, titles whole; Q88's order.
Q88 = A: Category, then Place (under the name), then Required give way, decided by the table's own width.

**Part 2 built (7 Dec 2026, Q89 = GO; first tried in the test window):** every hand-typed text size → the nearest of the six; every spacing → the nearest grid step,
ties rounded down (10 → 8) so the program stays as compact as now; buttons 32 / 26 px; tick boxes, search field and sync button ≥ 24 px; tiles at least
168 px and move to a new row (R8.3); the menu keeps 8 px at its edges. Measured on 40 screens × 3 widths: text sizes 19 → 6, texts under 12 px 813 → 0,
spacings off the grid 18,907 → 0, button heights 3 → 2, small targets 36 → 0, broken labels 0 → 0. Of the 184 hand-typed gaps that change, 173 move
1–2 px, 11 move 4–12 px. Not counted: auto margins (push to the edge) and names inside a sentence in Activity (R6.2 exception).
Trial rules: sizes-trial.css; photo run: checks/part2-photos.spec.mjs. Built into app.css: the same mapping (203 values) plus the trial rules as the
last block. Checked: the photo run on the built program measures exactly what the trial measured (120 of 120 screen × width measures alike;
the trial changes nothing more). The screen check (tests/app/layout-rules.spec.mjs) now also tests R2 (six sizes), R3 (grid), R6.1 (two
button heights), R6.2 (targets) and that nothing sits on top of a button (B432).

## Library (MD5) values — approved 9 Dec 2026 (Stage 6 GO)
| Part | Value | Rule |
|---|---|---|
| List | same row height as every table; name left, size right, status pill in a fixed column | R3.2, R4.2 |
| List give-way | by the list's own room: Kind below 760 px, then Size below 600 px; Name, Date, Status stay | R7.2 |
| Tiles | size slider 120–240 px, steps of 8, starts at 160; names may wrap (content), never cut | R5.5, R8.3 |
| Columns view | 220 px per column; hidden below 1000 px of room | R7.2 |
| Preview pane | 320 px beside the list; over the list below 1000 px; ✕ closes it | R8.1 |
| Toolbar | small buttons (26 px); “Add files” the one filled button | R1.3, R6.1 |
| Narrow (900 px) | one “View” menu; the path starts with “…” | R8.2 |
| Screen check | Library in List, Columns, Tiles and with the pane, at 1470, 1240 and 900 px, every test person | R8.1, D11 |
