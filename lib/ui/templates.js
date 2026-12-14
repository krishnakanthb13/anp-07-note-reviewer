import {
  HORIZONTAL_LINE,
  MARK_COLOR_DATE,
  MARK_COLOR_STEP,
  MARK_CYCLE_DATE,
  MARK_CYCLE_STEP,
  NOTE_URL_PREFIX,
} from "../constants.js";
import { formatDateTime } from "../utils/dateUtils.js";
import { escapeMarkdownText } from "../utils/noteUtils.js";

/**
 * Pure markdown/HTML string builders (no app calls, no side effects).
 * Template text is preserved verbatim from the original plugin.
 */

/**
 * Builds the notes markdown table (Name | Created | Updated | Tags).
 * @param {Array<object>} notes
 * @returns {string}
 */
export function buildNotesMarkdownTable(notes) {
  const tableHeader =
    "| Notes | Created_On | Updated_On | Tags |\n|---|---|---|---|";

  const noteRows = notes.map(
    (note) =>
      `|[${escapeMarkdownText(note.name || "Untitled Note")}](${NOTE_URL_PREFIX}${note.uuid})|${formatDateTime(note.created)}|${formatDateTime(note.updated)}|${note.tags}|`,
  );

  const noteRowsString = noteRows.join("\n");

  return `${tableHeader}\n${noteRowsString}`;
}

/**
 * Builds the insertText Report input-summary block.
 * @param {object} selections - { getLucky, numberOfNotes, sortUntagged, monthyearNumber, overrideModified }
 * @returns {string}
 */
export function buildInputSummary(selections) {
  const {
    getLucky,
    numberOfNotes,
    sortUntagged,
    monthyearNumber,
    overrideModified,
  } = selections;
  return `
> **Input Selections:**
> - Get Lucky!: ${escapeMarkdownText(getLucky || "None")}.
> - Number of Notes (Default:5): ${escapeMarkdownText(numberOfNotes || "None")}.
> - Sort by Tags (Untagged first): ${escapeMarkdownText(sortUntagged || "None")}.
> - Filter used on Month-Year: ${escapeMarkdownText(monthyearNumber || "None")}.
> - Sort by Created Date: ${escapeMarkdownText(overrideModified || "None")}.
`;
}

/**
 * Builds the Analyze report-note content.
 * @param {object} params - { fDate, dateField, markdownTable }
 * @returns {string}
 */
export function buildAnalysisReportText({ fDate, dateField, markdownTable }) {
  const hLine = HORIZONTAL_LINE;
  return `
${hLine}

### *<mark>Expand to Read more: Details on [Analysis Report: Count of Notes (Table)]</mark>* <!-- {"collapsed":true} -->

> **Review: Analyze** - Run on <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">**${fDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, with Selected option: <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">**${dateField} date**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>.
- <mark style="color:${MARK_COLOR_STEP};">**Step 1:**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Identify Note Trends <mark style="color:${MARK_COLOR_STEP};">[Review: Analyze!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. To understand your note-taking patterns, analyze the provided Pivot Table. <!-- {"indent":2} -->
        1. This table summarizes your notes (excluding standard review tags) by year and month, showing the number of notes created or modified.
        1. **Focus on High-Activity Periods:** Start by identifying the year and month with the highest number of notes. This will help you pinpoint your most active note-taking periods for deeper analysis.
        1. If you prefer a broader overview, proceed to Step 2 without selecting a specific timeframe.

${markdownTable}

### *<mark>Expand to Read more: Details on [How to Get: List of Notes]</mark>* <!-- {"collapsed":true} -->

- <mark style="color:${MARK_COLOR_STEP};">**Step 2:**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Generate Note Report <mark style="color:${MARK_COLOR_STEP};">[Review: Report!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. To generate the report, hover your mouse pointer at the end of this line and select the desired option from the pop-up menu.
        1. To create a list of notes for review, use the following options:
            1. **Quick Start:** Click "I am feeling lucky!" for a random selection of 5 notes.
            1. **Custom Report:**
                1. Specify the desired number of notes (between 5 and 25).
                1. Check "Sort by Untagged Notes" to prioritize untagged items.
                1. Filter by month and year using the format from the Pivot Table.
                1. Check "Override to Created Date" to view notes based on creation date instead of last modified date.

${hLine}

{Notes Reviewer: Report
 
`;
}

