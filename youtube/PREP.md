# YouTube Video Preparation (PREP.md)

This document contains packaging metadata and a walkthrough script for the **Notes Reviewer Plugin** (v0.0.35) in Amplenote. Timestamps below are calibrated to the published recording; preserve any custom offsets if the video is re-edited.

---

## 1. Packaging Metadata

### Title Options

- **Option A (Clear & Direct):** How to Use the Notes Reviewer Plugin in Amplenote
- **Option B (Benefit-driven):** Boost Your Productivity with Amplenote's Notes Reviewer Plugin

**Published video:** https://youtu.be/F6EW7igjY0w

### Thumbnail Plan

- **Background:** Use Amplenote's dark mode color (#1E1E1E) as the solid background color.
- **Text Formatting:**
  - **"AMPLENOTE PLUGIN:"** must be uppercase, using a vibrant Amplenote blue (#007AFF) or bold accent color, aligned to the center.
  - The **NOTE REVIEWER** plugin name should be placed immediately below it in stark white, extra-large, bold typography.
- **Visual/Icon:** Place the official Amplenote logo/icon in the bottom right corner of the thumbnail.

### Description

🔎 COMPLETE GUIDE TO THE NOTES REVIEWER PLUGIN FOR AMPLENOTE

A straightforward, fact-based walkthrough of the Notes Reviewer plugin for Amplenote. In this video, we cover every feature of its three-step notebook review workflow: Analyze your note trends in a pivot table, Report a shortlist of notes to review, and Decide keep, discard, or review on each one — with a written audit trail.

Whether your notebook has quietly grown into a graveyard of half-decided notes or you simply want a periodic, humane way to revisit old writing, this plugin gives you a repeatable cycle that never deletes anything on your behalf.

🔗 ESSENTIAL LINKS & RESOURCES
- Install This Plugin: https://www.amplenote.com/plugins/8KDWax9RAQ9g41HgnR3f7aRK
- GitHub Repo: https://github.com/krishnakanthb13/anp-07-note-reviewer
- Try Amplenote (Sign Up): https://www.amplenote.com/signup?ref=7JGSMI4H0
- Explore My Amplenote Plugins: https://krishnakanthb13.github.io/A/
- Alternative Plugins Page: https://public.amplenote.com/Y3dy91/krishna-plugins
- Browse Official Amplenote Plugins: https://www.amplenote.com/plugins
- Support My Work & Development: https://krishnakanthb13.github.io/S/

⏱️ VIDEO TIMESTAMPS

0:00 - Introduction & Overview
0:16 - Settings & Configuration
1:04 - Step 1: Analyze Your Notebook Trends
1:29 - Step 2: Report — Building Your Shortlist
2:25 - Daily-Jot Report variant
2:43 - Step 3: Decide — Keep, Discard, Review, or Retag
3:43 - Decide: Set Report Tag (allowing Decide from other notes)
4:04 - Conclusion & Wrap-Up

📋 FEATURE BREAKDOWN

SETTINGS & CONFIGURATION

- Combined Jot Setting: One setting controls the daily-jot report — count (notes picked, 1–25), random (shuffle candidates), and sort (untagged first) as key=value entries; any subset works, unset fields use defaults.
- Decide Report Tag Setting: Additional tags a containing note may carry for Decide to run, on top of the always-allowed reports tag — settable here or via the tag picker.

STEP 1 — ANALYZE (APP OPTION)

- Trend Pivot Table: Pick created-date or last-modified grouping; a month × year pivot of your reviewable notes is saved into a fresh report note.
- Report Expression: The report note contains a ready-to-click Notes Reviewer Report expression for Step 2.

STEP 2 — REPORT (EXPRESSION IN REPORT NOTE)

- Lucky vs Month-Year: Random picks from any month, or a specific month-year with an optional created-date override.
- Include/Exclude Tags: Tag pickers with hierarchy-aware matching (a parent tag also matches its children); exclusion wins over inclusion.
- Count & Sort: Pull 5–25 notes (default 5), optionally untagged first. The table is delivered before notes are tagged inbox.

DAILY-JOT REPORT

- Prompt-Free Shortlist: Running Report from a daily jot uses the Jot Option setting directly; a run line records the effective settings.

STEP 3 — DECIDE (LINK OPTION)

- Keep / Discard / Review: Applies the matching decision tag after clearing previous review tags; Discard is tag-only — the plugin never deletes notes.
- No Decision Retag: Leave the decision empty to apply tags only; previous review tags are replaced and the note gets the 3-moved tag.
- Audit Trail: Your comment is inserted with the applied tags as an audit line at the top of the report note; deciding on a report note itself is refused, and tagging failures are alerted instead of faked.

DECIDE: SET REPORT TAG (APP OPTION)

- Tag Picker: Pre-filled with your saved tags (deselect to remove); saves honestly or reports exactly why it could not.

#Amplenote #PKM #NoteTaking #Productivity #NoteReview #SecondBrain

---

## 2. Gemini 3.8 Flash TTS Director Prompt

Use this complete prompt block directly in **Google AI Studio** (Speech / Audio generation workspace) or via the **Gemini API** (`gemini-3.8-flash-tts` or `gemini-3.8-flash-lite-tts`). If invoking via the Google GenAI SDK, disable automatic function calling in the generation config (`automatic_function_calling: {'disable': True}`) to avoid unexpected multi-call loops.

```text
AUDIO PROFILE:
Voice: Professional, friendly software developer and educator.
Accent: Clear, neutral American accent.
Cadence: Calm, articulate, and engaging; conversational without hype.

SCENE:
Setting: Quiet recording studio, close-mic screencast narration with clean room tone and zero echo.

DIRECTOR'S NOTES:
Keep the delivery conversational and factual; deliberate pause after feature titles; enunciate technical terms clearly without rushing. Read setting names and values exactly as written ("count equals five, random equals true, sort equals true"). Use <long pause> between sections.

TRANSCRIPT:
[warmly] Welcome. In this video we take a complete, fact-based tour of the Notes Reviewer plugin for Amplenote. It runs a simple three-step review cycle for your whole notebook: Analyze, Report, and Decide.
<long pause>

[clear enunciate] First, settings. There are two. The first controls the daily-jot report, and it is a single combined setting with three entries. You write values like count equals five, random equals true, sort equals true. Count is how many notes to pull, from one to twenty-five. Random shuffles the candidates, and sort puts untagged notes first. You may set any subset; anything left out uses the defaults: five notes, random on, untagged first. Values above twenty-five are clamped to twenty-five, and invalid entries are flagged when you save the settings. The second setting adds extra tags that allow Decide to run from notes carrying them, on top of the always-allowed reports tag.
<long pause>

[warmly] Step one is Analyze. From the plugin actions menu, choose Analyze, then pick whether to group your notes by creation date or by last-modified date. The plugin builds a month-by-year pivot table of your reviewable notes and creates a new report note containing that table. Inside that report note you will find a Notes Reviewer Report expression, ready to click for step two.
<long pause>

[clear enunciate] Step two is Report. Click that expression inside the report note. You can roll the dice with the I'm Feeling Lucky checkbox for random picks from any month, or uncheck it and type a month and year, like one dash two thousand twenty-four, to review a specific period. An optional override judges the month by creation date instead of last-modified date. Include Tags keeps only notes carrying any of the tags you pick, and Exclude Tags drops notes carrying any of yours. Parent tags match their children, so work also matches work slash project, and exclusion always wins. Finally, choose how many notes to pull, between five and twenty-five, default five, and whether to sort untagged notes first. The plugin inserts the shortlist table first, and only then tags those notes as inbox.
<long pause>

[warmly] There is also a daily-jot variant of step two. Run Report from your daily jot note, and it skips the prompt entirely, using your Jot Option setting instead. A run line at the top of the inserted table records exactly which settings were in effect.
<long pause>

[clear enunciate] Step three is Decide. Hover any note link inside a report note, and invoke Decide. The button only appears inside report notes, or notes carrying a tag you configured, so it cannot fire accidentally from arbitrary notes. Pick Keep, Discard, or Review, add a comment explaining why, and the plugin swaps the old review tags for the new decision tag. Or leave the decision empty, choose No Decision, and simply retag the note: previous review tags are replaced and the note gets the moved tag. Either way, your comment is inserted with the applied tags as an audit line at the top of the report note. One important promise: Discard only applies a tag. This plugin never deletes your notes. For safety, Decide also refuses to run on a report note itself, so its checkpoint tag can never be stripped by accident. And if a note is shared or read-only and tagging fails, you get an honest alert instead of a fake success.
<long pause>

[warmly] Finally, the Decide colon Set Report Tag action. Run it to allow Decide from other notes, for example your daily-jot notes. The picker reopens pre-filled with your saved tags, so removing one is simply deselecting it. And if your client cannot save settings, it tells you plainly instead of pretending the save worked.
<long pause>

[clear enunciate] To wrap up. Analyze shows you where your notes pile up. Report builds a humane shortlist. Decide records keep, discard, or review, with an audit trail you can trust. The plugin is available from the Amplenote Plugin Marketplace, and the repository and full documentation are linked in the description below. Thanks for watching.
<long pause>
```

---

## 3. Walkthrough Script

### Introduction & Overview

[warmly] Welcome. In this video we take a complete, fact-based tour of the Notes Reviewer plugin for Amplenote. <short pause> It runs a simple three-step review cycle for your whole notebook: Analyze, Report, and Decide. <long pause>

**TL;DR:** A human-in-the-loop workflow for periodically reviewing your notebook — trends first, then a shortlist, then a recorded decision per note.

### Settings & Configuration Overview

[clear enunciate] First, settings. There are two. <short pause> The first controls the daily-jot report, and it is a single combined setting with three entries. <short pause> You write values like count equals five, random equals true, sort equals true. <short pause> Count is how many notes to pull, from one to twenty-five. <short pause> Random shuffles the candidates, and sort puts untagged notes first. <short pause> You may set any subset; anything left out uses the defaults: five notes, random on, untagged first. <short pause> Values above twenty-five are clamped to twenty-five, and invalid entries are flagged when you save the settings. <short pause> The second setting adds extra tags that allow Decide to run from notes carrying them, on top of the always-allowed reports tag. <long pause>

**TL;DR:** One combined Jot setting (`count` / `random` / `sort`, any subset, defaults 5 / true / true) plus a Decide checkpoint-tag setting.

### Step 1 — Analyze

[warmly] Step one is Analyze. <short pause> From the plugin actions menu, choose Analyze, then pick whether to group your notes by creation date or by last-modified date. <short pause> The plugin builds a month-by-year pivot table of your reviewable notes and creates a new report note containing that table. <short pause> Inside that report note you will find a Notes Reviewer Report expression, ready to click for step two. <long pause>

**TL;DR:** Analyze turns your notebook into a month × year trend table inside a fresh, tagged report note.

### Step 2 — Report

[clear enunciate] Step two is Report. <short pause> Click that expression inside the report note. <short pause> You can roll the dice with the I'm Feeling Lucky checkbox for random picks from any month, or uncheck it and type a month and year, like one dash two thousand twenty-four, to review a specific period. <short pause> An optional override judges the month by creation date instead of last-modified date. <short pause> Include Tags keeps only notes carrying any of the tags you pick, and Exclude Tags drops notes carrying any of yours. <short pause> Parent tags match their children, so work also matches work slash project, and exclusion always wins. <short pause> Finally, choose how many notes to pull, between five and twenty-five, default five, and whether to sort untagged notes first. <short pause> The plugin inserts the shortlist table first, and only then tags those notes as inbox. <long pause>

**TL;DR:** Lucky randomness or a targeted month-year, filtered by hierarchy-aware include/exclude tags — delivered first, tagged inbox second.

### Daily-Jot Report Variant

[warmly] There is also a daily-jot variant of step two. <short pause> Run Report from your daily jot note, and it skips the prompt entirely, using your Jot Option setting instead. <short pause> A run line at the top of the inserted table records exactly which settings were in effect. <long pause>

**TL;DR:** Same shortlist, zero prompt — your Jot Option setting drives it, and the run line proves which settings were used.

### Step 3 — Decide

[clear enunciate] Step three is Decide. <short pause> Hover any note link inside a report note, and invoke Decide. <short pause> The button only appears inside report notes, or notes carrying a tag you configured, so it cannot fire accidentally from arbitrary notes. <short pause> Pick Keep, Discard, or Review, add a comment explaining why, and the plugin swaps the old review tags for the new decision tag. <short pause> Or leave the decision empty, choose No Decision, and simply retag the note: previous review tags are replaced and the note gets the moved tag. <short pause> Either way, your comment is inserted with the applied tags as an audit line at the top of the report note. <short pause> One important promise: Discard only applies a tag. This plugin never deletes your notes. <short pause> For safety, Decide also refuses to run on a report note itself, so its checkpoint tag can never be stripped by accident. <short pause> And if a note is shared or read-only and tagging fails, you get an honest alert instead of a fake success. <long pause>

**TL;DR:** Keep, discard, or review — or retag only — with your reasoning preserved as an audit line; the plugin only ever applies tags.

### Decide: Set Report Tag

[warmly] Finally, the Decide colon Set Report Tag action. <short pause> Run it to allow Decide from other notes, for example your daily-jot notes. <short pause> The picker reopens pre-filled with your saved tags, so removing one is simply deselecting it. <short pause> And if your client cannot save settings, it tells you plainly instead of pretending the save worked. <long pause>

**TL;DR:** A pre-filled tag picker that extends the Decide checkpoint to notes you choose — honestly reported if saving fails.

### Conclusion & Wrap-Up

[clear enunciate] To wrap up. <short pause> Analyze shows you where your notes pile up. Report builds a humane shortlist. Decide records keep, discard, or review, with an audit trail you can trust. <short pause> The plugin is available from the Amplenote Plugin Marketplace, and the repository and full documentation are linked in the description below. <short pause> Thanks for watching. <long pause>

**TL;DR:** Trends → shortlist → decision, with an audit trail — all tag-based, nothing deleted.

---

## 4. Maintainer Code Walkthrough (Optional — Separate Video/Section)

For a maintainer audience only; keep this out of the user-facing video.

- **Entry point:** `note-reviewer.js` wires `appOption` (Analyze, Decide: Set Report Tag), `insertText` (Report), `dailyJotOption` (Report), `linkOption` Decide in `{check, run}` form, and `validateSettings` — delegating to the `lib/features/` barrel.
- **Isolation rule:** all `app.*` calls live in `lib/api/` (dialog/settings, notes, tags); `lib/utils/` and `lib/ui/` are pure, and `features/` only orchestrates.
- **Shared selection:** Report and daily-jot both call the pure `selectNotes()` pipeline (month-year → hierarchy-aware tag filters → shuffle → untagged-first → limit), with a single `getJotOptionsSetting()` resolving combined → legacy → defaults.
- **Decide safety order:** checkpoint guard → URL allowlist → anchored UUID → target exists → refuse report-note targets → prompt → decision allowlist/conflict/empty guards → tag mutations → conditional audit. Discard is tag-only by design.
- **Build:** `node esbuild.js 07` from the repo root produces the IIFE-wrapped `build/note-reviewer.compiled.js` (37,912 bytes at v0.0.35).
- **Tests & audits:** 18 Jest suites / 268 tests (`$env:NODE_OPTIONS="--experimental-vm-modules"; npx jest "anp-07-note-reviewer/test"`), plus `SECURITY.md` and the `ds.md` deep-scan resolution log for the hardening history.
