import {
  DECIDE_SETTING_REPORT_TAGS,
  JOT_SETTING_GET_LUCKY,
  JOT_SETTING_NUMBER_OF_NOTES,
  JOT_SETTING_OPTIONS,
  JOT_SETTING_SORT_UNTAGGED,
  MAX_NUMBER_OF_NOTES,
} from "../constants.js";
import { parseJotOptionsSetting } from "../api/dialogService.js";

// Spellings accepted by parseBooleanSetting()
const BOOLEAN_SETTING_VALUES = [
  "true",
  "false",
  "1",
  "0",
  "yes",
  "no",
  "on",
  "off",
];

/**
 * Validates the plugin settings when they are saved (Amplenote
 * `validateSettings` action). Returns an array of user-facing error strings,
 * or undefined when every setting is valid.
 * @param {object} [settings]
 * @returns {Array<string>|undefined}
 */
export function validatePluginSettings(settings = {}) {
  const errors = [];

  const jotCount = settings[JOT_SETTING_NUMBER_OF_NOTES];
  if (jotCount !== undefined && String(jotCount).trim() !== "") {
    const parsed = Number(String(jotCount).trim());
    if (
      !Number.isInteger(parsed) ||
      parsed <= 0 ||
      parsed > MAX_NUMBER_OF_NOTES
    ) {
      errors.push(
        `"${JOT_SETTING_NUMBER_OF_NOTES}" must be a whole number between 1 and ${MAX_NUMBER_OF_NOTES}.`,
      );
    }
  }

  for (const key of [JOT_SETTING_GET_LUCKY, JOT_SETTING_SORT_UNTAGGED]) {
    const value = settings[key];
    if (value === undefined || String(value).trim() === "") {
      continue;
    }
    if (!BOOLEAN_SETTING_VALUES.includes(String(value).trim().toLowerCase())) {
      errors.push(`"${key}" must be true or false.`);
    }
  }

  // Combined jot setting: every entry must be count=<1-25>, random=<bool>
  // or sort=<bool>. Legacy keys above are still validated for installs that
  // have not migrated their plugin-note settings table yet.
  const jotOptions = settings[JOT_SETTING_OPTIONS];
  if (jotOptions !== undefined && String(jotOptions).trim() !== "") {
    const { invalid } = parseJotOptionsSetting(jotOptions);
    for (const token of invalid) {
      errors.push(
        `"${JOT_SETTING_OPTIONS}" has an invalid entry "${token}" (expected entries like count=5, random=true, sort=true).`,
      );
    }
  }

  const decideTags = settings[DECIDE_SETTING_REPORT_TAGS];
  if (decideTags !== undefined && String(decideTags).trim() !== "") {
    const tags = String(decideTags)
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (!tags.length) {
      errors.push(
        `"${DECIDE_SETTING_REPORT_TAGS}" must contain at least one tag or be empty.`,
      );
    }
    if (tags.some((tag) => /\s/.test(tag))) {
      errors.push(
        `"${DECIDE_SETTING_REPORT_TAGS}" tags cannot contain spaces.`,
      );
    }
  }

  return errors.length ? errors : undefined;
}
