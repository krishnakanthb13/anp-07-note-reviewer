# 📖 Code Documentation: Note Reviewer (`anp-07-note-reviewer`)

## 1. Overview & Execution Lifecycle

A prompt-driven (no embed) Amplenote plugin implementing a three-step review workflow. The entry file only wires Amplenote hooks to feature handlers; each handler is a thin orchestrator surrounded by an error boundary that converts any `app.*` rejection into a stable user alert.

```
appOption["Analyze"] ──────────────> handleAnalyze ──> report note (0-reports tag)
appOption["Decide: Set Report Tag"] > handleSetDecideReportTag ──> app.setSetting (+ write-through)
dailyJotOption["Report"] ──────────> handleDailyJotReport ──> jot note table
insertText["Report"] ──────────────> handleInsertReport ──> selection replacement or returned text
linkOption["Decide"] ──────────────> handleDecide ──> tag mutations + audit line
validateSettings ──────────────────> validatePluginSettings ──> error strings
                                          │
        features ──> ui (prompts/templates) + utils (pure) + api (only app.* layer)
```

Tag lifecycle: reviewable notes (tag `^-reports/-notes-reviewer` ∩ group `^plugin`) → Report tags them `1-inbox` **after** the report is delivered → Decide replaces **all** review tags with exactly one of `2-keep` / `2-discard` / `2-review`, or with user tags + `3-moved`. The plugin never deletes or moves notes.

---

## 2. Module Specifications

### `note-reviewer.js` (Plugin Entry Point)

Wires the Amplenote hooks from the `lib/features/index.js` barrel (single import surface) and registers `validateSettings`. No logic of its own. `test/note-reviewer.test.js` verifies the handler reference identity.

### `lib/constants.js`

Single source for tag strings (`TAG_REPORTS`, …), `DECISION_TAGS` (the Decide allowlist), `REVIEW_TAGS` (removal list, order-significant), filter strings, alert texts, setting keys (`JOT_SETTING_OPTIONS` — the single combined daily-jot setting — plus the legacy `JOT_SETTING_NUMBER_OF_NOTES` / `JOT_SETTING_GET_LUCKY` / `JOT_SETTING_SORT_UNTAGGED` read-fallback keys, and `DECIDE_SETTING_REPORT_TAGS`), `DEFAULT_NUMBER_OF_NOTES` / `MAX_NUMBER_OF_NOTES`, validation regexes, month names, and `<mark>` colors/cycle ids. The CSV source of `REVIEW_TAGS` is intentionally unexported.

### `lib/utils/` (pure — no `app` calls)

- **`noteUtils.js`**:
  - `shuffleArray`, stable untagged-first `sortByUntaggedFirst`, hardened `limitNotes` (falsy/non-numeric/non-positive counts leave the list unchanged).
  - `tagMatches(noteTags, queryTag)` / `normalizeTagName(tag)` / hierarchy-aware `filterByTags` / `parseTagList` (accepts strings, arrays and scalars).
  - `selectNotes(notes, options)` — the shared selection pipeline (month-year → tag filters → optional shuffle → untagged-first sort → limit); returns a new array and never mutates the input.
  - `filterByMonthYear`, month/count validators (trim inputs), `isAmplenoteNoteUrl`, `parseAllowedReportTags`, `isReportNote`.
  - `escapeMarkdownText` — escapes `\ [ ] < |` **and flattens newlines**, so it is safe for link text, table cells and audit lines.
  - `extractUuidFromUrl` — requires the UUID to be the complete `/notes/<uuid>` path segment, lowercases it, and rejects task links/query-string UUIDs.
- **`promptResult.js`**: `toScalar` / `toArray` normalize the single-input vs multi-input prompt shapes (a single-input prompt resolves to a scalar; a multi-input prompt to an array).
- **`dateUtils.js`**: `formatDateTime` (`"Unknown"` for invalid input), `formatAuditDate` (en-US numeric), `buildTimestampedNoteName` (`Notes_Reviewer_<YYMMDD>_<HHMMSS>`, both parts from the same local clock; `Notes_Reviewer_unknown` for an invalid Date).
- **`pivotTable.js`**: `buildPivotTable` (month→year→count matrix, invalid dates skipped) and `generatePivotMarkdownTable` (numeric year ordering; a friendly "No notes found" line for an empty pivot).
- **`index.js`**: barrel re-exporting all of the above.

### `lib/api/` (the only layer that calls `app.*`)

