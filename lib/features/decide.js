import {
  ALERT_CANCELLED,
  ALERT_DECISION_WITH_TAGS,
  ALERT_NO_DECISION,
  ALERT_NOT_AMPLENOTE_URL,
  ALERT_NO_UUID_FOUND,
  ALERT_TARGET_IS_REPORT,
  ALERT_TARGET_NOT_FOUND,
  DECISION_TAGS,
  NOTE_URL_PREFIX,
  TAG_REPORTS,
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
import {
  escapeMarkdownText,
  extractUuidFromUrl,
  formatAuditDate,
  isAmplenoteNoteUrl,
  isReportNote,
  parseAllowedReportTags,
  parseTagList,
  toArray,
} from "../utils/index.js";
import { DECIDE_PROMPT_TITLE, buildDecidePrompt } from "../ui/prompts.js";
import {
  buildAuditText,
  buildNotReportNoteAlert,
  buildTagFailureAlert,
} from "../ui/templates.js";

/**
 * Step 3 - Review: Decide (linkOption).
 * Prompts for a review decision / tags / comment for the linked note,
 * applies the tags, and inserts an audit line at the top of the report note.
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

/**
 * Decide workflow body: re-verifies the checkpoint guard, validates the
 * link/target before prompting, applies the chosen tags, and writes the
 * audit line (skipped when no tag could be applied). Errors propagate to
 * handleDecide.
 * @param {object} app
 * @param {object} link - link the action was invoked on ({ href })
 * @returns {Promise<void>}
 */
async function decideLink(app, link) {
  // Defense-in-depth: checkDecide hides the option outside report
  // notes, but re-verify here in case the note's tags changed between
  // the popup rendering and the click (or the handler is invoked
  // programmatically).
  const { reportNoteUUID, allowedReportTags, allowed } =
    await resolveDecideContext(app);
  if (!allowed) {
    await alertUser(app, buildNotReportNoteAlert(allowedReportTags));
    return;
  }

  // Validate the link before prompting so the user never fills out the
  // form for a link Decide cannot act on.
  const decideUrl = link?.href || "";
  if (!isAmplenoteNoteUrl(decideUrl)) {
    await alertUser(app, ALERT_NOT_AMPLENOTE_URL);
    return;
  }

  const decideUUID = extractUuidFromUrl(decideUrl);
  if (!decideUUID) {
    await alertUser(app, ALERT_NO_UUID_FOUND);
    return;
  }

  // Verify the linked note exists before prompting or mutating any tags
  const targetNote = await findNoteByUuid(app, decideUUID);
  if (!targetNote) {
    await alertUser(app, ALERT_TARGET_NOT_FOUND);
    return;
  }
  // Deciding on a report note would strip its 0-reports checkpoint tag.
  if (Array.isArray(targetNote.tags) && targetNote.tags.includes(TAG_REPORTS)) {
    await alertUser(app, ALERT_TARGET_IS_REPORT);
    return;
  }

  // Prompting the user to enter the decision/tags/comment
  const result = await promptUser(
    app,
    DECIDE_PROMPT_TITLE,
    buildDecidePrompt(),
  );

  // Check if the user cancelled the operation
  if (!result) {
    await alertUser(app, ALERT_CANCELLED);
    return;
  }

  // Destructuring user inputs. The decision select's first option is the
  // empty "no decision" value; only the three decision tags are accepted.
  const [rawDecisionTagName, multiTag, singleTag, noteComment] =
    toArray(result);
  const decisionTagName = DECISION_TAGS.includes(rawDecisionTagName)
    ? rawDecisionTagName
    : "";
  const selectedTags = [...parseTagList(multiTag), ...parseTagList(singleTag)];

  if (selectedTags.length && decisionTagName) {
    await alertUser(app, ALERT_DECISION_WITH_TAGS);
    return;
  }
  if (!decisionTagName && selectedTags.length === 0) {
    await alertUser(app, ALERT_NO_DECISION);
    return;
  }

  // Apply/remove tags on the decided note
  const { addedTags, failedTags } = await applyDecideTags(app, decideUUID, {
    decisionTagName,
    multiTag,
    singleTag,
  });
  if (failedTags.length) {
    await alertUser(app, buildTagFailureAlert(failedTags));
  }

  // Nothing was actually applied (every add failed): the failure alert
  // above already told the user, and an audit line claiming "tag: []
  // was/were added" would be false — write no audit. Partial failures
  // still audit, listing only the tags that were added.
  if (addedTags.size === 0) {
    return;
  }

  // Audit Reporting
  const formattedDate = formatAuditDate(new Date());
  const noteName = `[${escapeMarkdownText(targetNote.name || "Untitled Note")}](${NOTE_URL_PREFIX}${decideUUID})`;

  const textFinal = buildAuditText({
    formattedDate,
    noteName,
    fTagsArray: Array.from(addedTags),
    noteComment,
  });

  // Insert the formatted text at the top of the report note
  await insertContentIntoNote(app, reportNoteUUID, textFinal);
}
