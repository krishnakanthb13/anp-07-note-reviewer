# Release Notes — Notes Reviewer (`anp-07-note-reviewer`)

## v0.0.35 (2026-12-15) 🚀

First release since v0.0.20: consolidates the combined Jot setting, the deep-scan hardening pass, and full documentation/test sync into one public release. 🎉

### 🚀 New Features

- **One Jot setting, three questions answered:** the daily-jot options are now a single self-describing setting, `Jot Option [Notes, Random, Sort, Default: count=5, random=true, sort=true]` — any subset of `count`/`random`/`sort` key=value entries works, and values saved under the old per-option settings keep working through a read fallback.
- **Save-time settings validation:** a `validateSettings` action rejects malformed Jot entries (e.g. `count=26`, `random=maybe`), invalid legacy values, and Decide tags containing spaces when settings are saved — instead of failing mid-workflow.
- **No Decision retag path:** Decide can now leave the decision on “No Decision” and apply tags only, replacing previous review tags and adding `3-moved`.
- **Tag pickers in Report:** Include/Exclude are now tag pickers in decision order (Lucky → Month-Year → Override → Include → Exclude → Count → Sort), with hierarchy-aware matching — `work` also matches `work/project`, and exclusion wins over inclusion.

### ⚡ Improvements

- **One selection pipeline:** Report and the daily-jot flow now share a pure `selectNotes()` (month-year → tag filters → shuffle → untagged-first → limit), so the two flows cannot drift.
- **Delivery before tagging:** the report table is inserted (or returned for Amplenote's `insertText` contract) before notes are tagged `1-inbox`, so a failed insert can never leave a shortlist with no report.
- **Single reviewable-notes filter:** one combined request replaces the old two-call intersection, with the host assumptions documented in code.
- **No false success:** settings writes are confirmed (and written through to `app.settings`) or reported as errors; tag failures on shared/read-only notes are collected and alerted, and Decide writes no audit line when nothing could be applied.
- **Checkpoint safety:** the Decide button only appears on links inside report-tagged (or user-configured) notes, re-checks on invocation, refuses to decide on a report note itself, and validates the link/target before prompting.
- **Complete JSDoc:** every function in the entry point and `lib/` now carries `@param`/`@returns` documentation; bundle rebuilt at 37,912 bytes.

### 🐛 Bug Fixes

- Tag picker no longer truncates dash-prefixed tags (the old scalar destructuring saved only the first character, e.g. `-0-planner` → `-`), and reopens pre-filled with the saved selection.
- Tag-picker cancel alert is now awaited, so a failed alert routes to the error handler instead of becoming an unhandled rejection.
- Audit lines use the configured mark color instead of a hardcoded value.
- The daily-jot run line now reflects the effective random/sort settings instead of always claiming “random selection · untagged first”.
- Note titles, table cells, and comments are Markdown-escaped (`|` and newlines included), so crafted titles cannot split a table row or break an audit line.
- Note-link validation is anchored and strict, so malformed links are rejected before any prompt or tag mutation.

### 📚 Documentation

- README, CODE_DOCUMENTATION, DESIGN_PHILOSOPHY, and SECURITY synced to the combined-setting surface (2 user-facing settings instead of 4).
- `ds.md` deep-scan audit record and resolution log added, alongside the GPLv3 `LICENSE`.
- `RELEASE_NOTES.md`, `SOCIAL_MEDIA.md`, and `youtube/PREP.md` (video packaging + TTS-ready walkthrough script) added with this release.

### 🏗️ Infrastructure & Maintenance

- Test suite grown to **18 suites / 268 tests**, all passing; ESLint and Prettier clean.
- Security audit completed: 0 Critical findings; 2 Warnings (Markdown injection paths) resolved and covered by regression tests.
- Bundle rebuilt from current source via `node esbuild.js 07` (IIFE-wrapped single file, 37,912 bytes).

**▶️ Walkthrough:** https://youtu.be/F6EW7igjY0w · **📥 Install:** https://www.amplenote.com/plugins/8KDWax9RAQ9g41HgnR3f7aRK