- **`dialogService.js`**:
  - `promptUser`, `alertUser`.
  - `notifyUser` — fire-and-forget alert with a swallowed/logged rejection, used for "Working on it…" so it never becomes an unhandled rejection.
  - `alertError` — logs the raw error and shows a stable "Operation failed. Please try again." message.
  - Jot options: `parseJotOptionsSetting` parses the combined `count=…, random=…, sort=…` string into `{options, invalid}` (case-insensitive keys, partial entries allowed, oversized counts clamped but flagged invalid); `getJotOptionsSetting(app)` resolves `{numberOfNotes, getLucky, sortUntagged}` with per-field precedence combined entry → legacy per-option setting → defaults (5 / true / true). Plus `getDecideReportTagsSetting` and `parseBooleanSetting` (also the boolean-token parser for jot entries).
  - `setDecideReportTagsSetting` — throws when the client has no `setSetting`, and after a successful save writes the value through to `app.settings` for the current invocation (no module-level cache that could shadow later settings-UI edits).
  - `getContextNoteUUID`, `replaceSelection` (resolves `false` when the host has no selection context).
- **`noteService.js`**: `fetchReviewableNotes` (one `filterNotes({ tag, group })` request), `createNoteWithContent` (uses `app.insertNoteContent`), `findOrCreateNote` (fallback only when a UUID is unavailable), `findNoteByUuid`, `insertContentIntoNote` (inserts at the top — Amplenote's default).
- **`tagService.js`**:
  - `addInboxTagToNotes` — returns the UUIDs whose tag could not be added.
  - `applyDecideTags` — normalizes/de-duplicates both tag inputs, removes all `REVIEW_TAGS` for **every** decision or retag, then adds the decision tag or the selected tags + a single `3-moved`; returns `{ addedTags, failedTags }` and makes no calls for an empty selection.
- **`index.js`**: barrel re-exporting all of the above.

### `lib/ui/` (pure string builders — no `app` calls)

- **`prompts.js`**: title constants + prompt configs for Analyze (radio), Report (7 inputs), Decide (select/tags/string/text), and the report-tag picker (single `tags` input, pre-filled with the currently saved setting). The Decide select starts with an empty **"No Decision"** option so the retag-only path is reachable and the first option is never auto-applied.
- **`templates.js`**: `buildNotesMarkdownTable` (names/dates/tags escaped for table cells), `buildInputSummary` (Yes/No checkboxes, escaped values), `buildAnalysisReportText`, `buildDailyJotReportText` (run line reflects the `getLucky`/`sortUntagged` settings, defaulting to `true`/`true`), `buildInsertReportText` (formatted `fDate` strings; closed `{Notes Reviewer: Report}` expression), `buildAuditText` (comment/tags escaped and newline-flattened; pre-built note link passed through), `buildNotReportNoteAlert`, `buildReportTagsUpdatedAlert`, and `buildTagFailureAlert`.

### `lib/features/` (thin orchestrators, error-boundary wrapped)

- **`analyze.js` — `handleAnalyze`**: prompt (created/updated) → cancel abort → working alert → allowlisted `dateField` (`created`/`updated`) → one combined fetch → pivot → timestamped report note (`0-reports` tag) with formatted date and Step 2 guidance.
- **`insertReport.js` — `handleInsertReport`**: prompt → normalized/trimmed inputs → validation (before the working alert) → fetch → `selectNotes` → build table/summary → deliver by replacing the selection **or returning the text** when no selection exists / the replacement fails → tag the selected notes → warn about tag failures. Returns `""` when nothing should be inserted by the host (successful selection replacement, cancel, invalid input, or error), otherwise the Markdown for Amplenote's `insertText` contract.
- **`dailyJotReport.js` — `handleDailyJotReport`**: no prompt; one `getJotOptionsSetting(app)` call resolves count (fallback 5, clamp 25), lucky and sort from the combined Jot setting (legacy keys as fallback, defaults `true`) → fetch → `selectNotes` → build table (run line records the effective lucky/sort settings) → write to the supplied `noteHandle.uuid` (find-or-create only as a host fallback) → tag the selected notes afterwards.
- **`decide.js` — `checkDecide` / `handleDecide`**: `checkDecide` shows the Decide button only on Amplenote note links inside a report-tagged note, failing closed (hidden) on lookup errors. `handleDecide` order: report-tag guard → URL allowlist → anchored UUID extraction → target-existence pre-check → refuse report-note targets → prompt → decision allowlist/conflict/no-selection guards → apply tags → warn about failures → audit line at the top of the containing note (skipped when no tag could be applied).
- **`setReportTag.js` — `handleSetDecideReportTag`**: tags prompt pre-filled with the saved setting (scalar/array tolerant) → cancel abort → `setSetting` (throws if unsupported, surfaced by `alertError`) → confirmation alert listing the effective (union) allowed tags.
- **`validateSettings.js` — `validatePluginSettings`**: validates the combined jot entries (each must be `count=<1–25>`, `random=<bool>` or `sort=<bool>`; reuses `parseJotOptionsSetting`'s invalid-token list), the legacy jot count/boolean spellings (still validated for un-migrated installs), and Decide tag text; returns an array of error strings or `undefined`.
- **`index.js`**: barrel re-exporting all five handlers, `checkDecide` and `validatePluginSettings`.

---

## 3. Key Invariants

- **`app.*` isolation:** only `lib/api/` (and feature handlers passing `app` through) touches the Amplenote API; `utils/` and `ui/` are pure and unit-tested without mocks.
- **Prompt-shape normalization:** every multi-input handler normalizes through `toArray`/`toScalar`; tag inputs go through `parseTagList` (string, array or scalar).
- **Fail-closed prompting:** every prompt result is checked; falsy aborts before any fetch/mutation. Decide validates the link and target before prompting.
- **Decide safety order:** guard → URL → UUID → target exists → not a report note → prompt → decision/tag guards → mutate → audit. Every abort path alerts exactly once and mutates nothing.
- **State replacement:** a decision or retag removes all review tags first; the note ends in exactly one review state. A retag adds `3-moved` once.
- **Delivery before tagging:** the Report/daily-jot table is written (or returned for the host to insert) before notes are tagged `1-inbox`; tag failures are reported.
- **No false success:** `addNoteTag`/`removeNoteTag` booleans are collected and surfaced instead of assumed; the audit line lists only tags actually applied (and is skipped when none were), and report run lines record the effective selection settings rather than a hardcoded description.
- **Settings:** reads come from `app.settings`; successful writes are written through to `app.settings` immediately; no module-level mirror. A client without `setSetting` is an explicit error.
- **Escaping boundary:** workspace-derived names and prompt free-text are escaped only where they land in generated Markdown (links, table cells, audit lines); newlines are flattened. Plain-text alerts are never escaped.
- **Determinism:** dates are formatted through `formatAuditDate`/`formatDateTime`; filenames use one local clock; year columns sort numerically.

## 4. Test Suite Architecture

**18 Jest suites / 268 tests** in `test/` (flat, mirroring sibling plugins), ESM via `--experimental-vm-modules`. Per-file `makeApp(overrides)` factories expose only the `app.*` surface the module calls; shuffle suites seed `Math.random` (LCG) and assert properties (counts, untagged-first) over exact orders. Suites are grouped Happy Path / Edge Cases / Error Handling / Regression, with regressions labeled by their originating audit ID — see `test/note-reviewer.test.md` for the map.

Added in the audit-resolution pass: `promptResult.test.js`, `validateSettings.test.js`, and new regression cases across `noteUtils`, `templates`, `decide`, `insertReport`, `dailyJotReport`, `analyze`, `noteService`, `tagService`, `dialogService` and `barrels`.

Run: `$env:NODE_OPTIONS="--experimental-vm-modules"; npx jest "anp-07-note-reviewer/test" --verbose` (from repo root). Note: Prettier run from the repo root silently skips `anp-*/` (root `.gitignore`); pass `--ignore-path <empty-file>` or run it from the plugin directory.

## 5. Security Summary

No network calls, secrets, or third-party runtime code; Markdown interpolation of note titles/comments/tags is escaped (including pipes and newlines); Decide's URL handling is allowlist + anchored UUID extraction; settings write-through cannot shadow the settings UI. Full audit (0 Critical, 2 resolved Warnings) in [SECURITY.md](SECURITY.md); the deep-scan audit and resolution log are in [ds.md](ds.md).

## 6. Assumptions To Verify Against a Live Notebook

The following host behaviors are not fully documented; the code keeps the original behavior and documents the assumption at the call site. Re-verify if Amplenote changes its query parser:

1. `fetchReviewableNotes` sends one combined `filterNotes({ tag, group })` request and relies on the host (a) applying both criteria in a single call (AND semantics — previously guaranteed by intersecting two calls in code) and (b) accepting `group: "^plugin"` negation (the `^` prefix is documented for tag filters; group values are a closed set).
2. `^-reports/-notes-reviewer` excluding all descendant tags (the help docs also show an explicit `^parent/` form for subtags).
3. The Decide `select` starting on the empty "No Decision" option and resolving to option values, not labels.
4. A `tags` prompt input accepting a comma-separated string as its `value` for pre-filling.
5. The reviewable filter has no archived/shared-note exclusion: archived notes can be shortlisted, and shared notes may reject tags (now surfaced to the user as tag-failure alerts instead of reported as success).
