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

const UUID_EXACT_REGEX = new RegExp(`^${UUID_REGEX.source}$`, "i");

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
 * Limits notes to the requested count. Falsy, non-numeric and non-positive
 * counts leave the list unchanged (callers validate user input first).
 * @param {Array<object>} notes
 * @param {string|number} notesCountInput
 * @returns {Array<object>}
 */
export function limitNotes(notes, notesCountInput) {
  if (
    notesCountInput === undefined ||
    notesCountInput === null ||
    notesCountInput === ""
  ) {
    return notes;
  }
  const notesCount = parseInt(String(notesCountInput).trim(), 10);
  if (!Number.isFinite(notesCount) || notesCount <= 0) {
    return notes;
  }
  return notes.slice(0, notesCount);
}

/**
 * Checks whether a note tag matches a query tag, honoring Amplenote's tag
 * hierarchy: "work" matches both "work" and "work/project".
 * @param {Array<string>} noteTags
 * @param {string} queryTag
 * @returns {boolean}
 */
export function tagMatches(noteTags, queryTag) {
  if (!Array.isArray(noteTags) || !queryTag) {
    return false;
  }
  return noteTags.some(
    (tag) => tag === queryTag || tag.startsWith(`${queryTag}/`),
  );
}

/**
 * Approximates Amplenote's tag normalization (lowercase, whitespace to
 * dashes) so generated audit text names the tag that will be applied.
 * @param {*} tag
 * @returns {string}
 */
export function normalizeTagName(tag) {
  return String(tag ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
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
  const parts = Array.isArray(value) ? value : String(value ?? "").split(",");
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
    if (included.length && !included.some((tag) => tagMatches(tags, tag))) {
      return false;
    }
    if (excluded.length && excluded.some((tag) => tagMatches(tags, tag))) {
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
  return MONTH_YEAR_PATTERN.test(String(input ?? "").trim());
}

/**
 * Checks whether an input matches the number-of-notes pattern.
 * @param {string} input
 * @returns {boolean}
 */
export function isValidNotesCount(input) {
  return NOTES_COUNT_PATTERN.test(String(input ?? "").trim());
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
 * Escapes text interpolated into generated Markdown (link text, table cells,
 * audit lines) so crafted note titles or comments cannot break out of link
 * syntax, split a table row, or inject HTML/Markdown formatting.
 * Newlines are flattened because every sink is a single Markdown line.
 * @param {*} text
 * @returns {string}
 */
export function escapeMarkdownText(text) {
  return String(text ?? "")
    .replace(/\r\n|\r|\n/g, " ")
    .replace(/([\\[\]<|])/g, "\\$1");
}

/**
 * Extracts the note UUID from an Amplenote note URL. The UUID must be the
 * complete path segment after `/notes/`; query-string UUIDs, task links and
 * other hosts are rejected. The result is lowercase.
 * @param {string} href
 * @returns {string} the UUID, or "" when none is found
 */
export function extractUuidFromUrl(href) {
  if (!isAmplenoteNoteUrl(href)) {
    return "";
  }
  const path = href.slice(NOTE_URL_PREFIX.length).split(/[?#]/)[0];
  return UUID_EXACT_REGEX.test(path) ? path.toLowerCase() : "";
}

/**
 * Applies the note-selection pipeline shared by the Report and daily-jot
 * flows: month-year filter, tag filters, optional shuffle, untagged-first
 * sort, then limit. Returns a new array; the input is not mutated.
 * @param {Array<object>} notes
 * @param {object} [options]
 * @param {string} [options.monthYear]
 * @param {boolean} [options.overrideModified]
 * @param {string|Array<string>} [options.includeTags]
 * @param {string|Array<string>} [options.excludeTags]
 * @param {boolean} [options.lucky]
 * @param {boolean} [options.sortUntagged]
 * @param {string|number} [options.limit]
 * @returns {Array<object>}
 */
export function selectNotes(notes, options = {}) {
  const {
    monthYear = "",
    overrideModified = false,
    includeTags = "",
    excludeTags = "",
    lucky = false,
    sortUntagged = false,
    limit = "",
  } = options;

  let selected = notes;
  if (monthYear) {
    selected = filterByMonthYear(selected, monthYear, overrideModified);
  }
  selected = filterByTags(selected, includeTags, excludeTags);
  if (lucky || monthYear) {
    shuffleArray(selected);
  }
  if (sortUntagged) {
    sortByUntaggedFirst(selected);
  }
  return limitNotes(selected, limit);
}
