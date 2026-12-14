# 📖 Code Documentation: Note Reviewer (`anp-07-note-reviewer`)

## 1. Overview & Execution Lifecycle

A prompt-driven (no embed) Amplenote plugin implementing a three-step review workflow. The entry file only wires Amplenote hooks to feature handlers; each handler is a thin orchestrator surrounded by an error boundary that converts any `app.*` rejection into a user alert.

```
appOption["Analyze"] ──────────────> handleAnalyze ──> report note (0-reports tag)
appOption["Decide: Set Report Tag"] > handleSetDecideReportTag ──> app.setSetting
dailyJotOption["Report"] ──────────> handleDailyJotReport ──> jot note table
insertText["Report"] ──────────────> handleInsertReport ──> replaceSelection(table)
linkOption["Decide"] ──────────────> handleDecide ──> tag mutations + audit line
                                          │
        features ──> ui (prompts/templates) + utils (pure) + api (only app.* layer)
```

Tag lifecycle: reviewable notes (tag `^-reports/-notes-reviewer` ∩ group `^plugin`) → Report tags them `1-inbox` → Decide replaces reviewer tags with exactly one of `2-keep` / `2-discard` / `2-review`, or user tags + `3-moved`. The plugin never deletes or moves notes.

---

## 2. Module Specifications

### `note-reviewer.js` (Plugin Entry Point)

Wires the four Amplenote hooks to feature handlers (reference-equal, verified by `test/note-reviewer.test.js`). No logic of its own.

### `lib/constants.js`

Single source for tag strings (`TAG_REPORTS`, …), `REVIEW_TAGS` (removal list, order-significant), filter strings, alert texts, setting keys, validation regexes (`MONTH_YEAR_PATTERN`, `NOTES_COUNT_PATTERN` = 5–25, `UUID_REGEX`), month names, and `<mark>` colors/cycle ids. The CSV source of `REVIEW_TAGS` is intentionally unexported.

### `lib/utils/` (pure — no `app` calls)

- **`noteUtils.js`**: `intersectByUuid`, in-place Fisher–Yates `shuffleArray`, stable untagged-first `sortByUntaggedFirst` (null-safe tags), `limitNotes`, `filterByMonthYear` (created-date override), `filterByTags`/`parseTagList` (include-any/exclude-any), month/count validators, `isAmplenoteNoteUrl`, `parseAllowedReportTags` (reports tag always first, configured tags deduped after), `isReportNote(note, allowedTags)`, `escapeMarkdownText` (`\ [ ] <`), `extractUuidFromUrl`.
- **`dateUtils.js`**: `formatDateTime`, `formatAuditDate` (en-US numeric), `buildTimestampedNoteName` (`Notes_Reviewer_<YYMMDD>_<HHMMSS>`).
- **`pivotTable.js`**: `buildPivotTable` (month→year→count matrix) and `generatePivotMarkdownTable`.
- **`index.js`**: barrel re-exporting all of the above.

### `lib/api/` (the only layer that calls `app.*`)

- **`dialogService.js`**: `promptUser`/`alertUser`, settings getters (`getJotNumberOfNotesSetting`, `getDecideReportTagsSetting` with an in-memory mirror that only updates after a _successful_ `setSetting` — Amplenote does not guarantee the write is visible in `app.settings` on the next invocation), `setDecideReportTagsSetting`, `getContextNoteUUID`, `replaceSelection`, and `alertError` (logs + alerts `Operation failed: …`, swallowing secondary alert failures).
- **`noteService.js`**: `fetchReviewableNotes` (tag+group filters fetched in parallel via `Promise.all`, intersected), `createNoteWithContent`, `findOrCreateNote` (falls back to a `{uuid}` handle if the post-create re-lookup misses), `findNoteByUuid`, `insertContentIntoNote`.
- **`tagService.js`**: `addInboxTagToNotes` (skips uuid-less notes) and `applyDecideTags` (decision: remove all `REVIEW_TAGS` then add decision tag; multi/single tags then add `3-moved`; returns added-tags `Set`). Mutations stay sequential by design — ordering is user-visible state.
- **`index.js`**: barrel re-exporting all of the above.

### `lib/ui/` (pure string builders — no `app` calls)

