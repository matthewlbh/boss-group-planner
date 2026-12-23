# Decisions

Each entry gives the choice and the reason for it.

## Data and parsing

**The instructor's name in the sample is replaced.** The repo is public, so the CS102 sample says "EXAMPLE INSTRUCTOR". Everything else in it is unchanged.

**More course codes are accepted than the brief describes.** The brief says 2 to 4 letters and 3 digits. The parser also accepts 4 digits and a hyphenated prefix, such as COR-IS1704, because SMU core courses look like that.

**Lines are recognised one at a time, never by position.** Browsers copy tables differently. Reading a row by its pattern (type, two dates, a day, two times) works for tabs and spaces alike, and one bad line cannot upset the rest.

**Pasting a course again replaces it.** The usual reason to paste again is fresher seat counts. The preview warns about it, and it can be undone.

**Half-term classes count as separate weeks for clashes only.** Two classes at the same time in different halves of the term do not clash. For ranking (school days, gaps) the week is treated as one pattern, because modelling each half would make results harder to read for a small gain.

## People and groups

**A bid group is a number on each person's wish.** `wishes: { CS102: 1 }` means "in group 1 for CS102". There is no separate list of groups to keep in step, and merging two plans is only a matter of merging people.

**Busy times are intervals, not grid cells.** The grid paints half-hour steps, but a 19:15 finish can still be entered exactly. Painting and erasing are interval union and subtraction.

**Exams are compared with other exams only.** The brief does not ask for exams against busy times. A weekly CCA is usually paused in exam week, so checking would raise false alarms.

## Solver

**Backtracking with the most constrained group first.** Removing impossible sections straight after each choice cuts dead ends early. Groups that share nobody are solved apart and combined afterwards, which keeps a large friend group quick.

**Counting and ranking are separate searches.** Ranking skips options that cannot reach the top 50, so it cannot also count them. A second, cheaper search gives the true total (up to 100,000).

**Ranking uses one cost in "annoyance points".** An extra school day costs as much as two hours before 10:00, three hours after 18:00 or six idle hours. The weights are a judgement and sit together at the top of `ranking.ts`. Early and late are measured by the minute, so finishing at 18:45 counts far less than an evening class.

**Full sections stay in.** They rank lower and carry a warning such as "1 seat for 4". Warnings add up split groups that land in the same section; the ranking looks at each group alone.

**Suggestions change one or two things at most.** The smallest set of courses that cannot fit is found first, since any fix has to touch it. Splitting a group is offered before moving a busy time, and dropping a course comes last. Each suggestion is tested, so its number of options is real.

**The solver runs in a worker.** It normally takes milliseconds, but the page stays responsive on a slow phone.

## Sharing

**The newest copy of a person or course wins.** Each carries the time it last changed. Matching is by id, then by name, so two different friends with the same name must be told apart (for example "Sam T"). The app stops you adding the same name twice.

**Splits survive a merge.** One organiser usually decides who bids together. If a friend later sends a newer copy of themselves that knows nothing about the split, the split is kept.

**Deletions do not travel.** Merging only adds and updates. Removing something because a friend's copy lacks it would be surprising.

**Imports are treated as untrusted.** Every field is checked and rebuilt, with size limits, before it reaches the app.

## Design

**The idea is a highlighter on a timetable.** White paper, navy ink, and one yellow used for the current step and the main action. Because yellow means "this one", it is never a course colour.

**One typeface, Archivo, using its width.** Section codes and headings are wide and heavy so G2 stands out. Timetable blocks are narrow so they fit five days on a phone. It is bundled, because loading it from Google would tell Google who visits.

**Courses have a colour, a pattern and a label.** The patterned edge tells courses apart without colour.

**Undo instead of "are you sure?".** Confirmations get clicked through. Undo disappears once something else changes, so it can never discard newer work.

**The busy grid keeps touch for painting.** On a phone, dragging on the grid paints and swiping on the times beside it scrolls. The page also scrolls by itself when a drag nears the edge.

**The example has a second course.** The brief asks for CS102 and two people. With one course there is little to rank, so there is also a course clearly named "Made-up Elective".

**No component library or router.** Three steps need about 20 lines of hash routing, and the design needed its own components anyway.
