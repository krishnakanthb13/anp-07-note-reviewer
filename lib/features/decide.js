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

/**
 * Resolves whether Decide may run from the containing note: the note
 * must carry the reports tag (created by Analyze) or any tag configured
 * in the "Decide: Report Note Tag" setting (e.g. a daily-jot tag).
 * @param {object} app
 * @returns {Promise<{reportNoteUUID: string, allowedReportTags: Array<string>, allowed: boolean}>}
 */
async function resolveDecideContext(app) {
  // The String UUID of the note the plugin action was invoked from
  const reportNoteUUID = getContextNoteUUID(app);
  const allowedReportTags = parseAllowedReportTags(
    getDecideReportTagsSetting(app),
  );
  const reportNote = reportNoteUUID
    ? await findNoteByUuid(app, reportNoteUUID)
    : null;
  return {
    reportNoteUUID,
    allowedReportTags,
    allowed: isReportNote(reportNote, allowedReportTags),
  };
}

/**
 * linkOption visibility check: Amplenote hides the Decide button
 * unless this returns truthy. Shown only on Amplenote note links
 * inside a report note (see resolveDecideContext). Lookup failures
 * fail closed (hidden) instead of throwing during popup rendering.
 * @param {object} app
 * @param {object} link - link the action would run on ({ href })
 * @returns {Promise<boolean>}
 */
export async function checkDecide(app, link) {
  if (!isAmplenoteNoteUrl(link?.href || "")) {
    return false;
  }
  try {
    const { allowed } = await resolveDecideContext(app);
    return allowed;
  } catch (error) {
    console.error(error);
    return false;
  }
}

async function decideLink(app, link) {
  // Defense-in-depth: checkDecide hides the option outside report
  // notes, but re-verify here in case the note's tags changed between
  // the popup rendering and the click (or the handler is invoked
  // programmatically).
  const { reportNoteUUID, allowedReportTags, allowed } =
    await resolveDecideContext(app);
  if (!allowed) {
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
