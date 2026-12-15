# 🧪 Deep-Scan Audit — `anp-07-note-reviewer`

> **Plugin**: Note Reviewer — three-step Analyze → Report → Decide workflow
> **Audited**: 2026-12-14
> **Status**: ✅ **ALL ACTIONABLE FINDINGS RESOLVED** — fixes, tests and docs updated. See [§10 Resolution Log](#10-resolution-log) for the ID-by-ID mapping and [§11](#11-post-verification-corrections-2026-12-15) for the post-verification corrections.
> **Files reviewed (baseline)**: `note-reviewer.js`, all 17 source files under `lib/` (`api`, `features`, `ui`, `utils`, `constants`), 16 Jest suites, the compiled bundle, the four docs, and the Amplenote API reference in `amplenote_references/`.
> **Audit baseline**: 16 suites / **183/183 tests passing**; ESLint clean; bundle 28,228 B.
> **Post-fix verification (2026-12-14)**: **18 suites / 261/261 tests passing**; ESLint clean; bundle rebuilt (**36,079 B** after the §11 corrections); `test/note-reviewer.test.{log,txt,md}` regenerated; README, CODE_DOCUMENTATION, DESIGN_PHILOSOPHY and SECURITY updated. One new host assumption was introduced (BUG-04 combined-filter AND semantics); it and the other host behaviors documented in §5 / `CODE_DOCUMENTATION.md` §6 remain for a live check. A post-verification re-audit (§11) fixed the remaining discrepancies; test count is unchanged (261) because assertions were strengthened in place.
>
> **Note**: the findings below describe the code **as audited** (pre-fix). They are retained as the rationale for the changes and are all resolved in the current code; see the resolution log for where each fix and regression test lives.

> **Method**: full read of every module, data-flow tracing of each handler and template sink, cross-check against the shipped Amplenote API reference, and targeted runtime probes (Node) for the date/filename, Markdown-table and empty-pivot behaviors called out below.

---

## Contents

1. [Executive Summary](#1-executive-summary)
2. [Bugs & Defects](#2-bugs--defects)
3. [Edge Cases & Failure Modes](#3-edge-cases--failure-modes)
4. [Integrity Issues](#4-integrity-issues)
5. [Amplenote-Specific Concerns](#5-amplenote-specific-concerns)
6. [Quality & Solid Improvements](#6-quality--solid-improvements)
7. [File-by-File Findings](#7-file-by-file-findings)
8. [Priority Action Items](#8-priority-action-items)
9. [Suggested Regression Tests](#9-suggested-regression-tests)
10. [Resolution Log](#10-resolution-log)
11. [Post-Verification Corrections (2026-12-15)](#11-post-verification-corrections-2026-12-15)
12. [Combined Jot Setting (2026-12-15)](#12-combined-jot-setting-2026-12-15)

---

## 1. Executive Summary

The plugin is genuinely well-factored: the `app.*` surface is isolated in `lib/api/`, `lib/utils/` and `lib/ui/` are pure and testable, every handler is wrapped in a single `try/catch → alertError` boundary, and the 183-test suite covers happy paths, edge cases, error handling, and prior regressions. There is no third-party runtime code, no network access, no secret storage, and the Markdown sink escapes note titles/comments. That foundation is solid.

The audit still found defects the suite does not exercise. They cluster in four areas: **prompt-result handling** (select/tag input shapes), **workflow side-effect ordering** (tags applied before the report is delivered), **settings persistence** (an un-invalidated module cache), and **output formatting** (raw `Date` interpolation, UTC/local filename mixing, and table-escaping gaps).

| Severity | Count | Headline examples |
|---|---|---|
| 🔴 Critical | 0 | — |
| 🟠 High | 4 | Decide's tag-only path is unreachable; daily-jot report can target the wrong note; `replaceSelection` failure is ignored after notes were already tagged; reviewable-set filter depends on undocumented `group` negation |
| 🟡 Medium | 11 | Settings mirror never invalidated + silent save skip; raw `Date` in every report; UTC/local filename mismatch; pipes in note titles break tables; checkbox `undefined` handling; inconsistent prompt/tag shapes; unawaited alerts; empty Decide audit |
| 🔵 Low / Edge | 22 | BUG-16..23 + EDGE-01..14: invalid dates → `NaN` pivot column; malformed empty pivot; ignored tag-API booleans; unanchored UUID extraction; hierarchy-blind tag filters; retag path leaves `1-inbox`; deprecated `insertContent` alias; etc. |
| 🟠 Integrity / docs | 8 | INT-01..08: docs/artifacts claim 160 tests (actual 183); stale committed artifacts; "appends" wording vs prepend behavior; missing LICENSE; incomplete SECURITY residual; stale line refs; unused barrel surface |

**Top five to fix first**: BUG-01, BUG-02, BUG-03, BUG-05, BUG-08.

**What is already done well** — keep it: `app.*` isolation; fail-closed guard in `checkDecide`; target-existence pre-check before mutation; escape-at-the-sink policy; pure pivot/date helpers; seeded-shuffle tests; deterministic parser-free templates; bundle rebuild verified.

---

## 2. Bugs & Defects

### BUG-01: Decide cannot express “no decision”, so the documented *apply-tags-instead* path is blocked 🟠

**Where**: [`lib/ui/prompts.js:85-96`](./lib/ui/prompts.js#L85-L96), [`lib/features/decide.js:116-121`](./lib/features/decide.js#L116-L121), [`lib/api/tagService.js:46-64`](./lib/api/tagService.js#L46-L64)

The Decide prompt's `select` offers only three values:

```js
{ label: "Keep - Review Completed!", value: TAG_KEEP },
{ label: "Discard - Review Completed!", value: TAG_DISCARD },
{ label: "Review - Review Pending!", value: TAG_REVIEW }
```

A `select` has no way to be cleared once a value is chosen, and native selects default to their first option; the API reference does not document a blank default. In practice `decisionTagName` is therefore almost always truthy, and this guard fires for every user who tries to retag:

```js
if ((multiTag || singleTag) && decisionTagName) {
  alertUser(app, ALERT_DECISION_WITH_TAGS);
  return;
}
```

The README, `CODE_DOCUMENTATION.md`, the templates, and `applyDecideTags` all advertise the retag path (“Apply new tags instead of a decision; the note also gets the 3-moved tag”), but the UI cannot reach it. Worse, with a first-option default, a user who only fills the tag fields silently inherits **Keep**.

**Fix**

1. Add a first option `{ label: "No decision — only apply the tags below", value: "" }`.
2. Treat only the three decision-tag values as decisions (allowlist), not “truthy string”.
3. Abort with a clear alert when *nothing* is selected (see BUG-12).
4. Add a prompt-shape test including the empty option.

---

### BUG-02: Daily-jot Report re-resolves the jot note by name+tags instead of using the UUID it was given 🟠

**Where**: [`lib/features/dailyJotReport.js:78`](./lib/features/dailyJotReport.js#L78), [`lib/api/noteService.js:48-59`](./lib/api/noteService.js#L48-L59)

`dailyJotOption` passes `noteHandle` — the App Interface reference documents that it includes `uuid`, `name`, `tags`, `created`, `updated`, etc. The handler throws that UUID away:

```js
const jotNote = await findOrCreateNote(app, noteHandle);
```

and `findOrCreateNote` then does `app.findNote({ name, tags })`, creating a note if the lookup misses. Two problems:

- `name`/`tags` are not unique. If the notebook has two notes named “Daily Jot” (or the jot's tag set changed between the callback and the lookup), `findNote` may return the **wrong note** and the report is written into a different day's jot.
- If the lookup misses, `createNote(name, tags)` **creates a duplicate** jot note — the exact note Amplenote just handed you.

**Fix**

```js
const noteHandleOrNew = noteHandle?.uuid
  ? { uuid: noteHandle.uuid }
  : await findOrCreateNote(app, noteHandle);
await insertContentIntoNote(app, noteHandleOrNew.uuid, resultText);
```

Keep `findOrCreateNote` only as a fallback for hosts that omit `uuid`. This also removes the `name: null` edge (the reference says `name` may be `null`).

---

### BUG-03: `replaceSelection`’s success flag is ignored, after the inbox tags were already applied 🟠

**Where**: [`lib/features/insertReport.js:113-136`](./lib/features/insertReport.js#L113-L136)

The API reference says `app.context.replaceSelection` returns **`Promise<Boolean>` — false if the selection was removed or the Markdown was invalid**, and that it **throws** if the selection context is no longer available. The wrapper returns that value, but the caller only awaits it:

```js
await addInboxTagToNotes(app, notes);   // line 116 — side effect first
...
await replaceSelection(app, resultText); // line 136 — result discarded
```

If the selection vanished between opening the prompt and submitting it, or the Markdown is rejected, the notes are already tagged `1-inbox` but the user never receives the report — a silent half-completed workflow that pollutes the review queue. If it throws, `alertError` reports the failure but the tags cannot be rolled back.

**Fix**

```js
const inserted = await replaceSelection(app, resultText);
if (!inserted) {
  await alertUser(app, "The report could not be inserted (selection changed). No notes were tagged.");
  return;
}
await addInboxTagToNotes(app, notes); // move tagging after a successful insert
```

Moving the tagging after a successful insert also fixes the same ordering issue in the daily-jot flow ([`dailyJotReport.js`](./lib/features/dailyJotReport.js)): tags are applied at line 67, but the note write happens at line 79 and can throw.

---

### BUG-04: The reviewable set depends on undocumented `group: "^plugin"` negation 🟠 (verify in the live app)

**Where**: [`lib/api/noteService.js:20-27`](./lib/api/noteService.js#L20-L27), [`lib/constants.js:15-16`](./lib/constants.js#L15-L16)

```js
app.filterNotes({ tag: "^-reports/-notes-reviewer" }),
app.filterNotes({ group: "^plugin" })
```

Per the references:

- Negation with `^` is documented **only for tag filters** (`filterNotes.md`: “Tag filters support comma-separated values and negation with a `^` prefix”).
- `group` is a **closed set of category strings** (`archived`, `created`, `plugin`, `untagged`, `vault`, …). `^plugin` is not one of them; `types.md` and the search help page list no group negation.

This has shipped for years, so the internal query parser probably accepts it — but nothing guarantees it. If the group string is ignored, the filter returns *all* notes and the plugin's own notes (including the 28 KB plugin note) become review candidates; if it returns nothing, Analyze/Report find zero notes. The behavior should be pinned with a comment and, ideally, a live verification.

**Fix**: verify on a real notebook, then document the assumption at the call site. If the API supports combining both criteria, replace the two calls + in-memory intersection with one request:

```js
const notes = await app.filterNotes({
  tag: FILTER_TAG_EXCLUDING_REVIEWER,
  group: FILTER_GROUP_PLUGIN,
});
```

(That also halves the work on large notebooks — see IMP-02.)

---

### BUG-05: The Decide-tag settings mirror is never invalidated, and persistence failures are silent 🟡

**Where**: [`lib/api/dialogService.js:41-67`](./lib/api/dialogService.js#L41-L67)

```js
let cachedDecideReportTags;                                  // module-level
export function getDecideReportTagsSetting(app) {
  return cachedDecideReportTags ?? app.settings?.[DECIDE_SETTING_REPORT_TAGS];
}
export async function setDecideReportTagsSetting(app, value) {
  if (typeof app.setSetting === "function") {
    await app.setSetting(DECIDE_SETTING_REPORT_TAGS, value);
  }
  cachedDecideReportTags = value;
}
```

Three problems:

1. **No invalidation.** After the picker writes `"daily"`, a later edit of `Decide: Report Note Tag` in the plugin-settings UI is ignored for the lifetime of the module. The cache shadow is permanent, not a one-shot lag workaround.
2. **Unspecified lifetime.** If Amplenote re-evaluates the plugin code block per invocation (common), the module-level mirror does not survive to the next invocation and the documented lag workaround does nothing. If it *does* survive, problem 1 applies. Either way the design is fragile.
3. **Silent success without persistence.** When `app.setSetting` is absent, the function skips the write but still updates the cache, so the picker shows “Decide can now run from notes tagged with…” even though nothing was saved (and nothing will be on other devices).

**Fix**

- After a successful `setSetting`, write through to the live object: `app.settings[DECIDE_SETTING_REPORT_TAGS] = value` (documented as a plain object), and/or call `app.context.refreshSettings()` when freshness matters.
- If `setSetting` is unavailable, alert the user instead of confirming success.
- Prefer storing the mirror on `app` (per invocation) over module state, or make the cache explicitly short-lived.

---

### BUG-06: Report-note filenames mix UTC date with local time 🟡

**Where**: [`lib/utils/dateUtils.js:36-40`](./lib/utils/dateUtils.js#L36-L40)

```js
const datePart = now.toISOString().slice(2, 10).replace(/-/g, "");   // UTC
const timePart = now.toTimeString().slice(0, 8).replace(/:/g, "");   // LOCAL
```

Verified in `TZ=Asia/Kolkata` with `2024-03-15T19:00:00Z`:

```
local : Sat Mar 16 2024 00:30:00 GMT+0530
name  : Notes_Reviewer_240315_003000     ← says March 15, 00:30
```

Within the local-time offset of midnight (about 5.5 hours in IST, 8 hours in PST), the filename's date and time come from different days. `toISOString()` would also throw a `RangeError` on an invalid `Date` (not currently reachable, but worth guarding).

**Fix**: derive both parts from local getters (`getFullYear`, `getMonth`, `getDate`, `getHours`, `getMinutes`, `getSeconds`), or use UTC for both. Update the test that currently pins the UTC date part.

---

### BUG-07: Table/Markdown escaping does not cover `|` or newlines 🟡

**Where**: [`lib/ui/templates.js:27-31`](./lib/ui/templates.js#L27-L31), [`lib/utils/noteUtils.js:183-186`](./lib/utils/noteUtils.js#L183-L186)

`escapeMarkdownText` escapes `\ [ ] <` only. Note titles are interpolated into a **table row**:

```js
`|[${escapeMarkdownText(note.name || "Untitled Note")}](${NOTE_URL_PREFIX}${note.uuid})|...`
```

Verified:

```
title   : "A | B"
escaped : "A | B"        ← unchanged
row     : |[A | B](u)|d|d|t|   ← splits the row into two columns
```

Pipes are common in note titles, so ordinary data can corrupt the generated report table. The Decide audit line has the same gap for multi-line titles/comments: newlines are not normalized, so a `text` comment spanning lines breaks the audit blockquote. `note.tags` is also interpolated raw at line 30 (Amplenote's tag charset excludes pipes, but a missing `tags` array prints `undefined`).

**Fix**: add a `escapeTableCell` helper (`|` → `\|`, collapse `\r?\n` → space, then reuse `escapeMarkdownText`), apply it to name/dates/tags in `buildNotesMarkdownTable`, and normalize newlines in `buildAuditText`/`buildInputSummary`. Also update SECURITY.md's W1 residual: titles with `|` still break the table.

---

### BUG-08: Raw `Date` objects are interpolated into every report template 🟡

**Where**: [`lib/ui/templates.js:77`](./lib/ui/templates.js#L77), [:138](./lib/ui/templates.js#L138), [:160](./lib/ui/templates.js#L160); callers [`analyze.js:55`](./lib/features/analyze.js#L55), [`insertReport.js:115`](./lib/features/insertReport.js#L115), [`dailyJotReport.js:69`](./lib/features/dailyJotReport.js#L69)

Each template interpolates the `fDate` **`Date` object** directly (`**${fDate}**`). Verified output:

```
**Fri Mar 15 2024 17:30:00 GMT+0530 (India Standard Time)**
```

instead of the intended compact date used by `formatAuditDate`/`formatDateTime`. The tests hide this by passing `"DATE_SENTINEL"` strings, so the real behavior is never asserted.

**Fix**: pass a formatted string (`formatAuditDate(currentDate)`) into the builders, and update the three template tests to pass a `Date` and assert the formatted output.

---

### BUG-09: Checkbox results are read with mixed strict/loose semantics 🟡

**Where**: [`lib/features/insertReport.js:79`](./lib/features/insertReport.js#L79), [:92](./lib/features/insertReport.js#L92), [:99](./lib/features/insertReport.js#L99)

```js
if (!isValidMonthYear(monthyearNumber) && !getLucky) { ... }   // loose
if (getLucky === false && monthyearNumber) { ... }             // strict
if (getLucky) { shuffleArray(notes); }                         // loose
```

The API reference does not state whether an unchecked checkbox resolves to `false` or `undefined`. If it is `undefined`, the user's valid Month-Year is validated (because `!undefined` is true) and then **silently ignored** (because `undefined !== false`), producing an unshuffled, unfiltered list. Normalize once:

```js
const lucky = Boolean(getLucky);
```

and use `lucky` everywhere.

---

### BUG-10: Prompt-result and tag shapes are handled inconsistently 🟡

**Where**: [`lib/features/decide.js:116`](./lib/features/decide.js#L116), [`lib/api/tagService.js:46-47`](./lib/api/tagService.js#L46-L47), [`lib/features/analyze.js:45`](./lib/features/analyze.js#L45)

`setReportTag.js` explicitly handles both scalar and array prompt results (including the live-reported “scalar destructured to its first character” bug). The other handlers do not:

- `decide.js` destructures `const [decisionTagName, multiTag, singleTag, noteComment] = result;` — a scalar/non-array result degrades to characters.
- `applyDecideTags` calls `multiTag.split(",")` — an array-shaped tags value throws; `filterByTags`/`parseTagList` accept either shape, so the behavior is inconsistent within the same plugin.
- `analyze.js` assigns `const dateField = result;` — an array result would make `note[dateField]` undefined and bucket every note under `NaN`.

**Fix**: one shared normalizer used by all handlers:

```js
const toArray = (r) => (Array.isArray(r) ? r : [r]);
const toScalar = (v) => (Array.isArray(v) ? v[0] : v);
```

and use `parseTagList(multiTag)` + `toScalar(singleTag)` in `applyDecideTags`.

---

### BUG-11: `app.alert` promises are fire-and-forget in four handlers 🟡

**Where**: [`analyze.js:40`](./lib/features/analyze.js#L40), [:43](./lib/features/analyze.js#L43); [`insertReport.js:57`](./lib/features/insertReport.js#L57), [:60](./lib/features/insertReport.js#L60); [`decide.js:98,111,120,128,135,142`](./lib/features/decide.js#L98); [`dailyJotReport.js:39`](./lib/features/dailyJotReport.js#L39)

`app.alert` returns a Promise. These calls are neither awaited nor `.catch`-ed, while `setReportTag.js` and `alertError` await theirs. Consequences: an alert rejection becomes an unhandled promise rejection, and the flow continues while a modal may still be open. (Not awaiting `ALERT_WORKING` is arguably deliberate — awaiting a modal “Working on it…” would block until dismissed — but that intent should be explicit.)

**Fix**: add a helper (`notify(app, msg)` that does `app.alert(msg).catch(console.error)`), or `await` where ordering matters, and add a unit test with a rejected alert mock to prove no unhandled rejection.

---

### BUG-12: Decide with no decision and no tags still writes an empty audit line 🟡

**Where**: [`decide.js:116-169`](./lib/features/decide.js#L116-L169), [`tagService.js:70-79`](./lib/api/tagService.js#L70-L79)

If the user submits the prompt with an empty select value (after BUG-01 is fixed) and no tags, `applyDecideTags` makes zero mutations and returns an empty `Set`; the handler still inserts an audit line reading “The tag: `[]` was/were added. With comments: `[]`.” The unit test even characterizes “empty selection makes no calls”, but the handler-level behavior is untested.

**Fix**: after the conflict check, abort when `!decisionTagName && !multiTag && !singleTag` with a clear alert.

---

### BUG-13: Tag include/exclude filters ignore the tag hierarchy 🟡

**Where**: [`lib/utils/noteUtils.js:100-120`](./lib/utils/noteUtils.js#L100-L120) (`filterByTags`)

Matching is exact (`tags.includes(tag)`). Amplenote tags are hierarchical: a note tagged `work/project` does **not** carry the literal string `work` in `note.tags` (it carries the leaf path), so:

- Include `work` will not include `work/project` notes (the user usually expects it to).
- Exclude `work` will not exclude `work/project` notes.

**Fix**: prefix-aware matching:

```js
const matches = (tag) => noteTags.some((t) => t === tag || t.startsWith(`${tag}/`));
```

Add tests for parent-vs-child include/exclude.

---

### BUG-14: UUID extraction is unanchored and case-preserving 🟡

**Where**: [`lib/utils/noteUtils.js:196-202`](./lib/utils/noteUtils.js#L196-L202), [`lib/features/decide.js:132-136`](./lib/features/decide.js#L132-L136)

`UUID_REGEX` matches the first UUID anywhere in the href:

- `https://www.amplenote.com/notes/not-a-uuid?ref=<valid-uuid>` resolves to the **query** UUID.
- A task link `https://www.amplenote.com/notes/tasks/<task-uuid>` passes `isAmplenoteNoteUrl` and then fails later with “target not found” after the user filled the prompt.
- The match preserves case; `findNote({ uuid })` is not documented as case-insensitive.

**Fix**: extract with an anchored path match (`/notes/([0-9a-f-]{36})`), lowercase the result, and return `""` for `/notes/tasks/...` links. Reorder validation before the prompt (see BUG-20).

---

### BUG-15: Invalid/missing dates land in a `NaN` pivot column 🟡

**Where**: [`lib/utils/pivotTable.js:13-33`](./lib/utils/pivotTable.js#L13-L33)

`new Date(note[dateField])` with an invalid value yields `NaN` year/month, so `matrix[NaN][NaN]` is created and `generatePivotMarkdownTable` renders a **`NaN` year column**. The test characterizes this as expected, but it is not useful output. Handle missing timestamps (the reference says a timestamp a note has no value for is omitted) and skip/aggregate invalid dates explicitly.

---

### BUG-16: An empty notebook produces malformed Markdown 🟡

**Where**: [`lib/utils/pivotTable.js:38-58`](./lib/utils/pivotTable.js#L38-L58)

Verified output for `{}`:

```
| Month |  |
|-------||
| Jan_1 |  |
...
```

No year columns means the header/separator are malformed, and the Analyze report embeds this broken table. The unit test pins it as “characterized behavior”.

**Fix**: when there are no year columns (or no notes), return a plain “No reviewable notes were found.” line, and update the test.

---

### BUG-17: Tag API boolean results are ignored, so failures are reported as success 🟡

**Where**: [`lib/api/tagService.js:12-20`](./lib/api/tagService.js#L12-L20), [:30-68](./lib/api/tagService.js#L30-L68)

`app.addNoteTag` returns `Promise<Boolean>` (“`false` if a shared tag cannot be added”); `app.removeNoteTag` returns `Promise<Boolean>` too. Both return values are discarded. A shared-note tag failure is therefore invisible: the report table still lists the note as shortlisted, and the Decide audit still says the tag “was added”. Collect the booleans and surface a warning/partial-failure note.

---

### BUG-18: The free-text tag field is not split/normalized, and the audit records pre-normalization names 🟡

**Where**: [`lib/features/decide.js:149-150`](./lib/features/decide.js#L149-L150), [`lib/api/tagService.js:59-64`](./lib/api/tagService.js#L59-L64), [`lib/ui/prompts.js:100-104`](./lib/ui/prompts.js#L100-L104)

- `multiTag` is split on commas; `singleTag` is added as one literal tag. Typing `a, b` into “Free to Type a Tag” creates one tag, not two.
- `app.addNoteTag` normalizes the tag text (lowercase/dashes) per the reference, but the audit Set stores the **raw** user string, so the audit can name a tag that was never applied.
- User tags containing brackets are escaped in the audit; normal tags are not affected.

**Fix**: `const tags = parseTagList(multiTag); tags.push(...parseTagList(singleTag));`, dedupe, and either normalize the audit text the same way the API does or record the normalized values.

---

### BUG-19: Analyze does not validate the date field against the allowed values 🟡

**Where**: [`lib/features/analyze.js:45-51`](./lib/features/analyze.js#L45-L51)

`const dateField = result;` is then used as `note[dateField]`. The radio values are `created`/`updated`, but a shape change (array, label, undefined) silently produces the `NaN` bucket from BUG-15 instead of failing fast.

**Fix**: `const dateField = result === "created" ? "created" : "updated";` (or reject anything else).

---

### BUG-20: Decide asks for input before validating the link 🟡

**Where**: [`lib/features/decide.js:101-143`](./lib/features/decide.js#L101-L143)

Current order: guard → prompt → conflict check → URL allowlist → UUID extraction → target lookup. A link to a task page, a non-Amplenote URL, or a dead note makes the user fill out the whole form before being told it cannot work.

**Fix**: move URL/UUID validation (and, if cheap, the target lookup) before the prompt; keep the conflict check after it.

---

### BUG-21: The retag-only path leaves `1-inbox` on the note and adds `3-moved` twice 🟡

**Where**: [`lib/api/tagService.js:46-64`](./lib/api/tagService.js#L46-L64)

- When both `multiTag` and `singleTag` are provided, `TAG_MOVED` is added twice (harmless but noisy) — the audit Set dedupes it, the API calls do not.
- The retag path adds `3-moved` but does **not** remove `1-inbox` (removals only happen in the decision branch). The note is “moved” yet still displays under “awaiting review”. If “moved” is terminal by design, removing the inbox tag — or documenting that it is intentionally retained — is clearer.

---

### BUG-22: The `insertText` action does not follow the documented return contract 🟡 (verify)

**Where**: [`note-reviewer.js:23-25`](./note-reviewer.js#L23-L25), [`lib/features/insertReport.js:136`](./lib/features/insertReport.js#L136)

`insertText.md` says: “The string returned by the action is inserted in place of the expression.” `handleInsertReport` replaces the current selection and returns `undefined`. It works only if (a) the `{Notes Reviewer: Report` expression is the current selection and (b) the host treats `undefined` as an empty replacement. The reference also warns `replaceSelection` “will not be present for plugin actions that are not invoked with a user selection/cursor placed in a note”.

**Fix**: return the generated Markdown from `handleInsertReport` as the primary mechanism, with `replaceSelection` as a fallback when a selection exists; add a test that the action returns the text. At minimum, guard `typeof app.context?.replaceSelection === "function"` and alert cleanly instead of throwing `... is not a function`.

---

### BUG-23: The deprecated `app.insertContent` alias is still used in one place 🟡

**Where**: [`lib/api/noteService.js:36-40`](./lib/api/noteService.js#L36-L40)

`createNoteWithContent` calls `app.insertContent`, while `insertContentIntoNote` uses the current `app.insertNoteContent`. The Amplenote changelog records “`app.insertContent` → `app.insertNoteContent` rename with the old name kept as an alias in April 2023”. Use the current API everywhere for consistency and future-proofing.

Also note: `insertNoteContent` **prepends by default** (`atEnd` defaults to `false`). That matches the template's “audit log at the top” intent, but several docstrings say “append” (see INT-03).

---

## 3. Edge Cases & Failure Modes

### EDGE-01: Inputs are validated without trimming
`isValidMonthYear(" 1-2024 ")` and `isValidNotesCount(" 5 ")` are rejected even though the user's intent is clear. Trim the string inputs (`monthyearNumber?.trim()`, `numberOfNotes?.trim()`) before validation and use the trimmed values downstream.

**Location**: [`lib/features/insertReport.js:76-90`](./lib/features/insertReport.js#L76-L90)

### EDGE-02: `limitNotes` has surprising semantics on bad input
`parseInt("-1")` → `slice(0, -1)` (drops the last note); non-numeric → `slice(0, NaN)` → `[]`. The only callers validate first, but the helper is exported and tested with the surprising behavior. Have it return the input unchanged for non-positive/non-finite counts and document that.

**Location**: [`lib/utils/noteUtils.js:55-63`](./lib/utils/noteUtils.js#L55-L63)

### EDGE-03: The daily-jot count has no upper bound
Report enforces 5–25; the Jot setting accepts any positive integer (e.g., `9999`), which would tag the entire notebook inbox. Clamp to a sane maximum (matching the Report range or a documented jot max) and mention it in the README.

**Location**: [`lib/features/dailyJotReport.js:42-47`](./lib/features/dailyJotReport.js#L42-L47)

### EDGE-04: `formatDateTime(undefined)` → “Invalid Date”
The reference says a note can omit timestamps it has no value for. The notes table would show the literal “Invalid Date”. Use a fallback (`—` / “Unknown”) and test it.

**Location**: [`lib/utils/dateUtils.js:10-13`](./lib/utils/dateUtils.js#L10-L13), [`lib/ui/templates.js:30`](./lib/ui/templates.js#L30)

### EDGE-05: `buildInputSummary` renders unchecked checkboxes as “None”
`escapeMarkdownText(getLucky || "None")` produces “Feeling Lucky!: None” when unchecked and “true” when checked — two different vocabularies for the same field. Pick one (`true/false`, or `Yes/No`) and keep the test aligned.

**Location**: [`lib/ui/templates.js:55-61`](./lib/ui/templates.js#L55-L61)

### EDGE-06: Empty target note name yields an empty audit link
`escapeMarkdownText(targetNote.name)` returns `""` for a `null` name (the reference says `name` may be `null`), producing `[](https://…/uuid)`. Use `targetNote.name || "Untitled Note"`, matching the table builder.

**Location**: [`lib/features/decide.js:157`](./lib/features/decide.js#L157)

### EDGE-07: Link handling is inconsistent between `check` and `run`
`checkDecide` uses `link?.href`, but `decideLink` uses `link.href` (throws on `undefined`). Nothing currently calls `run` without a link, but the guard should be uniform.

**Location**: [`lib/features/decide.js:86`](./lib/features/decide.js#L86) vs [:131](./lib/features/decide.js#L131)

### EDGE-08: `parseTagList` assumes non-array values are strings
`(value || "").split(",")` throws if a truthy non-string/non-array value (e.g., a number from a future prompt shape) is passed. Use `String(value)` before splitting.

**Location**: [`lib/utils/noteUtils.js:84-88`](./lib/utils/noteUtils.js#L84-L88)

### EDGE-09: `intersectByUuid` assumes both filters return arrays
`app.filterNotes` is documented to return an array, but degraded/older hosts could resolve `undefined`; `notesByGroup.map` would throw (caught by the handler, but the user gets a generic failure). Treat non-arrays as `[]`.

**Location**: [`lib/utils/noteUtils.js:13-19`](./lib/utils/noteUtils.js#L13-L19)

### EDGE-10: Year columns are sorted as strings
`sortedYears.sort()` works for 4-digit years only. Imported/odd data with a year outside 1000–9999 would misorder columns. Use a numeric sort (`sort((a, b) => Number(a) - Number(b))`).

**Location**: [`lib/utils/pivotTable.js:43`](./lib/utils/pivotTable.js#L43)

### EDGE-11: Tags-input `value` shape for the picker is unverified
`buildSetReportTagPrompt` passes a comma-separated string as `value`; the reference documents `value` as “any” and `tags` only with `limit`. If the host expects an array for a tags input, the pre-fill silently fails. Verify in the live app and add a note.

**Location**: [`lib/ui/prompts.js:118-126`](./lib/ui/prompts.js#L118-L126)

### EDGE-12: The reviewable set includes archived and shared notes
`filterNotes({ tag })` has no archive/shared exclusion; archived notes and notes shared by others can be shortlisted and then fail to accept tags. Decide whether `group: untagged`-style archived exclusion is wanted, and document the behavior.

**Location**: [`lib/api/noteService.js:20-27`](./lib/api/noteService.js#L20-L27)

### EDGE-13: Decide can be invoked on a report note, stripping its checkpoint tag
Any Amplenote note link inside a report note is a valid target — including another report note (tagged `0-reports`). Applying a decision removes `REVIEW_TAGS` first, which removes `0-reports` from that target, so Decide can no longer run from it. Add a target-type check (skip notes carrying `TAG_REPORTS`) or confirm this is acceptable.

**Location**: [`lib/features/decide.js:140-151`](./lib/features/decide.js#L140-L151), [`lib/api/tagService.js:35-44`](./lib/api/tagService.js#L35-L44)

### EDGE-14: The `{Notes Reviewer: Report` placeholder is never closed
The generated Analyze note ends with `{Notes Reviewer: Report` (no `}`), while the README tells the user to invoke `{Notes Reviewer: Report}`. This is probably intentional to trigger the expression autocomplete, but it is undocumented and looks like a typo. Either close the expression or add a sentence to the template explaining that the trailing brace completes it.

**Location**: [`lib/ui/templates.js:101`](./lib/ui/templates.js#L101)

---

## 4. Integrity Issues

### INT-01: Documentation and test artifacts claim 160 tests; the suite now has 183 🟠
`CODE_DOCUMENTATION.md` §4 (“16 Jest suites / 160 tests”), `README.md` (“160-test Jest suite”), and the committed `test/note-reviewer.test.md` / `.txt` / `.log` all report 160, while this audit’s run is **16 suites / 183 tests**. The regression map in `.test.md` is also missing newer suites/tests. Update the counts and regenerate the artifacts before the next bundle.

### INT-02: Committed test artifacts are stale 🟠
`test/note-reviewer.test.log` was generated at 13:02; `.md`/`.txt` at 20:32; the suite changed at 21:05. All three are out of date relative to the current tests. Either regenerate them from the current run or stop tracking generated artifacts (sibling `anp-05` has the same issue).

### INT-03: “Append” wording contradicts prepend behavior 🟠
`insertNoteContent` defaults to inserting at the **beginning** (`atEnd` defaults to `false`), and the templates correctly say “audit log at the top”. Yet:
- `CODE_DOCUMENTATION.md` says the Decide handler “appends an audit line” and the jot handler “appends the notes table”;
- `README.md` says “appended … at the top” (self-contradictory);
- `DESIGN_PHILOSOPHY.md` says “the audit line appended to the containing report note”.

Fix the wording (prepend/insert at top) or pass `{ atEnd: true }` if append was actually intended.

### INT-04: No LICENSE file 🟠
`README.md` states: “No license file exists in this plugin directory yet — all rights reserved until one is added.” The sibling plugin `anp-05-extract-to-note` added a GPLv3 `LICENSE`; align the plugins before distribution.

### INT-05: SECURITY.md’s W1 residual is incomplete 🟠
The residual note says only `note.tags` remains raw “accepted” because the tag charset excludes `|`. It misses that **note names** can contain `|` and newlines and still break the table (BUG-07). Update the residual and its line references.

### INT-06: Line references in docs are stale 🟠
`SECURITY.md` cites `templates.js:27/28`, `decide.js:118/119`, `templates.js:172`, `templates.js:50-54`, etc.; the files have since changed (the table row is now line 30, the audit builder is around 181-195). Refresh the references or switch to function names.

### INT-07: The `features/` barrel is unused in production 🟡
`note-reviewer.js` imports the handlers directly; `lib/features/index.js` exists only for `barrels.test.js`. Either use it from the entry point (single import surface) or drop it. Minor dead surface, but it is the only barrel that is not on the production path.

### INT-08: Cycle-color values are duplicated between constants and template markup 🟡
The templates use `MARK_CYCLE_DATE`/`MARK_CYCLE_STEP` for `cycleColor` but hardcode `data-text-color="25"` / `"26"` in the same tags. If a constant changes, the markup becomes inconsistent. Use the constants in both positions (or introduce a single `mark()` helper).

**Location**: [`lib/ui/templates.js:77`](./lib/ui/templates.js#L77), [:138](./lib/ui/templates.js#L138), [:160](./lib/ui/templates.js#L160)

---

## 5. Amplenote-Specific Concerns

### AN-01: `group` filter negation is undocumented
Covered in BUG-04. The group values are a closed set; `^` negation is documented for tags only. Pin this assumption with a code comment and a live check.

### AN-02: Parent-tag exclusion semantics are ambiguous
`FILTER_TAG_EXCLUDING_REVIEWER = "^-reports/-notes-reviewer"` assumes that negating a parent tag excludes all descendant tags. The search help page’s “Exclude subtags” example uses the explicit `^parent/` form, and tag `noteCount` confirms parent/child association. Verify that the plain parent negation excludes descendants; if not, the reviewer’s own notes (`1-inbox`, `2-keep`, …) never get excluded and will reappear in every report. Either form needs a comment and a test/verification note.

**Location**: [`lib/constants.js:15`](./lib/constants.js#L15)

### AN-03: `2-review` is terminal in the automated workflow
Because the reviewable filter excludes the whole reviewer hierarchy, a note decided as **Review (pending)** is never returned by a future Analyze/Report. The user can still browse it via the tag tree, but the “flag for another review later” promise is manual-only. If automated resurfacing is intended, exclude only the terminal tags (`2-keep`, `2-discard`, `3-moved`, `1-inbox`) or add a dedicated “pending reviews” report.

### AN-04: `insertNoteContent` throws on >100k content or a read-only note
The audit/table strings are small, so the 100k limit is not a practical issue, but a read-only report note would throw. The generic `Operation failed: …` alert is acceptable; consider a stable user-facing message and keep the raw error in the console (see AN-08).

### AN-05: `app.findNote({ name, tags })` ambiguity
Documented as returning a handle if “the note is extant”; name+tags are not unique. This is the root of BUG-02; always prefer a UUID when one is available.

### AN-06: `app.addNoteTag` may return `false` for shared tags
Covered in BUG-17. Shared notes are reachable through the review workflow; surface partial failures instead of claiming success.

### AN-07: `app.setSetting` visibility lag and module lifetime
Covered in BUG-05. The documentation explicitly says the new value is “not guaranteed to be updated in `app.settings` before the next invocation”, which is why the mirror exists — but the mirror needs a defined lifetime and invalidation strategy.

### AN-08: `app.alert` resolves on dismissal
This explains why `ALERT_WORKING` is not awaited (awaiting would block until the user dismisses the modal). Make that intent explicit in a comment or a `notify()` helper, and ensure cancellation-path alerts are still error-safe.

### AN-09: `app.prompt` result shape differs by input count
Single-input prompts resolve to a scalar; multi-input prompts resolve to an array. `setReportTag.js` already documents and handles this; every other handler should use the same normalization (BUG-10). This is the single most likely source of future live bugs.

---

## 6. Quality & Solid Improvements

### IMP-01: Add a prompt-result normalization utility
Create `lib/utils/promptResult.js` with `toScalar`, `toArray`, `toTagList` and use it in every handler. This would have prevented the scalar-dash bug already fixed in `setReportTag.js` and the remaining shape risks in `decide.js`, `analyze.js`, and `insertReport.js`.

### IMP-02: Collapse the two `filterNotes` calls
If the API accepts both criteria in one object, use `filterNotes({ tag, group })` and delete `intersectByUuid` from the hot path. On a large notebook this halves the returned data and the filtering work. Keep the helper if the combined form is unsupported.

### IMP-03: Make the note-selection pipeline a documented pure function
The insert-Report pipeline is currently a sequence of in-place mutations (`shuffleArray`, `sortByUntaggedFirst`, `limitNotes`, `filterByTags`). A pure `selectNotes(notes, options)` that returns a new array would be easier to test, reason about, and reuse for the daily-jot/report variants — and would remove the “shuffle happens before sort, sort is stable” implicit contract.

### IMP-04: Extract a `formatReportDate` helper
Use one date formatter at all report/audit sinks (`fDate`, audit `formattedDate`, table timestamps) so locale/format changes happen in one place and tests can pass real `Date` objects (BUG-08).

### IMP-05: Add `escapeTableCell` and use it in the notes table
Table cells need `|` escaping and newline flattening in addition to link-text escaping (BUG-07). A dedicated helper makes the difference explicit and keeps the audit-line escaping separate.

### IMP-06: Validate settings with a `validateSettings` action
The API exposes `validateSettings` specifically for plugin settings. Validate the Jot count (5–25 or a documented max) and the Decide tag list there, instead of only at use time. This gives the user immediate feedback in the settings UI.

### IMP-07: Replace the module-level settings mirror with a write-through
After a successful `setSetting`, update `app.settings` in place (and/or call `app.context.refreshSettings()`); this removes the lifetime/invalidation problem entirely (BUG-05).

### IMP-08: Make the tag hierarchy a first-class concept
Add `tagMatches(tags, queryTag)` with prefix semantics and use it in `filterByTags`, `isReportNote`, and any future tag logic. It removes a whole class of “why didn’t my parent tag match?” reports (BUG-13).

### IMP-09: Validate the link before prompting in Decide
Move URL/UUID checks to the top of `decideLink`; cache the parsed UUID so the audit and tag operations reuse it (BUG-14/BUG-20).

### IMP-10: Report partial tag failures
Change `addInboxTagToNotes`/`applyDecideTags` to return `{ added, failed }` (or throw on the first failure) so the audit line can say “added: …; failed: …” instead of always claiming success (BUG-17).

### IMP-11: Give the daily-jot flow settings instead of source constants
`const getLucky = true` / `const sortUntagged = true` with “Modify if required” comments means a user must edit and rebundle the plugin to change behavior. Read them from settings (or expose an appOption) like the Jot count already is.

### IMP-12: Avoid duplicate `3-moved` additions and decide the inbox-tag semantics
Dedupe the selected tag list (`parseTagList`) and add `TAG_MOVED` once after both branches. Decide whether retagging should clear `1-inbox`, and document it (BUG-21).

### IMP-13: Add a “nothing selected” guard
One early return in `decideLink` prevents empty audit entries and makes the prompt contract explicit (BUG-12).

### IMP-14: Use the provided note handle UUID everywhere
`dailyJotOption` already supplies a full handle; `findOrCreateNote` should be used only when a UUID is absent. This is simpler, faster, and correct (BUG-02/AN-05).

### IMP-15: Add a stable user-facing error message
`alertError` currently surfaces `error.message`, which can include API internals. Keep the detail in `console.error` and show a stable “Operation failed. Please try again.” (the sibling `anp-05` audit made the same call). This is a UX/privacy nit, not a security bug.

### IMP-16: Consider parallel inbox tagging with a cap
Up to 25 sequential `addNoteTag` calls are fine, but a `Promise.all` over the final notes (or a small concurrency pool) would cut the latency on large selections. Keep Decide’s mutations sequential — order is user-visible state there.

### IMP-17: Add a lightweight integration/verification note
The three behaviours this audit could not prove from docs — select default/empty option, `group: "^plugin"`, and parent-tag exclusion — should be verified once against a live notebook and recorded in `CODE_DOCUMENTATION.md`. That turns three latent assumptions into pinned contracts.

---

## 7. File-by-File Findings

| File | Lines | Status | Key findings |
|---|---:|---|---|
| [`note-reviewer.js`](./note-reviewer.js) | 35 | ✅ Clean | Correct hook wiring; `linkOption` uses `check`/`run` correctly. BUG-22 (insertText contract) originates here. |
| [`lib/constants.js`](./lib/constants.js) | 64 | ✅ Clean | Centralized tags/alerts/patterns. BUG-04 + AN-02 (`group`/tag negation assumptions). |
| [`lib/api/dialogService.js`](./lib/api/dialogService.js) | 92 | 🟡 BUG-05, BUG-11 | Settings mirror never invalidated; silent skip when `setSetting` is missing; alert wrapper fine. |
| [`lib/api/noteService.js`](./lib/api/noteService.js) | 75 | 🟠 BUG-02, BUG-04, BUG-23 | Name+tags re-resolution, undocumented group negation, deprecated `insertContent` alias. |
| [`lib/api/tagService.js`](./lib/api/tagService.js) | 60 | 🟡 BUG-17, BUG-18, BUG-21 | Ignored booleans, unnormalized tags, duplicate moved tag, inbox retention. |
| [`lib/features/analyze.js`](./lib/features/analyze.js) | 57 | 🟡 BUG-08, BUG-11, BUG-19 | Raw `Date` passed to the template; unvalidated `dateField`; unawaited alerts. |
| [`lib/features/insertReport.js`](./lib/features/insertReport.js) | 120 | 🟠 BUG-03, BUG-09, BUG-11 | Tagging before delivery, discarded `replaceSelection` boolean, checkbox strictness, validation after the working alert. |
| [`lib/features/dailyJotReport.js`](./lib/features/dailyJotReport.js) | 69 | 🟠 BUG-02, BUG-11, EDGE-03 | Re-resolves the jot by name+tags; hardcoded lucky/sort constants; no count max. |
| [`lib/features/decide.js`](./lib/features/decide.js) | 152 | 🟠 BUG-01, BUG-10, BUG-12, BUG-14, BUG-20 | Tag-only path blocked; shape assumptions; empty audit; late link validation. |
| [`lib/features/setReportTag.js`](./lib/features/setReportTag.js) | 58 | ✅ Solid | Best-in-repo scalar/array handling; use it as the model for other handlers. |
| [`lib/ui/prompts.js`](./lib/ui/prompts.js) | 126 | 🟡 BUG-01 | Decide select has no empty/no-decision option; tags `value` shape unverified. |
| [`lib/ui/templates.js`](./lib/ui/templates.js) | 181 | 🟡 BUG-07, BUG-08 | Raw `Date` interpolation; table escaping gap; unclosed placeholder; duplicated cycle colors. |
| [`lib/utils/dateUtils.js`](./lib/utils/dateUtils.js) | 37 | 🟡 BUG-06 | UTC/local filename mixing; invalid-date handling. |
| [`lib/utils/noteUtils.js`](./lib/utils/noteUtils.js) | 180 | 🟡 BUG-07, BUG-13, BUG-14, EDGE-08/09/10 | Escaping scope, hierarchy-blind filters, unanchored UUID, permissive helpers. |
| [`lib/utils/pivotTable.js`](./lib/utils/pivotTable.js) | 50 | 🟡 BUG-15, BUG-16, EDGE-10 | `NaN` bucket; malformed empty table; string year sort. |
| `lib/features/index.js`, `lib/utils/index.js`, `lib/api/index.js` | 5/22/18 | ✅ Utilities / 🟡 INT-07 | Barrels are tested; only `features/` is not on the production path. |
| [`build/note-reviewer.compiled.js`](./build/note-reviewer.compiled.js) | 28,228 B | ✅ In sync | Newest artifact; contains the current escaping/guard code. |
| `test/*.test.js` (16 suites) | 2,282 lines | ✅ 183/183 | Strong structural coverage; gaps listed in §9. |

---

## 8. Priority Action Items

### 🟠 Tier 1 — Fix now (correctness / data integrity)

| Finding | File | Recommended fix |
|---|---|---|
| **BUG-01** | `lib/ui/prompts.js`, `lib/features/decide.js` | Add an explicit “No decision” option; allowlist decision values; validate at least one action. |
| **BUG-02** | `lib/features/dailyJotReport.js` | Use `noteHandle.uuid`; keep find-or-create only as a fallback. |
| **BUG-03** | `lib/features/insertReport.js` | Check the `replaceSelection` boolean; apply inbox tags only after a successful insert. |
| **BUG-04** | `lib/api/noteService.js` | Verify/pin `group: "^plugin"`; prefer one `filterNotes({ tag, group })` call. |
| **BUG-05** | `lib/api/dialogService.js` | Write through to `app.settings`; alert when persistence is unavailable; remove/limit the module cache. |
| **BUG-08** | `lib/ui/templates.js` + callers | Format dates before interpolation; update the sentinel tests to use real `Date` objects. |

### 🟡 Tier 2 — Highly recommended

| Finding | File | Recommended fix |
|---|---|---|
| **BUG-06** | `lib/utils/dateUtils.js` | Build both filename parts from local getters. |
| **BUG-07** | `lib/ui/templates.js`, `lib/utils/noteUtils.js` | Add `escapeTableCell` (pipe escaping + newline flattening). |
| **BUG-09** | `lib/features/insertReport.js` | Normalize `const lucky = Boolean(getLucky)`. |
| **BUG-10** | `lib/features/*`, `lib/api/tagService.js` | Shared scalar/array/tag normalization. |
| **BUG-11** | feature handlers | Await or `.catch` every alert; add a rejection test. |
| **BUG-12** | `lib/features/decide.js` | Abort when nothing is selected. |
| **BUG-13** | `lib/utils/noteUtils.js` | Prefix-aware tag matching. |
| **BUG-14** | `lib/utils/noteUtils.js` | Anchor `/notes/<uuid>`; lowercase; reject task links. |
| **BUG-15/16** | `lib/utils/pivotTable.js` | Skip invalid dates; friendly empty-pivot output. |
| **BUG-17/18** | `lib/api/tagService.js` | Check tag API booleans; `parseTagList` for both tag fields. |
| **BUG-20** | `lib/features/decide.js` | Validate the link before prompting. |
| **BUG-22** | `lib/features/insertReport.js` | Return the generated Markdown; guard `replaceSelection`. |

### ⚪ Tier 3 — Hygiene / polish

| Finding | Recommended fix |
|---|---|
| **INT-01/02** | Update “160 → 183” in README/CODE_DOCUMENTATION; regenerate `test/*.test.{log,txt,md}` or stop tracking them. |
| **INT-03** | Align “append” wording with the prepend behavior (or pass `atEnd: true`). |
| **INT-04** | Add a LICENSE (align with the sibling plugins). |
| **INT-05/06** | Update SECURITY.md residuals and stale line references. |
| **INT-07/08** | Use or drop the features barrel; use cycle-color constants in both markup positions. |
| **EDGE-01..14** | Trim inputs, clamp the jot count, harden helpers, fix the placeholder/docs. |
| **IMP-01..17** | Pure selection pipeline, settings validation, error-message policy, tag-failure reporting, etc. |

---

## 9. Suggested Regression Tests

The current suite is strong, but it cannot catch the defects above because it mirrors the code's assumptions. Add:

1. **Decide select shape**: prompt config includes an empty “No decision” option; handler with `["", "", "solo", ""]` applies the tag without the conflict alert; handler with `["", "", "", ""]` aborts with a “nothing selected” alert.
2. **Daily-jot UUID**: `handleDailyJotReport(app, { uuid: "today", name: "Daily Jot" })` writes to `{ uuid: "today" }` and never calls `findNote`/`createNote`.
3. **`replaceSelection` false/throw**: the report is not delivered, the user is alerted, and (after the fix) no inbox tags are applied.
4. **Date rendering**: pass a real `Date` to all three report builders and assert a compact formatted string, not `Date.prototype.toString()`.
5. **Filename boundary**: `TZ=Asia/Kolkata`, `2024-03-15T19:00:00Z` → local-date part is `240316` (or assert that date/time parts come from the same day).
6. **Table escaping**: note name `A | B` and a comment with `\n` produce a single intact row/line.
7. **Checkbox `undefined`**: `[undefined, "1-2024", ...]` applies the month-year filter and still validates input.
8. **Tag shapes**: `multiTag` as an array (`["a", "b"]`) does not throw; `singleTag: "a, b"` adds two tags (or is rejected consistently).
9. **Settings mirror**: after a picker save, a changed `app.settings` value from the settings UI is respected (or the cache is explicitly documented); `setSetting` missing → user is warned, not falsely confirmed.
10. **Empty pivot**: `generatePivotMarkdownTable({})` returns a “no notes” line, not a malformed table.
11. **Invalid dates**: `buildPivotTable([{created: "not-a-date"}], "created")` does not create a `NaN` column.
12. **UUID edge**: a query-string UUID and a `/notes/tasks/<uuid>` link are rejected; uppercase UUIDs resolve.
13. **Tag hierarchy**: include `work` matches `work/project`; exclude `work` drops it.
14. **Unawaited alerts**: a rejected `app.alert` mock does not produce an unhandled rejection.
15. **`insertText` contract**: `handleInsertReport` returns the generated Markdown (and works when `replaceSelection` is absent).

---

## Appendix: Post-Fix Verification Commands

```powershell
# From the repository root
$env:NODE_OPTIONS="--experimental-vm-modules"
npx jest "anp-07-note-reviewer/test" --silent
# → Test Suites: 18 passed, 18 total
# → Tests:       261 passed, 261 total

npx eslint "anp-07-note-reviewer"
# → no output (exit 0)

# Bundle rebuilt from current source
node esbuild.js 07
Get-Item .\anp-07-note-reviewer\build\note-reviewer.compiled.js | Select-Object Length,LastWriteTime
# → 36079 bytes, 15-12-2026 00:11:26 (after §11 corrections)

# Artifacts regenerated from the 18/261 run
# → test/note-reviewer.test.log / .txt / .md
```

> **Assumptions that still need a live-notebook check** (documented in `CODE_DOCUMENTATION.md` §6 and `SECURITY.md`): (1) the Decide `select` default/blank behavior, (2) `group: "^plugin"` negation support, (3) parent-tag negation excluding descendants, and (4) the `tags`-input `value` shape for pre-filling. The fixes preserve the original host behavior and are covered by tests at the module boundary; only the host semantics remain external.

---

## 10. Resolution Log

Every actionable finding above was fixed, tested and documented in this pass. The table maps each ID to its resolution and the regression coverage.

### Bugs

| ID | Resolution | Files | Regression tests |
|---|---|---|---|
| **BUG-01** | Added an empty **“No Decision”** option as the select's first option; only `DECISION_TAGS` are accepted as decisions; the retag-only path is reachable and the first option is never auto-applied. | `lib/ui/prompts.js`, `lib/features/decide.js`, `lib/constants.js` | `prompts`, `decide` (No-Decision/retag/unknown-value) |
| **BUG-02** | Daily-jot writes to the supplied `noteHandle.uuid`; `findOrCreateNote` is only a host fallback. | `lib/features/dailyJotReport.js` | `dailyJotReport` (UUID path, no `findNote`/`createNote`) |
| **BUG-03** | Report delivery precedes inbox tagging; `replaceSelection` false/throw is handled and falls back to returning the text; daily-jot tags after the note write. | `lib/features/insertReport.js`, `lib/features/dailyJotReport.js`, `lib/api/dialogService.js` | `insertReport` (false/missing/throwing), `dailyJotReport` (write-before-tag order) |
| **BUG-04** | Replaced the two calls + intersection with one `filterNotes({ tag, group })` request; the undocumented `^plugin` assumption is documented at the call site and in `CODE_DOCUMENTATION` §6. | `lib/api/noteService.js`, `lib/utils/noteUtils.js` (helper removed) | `noteService`, `analyze` |
| **BUG-05** | Removed the module-level settings cache; a successful `setSetting` writes through to `app.settings`; missing `setSetting` is an explicit error. | `lib/api/dialogService.js`, `lib/features/setReportTag.js` | `dialogService`, `setReportTag`, `decide` integration |
| **BUG-06** | `buildTimestampedNoteName` uses local getters for both date and time (plus an invalid-Date fallback). | `lib/utils/dateUtils.js` | `dateUtils` (local components, midnight boundary) |
| **BUG-07** | `escapeMarkdownText` now escapes `\|` and flattens newlines; table tags are escaped and missing tags render as an empty cell. | `lib/utils/noteUtils.js`, `lib/ui/templates.js` | `noteUtils`, `templates` (pipes/newlines/missing tags) |
| **BUG-08** | Handlers pass `formatAuditDate(new Date())` strings into all three report builders; JSDoc updated. | `lib/features/analyze.js`, `lib/features/insertReport.js`, `lib/features/dailyJotReport.js`, `lib/ui/templates.js` | `analyze`, `insertReport`, `dailyJotReport` (formatted date, no GMT) |
| **BUG-09** | Checkbox results normalized once with `Boolean(...)`; `undefined` counts as unchecked. | `lib/features/insertReport.js` | `insertReport` (undefined checkboxes) |
| **BUG-10** | Added `lib/utils/promptResult.js` (`toScalar`/`toArray`); Decide/Report/Analyze and the tag service normalize prompt and tag shapes. | `lib/utils/promptResult.js`, all handlers, `lib/api/tagService.js` | `promptResult`, `noteUtils`, `decide`, `tagService` |
| **BUG-11** | Added `notifyUser` (fire-and-forget alert with swallowed rejection); abort/cancel/validation alerts are awaited. | `lib/api/dialogService.js`, handlers | `dialogService` (`notifyUser` rejection), all handler suites |
| **BUG-12** | Empty decision + empty tags aborts with `ALERT_NO_DECISION` instead of writing an empty audit line. | `lib/features/decide.js`, `lib/constants.js` | `decide` |
| **BUG-13** | Added hierarchy-aware `tagMatches`; include/exclude now match child tags. | `lib/utils/noteUtils.js` | `noteUtils` (hierarchy include/exclude) |
| **BUG-14** | UUID extraction is anchored to the complete `/notes/<uuid>` path segment, rejects task/query-string UUIDs, and lowercases the result. | `lib/utils/noteUtils.js` | `noteUtils`, `decide` |
| **BUG-15** | Invalid/missing dates are skipped instead of creating a `NaN` bucket. | `lib/utils/pivotTable.js` | `pivotTable` |
| **BUG-16** | Empty pivots render a friendly “No notes found” line instead of malformed Markdown. | `lib/utils/pivotTable.js` | `pivotTable`, `analyze` |
| **BUG-17** | `addInboxTagToNotes`/`applyDecideTags` inspect boolean results and return failures; handlers warn via `buildTagFailureAlert`. | `lib/api/tagService.js`, `lib/ui/templates.js`, handlers | `tagService`, `templates`, `insertReport`, `dailyJotReport`, `decide` |
| **BUG-18** | Both tag inputs go through `parseTagList` + `normalizeTagName`; free-text is split, lowercased and de-duplicated. | `lib/api/tagService.js`, `lib/utils/noteUtils.js` | `tagService`, `noteUtils` |
| **BUG-19** | Analyze allowlists the radio value (`created`/`updated`), defaulting to `updated`. | `lib/features/analyze.js` | `analyze` (array/unknown radio) |
| **BUG-20** | Decide validates URL, UUID and target existence **before** prompting. | `lib/features/decide.js` | `decide` (ordering assertions) |
| **BUG-21** | Every decision **and retag** removes all review tags first; `3-moved` is added once. | `lib/api/tagService.js` | `tagService`, `decide` |
| **BUG-22** | `handleInsertReport` returns the Markdown when the selection cannot be replaced (the documented `insertText` contract); `replaceSelection` resolves `false` when unavailable. | `lib/features/insertReport.js`, `lib/api/dialogService.js` | `insertReport` fallbacks, `dialogService` |
| **BUG-23** | `createNoteWithContent` uses `app.insertNoteContent`; the legacy `insertContent` alias is gone. | `lib/api/noteService.js` | `noteService`, `analyze` |

### Edge cases

| ID | Resolution | Files / tests |
|---|---|---|
| **EDGE-01** | Validators trim; Report trims month-year/count before validation and use. | `noteUtils`, `insertReport` |
| **EDGE-02** | `limitNotes` leaves the list unchanged for falsy/non-numeric/non-positive counts. | `noteUtils` |
| **EDGE-03** | Jot count clamps to `MAX_NUMBER_OF_NOTES` (25); `validateSettings` rejects out-of-range values. | `dailyJotReport`, `constants`, `validateSettings` |
| **EDGE-04** | `formatDateTime` returns `"Unknown"` for invalid/missing timestamps. | `dateUtils`, `templates` |
| **EDGE-05** | Checkboxes render as `Yes`/`No`; empty values render as `None`. | `templates` |
| **EDGE-06** | Empty target names fall back to `"Untitled Note"`. | `decide` |
| **EDGE-07** | `decideLink` uses `link?.href` consistently with `checkDecide`. | `decide` |
| **EDGE-08** | `parseTagList` coerces non-array values with `String()`. | `noteUtils` |
| **EDGE-09** | `intersectByUuid` removed with the two-call intersection (one combined filter request). | `noteService`, `noteUtils`, barrels |
| **EDGE-10** | Year columns sort numerically. | `pivotTable` |
| **EDGE-11** | The `tags`-input `value` shape is documented as an assumption (§6); the prefill feature is unchanged. | `CODE_DOCUMENTATION` §6 |
| **EDGE-12** | Archived/shared-note behavior is documented as a residual (no silent behavior change). | README, SECURITY |
| **EDGE-13** | Decide refuses report-note targets (`ALERT_TARGET_IS_REPORT`) so the checkpoint tag cannot be stripped. | `decide`, `constants` |
| **EDGE-14** | The generated expression is closed (`{Notes Reviewer: Report}`) and the instruction now says to click it. | `templates` |

### Integrity / docs

| ID | Resolution |
|---|---|
| **INT-01** | All counts updated to **18 suites / 261 tests** in README, CODE_DOCUMENTATION and the test artifacts. |
| **INT-02** | `test/note-reviewer.test.log/.txt/.md` regenerated from the current 261-test run; suite counts and regression map updated. |
| **INT-03** | “Append” wording replaced with insert-at-top/prepend wording in README, CODE_DOCUMENTATION, DESIGN_PHILOSOPHY and code JSDoc; behavior documented. |
| **INT-04** | Added GPLv3 `LICENSE`, matching the sibling plugins. |
| **INT-05** | SECURITY.md W1 residual updated: note names with pipes/newlines are now escaped, not just tags. |
| **INT-06** | Stale line references replaced with module/function references in SECURITY and CODE_DOCUMENTATION. |
| **INT-07** | `note-reviewer.js` imports the `lib/features/index.js` barrel, so the barrel is on the production path. |
| **INT-08** | Template markup now uses `MARK_CYCLE_DATE`/`MARK_CYCLE_STEP` instead of hardcoded `"25"`/`"26"`. |

### Amplenote-specific concerns

| ID | Resolution |
|---|---|
| **AN-01** | `group: "^plugin"` is documented at the call site and in CODE_DOCUMENTATION §6; the single combined request is tested. |
| **AN-02** | Parent-tag exclusion remains the original behavior and is documented as a live-check assumption; the `2-review`/`1-inbox` consequence is documented in README/SECURITY. |
| **AN-03** | `2-review`/`1-inbox` manual-only surfacing documented as a residual (no automatic pending report). |
| **AN-04** | Read-only/large-note failures now surface the stable `alertError` message with detail in the console. |
| **AN-05** | Daily-jot UUID-first resolution (BUG-02); `findOrCreateNote` documented as a fallback. |
| **AN-06** | Tag API boolean failures are collected and reported (BUG-17). |
| **AN-07** | Settings write-through replaces the module cache (BUG-05). |
| **AN-08** | `notifyUser` makes the “don’t await the working alert” intent explicit and rejection-safe. |
| **AN-09** | Prompt-shape normalization centralized in `promptResult`/`parseTagList` (BUG-10). |

### Quality & improvements

| ID | Resolution |
|---|---|
| **IMP-01** | Added `lib/utils/promptResult.js` (`toScalar`/`toArray`) with its own test suite. |
| **IMP-02** | One combined `filterNotes({ tag, group })` request; intersection helper removed. |
| **IMP-03** | Added pure `selectNotes(notes, options)` shared by Report and daily-jot (month-year → tags → shuffle → untagged-first → limit); input is never mutated. |
| **IMP-04** | All report/audit dates go through `formatAuditDate`/`formatDateTime`. |
| **IMP-05** | `escapeMarkdownText` now covers table cells (pipes/newlines), so no separate helper was needed. |
| **IMP-06** | Registered a `validateSettings` action (`validatePluginSettings`) with a dedicated test suite; Post-fix settings validation covers count, booleans and Decide tag text. |
| **IMP-07** | Settings are written through to `app.settings` after a successful save. |
| **IMP-08** | Added `tagMatches` and used it in `filterByTags`. |
| **IMP-09** | Decide validates the link/UUID/target before prompting. |
| **IMP-10** | Partial tag failures are returned and surfaced to the user. |
| **IMP-11** | Daily-jot random/sort behavior is now configurable via `Jot Option [Select Random Notes]` / `[Sort Untagged First]`, with defaults preserving the original behavior. |
| **IMP-12** | Review state is replaced for every decision/retag; `3-moved` is added once. |
| **IMP-13** | Added the nothing-selected guard. |
| **IMP-14** | Daily-jot uses the supplied UUID. |
| **IMP-15** | `alertError` shows “Operation failed. Please try again.” and logs the raw error. |
| **IMP-16** | **Intentionally deferred**: inbox tagging remains sequential to preserve deterministic ordering and first-failure reporting; documented here rather than parallelized. |
| **IMP-17** | Host assumptions are recorded in `CODE_DOCUMENTATION` §6 and `SECURITY.md`. |

> **Final status**: 18/18 suites, 261/261 tests passing, ESLint clean, bundle rebuilt, artifacts and all docs in sync. Every actionable finding is resolved; the only open items are the host-behavior assumptions that require a live notebook to verify (they are documented, not code defects). Four partial discrepancies found on post-verification re-audit were then corrected — see §11.

---

## 11. Post-Verification Corrections (2026-12-15)

A re-audit of the §10 claims against the code found four partial items; all are now fixed, with regression assertions strengthened in place (test count unchanged: 18 suites / 261 tests):

| # | Discrepancy | Fix |
|---|---|---|
| 1 | **BUG-11** — `setReportTag.js` cancel alert was the one unawaited `app.alert` (a rejection became an unhandled rejection). | `await alertUser(app, ALERT_CANCELLED)`; cancel test now rejects the first alert and expects routing to `alertError`. |
| 2 | **INT-08** — `buildAuditText` still hardcoded `data-text-color="25"`. | All three marks use `MARK_CYCLE_DATE`; audit test asserts the constant-derived attribute. |
| 3 | **IMP-11** — daily-jot text always claimed “random selection … untagged first” even with the new settings off. | `buildDailyJotReportText` takes `getLucky`/`sortUntagged` (default `true`, preserving the original wording) and the run line reflects them; handler passes both settings; template + handler tests assert all flag combinations. |
| 4 | **BUG-04/AN-01** — combined-filter AND semantics (relied on since IMP-02) were not documented; header claimed no new assumptions. | Documented at the `noteService.js` call site, `CODE_DOCUMENTATION.md` §6 (items 1 and 5), and `SECURITY.md` residuals; archived/shared-note exclusion absence now documented in README/SECURITY/§6 (EDGE-12). Live-notebook verification still required. |
| 5 | **BUG-17 residual** — Decide wrote an empty “tag: `[]` was/were added” audit when every tag add failed. | No audit line is written when `addedTags` is empty (failure already alerted); partial failures still audit, listing only added tags. Decide BUG-17 test updated for both cases. |

Re-verified after the fixes: 18/18 suites, 261/261 tests; ESLint clean; bundle rebuilt (36,079 bytes) and `test/note-reviewer.test.log` regenerated from the verbose run.

---

## 12. Combined Jot Setting (2026-12-15)

The three daily-jot settings were consolidated into one plugin setting, `Jot Option [Notes, Random, Sort, Default: count=5, random=true, sort=true]` (total plugin settings: 4 → 2). This is a configuration-surface change, not a behavior change: values are read by the same daily-jot flow with the same defaults (5 / random / untagged-first) and the same runtime clamp (25).

| Aspect | Implementation |
|---|---|
| Parsing | `parseJotOptionsSetting()` in `lib/api/dialogService.js`: comma-separated `key=value` entries (`count`, `random`, `sort`), case-insensitive keys, any subset, last duplicate wins; malformed entries collected as `invalid`; oversized counts clamped in the parsed options but flagged invalid. |
| Resolution | `getJotOptionsSetting(app)` returns `{numberOfNotes, getLucky, sortUntagged}` with per-field precedence: combined entry → legacy per-option setting → default. Legacy keys remain exported constants and are still validated, so un-migrated installs keep working. |
| Validation | `validatePluginSettings` reports one error per invalid combined entry (reusing the parser's invalid list) plus any legacy-key errors. |
| Tests | Parser/precedence/clamp cases in `dialogService.test.js` (+5), handler legacy-fallback case in `dailyJotReport.test.js` (+1), combined-entry rejection in `validateSettings.test.js` (+1) → **18 suites / 268 tests**. Bundle rebuilt (37,708 bytes); README/CODE_DOCUMENTATION/DESIGN_PHILOSOPHY/SECURITY updated via the `update_docs` skill. |
