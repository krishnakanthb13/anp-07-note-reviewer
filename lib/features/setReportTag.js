import { ALERT_CANCELLED } from "../constants.js";
import {
  alertError,
  alertUser,
  promptUser,
  setDecideReportTagsSetting,
} from "../api/dialogService.js";
import { parseAllowedReportTags } from "../utils/noteUtils.js";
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

async function setReportTag(app) {
  const result = await promptUser(
    app,
    SET_REPORT_TAG_PROMPT_TITLE,
    buildSetReportTagPrompt(),
  );

  // If the result is falsy, the user has canceled the operation
  if (!result) {
    alertUser(app, ALERT_CANCELLED);
    return;
  }

  const [selectedTags] = result;
  await setDecideReportTagsSetting(app, selectedTags || "");

  alertUser(
    app,
    buildReportTagsUpdatedAlert(parseAllowedReportTags(selectedTags)),
  );
}
