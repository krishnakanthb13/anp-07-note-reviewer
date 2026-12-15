# Security Audit — anp-07-note-reviewer
**Date**: 2026-12-14 (updated 2026-12-15) **Auditor**: Agent

Scope: `note-reviewer.js`, `lib/` (api, features, ui, utils, constants), `build/note-reviewer.compiled.js`. Method: pattern scans for secrets/credential names, dangerous APIs (`eval`, `innerHTML`, `fetch`, Node/DOM APIs, storage), URL inventory, template-interpolation data-flow review, `npm audit` at repo root, and a full read of every module. The deep-scan audit with per-finding resolutions is in [ds.md](ds.md); the current suite is **18 suites / 268 tests**, all passing, and the bundle was rebuilt from the current source.

## Summary
| Severity  | Count |
|-----------|-------|
| 🔴 Critical | 0 |
| 🟡 Warning  | 2 (both resolved) |
| 🟢 Passed   | 13 |

## Findings

### 🔴 Critical
- None.

### 🟡 Warning
- **W1 — Workspace note titles interpolated into Markdown.** Resolved: `escapeMarkdownText()` now escapes `\ [ ] < |` and flattens newlines, applied to note names, dates and tags in `buildNotesMarkdownTable` and to the target name in the Decide audit link. A crafted/shared title containing `]`, `(`, `<`, `|` or a newline can no longer break out of the link text or split a table row. Verified by regression tests in `test/templates.test.js` and `test/decide.test.js`.
- **W2 — Self-supplied prompt text interpolated into Markdown.** Resolved: `buildAuditText` escapes the comment and each tag (and flattens newlines), and `buildInputSummary` escapes all prompt values, through the same helper. The pre-built note link is intentionally not re-escaped. Verified by regression tests in `test/templates.test.js` and `test/decide.test.js`.

### 🟢 Passed
- No hardcoded secrets: quoted ≥20-char alphanumeric string scan clean; `key`/`token`/`auth`/`secret`/`password`/`credential`/`api_key`/`bearer`/`private-key` name scans clean (only hit: `Object.keys` in `lib/utils/pivotTable.js`).
- No code-injection sinks: no `eval(`, `new Function(`, `innerHTML`/`outerHTML`, `document.write`, `insertAdjacentHTML`, or string-form `setTimeout`/`setInterval`.
- No network/DOM/Node APIs: no `fetch(`, `XMLHttpRequest`, `WebSocket`, beacons, `document.`/`window.`, navigation with user URLs, `child_process`/`require(`, `localStorage`/`sessionStorage`/cookies, or `postMessage` (the two `process.` grep hits are the English phrase "decision process." in an audit template).
- Only URL literal in source is the static Amplenote note prefix (`lib/constants.js`) used to build note links; no user-controlled URL is fetched or navigated to.
- No secret storage: the only persisted plugin settings are the Jot options and the Decide report-tag names via `app.setSetting` (non-sensitive); no `.env`, `package.json`, or credential files exist in the plugin directory.
- Fail-closed prompt handling: falsy (cancelled) prompt results abort in all prompt-driven handlers (Analyze, Report, Decide, tag picker); unexpected prompt shapes are normalized and still validated.
- Decide link handling is allowlisted and anchored: only `https://www.amplenote.com/notes/` URLs proceed; the UUID must be the complete `/notes/<uuid>` path segment (query-string UUIDs and task links are rejected) and is lowercased; the report-note tag guard, target-existence pre-check and report-note-target refusal all run before any tag mutation.
- Delivery-before-mutation: Report/daily-jot notes are tagged only after the report is delivered; a failed insert reports the failure instead of leaving a shortlist with no report.
- Settings integrity: successful `setSetting` writes are written through to `app.settings` for the current invocation; there is no module-level cache that could shadow a later settings-UI edit, and a client that cannot persist settings is an explicit error rather than a false success.
- Partial tag failures: `addNoteTag`/`removeNoteTag` boolean results are inspected and surfaced to the user instead of being reported as success.
- Error handling does not leak beyond the user: handler `try/catch` routes failures to `alertError`, which logs the raw error to the console and shows a stable "Operation failed. Please try again." message.
- Dependencies: the plugin bundles zero third-party runtime code (esbuild inlines `lib/` only; no package imports). Root `npm audit`: 0 critical, 0 high; the moderate advisories are all in Jest dev tooling and are not shipped in this plugin's bundle.
- Build artifact (`build/note-reviewer.compiled.js`) scanned with the same secret/dangerous-API patterns: clean, and rebuilt from the current source (37,912 bytes).

## Residual Risks / Accepted Behavior

- **Amplenote-specific filter assumptions.** `group: "^plugin"` negation and parent-tag exclusion (`^-reports/-notes-reviewer`) are undocumented host behaviors preserved from the original plugin. If a future host version changes the query parser, the reviewable set could widen (including plugin notes) or empty. Documented at the call site and in CODE_DOCUMENTATION §6; verify against a live notebook when upgrading. The single combined `filterNotes({ tag, group })` request also relies on the host applying both criteria in one call. The reviewable set has no archived/shared-note exclusion: archived notes can be shortlisted, and shared notes may reject tags (surfaced to the user as tag-failure alerts).
- **`2-review` / `1-inbox` notes are excluded from future automated reports** because the reviewable filter excludes the whole reviewer hierarchy. This is intentional (the note is still reachable from the tag tree) but means "Review — pending" is manual-only.
- **Generated Markdown is escaped, not sanitized.** Amplenote renders a Markdown subset; the plugin escapes formatting delimiters but does not attempt to sanitize arbitrary Markdown beyond its own sinks.
