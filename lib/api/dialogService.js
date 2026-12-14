import {
  DECIDE_SETTING_REPORT_TAGS,
  JOT_SETTING_NUMBER_OF_NOTES,
} from "../constants.js";

/**
 * The only dialog/context wrapper layer: all app.prompt / app.alert /
 * app.settings / app.context.* calls live here.
 */

/**
 * Prompts the user.
 * @param {object} app
 * @param {string} title
 * @param {object} config - prompt config, e.g. { inputs: [...] }
 * @returns {Promise<*>} prompt result, falsy when cancelled
 */
export function promptUser(app, title, config) {
  return app.prompt(title, config);
}

/**
 * Shows an alert to the user.
 * @param {object} app
 * @param {string} message
 * @returns {Promise<void>|void}
 */
export function alertUser(app, message) {
  return app.alert(message);
}

/**
 * Reads the configured number of notes for the daily-jot Report.
 * @param {object} app
 * @returns {string|undefined}
 */
export function getJotNumberOfNotesSetting(app) {
  return app.settings?.[JOT_SETTING_NUMBER_OF_NOTES];
}

// In-memory mirror of the Decide report-tag setting: app.setSetting is not
// guaranteed to be reflected in app.settings before the next invocation
// (see API reference), so a freshly picked value is preferred when present.
let cachedDecideReportTags;

/**
 * Reads the configured additional Decide report tag(s) (comma-separated).
 * @param {object} app
 * @returns {string|undefined}
 */
export function getDecideReportTagsSetting(app) {
  return cachedDecideReportTags ?? app.settings?.[DECIDE_SETTING_REPORT_TAGS];
}

/**
 * Saves the Decide report tag(s) setting (comma-separated string).
 * The in-memory mirror is updated only after a successful save.
 * @param {object} app
 * @param {string} value
 * @returns {Promise<void>}
 */
export async function setDecideReportTagsSetting(app, value) {
  if (typeof app.setSetting === "function") {
    await app.setSetting(DECIDE_SETTING_REPORT_TAGS, value);
  }
  cachedDecideReportTags = value;
}

/**
 * Returns the UUID of the note the plugin action was invoked from.
 * @param {object} app
 * @returns {string}
 */
export function getContextNoteUUID(app) {
  return app.context?.noteUUID;
}

/**
 * Replaces the current selection with the given text.
 * @param {object} app
 * @param {string} text
 * @returns {Promise<void>}
 */
export function replaceSelection(app, text) {
  return app.context.replaceSelection(text);
}

/**
 * Logs an error and alerts the user with its message. Secondary alert
 * failures are swallowed so error handling itself never throws.
 * @param {object} app
 * @param {*} error
 * @returns {Promise<void>}
 */
export async function alertError(app, error) {
  console.error(error);
  try {
    await app.alert(`Operation failed: ${error?.message || String(error)}`);
  } catch {
    // Ignore secondary failure - the original error is already logged
  }
}
