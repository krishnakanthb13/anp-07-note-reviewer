# Security Audit — anp-07-note-reviewer
**Date**: 2026-12-14 **Auditor**: Agent

Scope: `note-reviewer.js`, `lib/` (api, features, ui, utils, constants), `build/note-reviewer.compiled.js`. Method: pattern scans for secrets/credential names, dangerous APIs (`eval`, `innerHTML`, `fetch`, Node/DOM APIs, storage), URL inventory, template-interpolation data-flow review, `npm audit` at repo root.

## Summary
| Severity  | Count |
|-----------|-------|
| 🔴 Critical | 0 |
| 🟡 Warning  | 2 |
| 🟢 Passed   | 10 |

## Findings

### 🔴 Critical
- None.

### 🟡 Warning
- **W1 — Workspace note titles interpolated unescaped into Markdown link text.** `lib/ui/templates.js:27` (`buildNotesMarkdownTable`: `[${note.name || "Untitled Note"}](…)`) and `lib/features/decide.js:118` (`noteName` from `targetNote.name`, flowing into the audit template at `lib/ui/templates.js:172`). A crafted/shared note title containing `]`, `(`, or `<` can break out of the link text and inject Markdown/HTML formatting (e.g. a spurious link or `<mark>` styling) into generated report/audit notes. Classified Warning, not Critical: the sink is Amplenote note content (sanitized Markdown subset in the user's own workspace) — no script-execution sink exists in this plugin. Recommendation: escape `[`, `]`, `\` (and consider `<`) in note names before interpolation via a pure helper. Status: flagged for user decision, not auto-fixed. **Resolution (2026-12-14, user-approved fix)**: `escapeMarkdownText()` (`lib/utils/noteUtils.js`) now escapes `\`, `[`, `]`, `<` in note names at `lib/ui/templates.js:28` and `lib/features/decide.js:119`. Verified with crafted titles (escaped `\]`/`\<`, legitimate link intact), full equivalence harness unchanged for normal names, bundle + ESLint re-verified. Residual: `note.tags` still interpolated raw — Amplenote's tag charset excludes brackets/pipes, accepted.
- **W2 — Self-supplied prompt text interpolated unescaped.** `lib/ui/templates.js:172` (`noteComment`, `fTagsArray` from Decide prompt selections) and `lib/ui/templates.js:50-54` (`buildInputSummary` raw prompt values; `monthyearNumber` is unvalidated when "Get Lucky!" is checked). Impact is self-injection only: a user can only garble the formatting of their own generated report/audit note. Recommendation: apply the same escaping as W1 if it is fixed. Status: flagged, not auto-fixed. **Resolution (2026-12-14, user-approved fix)**: `buildAuditText` now escapes the comment and each tag (`safeComment`/`safeTags`), and `buildInputSummary` escapes all prompt values, via the same `escapeMarkdownText()` helper. The pre-built note link (`noteName`) is intentionally not re-escaped (no double-escaping). Verified with crafted comment/tag inputs; harness + bundle + ESLint re-verified.

### 🟢 Passed
- No hardcoded secrets: quoted ≥20-char alphanumeric string scan clean; `key`/`token`/`auth`/`secret`/`password`/`credential`/`api_key`/`bearer`/`private-key` name scans clean (only hit: `Object.keys` in `lib/utils/pivotTable.js:41`).
- No code-injection sinks: no `eval(`, `new Function(`, `innerHTML`/`outerHTML`, `document.write`, `insertAdjacentHTML`, or string-form `setTimeout`/`setInterval`.
- No network/DOM/Node APIs: no `fetch(`, `XMLHttpRequest`, `WebSocket`, beacons, `document.`/`window.`, navigation with user URLs, `child_process`/`require(`, `localStorage`/`sessionStorage`/cookies, or `postMessage` (the two `process.` grep hits are the English phrase "decision process." in an audit template).
- Only URL literal in source is the static Amplenote note prefix (`lib/constants.js:19`) used to build note links; no user-controlled URL is fetched or navigated to.
- No secret storage: the only persisted plugin setting written by code is the Decide report-tag names via `app.setSetting` (non-sensitive); no `.env`, `package.json`, or credential files exist in the plugin directory.
- Fail-closed prompt handling: falsy (cancelled) prompt results abort in all prompt-driven handlers (Analyze, Report, Decide, Decide tag picker).
- Decide link handling is allowlisted: only `https://www.amplenote.com/notes/` URLs proceed, the UUID is extracted with a strict UUID regex, and the report-note tag guard + target-existence pre-check run before any tag mutation.
- Error handling does not leak beyond the user: handler `try/catch` routes failures to `alertError` (`lib/api/dialogService.js`), which logs to console and alerts `error.message` to the same user.
- Dependencies: the plugin bundles zero third-party runtime code (esbuild inlines `lib/` only; no package imports). Root `npm audit`: 0 critical, 0 high, 19 moderate — all advisories are in Jest dev tooling (`jest`, `@jest/*`, `glob`, `ts-jest`) at the repo root and are not shipped in this plugin's bundle.
- Build artifact (`build/note-reviewer.compiled.js`) scanned with the same secret/dangerous-API patterns: clean (same false positives only).
