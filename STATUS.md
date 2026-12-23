# Status

Last updated 24 December 2026.

## Do this first

1. **Turn on GitHub Pages:** Settings, Pages, Source: **GitHub Actions**. This could not be done through the API from the build environment. Until then the deploy workflow fails and the link in the README does not work.
2. Open the Actions tab, choose the latest "Deploy to GitHub Pages" run, and select **Re-run all jobs**.
3. Open the site on your own phone and paint some busy times. Touch was only tested in an emulated phone.
4. Paste a course straight from BOSS. The parser was built from one saved sample, so a fresh copy is the best test of it.

## What was built

Everything in the brief for v1: the BOSS parser with preview and manual entry, people with a paintable busy grid, bid groups, the solver with ranking, reasons for ruled-out sections, suggested fixes when nothing fits, fallbacks for lost bids, text and picture export, and sharing by code or file with merging.

## What was tested

| Check | How | Result |
| --- | --- | --- |
| Lint and types | ESLint, `vue-tsc` | Pass |
| Unit tests | Vitest, 52 tests: every parser fixture, clash rules, solver, explanations, fallbacks, sharing, merging | Pass |
| Solver correctness | 150 random small problems compared with brute force, including totals, order and suggested fixes | Match |
| Solver speed | 8 people, 10 courses, 6 sections each | About 25 ms here |
| End-to-end | Playwright in Chromium, 13 journeys, each at 1440 px and as a 390 px touch phone | Pass |
| Accessibility | axe (WCAG 2.2 A and AA rules) on 11 screens at both sizes | No violations |
| Sideways scrolling | 11 screens at 320, 390, 768 and 1440 px | None |
| Looks | Screenshots at 390x844, 768x1024 and 1440x900, looked at and fixed | See `docs/screenshots` |

The original CS102 sample, with the real instructor's name, was also run through the parser outside the repo and read correctly.

Problems found and fixed along the way include: undoable actions (merge, copy a day, apply a fix) crashing, an old Undo button being able to throw away newer work, and exported pictures cutting off class times.

## Not verified

- The live site, because Pages is not on yet.
- Safari, Firefox and real phones. Everything ran in Chromium.
- A real screen reader. Labels, roles and keyboard use were tested, but not by ear.
- Pasting from the live BOSS page.

## Known limits

- Two different friends with the same name are treated as one person when plans are merged.
- "Newest wins" relies on each device's clock being about right.
- Removing a person or course does not remove it from friends' copies.
- Busy times apply to every week of the term.
- The ranking checks seats for each bid group alone. The warning on an option does add up groups that share a section.
- With a very large number of options the ranking may stop early. The results page says so when it happens.