/**
 * Builds the daily-jot Report content.
 * @param {object} params - { fDate, markdownTable }
 * @returns {string}
 */
export function buildDailyJotReportText({ fDate, markdownTable }) {
  const hLine = HORIZONTAL_LINE;
  return `
### *<mark>Expand to Read more: Details on [How to Use: List of Notes]</mark>* <!-- {"collapsed":true} -->

> **Review: Report** - Run on <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">**${fDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>,

- <mark style="color:${MARK_COLOR_STEP};">**Next Step:**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Review and Categorize Notes <mark style="color:${MARK_COLOR_STEP};">[Review: Decide!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. **Review Each Note:** Click on each note link to access its content. Evaluate its importance and relevance.<!-- {"indent":2} -->
        1. **Make a Decision:** Once reviewed, use the "Notes Reviewer: Decide!" button to select one of the following options:
            1. **Keep:** Preserve the note for future reference.
            1. **Discard:** Delete the note permanently.
            1. **Review:** Flag the note for another review later.
            1. **Add Tags (Optional):** If necessary, manually add tags to the note for better organization.
            1. **Provide Context:** Briefly explain your decision to help you remember the reasoning behind it in the future.
        1. **Start with an Audit:** Begin by reviewing the audit log at the top of the page to track your progress.

${hLine} 

${markdownTable}

${hLine} 
`;
}

/**
 * Builds the insertText Report content (replaces the current selection).
 * @param {object} params - { fDate, inputSummary, markdownTable }
 * @returns {string}
 */
export function buildInsertReportText({ fDate, inputSummary, markdownTable }) {
  const hLine = HORIZONTAL_LINE;
  return `
### *<mark>Expand to Read more: Details on [How to Use: List of Notes]</mark>* <!-- {"collapsed":true} -->

> **Review: Report** - Run on <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">**${fDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, with Selected options:

${inputSummary}

- <mark style="color:${MARK_COLOR_STEP};">**Step 3:**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Review and Categorize Notes <mark style="color:${MARK_COLOR_STEP};">[Review: Decide!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. **Review Each Note:** Click on each note link to access its content. Evaluate its importance and relevance.<!-- {"indent":2} -->
        1. **Make a Decision:** Once reviewed, use the "Notes Reviewer: Decide!" button to select one of the following options:
            1. **Keep:** Preserve the note for future reference.
            1. **Discard:** Delete the note permanently.
            1. **Review:** Flag the note for another review later.
            1. **Add Tags (Optional):** If necessary, manually add tags to the note for better organization.
            1. **Provide Context:** Briefly explain your decision to help you remember the reasoning behind it in the future.
        1. **Start with an Audit:** Begin by reviewing the audit log at the top of the page to track your progress.

${hLine} 

${markdownTable}

${hLine} 
`;
}

/**
 * Builds the Decide audit line inserted into the report note.
 * @param {object} params - { formattedDate, noteName, fTagsArray, noteComment }
 * @returns {string}
 */
export function buildAuditText({
  formattedDate,
  noteName,
  fTagsArray,
  noteComment,
}) {
  const safeTags = (Array.isArray(fTagsArray) ? fTagsArray : [fTagsArray])
    .filter((tag) => tag != null)
    .map((tag) => escapeMarkdownText(tag))
    .join(",");
  const safeComment = escapeMarkdownText(noteComment);
  return `
> Review: Decide (Audit) - Notes: On <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">**${formattedDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, The Note Titled: **${noteName}** underwent a review decision process. The tag: <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">[**${safeTags}**]<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark> was/were added. With comments: <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">[**${safeComment}**]<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>.
`;
}

/**
 * Builds the alert shown when Decide runs from a note without an allowed
 * report tag.
 * @param {Array<string>} allowedTags
 * @returns {string}
 */
export function buildNotReportNoteAlert(allowedTags) {
  return `Operation has been cancelled. Review: Decide can only be used from a note tagged with one of: ${allowedTags.join(", ")}. Tata! Bye Bye! Cya!`;
}

/**
 * Builds the confirmation shown after updating the Decide report-tag setting.
 * @param {Array<string>} allowedTags
 * @returns {string}
 */
export function buildReportTagsUpdatedAlert(allowedTags) {
  return `Decide can now run from notes tagged with: ${allowedTags.join(", ")}.`;
}
