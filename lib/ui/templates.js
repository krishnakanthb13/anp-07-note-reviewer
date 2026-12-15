import {
  DEFAULT_NUMBER_OF_NOTES,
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
 * Template text originates from the original plugin, finetuned for
 * accuracy (prompt-order guidance, discard/tag wording, summary labels).
 */

/**
 * Builds the notes markdown table (Name | Created | Updated | Tags).
 * @param {Array<object>} notes
 * @returns {string}
 */
export function buildNotesMarkdownTable(notes) {
  const tableHeader =
    "| Notes | Created_On | Updated_On | Tags |\n|---|---|---|---|";

  const noteRows = notes.map((note) => {
    const tags = Array.isArray(note.tags) ? note.tags.join(",") : "";
    return `|[${escapeMarkdownText(note.name || "Untitled Note")}](${NOTE_URL_PREFIX}${note.uuid})|${escapeMarkdownText(formatDateTime(note.created))}|${escapeMarkdownText(formatDateTime(note.updated))}|${escapeMarkdownText(tags)}|`;
  });

  const noteRowsString = noteRows.join("\n");

  return `${tableHeader}\n${noteRowsString}`;
}

/**
 * Builds the insertText Report input-summary block.
 * @param {object} selections - { getLucky, numberOfNotes, sortUntagged, monthyearNumber, overrideModified, includeTags, excludeTags }
 * @returns {string}
 */
export function buildInputSummary(selections) {
  const {
    getLucky,
    numberOfNotes,
    sortUntagged,
    monthyearNumber,
    overrideModified,
    includeTags,
    excludeTags,
  } = selections;
  const yesNo = (value) => (value ? "Yes" : "No");
  const displayValue = (value) => {
    if (Array.isArray(value)) {
      return value.length ? value.join(",") : "None";
    }
    return value || "None";
  };
  return `
> **Input Selections:**
> - Feeling Lucky!: ${escapeMarkdownText(yesNo(getLucky))}.
> - Filter used on Month-Year: ${escapeMarkdownText(displayValue(monthyearNumber))}.
> - Override to Created Date: ${escapeMarkdownText(yesNo(overrideModified))}.
> - Include Tags: ${escapeMarkdownText(displayValue(includeTags))}.
> - Exclude Tags: ${escapeMarkdownText(displayValue(excludeTags))}.
> - Number of Notes (Default:5): ${escapeMarkdownText(displayValue(numberOfNotes))}.
> - Sort by Untagged Notes first: ${escapeMarkdownText(yesNo(sortUntagged))}.
`;
}

/**
 * Builds the Analyze report-note content.
 * @param {object} params - { fDate, dateField, markdownTable } where fDate is
 *   an already-formatted date string
 * @returns {string}
 */
export function buildAnalysisReportText({ fDate, dateField, markdownTable }) {
  const hLine = HORIZONTAL_LINE;
  return `
${hLine}

### *<mark>Expand to Read more: Details on [Analysis Report: Count of Notes (Table)]</mark>* <!-- {"collapsed":true} -->

> **Review: Analyze** - Run on <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">**${fDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, with Selected option: <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">**${dateField} date**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>.
- <mark style="color:${MARK_COLOR_STEP};">**Step 1:**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Identify Note Trends <mark style="color:${MARK_COLOR_STEP};">[Review: Analyze!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. To understand your note-taking patterns, analyze the provided Pivot Table. <!-- {"indent":2} -->
        1. This table summarizes your notes (excluding standard review tags) by year and month, showing the number of notes created or modified.
        1. **Focus on High-Activity Periods:** Start by identifying the year and month with the highest number of notes. This will help you pinpoint your most active note-taking periods for deeper analysis.
        1. If you prefer a broader overview, proceed to Step 2 without selecting a specific timeframe.

${markdownTable}

### *<mark>Expand to Read more: Details on [How to Get: List of Notes]</mark>* <!-- {"collapsed":true} -->

- <mark style="color:${MARK_COLOR_STEP};">**Step 2:**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Generate Note Report <mark style="color:${MARK_COLOR_STEP};">[Review: Report!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. To generate the report, click the "{Notes Reviewer: Report}" plugin link below.
        1. To create a list of notes for review, use the following options:
            1. **Quick Start:** Check "I am feeling Lucky! — random notes from any month" for a random selection (default 5 notes).
            1. **Custom Report:**
                1. Leave it unchecked and type a Month-Year from the Pivot Table (e.g. 1-2024).
                1. Check "Override to Created Date (Month-Year only; default: Last Modified)" to judge the month by creation date instead of last modified date.
                1. Optionally pick Include Tags (only notes carrying any of them) and/or Exclude Tags (skip notes carrying any of them).
                1. Specify the desired number of notes (between 5 and 25).
                1. Check "Sort by Untagged Notes first." to prioritize untagged items.

${hLine}

{Notes Reviewer: Report}
`;
}

/**
 * Shared Decide guidance used by both Report texts; only the step
 * heading differs ("Step 3:" for insertText, "Next Step:" for jot).
 * @param {string} heading
 * @returns {string}
 */
function buildDecideGuidance(heading) {
  return `- <mark style="color:${MARK_COLOR_STEP};">**${heading}**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Review and Categorize Notes <mark style="color:${MARK_COLOR_STEP};">[Review: Decide!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. **Review Each Note:** Click on each note link to access its content. Evaluate its importance and relevance.<!-- {"indent":2} -->
        1. **Make a Decision:** Once reviewed, use the "Notes Reviewer: Decide!" button to select one of the following options:
            1. **Keep:** Preserve the note for future reference.
            1. **Discard:** Tag the note for later deletion — this plugin only applies tags, it never deletes notes.
            1. **Review:** Flag the note for another review later.
            1. **No Decision:** Leave the decision unselected and pick tags below to retag the note instead of deciding.
            1. **Add Tags (Optional):** Apply new tags instead of a decision; all previous review tags are replaced and the note gets the 3-moved tag.
            1. **Provide Context:** Briefly explain your decision to help you remember the reasoning behind it in the future.
        1. **Start with an Audit:** Begin by reviewing the audit log at the top of the page to track your progress.`;
}

/**
 * Builds the daily-jot Report content.
 * @param {object} params - { fDate, markdownTable, numberOfNotes, getLucky, sortUntagged } where
 *   fDate is an already-formatted date string; getLucky/sortUntagged default
 *   to true (the original hardcoded daily-jot behavior) and only describe
 *   the run line — selection itself is the caller's `selectNotes` options.
 * @returns {string}
 */
export function buildDailyJotReportText({
  fDate,
  markdownTable,
  numberOfNotes = DEFAULT_NUMBER_OF_NOTES,
  getLucky = true,
  sortUntagged = true,
}) {
  const hLine = HORIZONTAL_LINE;
  const selectionLabel = getLucky ? "random selection" : "selection";
  const sortLabel = sortUntagged ? "untagged first" : "no untagged priority";
  return `
### *<mark>Expand to Read more: Details on [How to Use: List of Notes]</mark>* <!-- {"collapsed":true} -->

> **Review: Report** - Run on <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">**${fDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, with ${selectionLabel}: ${numberOfNotes} notes, ${sortLabel}.

${buildDecideGuidance("Next Step:")}

${hLine} 

${markdownTable}

${hLine} 
`;
}

/**
 * Builds the insertText Report content (inserted in place of the expression
 * when a selection is unavailable, or replacing the selection otherwise).
 * @param {object} params - { fDate, inputSummary, markdownTable } where
 *   fDate is an already-formatted date string
 * @returns {string}
 */
export function buildInsertReportText({ fDate, inputSummary, markdownTable }) {
  const hLine = HORIZONTAL_LINE;
  return `
### *<mark>Expand to Read more: Details on [How to Use: List of Notes]</mark>* <!-- {"collapsed":true} -->

> **Review: Report** - Run on <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">**${fDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, with Selected options:

${inputSummary}

${buildDecideGuidance("Step 3:")}

${hLine} 

${markdownTable}

${hLine} 
`;
}

/**
 * Builds the Decide audit line inserted at the top of the report note.
 * Tags and comments are escaped (newlines flattened) so crafted text cannot
 * break the audit line; the pre-built note link is passed through as-is.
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
> Review: Decide (Audit) - Notes: On <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">**${formattedDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, The Note Titled: **${noteName}** underwent a review decision process. The tag: <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">[**${safeTags}**]<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark> was/were added. With comments: <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">[**${safeComment}**]<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>.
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

/**
 * Builds the alert shown when one or more tag operations failed (shared tag,
 * read-only note, unavailable tag).
 * @param {Array<string>|number} failedItems - failed tag names or a count
 * @returns {string}
 */
export function buildTagFailureAlert(failedItems) {
  let detail = "";
  if (typeof failedItems === "number") {
    detail = ` (${failedItems})`;
  } else if (Array.isArray(failedItems) && failedItems.length) {
    detail = `: ${failedItems.join(", ")}`;
  }
  return `Some tags could not be applied${detail}. The note may be shared or read-only; please review it.`;
}
