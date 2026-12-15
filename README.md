# 🔍 Note Reviewer (`anp-07-note-reviewer`)

A three-step, human-in-the-loop workflow for periodically reviewing your whole notebook: **Analyze** note-taking trends → **Report** a shortlist → **Decide** keep / discard / review on each note, with a written audit trail.

**▶️ Watch the walkthrough:** https://youtu.be/F6EW7igjY0w

## ⚡ Quick Start

1. Build the single-file plugin: from the repo root, `node esbuild.js 07` → output `build/note-reviewer.compiled.js`.
2. In Amplenote, create a plugin note (see Installation below for the metadata table), paste the compiled code into its JavaScript block, and enable the plugin. Or install directly from the Amplenote plugins page: https://www.amplenote.com/plugins/8KDWax9RAQ9g41HgnR3f7aRK.
3. Run **Analyze** once to create a report note, then **Report** and **Decide** from inside that note. Full how-tos under Usage.

## 📦 Installation Guide

### 1. Create a Plugin Note

Create a new note named **`Notes Reviewer Plugin`**.

### 2. Setup Metadata Table

At the very top of the note, create a table with these rows (setting names are case-insensitive in Amplenote; the `setting` rows make the plugin settings below editable in the plugin settings UI):

| Field         | Value                                                                                                                   |
| :------------ | :---------------------------------------------------------------------------------------------------------------------- |
| `name`        | Notes Reviewer                                                                                                          |
| `description` | Three-step note review workflow: analyze trends, generate a report shortlist, decide keep/discard/review with audit log |
| `setting`     | Jot Option [Notes, Random, Sort, Default: count=5, random=true, sort=true]                                              |
| `setting`     | Decide: Report Note Tag                                                                                                 |

> **Upgrading:** replace the three old Jot `setting` rows (`Number of Notes`, `Select Random Notes`, `Sort Untagged First`) with the single combined row above. Values saved under the old settings are still read as a fallback when the combined setting leaves a field unset, so existing configuration keeps working; edit the combined value to change it.

### 3. Insert Code Block + Paste Compiled Code

Below the metadata table, insert a JavaScript code block and paste the entire contents of [`build/note-reviewer.compiled.js`](build/note-reviewer.compiled.js) into it.

### 4. Activate Plugin

Go to **Account Settings → Plugins**, locate **Notes Reviewer**, and enable it.

## 🌟 Key Features

- **Trend analysis (Analyze):** month × year pivot table of your reviewable notes (by created or last-modified date) in a fresh report note. Invalid/missing note timestamps are skipped; an empty notebook renders a "No notes found" line instead of a malformed table.
- **Flexible shortlists (Report):** random "I'm feeling lucky" picks or a specific month–year filter, 5–25 notes, untagged-first ordering, optional created-date override, and include/exclude tag filters that honor tag hierarchy (including `work` also matches `work/project`).
- **Daily-jot report:** the same shortlist flow bound to your daily jot, configured through one combined Jot setting (`count=5, random=true, sort=true` — any subset works; the legacy per-option settings remain a read fallback); the generated run line records the effective settings.
- **Guided decisions (Decide):** keep / discard / review, **or leave the decision on “No Decision” and apply tags only** to retag a note. A decision or retag replaces the previous review tags; a retag additionally applies the `3-moved` tag. The plugin only applies tags — it never deletes or moves notes.
- **Configurable checkpoint:** Decide only runs from a note carrying an allowed report tag, so decisions can't be fired accidentally from arbitrary notes. The extra allowed tags (e.g. your daily-jot tag) are configurable. Deciding on a report note itself is refused so its checkpoint tag cannot be stripped.
- **Audit-safe delivery:** the report is delivered (editor selection or returned expression text) before notes are tagged `1-inbox`, so a failed insert cannot leave a shortlist with no report. Tag failures (shared/read-only notes) are surfaced.
- **Hardened & tested:** fail-closed cancels, stable user-facing error messages, Markdown escaping (links, table cells, audit lines, newlines), and an 18-suite / 268-test Jest suite.

## 🚀 Usage Instructions

### 1. Step 1 — Analyze (app option `Analyze`)

Invoke **Analyze** from the plugin actions menu. Choose **Note Created Date** or **Note Last Modified Date**, then wait (large notebooks can take a while). A new note tagged `-reports/-notes-reviewer/0-reports` is created containing the pivot table and a closed `{Notes Reviewer: Report}` expression for Step 2.

### 2. Step 2 — Report

Open the report note and click the `{Notes Reviewer: Report}` expression:

- **I'm feeling lucky** — random selection from any month, or
- uncheck it and type a **Month-Year** (`M-YYYY`, e.g. `1-2024`) to review that period (optionally **Override to Created Date** to judge the month by creation date instead of last-modified).
- Optionally **Include Tags** (only notes carrying any of them) and/or **Exclude Tags** (skip notes carrying any of them). Parent tags match child tags.
- Set how many notes (5–25, default 5), and optionally **Sort by Untagged Notes** first.

The selected notes are tagged `1-inbox` after the table is inserted. The daily-jot variant (**Report** from a daily jot note) skips the prompt and uses the Jot settings above.

### 3. Step 3 — Decide (link option `Decide`)

Hover any note link inside a report note and invoke **Decide**:

