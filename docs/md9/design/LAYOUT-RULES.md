# MedFieldNote — layout rules (Stage 6 draft, 12 Dec 2026; from `~/.claude/DESIGN-RULES.md`)

Rule numbers below are the global ones; this file gives this app's values. Stricter is allowed, looser needs a line in `DECISIONS.md`.

## Platform and sizes (D8.1)
iPhone and iPad, iOS. The sizes the screen check photographs (simulators on this Mac): **iPhone 17e** (smallest current), **iPhone 17 Pro Max** (largest), **iPad mini (A17 Pro)** portrait and landscape, **iPad Pro 13-inch (M5)** portrait and landscape. The minimum iOS version is **18** (Danny, 12 Dec 2026; to be confirmed against the doctor's real phone).
All screens stay inside the safe area (D8.4). Each screen is also checked at the largest text size (200 %, D2.2) and in light and dark.

## Colour (D9, D10.1; two looks, F12.4/A.11). Values measured 12 Dec 2026, text 4.5 to 1 or better
| Token | Light | Dark | Used for |
|---|---|---|---|
| `bg` | #FFFFFF | #000000 | screen background |
| `fill` | #ECEEF0 | #1C1C1E | search bar, switch background |
| `separator` | #E5E5EA | #2C2C2E | lines between rows |
| `text` | #1D1D1F | #F2F2F7 | names, card text |
| `muted` | #636366 | #A1A1A8 | previews, hints, counts |
| `accent` | #B3122F (Cherry Red) | #FF5A6E | links, back, icons, **card column names (F5.7)** |
| `accentFill` | #B3122F | #D62F4B | main button fill, selected switch |
| `onAccent` | #FFFFFF | #FFFFFF | text on `accentFill` |
Destructive buttons use the system destructive role (system red, with the trash icon and the action in words), never the main button (C5, D9.2). Danny decided (question 4 = B, 12 Dec 2026): **Cherry Red for everything**, no separate red. Delete is told apart by the trash icon, the action in words and an outlined look (the main button is filled). One style in one place.
| Pair | Light | Dark |
|---|---|---|
| text on bg | 16.8 | 18.8 |
| muted on bg | 6.0 | 8.2 |
| muted on fill (search bar placeholder) | 5.1 | 6.6 |
| accent on bg (card labels) | 6.9 | 6.9 |
| accent on fill | 5.9 | 5.6 |
| onAccent on accentFill (button) | 6.9 | 4.8 |

## Type (D2): system text styles only, so Dynamic Type works (200 %); nothing under 11 pt
Large Title (first-screen title) · Title (category and card title) · Headline (row names, buttons) · Body (card text, search text) · Subheadline (preview line, secondary) · Footnote (counts, dates) · Caption (card column names, uppercase; never under 11 pt). No size typed by hand. Numbers that change (row counts, "28 days left") use tabular figures (S3).

## Spacing (D3.1): steps 4 · 8 · 12 · 16 · 24 · 32 · 48 only
Screen edge 16 · between a heading and its content 8 · between sections 24 · list row padding 12 vertical · card field gap 16 · icon to label 8. Corner radius 10 (fields, search), 12 (panels), pill for the main button.

## Controls (D6): two button sizes
Regular (44 pt tall, main action, filled `accentFill`) and small (toolbar and inline, 44 pt target even if the drawn size is smaller). One filled button per area, on the right (C2). Targets at least 44 x 44 pt (D6.2).

## Icons (C6)
SF Symbols only (Apple's own SVG-based symbols). No emoji and no symbol characters in any text. Sizes: toolbar 20 pt, rows 17 pt, empty-state 44 pt. Icons in `accent` or `muted`, never the only signal (D9.2).

## Words (D5, D13, D14)
Sentence case. Labels three words or fewer, on one line. A fact is said once per screen. No plan codes ("MD9", "F7") anywhere on screen.

## Frame (D12)
First screen: large title left, Settings button top right, search bar under it, then the list, with Add category as the one filled button. The Settings button stays in the same place at every size. A screen's top bar names the screen, never a row's long name; the row name is the card's own heading.

## States (C4): every list and panel has all three
Empty (message, one button) · Loading (placeholder of the same size, S6; sync shows a thin non-moving status line) · Error (plain words, what to do). Nothing jumps when state changes (S1 to S10): selecting or focusing changes colour only; counters and the "Not backed up" line have reserved space.

## Motion (D10.3)
Under 0.2 s, only to show what changed; none when Reduce Motion is on.

## The screen check (D11), built in the walking skeleton
An XCUITest run photographs every screen on the five sizes above, in light and dark, at the default and the largest text size (about 100 photographs), and measures: labels on more than one line, text running into its neighbour, text outside its box, tap targets under 44 pt, colour contrast under the table above, emoji or symbol characters in text. It runs in every full test pass (midnight pass, once this project has one).
