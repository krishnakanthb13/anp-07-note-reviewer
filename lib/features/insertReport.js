import {
  ALERT_CANCELLED,
  ALERT_INVALID_MONTH_YEAR,
  ALERT_INVALID_NUMBER_OF_NOTES,
  ALERT_WORKING,
  DEFAULT_NUMBER_OF_NOTES,
} from "../constants.js";
import {
  alertError,
  alertUser,
  notifyUser,
  promptUser,
  replaceSelection,
} from "../api/dialogService.js";
import { fetchReviewableNotes } from "../api/noteService.js";
import { addInboxTagToNotes } from "../api/tagService.js";
import {
  formatAuditDate,
  isValidMonthYear,
  isValidNotesCount,
  selectNotes,
  toArray,
} from "../utils/index.js";
import { REPORT_PROMPT_TITLE, buildReportPrompt } from "../ui/prompts.js";
import {
  buildInputSummary,
  buildInsertReportText,
  buildNotesMarkdownTable,
  buildTagFailureAlert,
} from "../ui/templates.js";

/**
 * Step 2 - Review: Report (insertText).
 * Prompts for lucky/month-year/count options, validates them, selects
 * notes, and delivers the table. The selected notes are tagged inbox only
 * after the report has been delivered.
 * @param {object} app
 * @returns {Promise<string>} Markdown to insert when the host cannot replace
 *   the selection; "" when the report was inserted into the editor.
 */
export async function handleInsertReport(app) {
  try {
    return await insertReport(app);
  } catch (error) {
    await alertError(app, error);
    return "";
  }
}

/**
 * Report workflow body: prompts, validates before the working alert,
 * selects notes, and delivers the table before inbox tagging.
 * @param {object} app
 * @returns {Promise<string>} Markdown for Amplenote to insert when the
 *   host cannot replace the selection; "" when the report was inserted
 *   into the editor, or on cancel/invalid input.
 */
async function insertReport(app) {
  // Prompt the user for how they want to proceed with the report
  const result = await promptUser(
    app,
    REPORT_PROMPT_TITLE,
    buildReportPrompt(),
  );

  // If the result is falsy, the user has canceled the operation
  if (!result) {
    await alertUser(app, ALERT_CANCELLED);
    return "";
  }

  // Positional order matches buildReportPrompt(): lucky, month-year,
  // created-date override, include tags, exclude tags, number of
  // notes, sort-by-untagged.
  const [
    rawGetLucky,
    rawMonthYear,
    rawOverrideModified,
    includeTags,
    excludeTags,
    rawNumberOfNotes,
    rawSortUntagged,
  ] = toArray(result);

  // Normalize prompt shapes: checkboxes become booleans (undefined counts as
  // unchecked) and strings are trimmed before validation.
  const getLucky = Boolean(rawGetLucky);
  const overrideModified = Boolean(rawOverrideModified);
  const sortUntagged = Boolean(rawSortUntagged);
  const monthyearNumber = String(rawMonthYear ?? "").trim();
  const numberOfNotesInput =
    String(rawNumberOfNotes ?? "").trim() || DEFAULT_NUMBER_OF_NOTES;

  // Validate before the "Working on it..." alert so invalid input fails fast.
  if (!isValidMonthYear(monthyearNumber) && !getLucky) {
    await alertUser(app, ALERT_INVALID_MONTH_YEAR);
    return "";
  }
  if (!isValidNotesCount(numberOfNotesInput)) {
    await alertUser(app, ALERT_INVALID_NUMBER_OF_NOTES);
    return "";
  }

  notifyUser(app, ALERT_WORKING);

  const notes = await fetchReviewableNotes(app);
  const selectedNotes = selectNotes(notes, {
    monthYear: getLucky ? "" : monthyearNumber,
    overrideModified,
    includeTags,
    excludeTags,
    lucky: getLucky,
    sortUntagged,
    limit: numberOfNotesInput,
  });

  const markdownTable = buildNotesMarkdownTable(selectedNotes);
  const inputSummary = buildInputSummary({
    getLucky,
    numberOfNotes: numberOfNotesInput,
    sortUntagged,
    monthyearNumber,
    overrideModified,
    includeTags,
    excludeTags,
  });
  const resultText = buildInsertReportText({
    fDate: formatAuditDate(new Date()),
    inputSummary,
    markdownTable,
  });

  // Prefer the editor selection when the host provides one. If that fails,
  // return the text so Amplenote can insert it in place of the expression
  // (the documented insertText contract).
  if (typeof app.context?.replaceSelection === "function") {
    try {
      const replacementApplied = await replaceSelection(app, resultText);
      if (replacementApplied !== false) {
        await tagSelectedNotes(app, selectedNotes);
        return "";
      }
    } catch (error) {
      // Selection context disappeared: fall back to the returned text.
      console.error(error);
    }
  }

  await tagSelectedNotes(app, selectedNotes);
  return resultText;
}

/**
 * Adds the inbox tag to the selected notes and warns about failures.
 * @param {object} app
 * @param {Array<object>} notes
 * @returns {Promise<void>}
 */
async function tagSelectedNotes(app, notes) {
  const failedNotes = await addInboxTagToNotes(app, notes);
  if (failedNotes.length) {
    await alertUser(app, buildTagFailureAlert(failedNotes.length));
  }
}