- **`prompts.js`**: title constants + prompt configs for Analyze (radio), Report (7 inputs), Decide (select/tags/string/text), and the report-tag picker (single `tags` input, pre-filled with the currently saved setting via its `value`). Builders return fresh objects per call.
- **`templates.js`**: `buildNotesMarkdownTable` (names escaped), `buildInputSummary` (values escaped), `buildAnalysisReportText`, `buildDailyJotReportText` ("Next Step" wording), `buildInsertReportText` ("Step 3" wording + summary) — the two Report templates are deliberately separate, preserving original copy — `buildAuditText` (comment/tags escaped; pre-built note link passed through unescaped to avoid double-escaping), and the two alert builders.

### `lib/features/` (thin orchestrators, error-boundary wrapped)

Each exported handler delegates to an internal function inside `try/catch → alertError`, preserving the original step order:

- **`analyze.js` — `handleAnalyze`**: prompt (created/updated) → working alert → fetch reviewable notes → pivot → timestamped report note (`0-reports` tag) with instructions for Step 2.
- **`insertReport.js` — `handleInsertReport`**: prompt → working alert → validate month-year (unless lucky) and count (5–25) → fetch → month-year filter (strict `getLucky === false` guard) → tag include/exclude filter → shuffle → untagged-first sort → limit → inbox-tag → `replaceSelection` with table.
- **`dailyJotReport.js` — `handleDailyJotReport`**: no prompt; count from the Jot setting sanitized to a positive int (fallback 5) → fetch → shuffle → untagged-first → limit → inbox-tag → insert table into the jot note (find-or-create).
- **`decide.js` — `checkDecide` / `handleDecide`**: `checkDecide` (the linkOption `check`) shows the Decide button only on Amplenote note links inside a report-tagged note, failing closed (hidden) on lookup errors; `handleDecide` re-runs the same **report-tag guard first** (context note lookup; abort with allowed-tags alert before prompting) → prompt → decision-vs-tags conflict check → Amplenote-URL allowlist → UUID extraction (abort if absent) → **target-existence pre-check** (abort before any mutation) → apply tags → audit line into the containing note.
- **`setReportTag.js` — `handleSetDecideReportTag`**: tags prompt → `setSetting("Decide: Report Note Tag", csv)` → confirmation alert listing the effective (union) allowed tags.
- **`index.js`**: barrel re-exporting all five handlers plus `checkDecide`.

---

## 3. Key Invariants

- **`app.*` isolation:** only `lib/api/` (and feature handlers passing `app` through) touches the Amplenote API; `utils/` and `ui/` are pure and unit-tested without mocks.
- **Fail-closed prompting:** every prompt result is checked; falsy aborts before any fetch/mutation (validation alerts in insert-Report intentionally come after the "Working on it…" alert, preserved order).
- **Decide safety order:** guard → prompt → conflict → URL → UUID → target exists → mutate → audit. No partial silent outcomes: every abort path alerts exactly once and mutates nothing.
- **Settings read once per handler** via `dialogService`; the Decide-tags mirror means picker-then-Decide works despite `setSetting` lag.
- **Escaping boundary:** workspace-derived names and prompt free-text are escaped only where they land in generated Markdown; plain-text alerts are never escaped.

## 4. Test Suite Architecture

16 Jest suites / 160 tests in `test/` (flat, mirroring sibling plugins), ESM via `--experimental-vm-modules`. Per-file `makeApp(overrides)` factories expose only the `app.*` surface the module calls; shuffle suites seed `Math.random` (LCG) and assert properties (counts, untagged-first) over exact orders. Suites are grouped Happy Path / Edge Cases / Error Handling / Regression, with regressions labeled by their originating phase — see `test/note-reviewer.test.md` for the map.

Run: `$env:NODE_OPTIONS="--experimental-vm-modules"; npx jest "anp-07-note-reviewer/test" --verbose` (from repo root). Note: Prettier run from the repo root silently skips `anp-*/` (root `.gitignore`); pass `--ignore-path <empty-file>` or run it from the plugin directory.

## 5. Security Summary

No network calls, secrets, or third-party runtime code; Markdown interpolation of note titles/comments is escaped; Decide's URL handling is allowlist + strict UUID extraction. Full audit (0 Critical, 2 resolved Warnings): [SECURITY.md](SECURITY.md).
