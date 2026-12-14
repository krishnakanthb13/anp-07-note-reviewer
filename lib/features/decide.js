import {
  ALERT_CANCELLED,
  ALERT_DECISION_WITH_TAGS,
  ALERT_NOT_AMPLENOTE_URL,
  ALERT_NO_UUID_FOUND,
  ALERT_TARGET_NOT_FOUND,
  NOTE_URL_PREFIX,
} from "../constants.js";
import {
  alertError,
  alertUser,
  getContextNoteUUID,
  getDecideReportTagsSetting,
  promptUser,
} from "../api/dialogService.js";
import { findNoteByUuid, insertContentIntoNote } from "../api/noteService.js";
import { applyDecideTags } from "../api/tagService.js";
import { formatAuditDate } from "../utils/dateUtils.js";
import {
  escapeMarkdownText,
  extractUuidFromUrl,
  isAmplenoteNoteUrl,
  isReportNote,
  parseAllowedReportTags,
} from "../utils/noteUtils.js";
import { DECIDE_PROMPT_TITLE, buildDecidePrompt } from "../ui/prompts.js";
import { buildAuditText, buildNotReportNoteAlert } from "../ui/templates.js";

/**
 * Step 3 - Review: Decide (linkOption).
 * Prompts for a review decision / tags / comment for the linked note,
 * applies the tags, and appends an audit line to the report note.
 * @param {object} app
 * @param {object} link - link the action was invoked on ({ href })
 * @returns {Promise<void>}
 */
export async function handleDecide(app, link) {
  try {
    await decideLink(app, link);
  } catch (error) {
    await alertError(app, error);
  }
}

async function decideLink(app, link) {
  // The String UUID of the note the plugin action was invoked from
  const reportNoteUUID = getContextNoteUUID(app);

  // Decide only works on links inside a report note (created by Analyze
  // with the reports tag, plus any tag configured in the
  // "Decide: Report Note Tag" setting, e.g. a daily-jot tag) - abort
  // before prompting otherwise
  const allowedReportTags = parseAllowedReportTags(
    getDecideReportTagsSetting(app),
  );
  const reportNote = reportNoteUUID
    ? await findNoteByUuid(app, reportNoteUUID)
    : null;
  if (!isReportNote(reportNote, allowedReportTags)) {
    alertUser(app, buildNotReportNoteAlert(allowedReportTags));
    return;
  }

  // Prompting the user to enter filter criteria
  const result = await promptUser(
    app,
    DECIDE_PROMPT_TITLE,
    buildDecidePrompt(),
  );

  // Check if the user cancelled the operation
  if (!result) {
    alertUser(app, ALERT_CANCELLED);
    return;
  }

  // Destructuring user inputs
  const [decisionTagName, multiTag, singleTag, noteComment] = result;

  // Check if the user cancelled the operation
  if ((multiTag || singleTag) && decisionTagName) {
    alertUser(app, ALERT_DECISION_WITH_TAGS);
    return;
  }

  // Get the link from the Link
  const decideUrl = link.href || "";

  if (!isAmplenoteNoteUrl(decideUrl)) {
    alertUser(app, ALERT_NOT_AMPLENOTE_URL);
    return;
  }

  // Extract the UUID using match
  const decideUUID = extractUuidFromUrl(link.href);
  if (!decideUUID) {
    alertUser(app, ALERT_NO_UUID_FOUND);
    return;
  }

  // Verify the linked note exists before mutating any tags
  const targetNote = await findNoteByUuid(app, decideUUID);
  if (!targetNote) {
    alertUser(app, ALERT_TARGET_NOT_FOUND);
    return;
  }

  // Apply/remove tags on the decided note
  const addedTags = await applyDecideTags(app, decideUUID, {
    decisionTagName,
    multiTag,
    singleTag,
  });

  // Audit Reporting
  const currentDate = new Date();
  const formattedDate = formatAuditDate(currentDate);

  const noteName = `[${escapeMarkdownText(targetNote.name)}](${NOTE_URL_PREFIX}${decideUUID})`;

  const addedTagsArray = Array.from(addedTags);

  const textFinal = buildAuditText({
    formattedDate,
    noteName,
    fTagsArray: addedTagsArray,
    noteComment,
  });

  // Insert the formatted text into the selected note
  await insertContentIntoNote(app, reportNoteUUID, textFinal);
}
