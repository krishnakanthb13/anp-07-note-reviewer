import {
  DECIDE_SETTING_REPORT_TAGS,
  DEFAULT_NUMBER_OF_NOTES,
  JOT_SETTING_GET_LUCKY,
  JOT_SETTING_NUMBER_OF_NOTES,
  JOT_SETTING_OPTIONS,
  JOT_SETTING_SORT_UNTAGGED,
  MAX_NUMBER_OF_NOTES,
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
 * Parses a boolean-like plugin setting. Unset/blank values use the default;
 * recognized false/true spellings override it.
 * @param {*} value
 * @param {boolean} [defaultValue] - use null to detect unrecognized spellings
 * @returns {boolean|null}
 */
export function parseBooleanSetting(value, defaultValue = true) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return defaultValue;
  }
  const normalized = String(value).trim().toLowerCase();
  if (["false", "0", "no", "off"].includes(normalized)) {
    return false;
  }
  if (["true", "1", "yes", "on"].includes(normalized)) {
    return true;
  }
  return defaultValue;
}

/**
 * Parses the combined daily-jot setting: comma-separated key=value entries
 * (`count=5, random=true, sort=true`). Keys are case-insensitive, any subset
 * may be given, and the last duplicate wins. Unrecognized or malformed
 * entries are collected in `invalid` (the runtime ignores them via the
 * fallback chain in getJotOptionsSetting; validateSettings reports them).
 * A count above the maximum is clamped in `options` but still reported
 * invalid, so runtime behavior keeps the old clamp while saving is strict.
 * @param {*} value
 * @returns {{options: {count?: string, random?: boolean, sort?: boolean}, invalid: Array<string>}}
 */
export function parseJotOptionsSetting(value) {
  const options = {};
  const invalid = [];
  if (value === undefined || value === null || String(value).trim() === "") {
    return { options, invalid };
  }
  for (const rawToken of String(value).split(",")) {
    const token = rawToken.trim();
    if (!token) continue;
    const eqIndex = token.indexOf("=");
    const key =
      eqIndex === -1 ? "" : token.slice(0, eqIndex).trim().toLowerCase();
    const tokenValue = eqIndex === -1 ? "" : token.slice(eqIndex + 1).trim();
    if (key === "count") {
      const parsed = Number(tokenValue);
      if (tokenValue !== "" && Number.isInteger(parsed) && parsed > 0) {
        options.count = String(Math.min(parsed, MAX_NUMBER_OF_NOTES));
        if (parsed > MAX_NUMBER_OF_NOTES) invalid.push(token);
      } else {
        invalid.push(token);
      }
    } else if (key === "random" || key === "sort") {
      const parsedBoolean = parseBooleanSetting(tokenValue, null);
      if (parsedBoolean === null) {
        invalid.push(token);
      } else {
        options[key] = parsedBoolean;
      }
    } else {
      invalid.push(token);
    }
  }
  return { options, invalid };
}

/**
 * Reads the daily-jot options (count / random / sort-untagged) from the
 * single combined setting. Precedence per field: combined entry → legacy
 * per-option setting (installs configured before the combined setting) →
 * defaults (5 notes, random, untagged-first).
 * @param {object} app
 * @returns {{numberOfNotes: string, getLucky: boolean, sortUntagged: boolean}}
 */
export function getJotOptionsSetting(app) {
  const { options } = parseJotOptionsSetting(
    app.settings?.[JOT_SETTING_OPTIONS],
  );
  const legacyCount = parseInt(app.settings?.[JOT_SETTING_NUMBER_OF_NOTES], 10);
  const numberOfNotes =
    options.count ??
    (Number.isInteger(legacyCount) && legacyCount > 0
      ? String(Math.min(legacyCount, MAX_NUMBER_OF_NOTES))
      : DEFAULT_NUMBER_OF_NOTES);
  const getLucky =
    options.random ??
    parseBooleanSetting(app.settings?.[JOT_SETTING_GET_LUCKY], true);
  const sortUntagged =
    options.sort ??
    parseBooleanSetting(app.settings?.[JOT_SETTING_SORT_UNTAGGED], true);
  return { numberOfNotes, getLucky, sortUntagged };
}

/**
 * Reads the configured additional Decide report tag(s) (comma-separated).
 * @param {object} app
 * @returns {string|undefined}
 */
export function getDecideReportTagsSetting(app) {
  return app.settings?.[DECIDE_SETTING_REPORT_TAGS];
}

/**
 * Saves the Decide report tag(s) setting (comma-separated string).
 * The value is also written through to `app.settings` for the current
 * invocation: `app.setSetting` is not guaranteed to be reflected there
 * before the next invocation (see the settings API reference). Unlike a
 * module-level mirror, this cannot shadow later edits made in the settings UI.
 * @param {object} app
 * @param {string} value
 * @returns {Promise<void>}
 */
export async function setDecideReportTagsSetting(app, value) {
  if (typeof app.setSetting !== "function") {
    throw new Error("This Amplenote client cannot save plugin settings.");
  }
  await app.setSetting(DECIDE_SETTING_REPORT_TAGS, value);
  try {
    if (app.settings && typeof app.settings === "object") {
      app.settings[DECIDE_SETTING_REPORT_TAGS] = value;
    }
  } catch {
    // app.settings may be read-only on some hosts; the setting is still saved.
  }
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
 * Shows an informative alert without waiting for it to be dismissed.
 * `app.alert` resolves on dismissal, so awaiting the "Working on it..." style
 * alert would block the operation; rejections are swallowed (logged) so the
 * fire-and-forget call can never become an unhandled rejection.
 * @param {object} app
 * @param {string} message
 * @returns {void}
 */
export function notifyUser(app, message) {
  try {
    Promise.resolve(app.alert(message)).catch((error) => console.error(error));
  } catch (error) {
    console.error(error);
  }
}

/**
 * Replaces the current selection with the given text. Returns `false` when
 * the host did not provide a selection context (the action was not invoked
 * from an editor cursor/selection).
 * @param {object} app
 * @param {string} text
 * @returns {Promise<boolean>}
 */
export function replaceSelection(app, text) {
  if (typeof app.context?.replaceSelection !== "function") {
    return Promise.resolve(false);
  }
  return app.context.replaceSelection(text);
}

/**
 * Logs an error and shows a stable user-facing alert. The raw error message
 * stays in the console instead of being surfaced verbatim; secondary alert
 * failures are swallowed so error handling itself never throws.
 * @param {object} app
 * @param {*} error
 * @returns {Promise<void>}
 */
export async function alertError(app, error) {
  console.error(error);
  try {
    await app.alert("Operation failed. Please try again.");
  } catch {
    // Ignore secondary failure - the original error is already logged
  }
}
