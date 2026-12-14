import {
  MONTH_YEAR_PATTERN,
  NOTES_COUNT_PATTERN,
  NOTE_URL_PREFIX,
  TAG_REPORTS,
  UUID_REGEX,
} from "../constants.js";

/**
 * Pure note-collection helpers (no app calls).
 */

/**
 * Returns the notes present in both lists, matched by uuid.
 * @param {Array<object>} notesByTag
 * @param {Array<object>} notesByGroup
 * @returns {Array<object>}
 */
export function intersectByUuid(notesByTag, notesByGroup) {
  const notesByGroupSet = new Set(notesByGroup.map((note) => note.uuid));
  return notesByTag.filter((note) => notesByGroupSet.has(note.uuid));
}

/**
 * Randomly shuffles an array in place (Fisher-Yates).
 * @param {Array} array
 * @returns {Array} the same array
 */
export function shuffleArray(array) {
  for (let index = array.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [array[index], array[randomIndex]] = [array[randomIndex], array[index]];
  }
  return array;
}

/**
 * Sorts notes so untagged notes come first (stable for equal categories).
 * @param {Array<object>} notes
 * @returns {Array<object>}
 */
export function sortByUntaggedFirst(notes) {
  return notes.sort((a, b) => {
    const aUntagged = !a.tags || a.tags.length === 0;
    const bUntagged = !b.tags || b.tags.length === 0;
    if (aUntagged === bUntagged) return 0;
    return aUntagged ? -1 : 1;
  });
}

/**
 * Limits notes to the requested count (no-op when count is falsy).
 * @param {Array<object>} notes
 * @param {string} notesCountInput
 * @returns {Array<object>}
 */
export function limitNotes(notes, notesCountInput) {
  if (notesCountInput) {
    const notesCount = parseInt(notesCountInput, 10);
    return notes.slice(0, notesCount);
  }
  return notes;
}

/**
 * Filters notes to a month-year combo ("M-YYYY"), using the created date
 * when overrideModified is set, otherwise the updated date.
 * @param {Array<object>} notes
 * @param {string} monthYearInput
 * @param {boolean} overrideModified
 * @returns {Array<object>}
 */
export function filterByMonthYear(notes, monthYearInput, overrideModified) {
  const [inputMonth, inputYear] = monthYearInput.split("-").map(Number);
  return notes.filter((note) => {
    const noteDate = overrideModified
      ? new Date(note.created)
      : new Date(note.updated);
    const noteMonth = noteDate.getMonth() + 1; // getMonth() is zero-based
    const noteYear = noteDate.getFullYear();
    return noteMonth === inputMonth && noteYear === inputYear;
  });
}

/**
 * Normalizes a tags value (comma-separated string from a tags prompt
 * input, or an array of tag strings) into a trimmed, de-duplicated
 * list. Empty/missing values yield an empty list.
 * @param {string|Array<string>} value
 * @returns {Array<string>}
 */
export function parseTagList(value) {
  const parts = Array.isArray(value) ? value : (value || "").split(",");
  return [...new Set(parts.map((tag) => String(tag).trim()).filter(Boolean))];
}

/**
 * Filters notes by tag inclusion/exclusion: a note must carry at
 * least one included tag (when any are given) and no excluded tag
 * (when any are given). Empty include/exclude lists impose no
 * restriction. Notes without a tags array are treated as untagged.
 * @param {Array<object>} notes
 * @param {string|Array<string>} includeTags
 * @param {string|Array<string>} excludeTags
 * @returns {Array<object>}
 */
export function filterByTags(notes, includeTags, excludeTags) {
  const included = parseTagList(includeTags);
  const excluded = parseTagList(excludeTags);
  return notes.filter((note) => {
    const tags = Array.isArray(note?.tags) ? note.tags : [];
    if (included.length && !included.some((tag) => tags.includes(tag))) {
      return false;
    }
    if (excluded.length && excluded.some((tag) => tags.includes(tag))) {
      return false;
    }
    return true;
  });
}

/**
 * Checks whether an input matches the Month-Year pattern ("M-YYYY").
 * @param {string} input
 * @returns {boolean}
 */
export function isValidMonthYear(input) {
  return MONTH_YEAR_PATTERN.test(input);
}

/**
 * Checks whether an input matches the number-of-notes pattern.
 * @param {string} input
 * @returns {boolean}
 */
export function isValidNotesCount(input) {
  return NOTES_COUNT_PATTERN.test(input);
}

/**
 * Checks whether a URL is an Amplenote note URL.
 * @param {string} url
 * @returns {boolean}
 */
export function isAmplenoteNoteUrl(url) {
  return typeof url === "string" && url.startsWith(NOTE_URL_PREFIX);
}

/**
 * Parses the Decide report-tag setting (comma-separated) into the
 * effective allowed tags: TAG_REPORTS always first, configured tags added.
 * @param {string} settingValue
 * @returns {Array<string>}
 */
export function parseAllowedReportTags(settingValue) {
  const configured = (settingValue || "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  return [...new Set([TAG_REPORTS, ...configured])];
}

/**
 * Checks whether a note may host Decide: it must carry at least one of
 * the allowed report tags (TAG_REPORTS by default, plus any configured
 * in the Decide: Report Note Tag setting, e.g. a daily-jot tag).
 * @param {object|null} noteHandle
 * @param {Array<string>} [allowedTags]
 * @returns {boolean}
 */
export function isReportNote(noteHandle, allowedTags = [TAG_REPORTS]) {
  if (!noteHandle || !Array.isArray(noteHandle.tags)) return false;
  return allowedTags.some((tag) => noteHandle.tags.includes(tag));
}

/**
 * Escapes text interpolated into generated Markdown (link text, audit
 * lines) so crafted note titles or comments cannot break out of link
 * syntax or inject HTML/Markdown formatting.
 * @param {*} text
 * @returns {string}
 */
export function escapeMarkdownText(text) {
  return String(text ?? "").replace(/([\\[\]<])/g, "\\$1");
}

/**
 * Extracts the first UUID found in a URL (""/null-safe).
 * @param {string} href
 * @returns {string} the UUID, or "" when none is found
 */
export function extractUuidFromUrl(href) {
  const uuidMatch = href && href.match(UUID_REGEX);
  return uuidMatch ? uuidMatch[0] : "";
}
