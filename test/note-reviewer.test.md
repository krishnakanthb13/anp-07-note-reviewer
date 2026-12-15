# Test Report — note-reviewer (anp-07-note-reviewer)

**Date**: 2026-12-15 · **Runner**: Jest via `npx jest "anp-07-note-reviewer/test" --verbose` with `NODE_OPTIONS=--experimental-vm-modules` (ESM)

| Metric              | Result                        |
|:--------------------|:------------------------------|
| Total test suites   | 18 ✅                         |
| Total tests         | 268                           |
| Passed              | 268 ✅                        |
| Failed              | 0 ❌                          |
| Skipped             | 0 ⚠️                          |
| Confidence Score    | 9/10                          |
| Regression Coverage | Yes                           |

Confidence is 9 rather than 10: every source file and exported function is covered across Happy Path / Edge Cases / Error Handling, but all tests are mock-based (no live Amplenote integration), and a few locale-dependent date assertions are pattern-based. The host behaviors listed in `CODE_DOCUMENTATION.md` §6 still need a live-notebook check.

## Suite Details

| Suite | Tests | Focus |
|---|---:|---|
| `constants.test.js` | 15 | Tag hierarchy/filters, `DECISION_TAGS`, settings keys, alerts, regex boundaries incl. 20/21 |
| `dateUtils.test.js` | 8 | Locale formatting, Unknown invalid dates, local-clock timestamped names, invalid-Date fallback |
| `noteUtils.test.js` | 51 | Seeded shuffle, sort comparator, hardened limit, hierarchy-aware tags, `tagMatches`/`normalizeTagName`, `selectNotes` pipeline, validators/trimming, Markdown escaping (pipes/newlines), anchored UUID extraction |
| `promptResult.test.js` | 5 | `toScalar`/`toArray` normalization |
| `pivotTable.test.js` | 8 | Month×year matrix, invalid-date skipping, numeric year ordering, friendly empty pivot |
| `dialogService.test.js` | 26 | Prompt/alert delegation, `notifyUser`, stable `alertError`, combined Jot options parser + legacy fallback precedence, `parseBooleanSetting`, settings write-through/no cache, missing-`setSetting` error, `replaceSelection` fallback |
| `noteService.test.js` | 10 | One combined filter request, `insertNoteContent` (not the alias), create+insert ordering, find-or-create paths |
| `tagService.test.js` | 16 | Inbox-tag failure reporting, decision/retag review-tag removal, normalized/de-duplicated tags, single `3-moved`, failure collection |
| `prompts.test.js` | 8 | Prompt shapes, No-Decision select option, comma-separated tag field |
| `templates.test.js` | 18 | Notes table (pipes/newlines/Unknown), Yes/No summary, array tag summary, formatted dates, closed placeholder, audit escaping, tag-failure alert |
| `analyze.test.js` | 7 | Created/updated pivots, radio-shape allowlist, formatted date, empty notebook, cancel/filter-failure |
| `dailyJotReport.test.js` | 15 | UUID path vs find-or-create fallback, count clamp/default, combined Jot setting + legacy fallback, lucky/sort settings, write-before-tag order, tag failures |
| `insertReport.test.js` | 25 | Lucky/month-year, tag filters, trimming, undefined checkboxes, validation-before-working, delivery fallbacks (missing/false/throwing replaceSelection), tag failures |
| `decide.test.js` | 29 | Report-note guard, URL/UUID/target validation before prompt, report-note target refusal, No-Decision path, conflict/empty-selection aborts, retag review-tag replacement, array tags, escaping, failures, picker→Decide settings |
| `setReportTag.test.js` | 8 | Prefill, save/clear, scalar dash tag, array tolerance, failed/missing persistence |
| `note-reviewer.test.js` | 7 | Entry-point wiring incl. `validateSettings`, valid/invalid settings, cancelled smoke |
| `barrels.test.js` | 5 | Barrel surface locks for `utils/`, `api/`, `features/` |
| `validateSettings.test.js` | 7 | Combined Jot entry validation, legacy jot count/boolean spellings, Decide tag text, multi-error reporting |

