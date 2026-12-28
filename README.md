# Tally

Add up the marks in a course outline, and see what doesn't.

Paste a course outline. An agent reads every graded component, the weight it carries and the date it falls on, then
adds them up and reports what does not hold: weights that miss 100, components with no weight it can read, dates outside
the teaching period, the same component listed twice. Every finding names the line in the outline it came from, and a
line the outline does not contain is itself a finding.

## Links

- Live: https://mjanthony819.github.io/tally/
- Code: https://github.com/mjanthony819/tally
- Demo video (1:10, narrated): https://youtu.be/qRAoCEuG9xQ
- Devpost entry: https://devpost.com/software/tally-3ns27q

## Why this exists

Every semester a course outline is published with a grading table, and every semester some of them do not add up. A
missing five per cent, a component described in the prose but never given a weight, a "final exam 40%" that survives
from last year's version of the document. Students find these in week nine, after the deadline to ask. Departments find
them during an accreditation review, by hand, one document at a time.

Tally is the reading pass, done in seconds, with the evidence attached.

## What it does

1. **Reads** the outline with a model and returns each graded component: name, weight, due date, and the exact words
   that state it.
2. **Checks** with code, not judgement:
   - the weights sum to 100 (within 0.01),
   - every graded component has a weight the code can read,
   - every due date falls inside the stated term,
   - no component is listed twice,
   - every quote the model offered is actually in the outline.
3. **Reports** each finding with the line quoted underneath it, so a reader can see the sentence rather than trust the
   verdict.

The quote gate is the important one. A model reading a syllabus will occasionally attribute a plausible line that is not
there; Tally treats that as a finding against the extraction, not as evidence about the course.

## What it scored

Four real published outlines, recorded as they ran (`runs.json`), all four in the app:

| Outline | Result |
|---|---|
| MIT 6.006 Introduction to Algorithms, Spring 2020 | 100%, clean - six components, grade cutoffs correctly ignored |
| MIT 18.06 Linear Algebra, Spring 2010 | 100%, clean |
| MIT 6.0001 Introduction to CS and Programming in Python, Fall 2016 | 100%, clean |
| Cornell CS 2110, Fall 2025 | **140%, one defect** - the page publishes two grading schemes side by side, and read straight through they add to 140% |

That is the honest picture: most published outlines add up, and the tool's job on those is to prove it and to name
anything it could not read. The Cornell case is the one where it earns its keep, and it is also a limit worth saying out
loud: the tool reports what the document says, so two schemes published together look like 140% of marks. The finding
says exactly that, and the reader decides.

## Limits

- It reads what the outline says, not what the instructor meant. A clean result means the arithmetic and the dates held.
- A component with no weight in the text is reported as unread, never guessed at.
- Four real outlines is not a benchmark; the samples and the runner are in the repo so anyone can add theirs.

## Layout

```
index.html        the page
styles.css
app.js            UI: recorded audits, verdict, findings, components table, live mode
extract.js        the model call: outline -> components with quotes
checks.js         the rules: sums, dates, duplicates, quote gate (no model)
model.js          model client: OpenAI-compatible, paced, retries, lenient JSON
record_runs.mjs   records a real audit into runs.json
samples/          the four real outlines, as published
```

## AI disclosure

The code was written with AI coding agents under my direction, and I can explain every part of it. The product is
itself an agent: the model reads the outline and proposes the components, and the code decides what counts as a defect.
