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
  promptUser,
  replaceSelection,
} from "../api/dialogService.js";
import { fetchReviewableNotes } from "../api/noteService.js";
import { addInboxTagToNotes } from "../api/tagService.js";
import {
  filterByMonthYear,
  filterByTags,
  isValidMonthYear,
  isValidNotesCount,
  limitNotes,
  shuffleArray,
  sortByUntaggedFirst,
} from "../utils/noteUtils.js";
import { REPORT_PROMPT_TITLE, buildReportPrompt } from "../ui/prompts.js";
import {
  buildInputSummary,
  buildInsertReportText,
  buildNotesMarkdownTable,
} from "../ui/templates.js";

/**
 * Step 2 - Review: Report (insertText).
 * Prompts for lucky/month-year/count options, validates them, selects
 * notes, tags them inbox, and replaces the selection with the table.
 * @param {object} app
 * @returns {Promise<void>}
 */
export async function handleInsertReport(app) {
  try {
    await insertReport(app);
  } catch (error) {
    await alertError(app, error);
  }
}

async function insertReport(app) {
  // Prompt the user for how they want to proceed with the report
  const result = await promptUser(
    app,
    REPORT_PROMPT_TITLE,
    buildReportPrompt(),
  );

  // If the result is falsy, the user has canceled the operation
  if (!result) {
    alertUser(app, ALERT_CANCELLED);
    return;
  }
  alertUser(app, ALERT_WORKING);

  // Positional order matches buildReportPrompt(): lucky, month-year,
  // created-date override, include tags, exclude tags, number of
  // notes, sort-by-untagged.
  const [
    getLucky,
    monthyearNumber,
    overrideModified,
    includeTags,
    excludeTags,
    numberOfNotes,
    sortUntagged,
  ] = result;

  // Handling Manually (numberOfNotes can be left blank!)
  const numberOfNotesInput = numberOfNotes || DEFAULT_NUMBER_OF_NOTES;

  // Validate the Month-Year input if "feeling Lucky" is not selected
  if (!isValidMonthYear(monthyearNumber) && !getLucky) {
    await alertUser(app, ALERT_INVALID_MONTH_YEAR);
    return;
  }

  // Validate the number of notes input - Handled Manually (Below is Just for limiting!)
  if (!isValidNotesCount(numberOfNotesInput)) {
    await alertUser(app, ALERT_INVALID_NUMBER_OF_NOTES);
    return;
  }

  let notes = await fetchReviewableNotes(app);

  if (getLucky === false && monthyearNumber) {
    // Filter notes based on month-year combo
    notes = filterByMonthYear(notes, monthyearNumber, overrideModified);
    // Default shuffle - Regardless the user selects getLucky
    shuffleArray(notes);
  }

  if (getLucky) {
    // Randomly shuffle the notes
    shuffleArray(notes);
  }

  // Tag include/exclude filters apply in both lucky and month-year modes
  notes = filterByTags(notes, includeTags, excludeTags);

  if (sortUntagged) {
    // Sort notes by whether they are untagged
    sortByUntaggedFirst(notes);
  }

  // Limit the number of notes
  notes = limitNotes(notes, numberOfNotesInput);

  // Adding Inbox Tag for all the final resulted notes
  await addInboxTagToNotes(app, notes);

  const markdownTable = buildNotesMarkdownTable(notes);

  const currentDate = new Date();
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
    fDate: currentDate,
    inputSummary,
    markdownTable,
  });

  await replaceSelection(app, resultText);
}