Mocks follow the repo factory pattern (`makeApp(overrides)` per suite containing only the `app.*` surface the module under test calls); shuffle-dependent suites seed `Math.random` with an LCG and assert properties (counts, untagged-first ordering) rather than brittle exact orders.

## Regression Verification

| Regression | Origin | Covered in |
|---|---|---|
| Untagged-first comparator returns 0 within groups, null-safe | refactor #4 | `noteUtils`, `dailyJotReport`, `insertReport` |
| Count pattern accepts 20/21/25 (true 5–25 range) | refactor #5 | `constants`, `noteUtils`, `insertReport` |
| Garbage jot setting falls back to default 5 (was NaN → empty report) | refactor #6 | `dailyJotReport` |
| Decide aborts on missing UUID (was: tag ops on `""`) | refactor #1 | `decide` |
| Decide verifies target exists before tag mutations (was: crash after) | refactor #2 | `decide` |
| Handler failures alert via `alertError`; failed `setSetting` does not fake a save | refactor #3 | `analyze`, `dailyJotReport`, `insertReport`, `decide`, `setReportTag`, `dialogService` |
| `findOrCreateNote` null re-lookup falls back to `{uuid}` | refactor #8 | `noteService`, `dailyJotReport` |
| Markdown escaping of note names/comments/tags/input summary | security W1/W2 | `noteUtils`, `templates`, `decide`, `insertReport` |
| Picker-set tag enables Decide despite stale `app.settings` | setting+picker feature | `decide` (integration), `setReportTag`, `dialogService` |
| Decide runs only from report-tagged notes (0-reports + configured) | tag-checkpoint feature | `decide` guard suite, `noteUtils.isReportNote` |
| No-Decision select option enables retag-only path | ds.md BUG-01 | `prompts`, `decide` |
| Daily-jot uses the supplied UUID | ds.md BUG-02 | `dailyJotReport` |
| Report delivery precedes inbox tagging; replacement failure falls back to returned text | ds.md BUG-03/BUG-22 | `insertReport`, `dailyJotReport` |
| One combined `filterNotes` request | ds.md BUG-04/IMP-02 | `noteService`, `analyze` |
| Settings write-through, no module cache, explicit missing-`setSetting` error | ds.md BUG-05 | `dialogService`, `setReportTag`, `decide` |
| Local-clock report filenames | ds.md BUG-06 | `dateUtils` |
| Table pipes/newlines escaped; formatted report dates | ds.md BUG-07/BUG-08 | `templates`, `insertReport`, `analyze`, `dailyJotReport` |
| Checkbox `undefined` handled; prompt/tag shapes normalized | ds.md BUG-09/BUG-10 | `insertReport`, `decide`, `tagService`, `promptResult` |
| Empty Decide selection aborts; report-note targets refused | ds.md BUG-12/EDGE-13 | `decide` |
| Hierarchy-aware tag filters; anchored/lowercased UUIDs | ds.md BUG-13/BUG-14 | `noteUtils`, `decide` |
| Invalid dates skipped, empty pivot message, numeric year order | ds.md BUG-15/BUG-16/EDGE-10 | `pivotTable`, `analyze` |
| Tag API booleans surfaced as failures | ds.md BUG-17 | `tagService`, `insertReport`, `dailyJotReport`, `decide` |
| Trimmed inputs; hardened `limitNotes`; Jot count clamp | ds.md EDGE-01/02/03 | `noteUtils`, `insertReport`, `dailyJotReport` |
| Stable user-facing error message | ds.md IMP-15 | `dialogService`, `insertReport`, `setReportTag`, `analyze`, `dailyJotReport` |

## Artifacts

- Raw Jest output: `note-reviewer.test.log`
- Plaintext summary: `note-reviewer.test.txt`
- This report: `note-reviewer.test.md`

> Reminder: commit the `test/` directory — it is the source of truth for verification before bundling. Next step: `node esbuild.js 07`.
