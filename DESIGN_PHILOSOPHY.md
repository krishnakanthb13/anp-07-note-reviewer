# 🧠 Design Philosophy: Note Reviewer (`anp-07-note-reviewer`)

## 1. Review Is a Human Workflow, Not an Automation

Notebooks decay by accretion: thousands of notes, none individually urgent, all collectively noisy. This plugin does not try to auto-triage that pile with scores or rules. Instead it mirrors the manual ritual a person actually performs — **Analyze** the shape of the pile, **Report** a short, reviewable shortlist, **Decide** on each item — and automates only the tedious joins (filtering, counting, tagging, linking), never the judgment. The plugin never deletes or moves a note; "Discard" is a tag a human confirms later. Keeping the human as the actor is what makes the workflow trustworthy enough to run on a whole notebook.

## 2. Auditability Over Automation

Every decision leaves a trace: the audit line appended to the containing report note records the note, the tags applied, and the user's own words for _why_. Six months later, the report note answers "why did I keep this?" without archaeology. This is also why Report templates, audit lines, and tag names are preserved verbatim from the original monolith through every refactor — the generated notes are user data, and their format is a contract.

## 3. Checkpointed Context, Configurable Boundaries

Decide is powerful (it rewrites tags wholesale), so it is checkpointed: it only fires from a note that belongs to the review workflow, identified by the reports tag applied at Analyze time. The first version of this checkpoint was strict — and immediately exposed a real usage gap: reports generated inside a daily jot don't carry that tag. Rather than weaken the checkpoint for everyone or hardcode a second tag, the boundary was made **user-configurable and additive**: the reports tag always works, and any extra tags (typically the daily-jot tag) are opt-in via a setting with an in-plugin picker. Default behavior stays strict; flexibility is explicit.

## 4. Safe Before Clever

Several hardening decisions came from failure analysis, not features:

- **Verify before mutating.** Decide checks the target exists _before_ touching tags, so a stale link can never half-apply a decision with no audit trail. An unparseable link aborts instead of "continuing" with an empty UUID.
- **Fail closed, then explain.** Cancelled prompts abort immediately; unexpected API failures surface as a plain `Operation failed: …` alert from one boundary wrapper instead of a silent hang or raw stack.
- **Settings are untrusted input.** A garbage jot count used to produce an empty report via `NaN`; it now falls back to the documented default. The notes-count validator was likewise corrected to accept the full promised 5–25 range.
- **Order is state.** Tag removals-before-additions, sequential mutations, and validation order are preserved deliberately during refactors; parallelism is used only where calls are independent (`filterNotes`).

## 5. Boring Architecture, On Purpose

The plugin is plain ESM modules bundled by esbuild — no dependencies, no network, no storage beyond Amplenote itself. The 685-line monolith was first split by responsibility (`api` / `ui` / `utils` / `features`), _then_ refactored, _then_ formatted, audited, and locked down with tests — in that order, so each phase's changes stayed verifiable against the last (the mock-app equivalence harness built during modularization became the seed for the permanent 160-test suite). `app.*` isolation in `lib/api` is the load-bearing rule: pure modules can be tested without Amplenote, and the API surface that can fail lives in exactly one place.

## 6. Trust Boundaries Are Explicit

Note titles come from the workspace — possibly from shared notes written by other people — so generated Markdown treats them as untrusted text and escapes link-breaking characters. The user's own prompt text (comments, tags) gets the same treatment at the same sink, for uniformity rather than suspicion: one escaping rule at the Markdown boundary, no escaping in plain-text alerts where it would only garble the message. Security findings and their resolutions are recorded in `SECURITY.md`, warnings included, history intact.
