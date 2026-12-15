# 🧠 Design Philosophy: Note Reviewer (`anp-07-note-reviewer`)

## 1. Review Is a Human Workflow, Not an Automation

Notebooks decay by accretion: thousands of notes, none individually urgent, all collectively noisy. This plugin does not try to auto-triage that pile with scores or rules. Instead it mirrors the manual ritual a person actually performs — **Analyze** the shape of the pile, **Report** a short, reviewable shortlist, **Decide** on each item — and automates only the tedious joins (filtering, counting, tagging, linking), never the judgment. The plugin never deletes or moves a note; "Discard" is a tag a human confirms later. Keeping the human as the actor is what makes the workflow trustworthy enough to run on a whole notebook.

## 2. Auditability Over Automation

Every decision leaves a trace: the audit line inserted at the **top** of the containing report note records the note, the tags applied, and the user's own words for _why_. Six months later, the report note answers "why did I keep this?" without archaeology. Template copy, audit-line shape and tag names are preserved from the original monolith through every refactor — the generated notes are user data, and their format is a contract. The record only claims what actually happened: the audit lists tags that were applied (when nothing could be applied, a failure alert replaces the audit line rather than writing a false empty one), and report run lines describe the effective selection settings instead of a hardcoded summary.

## 3. Checkpointed Context, Configurable Boundaries

Decide is powerful (it rewrites review tags wholesale), so it is checkpointed: it only fires from a note that belongs to the review workflow, identified by the reports tag applied at Analyze time. Reports generated inside a daily jot don't carry that tag, so the boundary is **user-configurable and additive**: the reports tag always works, and any extra tags (typically the daily-jot tag) are opt-in via a setting with an in-plugin picker. Default behavior stays strict; flexibility is explicit. The checkpoint has a second edge now: Decide refuses to operate on a **report note itself**, because that would strip the `0-reports` tag and silently disable the checkpoint.

## 4. Safe Before Clever

Several hardening decisions came from failure analysis, not features:

- **Delivery before tagging.** The Report/daily-jot table is inserted (or returned for Amplenote's `insertText` contract) **before** notes are tagged `1-inbox`. A failed insert no longer leaves a shortlist with no report.
- **No silent settings.** `app.setSetting` is not guaranteed to be visible in `app.settings` before the next invocation. Instead of a module-level cache that could shadow later settings-UI edits, a successful save is written through to `app.settings` for the current invocation; a client that cannot persist settings reports an error rather than faking success.
- **Fail at configuration time.** A `validateSettings` action rejects out-of-range jot counts, unrecognized booleans and malformed Decide tags when settings are saved, so bad configuration is caught in the settings UI instead of midway through a workflow.
- **One question, one setting.** The three daily-jot options (count, random, untagged-first) are always read together by a single flow, so they are stored as one `key=value` setting instead of three near-duplicate rows. The format is self-describing (`count=5, random=true, sort=true`), any subset may be given, and validation still rejects malformed entries at save time. Already-saved per-option values keep working through a read fallback — grouping configuration must never silently discard a user's existing settings.
- **Prompt shapes are untrusted.** Single-input prompts resolve to scalars and multi-input prompts to arrays; tags inputs may be strings or arrays. One shared normalization layer (`toScalar`/`toArray`/`parseTagList`) prevents the "saved only the first character" class of bug.
- **Verify before mutating.** Decide validates the link, UUID and target existence before prompting; a stale link aborts instead of half-applying a decision with no audit trail.
- **No silent defaults for human intent.** "No decision today" is a first-class answer: the Decide select opens on an explicit **No Decision** option, so retagging never silently inherits Keep — a decision tag is applied only when the user deliberately picks one.
- **Fail closed, then explain.** Cancelled prompts abort immediately; unexpected API failures surface as a stable "Operation failed. Please try again." alert while the detail stays in the console. Tag-API failures get the same treatment: a note that rejects its tag (shared, read-only) is reported as a failure, never silently counted as decided.
- **Order is state.** Review-tag removals happen before additions, mutations stay sequential, and a decision or retag replaces the previous review state instead of layering on top of it.

## 5. Boring Architecture, On Purpose

The plugin is plain ESM modules bundled by esbuild — no dependencies, no network, no storage beyond Amplenote itself. It is split by responsibility (`api` / `ui` / `utils` / `features`), and the note-selection pipeline is a single pure `selectNotes()` function shared by both Report variants. `app.*` isolation in `lib/api` is the load-bearing rule: pure modules can be tested without Amplenote, and the API surface that can fail lives in exactly one place.

## 6. Trust Boundaries Are Explicit

Note titles come from the workspace — possibly from shared notes written by other people — so generated Markdown treats them as untrusted text: `\ [ ] < |` are escaped and newlines flattened, so a title containing `|` cannot split a table row and a crafted title cannot break out of link syntax. The user's own prompt text (comments, tags) gets the same treatment at the same sink. Plain-text alerts are never escaped where it would only garble the message. Security findings and their resolutions are recorded in `SECURITY.md`; the full deep-scan audit and resolution log are in `ds.md`.
