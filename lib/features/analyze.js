import { ALERT_CANCELLED, ALERT_WORKING, TAG_REPORTS } from "../constants.js";
import {
  alertError,
  alertUser,
  notifyUser,
  promptUser,
} from "../api/dialogService.js";
import {
  createNoteWithContent,
  fetchReviewableNotes,
} from "../api/noteService.js";
import {
  buildPivotTable,
  buildTimestampedNoteName,
  formatAuditDate,
  generatePivotMarkdownTable,
  toScalar,
} from "../utils/index.js";
import { ANALYZE_PROMPT_TITLE, buildAnalyzePrompt } from "../ui/prompts.js";
import { buildAnalysisReportText } from "../ui/templates.js";

/**
 * Step 1 - Review: Analyze.
 * Prompts for the date field, builds the month x year pivot table of
 * reviewable notes, and creates a report note holding the table.
 * @param {object} app
 * @returns {Promise<void>}
 */
export async function handleAnalyze(app) {
  try {
    await analyzeNotes(app);
  } catch (error) {
    await alertError(app, error);
  }
}

/**
 * Analyze workflow body: prompts for the date field (allowlisted to
 * "created"/"updated"), builds the pivot of reviewable notes, and creates
 * the report note. Errors propagate to handleAnalyze.
 * @param {object} app
 * @returns {Promise<void>}
 */
async function analyzeNotes(app) {
  // Prompt the user for how they want to proceed with the analysis
  const result = await promptUser(
    app,
    ANALYZE_PROMPT_TITLE,
    buildAnalyzePrompt(),
  );

  // If the result is falsy, the user has canceled the operation
  if (!result) {
    await alertUser(app, ALERT_CANCELLED);
    return;
  }
  notifyUser(app, ALERT_WORKING);

  // Allowlist the radio value; an unexpected shape must not bucket every
  // note under an undefined date field.
  const dateField = toScalar(result) === "created" ? "created" : "updated";

  const notes = await fetchReviewableNotes(app);

  // Create the pivot table and generate the Markdown table
  const pivotTable = buildPivotTable(notes, dateField);
  const markdownTable = generatePivotMarkdownTable(pivotTable);

  // Generate the filename based on the current date and time
  const filename = buildTimestampedNoteName();
  const currentDate = formatAuditDate(new Date());
  const resultText = buildAnalysisReportText({
    fDate: currentDate,
    dateField,
    markdownTable,
  });

  // Create a new note - to hold the Analysis report and also the To be Reviewed Notes!!!
  const reportTags = [TAG_REPORTS];
  await createNoteWithContent(app, filename, reportTags, resultText);
}
