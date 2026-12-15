import { ALERT_CANCELLED } from "../constants.js";
import {
  alertError,
  alertUser,
  getDecideReportTagsSetting,
  promptUser,
  setDecideReportTagsSetting,
} from "../api/dialogService.js";
import { parseAllowedReportTags, toScalar } from "../utils/index.js";
import {
  SET_REPORT_TAG_PROMPT_TITLE,
  buildSetReportTagPrompt,
} from "../ui/prompts.js";
import { buildReportTagsUpdatedAlert } from "../ui/templates.js";

/**
 * "Decide: Set Report Tag" settings picker.
 * Prompts for additional tag(s) Decide may run from (on top of the
 * built-in reports tag - e.g. the tag on the user's daily jot note) and
 * saves them to the "Decide: Report Note Tag" plugin setting.
 * @param {object} app
 * @returns {Promise<void>}
 */
export async function handleSetDecideReportTag(app) {
  try {
    await setReportTag(app);
  } catch (error) {
    await alertError(app, error);
  }
}

/**
 * Picker workflow body: prompts for additional Decide checkpoint tags
 * (pre-filled with the saved setting) and persists them. A null prompt
 * result is a cancel; an empty selection clears to reports-tag-only.
 * Errors propagate to handleSetDecideReportTag.
 * @param {object} app
 * @returns {Promise<void>}
 */
async function setReportTag(app) {
  // Pre-fill the picker with the currently saved tags so reopening it
  // shows the existing selection, making it easy to remove a tag.
  const result = await promptUser(
    app,
    SET_REPORT_TAG_PROMPT_TITLE,
    buildSetReportTagPrompt(getDecideReportTagsSetting(app) || ""),
  );

  // app.prompt resolves null on cancel; a single input resolves to
  // its scalar value (not an array), so an empty string here is a
  // deliberate empty selection (clear to reports-tag-only), not a cancel.
  if (result === null || result === undefined) {
    await alertUser(app, ALERT_CANCELLED);
    return;
  }

  // Normalize to a comma-separated string across prompt result shapes:
  // scalar value (single-input prompt), array-wrapped value, or an array of
  // tag values. Destructuring a scalar string would take only its first
  // character (e.g. "-0-planner" -> "-").
  const rawSelectedTags = toScalar(result);
  const selectedTags = Array.isArray(rawSelectedTags)
    ? rawSelectedTags.join(",")
    : rawSelectedTags || "";
  await setDecideReportTagsSetting(app, selectedTags);

  await alertUser(
    app,
    buildReportTagsUpdatedAlert(parseAllowedReportTags(selectedTags)),
  );
}
