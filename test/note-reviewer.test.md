# Test Report — note-reviewer (anp-07-note-reviewer)

**Date**: 2026-12-14 · **Runner**: Jest via `npx jest "anp-07-note-reviewer/test" --verbose` with `NODE_OPTIONS=--experimental-vm-modules` (ESM)

| Metric              | Result                        |
|:--------------------|:------------------------------|
| Total test suites   | 16 ✅                         |
| Total tests         | 160                           |
| Passed              | 160 ✅                        |
| Failed              | 0 ❌                          |
| Skipped             | 0 ⚠️                         |
| Confidence Score    | 9/10                          |
| Regression Coverage | Yes                           |

Confidence is 9 rather than 10: every source file and exported function is covered across Happy Path / Edge Cases / Error Handling, but all tests are mock-based (no live Amplenote integration), and a few locale-dependent date assertions are pattern-based.

## Suite Details

| Suite | Tests | Focus |
|---|---:|---|
| `constants.test.js` | 14 | Tag hierarchy/filters verbatim, alert strings, regex boundaries incl. 20/21 |
| `dateUtils.test.js` | 6 | Locale formatting, invalid dates, timestamped-name shape |
| `noteUtils.test.js` | 30 | Intersect, seeded shuffle, sort comparator, limit/filter/validators, report-tag parsing, Markdown escaping, UUID extraction |
| `pivotTable.test.js` | 6 | Month×year matrix, exact Markdown rendering, empty/invalid pivots |
| `dialogService.test.js` | 15 | Prompt/alert delegation, `alertError` formatting + swallowed secondary failure, settings getters, cache-on-success mirror |
| `noteService.test.js` | 9 | Parallel filter intersection, create+insert ordering, find-or-create paths |
| `tagService.test.js` | 9 | Inbox tagging order/skips, Decide remove→add ordering, moved-tag flows |
| `prompts.test.js` | 7 | Prompt shapes/titles verbatim, fresh-object builders |
| `templates.test.js` | 12 | Notes table, input summary, analysis/daily/insert report wording, audit line, alert builders |
| `analyze.test.js` | 4 | Updated/created pivots in created note, cancel abort, filter-failure alert |
| `dailyJotReport.test.js` | 8 | Existing/create jot paths, custom/garbage/blank/missing count settings |
| `insertReport.test.js` | 13 | Lucky & month-year selection, override-created, validation boundaries (`test.each`) |
| `decide.test.js` | 15 | Report-note guard, keep/multi/single flows, conflict/non-Amplenote/no-UUID/missing-target aborts, escaping, picker→Decide integration |
| `setReportTag.test.js` | 4 | Picker cancel/save/clear, failed-save cache safety |
| `note-reviewer.test.js` | 3 | Entry-point wiring (handler reference identity) + cancelled smoke |
| `barrels.test.js` | 5 | Barrel surface locks for `utils/`, `api/`, `features/` |

Mocks follow the repo factory pattern (`makeApp(overrides)` per suite containing only the `app.*` surface the module under test calls); shuffle-dependent suites seed `Math.random` with an LCG and assert properties (counts, untagged-first ordering) rather than brittle exact orders.

## Regression Verification

| Regression | Origin | Covered in |
|---|---|---|
| Untagged-first comparator returns 0 within groups, null-safe | refactor #4 | `noteUtils`, `dailyJotReport`, `insertReport` |
| Count pattern accepts 20/21/25 (true 5–25 range) | refactor #5 | `constants`, `noteUtils`, `insertReport` |
| Garbage jot setting falls back to default 5 (was NaN → empty report) | refactor #6 | `dailyJotReport` |
| Decide aborts on missing UUID (was: tag ops on `""`) | refactor #1 | `decide` |
| Decide verifies target exists before tag mutations (was: crash after) | refactor #2 | `decide` |
| Handler failures alert via `alertError`; failed `setSetting` doesn't poison cache | refactor #3 | `analyze`, `dailyJotReport`, `insertReport`, `decide`, `setReportTag`, `dialogService` |
| `findOrCreateNote` null re-lookup falls back to `{uuid}` | refactor #8 | `noteService`, `dailyJotReport` |
| Markdown escaping of note names/comments/tags/input summary | security W1/W2 | `noteUtils`, `templates`, `decide`, `insertReport` |
| Picker-set tag enables Decide despite stale `app.settings` (mirror) | setting+picker feature | `decide` (integration, last in file), `setReportTag` |
| Decide runs only from report-tagged notes (0-reports + configured) | tag-checkpoint feature | `decide` guard suite, `noteUtils.isReportNote` |

## Artifacts

- Raw Jest output: `note-reviewer.test.log`
- Plaintext summary: `note-reviewer.test.txt`
- This report: `note-reviewer.test.md`

> Reminder: commit the `test/` directory — it is the source of truth for verification before bundling. Next step: `anp-bundle`.