- pick a decision (**Keep**, **Discard**, or **Review** — applied as the matching `2-keep` / `2-discard` / `2-review` tag after clearing previous reviewer tags), **or**
- leave the select on **No Decision** and apply tags instead — all previous review tags are replaced, and the note gets the `3-moved` tag.
- add a comment explaining why — it is inserted with the applied tags as an audit line at the top of the containing report note. If no tag could be applied (e.g. a shared/read-only note), a failure alert is shown instead and no audit line is written.

The **Decide** button only appears on note links inside a note carrying an allowed report tag (see Configuration); the handler re-checks on invocation, validates the link/target before prompting, and aborts before any mutation.

### 4. Allow Decide from other notes (app option `Decide: Set Report Tag`)

Run this to pick tag(s) — e.g. your daily-jot tag — so Decide also works from links inside those notes (such as daily-jot reports). Reopening it pre-selects your saved tags, so removing one is just deselecting it. If the client cannot save settings, the picker reports an error instead of pretending the save succeeded.

## ⚙️ Configuration

Plugin settings (declared in the metadata table above; `app.settings`):

| Setting                                                                      | Default                                      | Behavior                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Jot Option [Notes, Random, Sort, Default: count=5, random=true, sort=true]` | `count=5, random=true, sort=true` when unset | Comma-separated `key=value` entries for the daily-jot Report: `count` (notes picked, 1–25; non-numeric/non-positive ignored, values above 25 clamped to 25 at runtime), `random` (shuffle candidates), `sort` (untagged first). Any subset may be given; unset fields use defaults. Booleans accept true/false, 1/0, yes/no, on/off. |
| `Decide: Report Note Tag`                                                    | unset (reports tag only)                     | Comma-separated **additional** tags a containing note may carry for Decide to run, on top of the always-allowed `-reports/-notes-reviewer/0-reports`. Set it in plugin settings or via the **Decide: Set Report Tag** picker.                                                                                                        |

The plugin also registers a `validateSettings` action so invalid values (malformed jot entries such as `count=26` or `random=maybe`, invalid legacy jot values, Decide tags containing spaces) are reported when settings are saved.

Reviewer tag hierarchy used by the workflow:

| Tag                                           | Meaning                                                    |
| --------------------------------------------- | ---------------------------------------------------------- |
| `-reports/-notes-reviewer/0-reports`          | Analyze report notes (Decide checkpoint, always allowed)   |
| `-reports/-notes-reviewer/1-inbox`            | Shortlisted by Report, awaiting review                     |
| `-reports/-notes-reviewer/2-keep`             | Decided: keep                                              |
| `-reports/-notes-reviewer/2-discard`          | Decided: discard (tag only — the plugin never deletes)     |
| `-reports/-notes-reviewer/2-review`           | Decided: review again later                                |
| `-reports/-notes-reviewer/3-moved`            | Retagged via Decide instead of a decision                  |
| `^-reports/-notes-reviewer` + `^plugin` group | Reviewable-notes filter (tag exclusion ∩ plugin exclusion) |

> **Note:** notes decided as `2-review` (or left as `1-inbox`) are excluded from future automated Analyze/Report runs because the reviewable filter excludes the whole reviewer hierarchy. They remain available from the tag tree; there is no automatic "pending reviews" report. The reviewable filter also has no archived/shared-note exclusion, so archived notes can be shortlisted and shared notes may fail to accept tags (the plugin surfaces those failures instead of reporting success).

## 🏗️ Technical Architecture & Code Structure

Slim entry point delegating to focused ESM modules — see [CODE_DOCUMENTATION.md](CODE_DOCUMENTATION.md) for the module map, handler flows, and invariants (notably: `app.*` calls live only in `lib/api/`).

```
note-reviewer.js          ← entry: plugin object wiring only (imports the features barrel)
lib/
├── constants.js          ← tags, filters, alerts, setting keys, patterns, mark colors
├── utils/                ← pure helpers (dates, notes, selection pipeline, prompt shapes, pivot, escaping)
├── api/                  ← the only app.* layer (dialog, notes, tags, settings)
├── ui/                   ← prompt configs + Markdown template builders
└── features/             ← Analyze / Report (×2) / Decide / tag picker / settings validation
```

The note-selection pipeline is a pure `selectNotes(notes, options)` function shared by Report and the daily-jot flow (month-year filter → tag filters → optional shuffle → untagged-first sort → limit), so the two flows cannot drift.

## 🛡️ Security, Privacy & Data Practices

Local-only plugin: no network calls, no secrets, no third-party runtime dependencies, and no storage beyond Amplenote tags and the settings above. Generated Markdown escapes crafted note titles/comments and flattens newlines, so titles with `|` cannot split a table row and comments cannot break the audit line. Settings are written through to `app.settings` after a successful save (no module-level cache that could shadow later edits). Full findings (0 Critical, 2 Warnings — both resolved) in [SECURITY.md](SECURITY.md); the deep-scan audit and resolution log are in [ds.md](ds.md).

## 🧪 Testing & Verification

```bash
# From repo root — full suite (18 suites, 268 tests)
$env:NODE_OPTIONS="--experimental-vm-modules"; npx jest "anp-07-note-reviewer/test" --verbose

# Lint
npx eslint "anp-07-note-reviewer"

# Rebuild the single-file bundle
node esbuild.js 07
```

Artifacts: `test/note-reviewer.test.log` (raw output), `test/note-reviewer.test.txt` (plaintext summary), `test/note-reviewer.test.md` (suite report and regression map).

## 📄 License

GPLv3 — see [LICENSE](LICENSE). Contributions: keep changes inside the modular `lib/` structure documented in CODE_DOCUMENTATION.md, add tests for behavior changes, and run the full suite before bundling.
