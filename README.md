# BOSS Group Planner

Find class sections that work for your whole group before you bid on BOSS.

At SMU, friends often want to take the same class together, but BOSS shows one course at a time and everyone bids alone. Paste your courses, add your friends and when they are busy, and this app lists every combination of sections where nobody has a clash.

**Try it: https://matthewlbh.github.io/boss-group-planner/** (choose "Load example" to see results straight away)

![Results screen showing ranked options beside the details of the best one](docs/screenshots/5-results-desktop.png)

| Add courses | Mark busy times | Compare options |
| --- | --- | --- |
| ![Preview of a pasted course on a phone](docs/screenshots/2-courses-preview-phone.png) | ![Busy times grid on a phone](docs/screenshots/4-people-busy-times-phone.png) | ![Ranked options on a phone](docs/screenshots/5-results-phone.png) |

## How to use it

1. **Courses.** On the BOSS Course Search page, select a course from its name down to its last section, copy, and paste it into the app. Several courses at once is fine. Check the preview, then save. You can also type a section in by hand.
2. **People.** Add each friend, tick the courses they want, and drag over the times they are busy. Friends taking the same course are kept in the same section unless you split them up.
3. **Results.** Compare the options, best first. Open one to see what to bid for, everyone's week and exams, and which sections to switch to if a bid is lost. Copy it as text or save it as a picture for the group chat.

**Doing it together.** One person pastes the courses and uses **Share** to send a code or a file. Each friend opens it, adds themselves and sends theirs back. Adding a plan updates what is there and never makes duplicates.

Seat counts are only as fresh as your last paste, so paste again before you bid.

## Privacy

Everything stays in your browser. There is no server, no account and no tracking. Your plan is saved on your device and only leaves it when you share it yourself. A shared code contains everyone's names, courses and busy times, so only send it to your group.

## Run it locally

You need Node 24 (24.15 or newer). Node 22.22.2 or newer within 22, and Node 26 or newer, also work. The test tools do not support Node 23 or 25.

```sh
npm install
npm run dev          # start the app
npm run check        # lint, types, unit tests and end-to-end tests
npm run screenshots  # retake docs/screenshots
```

The end-to-end tests need a browser once: `npx playwright install chromium`.

## How it works

- **Parser** (`src/core/parser.ts`): reads the pasted text line by line. A line is a course heading, a section, a class or exam row, known page furniture, or it is reported back to you with a reason. Nothing is dropped silently.
- **Solver** (`src/core/problem.ts`, `solver.ts`): each group of people who want to share a section is a variable, and the sections are its values. Sections that hit a member's busy times are removed first. Then it backtracks, always choosing the group with the fewest sections left and removing sections that now clash. To rank results, it drops any branch that cannot beat the options already found.
- **Explanations** (`src/core/explain.ts`): when a section is ruled out, it finds the busy time or course responsible. When nothing fits, it finds the smallest set of courses that cannot fit together, then tries small changes to that set and reports the ones that work.

The core has no UI code and is tested on its own. [DECISIONS.md](DECISIONS.md) explains the main choices, and [STATUS.md](STATUS.md) lists what has and has not been checked.

## Deployment

Every push to `main` deploys through `.github/workflows/deploy.yml`. In a fork, turn it on once: **Settings, Pages, Source: GitHub Actions**.

## Licence

[MIT](LICENSE). The bundled Archivo typeface is under the SIL Open Font Licence.

This is a student project. It is not connected to BOSS or run by SMU, does not log in to or read from BOSS, and cannot place bids.
