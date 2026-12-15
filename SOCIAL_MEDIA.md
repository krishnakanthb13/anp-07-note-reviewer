# Social Media Drafts — Notes Reviewer (`anp-07-note-reviewer`)

Repository: https://github.com/krishnakanthb13/anp-07-note-reviewer

## v0.0.35 (2026-12-15)

Title: Released: Notes Reviewer v0.0.35

### LinkedIn

```text
🚀 Released: Notes Reviewer v0.0.35 for Amplenote — a three-step, human-in-the-loop workflow for periodically reviewing your entire notebook.

Step 1 – Analyze: a month-by-year pivot table of your notes (by created or last-modified date), saved to a fresh report note.
Step 2 – Report: turn randomness into a shortlist — "I'm feeling lucky" picks or a specific month-year, with hierarchy-aware include/exclude tag filters. Also available as a daily-jot report.
Step 3 – Decide: keep, discard, or review each linked note — or retag only — with your comment landing as an audit line at the top of the report.

What's new in v0.0.35: the three daily-jot options are now one self-describing setting (count=5, random=true, sort=true) with previously saved values still honoured; settings are validated when saved; Decide can't fire from arbitrary notes and refuses to decide on a report note itself; and tag failures on shared notes are surfaced instead of silently "succeeding."

Local-first by design: no network calls, no secrets, nothing stored beyond Amplenote tags and settings. GPLv3 licensed, and backed by 268 automated tests across 18 suites.

Repo: https://github.com/krishnakanthb13/anp-07-note-reviewer
▶️ Watch the walkthrough: https://youtu.be/F6EW7igjY0w
📥 Install in Amplenote: https://www.amplenote.com/plugins/8KDWax9RAQ9g41HgnR3f7aRK

#OpenSource #Dev #Update #Amplenote #PKM #NoteTaking
```

### X (Twitter)

```text
🚀 Released: Notes Reviewer v0.0.35 — Analyze trends → Report a shortlist → Decide keep/discard/review, with an audit trail. Single Jot setting + save-time validation. 🎬 https://youtu.be/F6EW7igjY0w https://github.com/krishnakanthb13/anp-07-note-reviewer #Amplenote #PKM
```

### Bluesky

```text
🚀 Released: Notes Reviewer v0.0.35 for Amplenote — a 3-step notebook review: Analyze → Report → Decide, with hierarchy-aware tag filters and a one-line Jot setting. 🎬 https://youtu.be/F6EW7igjY0w https://github.com/krishnakanthb13/anp-07-note-reviewer #Amplenote #PKM #NoteTaking
```

### Mastodon

```text
🚀 Released: Notes Reviewer v0.0.35 for Amplenote — a three-step, human-in-the-loop notebook review: Analyze note trends, Report a shortlist (lucky picks or month-year, with include/exclude tag filters), then Decide keep/discard/review with an audit trail. New: one combined Jot setting, save-time validation, fail-closed Decide. GPLv3, local-only, 268 tests. 🎬 https://youtu.be/F6EW7igjY0w https://github.com/krishnakanthb13/anp-07-note-reviewer #Amplenote #PKM #NoteTaking
```

### Reddit

Suggested title: I built a 3-step review workflow for my Amplenote notebook (Analyze → Report → Decide)

Suggested subreddits: r/Amplenote, r/NoteTaking, r/PKM, r/Productivity, r/SideProject

```markdown
My Amplenote notebook had grown into a graveyard of half-decided notes, so I built **Notes Reviewer** (v0.0.35, GPLv3): a three-step, human-in-the-loop review cycle.

**Step 1 — Analyze** builds a month × year pivot table of your reviewable notes (by created or last-modified date) and drops it into a fresh report note.

**Step 2 — Report** turns that into a shortlist: either "I'm feeling lucky" random picks, or a specific month-year, with optional include/exclude tag filters. Tag matching is hierarchy-aware (`work` also matches `work/project`), and the selected notes get tagged `1-inbox` — but only _after_ the table is safely delivered, so a failed insert can never leave you with tagged notes and no report.

**Step 3 — Decide** appears only on links inside report notes. You keep / discard / review each note (or pick "No Decision" to just retag), add a comment explaining why, and the plugin applies tags plus an audit line at the top of the report. Discard is tag-only — the plugin never deletes anything.

Two engineering details I'm quietly proud of:

1. **Fail-closed everywhere.** Cancelling any prompt aborts before any mutation. Invalid settings are rejected when they're _saved_, not mid-workflow. If a note is shared/read-only and tagging fails, you get an alert — and no fake audit line claiming success.
2. **A nasty little picker bug.** Amplenote resolves single-input prompts to a scalar and multi-input prompts to an array. Destructuring a scalar string silently takes its first character, so the tag `-0-planner` was being saved as just `-`. Fixed with a shared shape-normalization layer, plus a regression test.

Also new in this release: the three daily-jot settings collapsed into one self-describing `count=5, random=true, sort=true` setting (old saved values still read as a fallback), and the whole plugin sits behind 268 automated tests / 18 suites.

Local-only: no network calls, no secrets, nothing stored beyond Amplenote tags and settings.

Repo: https://github.com/krishnakanthb13/anp-07-note-reviewer
Walkthrough video: https://youtu.be/F6EW7igjY0w
Install in Amplenote: https://www.amplenote.com/plugins/8KDWax9RAQ9g41HgnR3f7aRK
```
