(() => {
// anp-07-note-reviewer/lib/constants.js
var TAG_REPORTS = "-reports/-notes-reviewer/0-reports";
var TAG_INBOX = "-reports/-notes-reviewer/1-inbox";
var TAG_KEEP = "-reports/-notes-reviewer/2-keep";
var TAG_DISCARD = "-reports/-notes-reviewer/2-discard";
var TAG_REVIEW = "-reports/-notes-reviewer/2-review";
var TAG_MOVED = "-reports/-notes-reviewer/3-moved";
var DECISION_TAGS = [TAG_KEEP, TAG_DISCARD, TAG_REVIEW];
var REVIEW_TAGS_CSV = "-reports/-notes-reviewer,-reports/-notes-reviewer/0-reports,-reports/-notes-reviewer/1-inbox,-reports/-notes-reviewer/2-discard,-reports/-notes-reviewer/2-keep,-reports/-notes-reviewer/2-review,-reports/-notes-reviewer/3-moved";
var REVIEW_TAGS = REVIEW_TAGS_CSV.split(",").map((tag) => tag.trim());
var FILTER_TAG_EXCLUDING_REVIEWER = "^-reports/-notes-reviewer";
var FILTER_GROUP_PLUGIN = "^plugin";
var NOTE_URL_PREFIX = "https://www.amplenote.com/notes/";
var HORIZONTAL_LINE = "---";
var MARK_COLOR_DATE = "#F8D616";
var MARK_COLOR_STEP = "#9AD62A";
var MARK_CYCLE_DATE = "25";
var MARK_CYCLE_STEP = "26";
var MONTH_NAMES = [
  "Jan_1",
  "Feb_2",
  "Mar_3",
  "Apr_4",
  "May_5",
  "Jun_6",
  "Jul_7",
  "Aug_8",
  "Sep_9",
  "Oct_10",
  "Nov_11",
  "Dec_12"
];
var DEFAULT_NUMBER_OF_NOTES = "5";
var MAX_NUMBER_OF_NOTES = 25;
var JOT_SETTING_OPTIONS = "Jot Option [Notes, Random, Sort, Default: count=5, random=true, sort=true]";
var JOT_SETTING_NUMBER_OF_NOTES = "Jot Option [Number of Notes, Default: 5]";
var JOT_SETTING_GET_LUCKY = "Jot Option [Select Random Notes, Default: true]";
var JOT_SETTING_SORT_UNTAGGED = "Jot Option [Sort Untagged First, Default: true]";
var DECIDE_SETTING_REPORT_TAGS = "Decide: Report Note Tag";
var ALERT_CANCELLED = "Operation has been cancelled. Tata! Bye Bye! Cya!";
var ALERT_WORKING = "Working on it... This may take a few minutes for large notebooks. The app might seem unresponsive but we're working on it.";
var ALERT_INVALID_MONTH_YEAR = "Invalid Month-Year format. Please enter in the format 'M-YYYY' or 'MM-YYYY'. OR just select the 'I am feeling Lucky!' checkbox.";
var ALERT_INVALID_NUMBER_OF_NOTES = "Invalid number of notes. Please enter a number between 5 and 25.";
var ALERT_NOT_AMPLENOTE_URL = "Operation has been cancelled. As the Link is not a Amplenote note URL. Tata! Bye Bye! Cya!";
var ALERT_NO_UUID_FOUND = "No UUID found in the URL.";
var ALERT_TARGET_NOT_FOUND = "Operation has been cancelled. The linked note could not be found. Tata! Bye Bye! Cya!";
var ALERT_DECISION_WITH_TAGS = "Review Decision should not be selected when Multiple Tags or Single Tag are Used or Selected!";
var ALERT_NO_DECISION = "No Decision or Tags were selected. Operation has been cancelled. Tata! Bye Bye! Cya!";
var ALERT_TARGET_IS_REPORT = "Operation has been cancelled. The linked note is a Review report note. Tata! Bye Bye! Cya!";
var MONTH_YEAR_PATTERN = /^(0?[1-9]|1[0-2])-(\d{4})$/;
var NOTES_COUNT_PATTERN = /^(0?[5-9]|1\d|2[0-5])$/;
var UUID_REGEX = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

// anp-07-note-reviewer/lib/api/dialogService.js
function promptUser(app, title, config) {
  return app.prompt(title, config);
}
function alertUser(app, message) {
  return app.alert(message);
}
function parseBooleanSetting(value, defaultValue = true) {
  if (value === void 0 || value === null || String(value).trim() === "") {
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
function parseJotOptionsSetting(value) {
  const options = {};
  const invalid = [];
  if (value === void 0 || value === null || String(value).trim() === "") {
    return { options, invalid };
  }
  for (const rawToken of String(value).split(",")) {
    const token = rawToken.trim();
    if (!token) continue;
    const eqIndex = token.indexOf("=");
    const key = eqIndex === -1 ? "" : token.slice(0, eqIndex).trim().toLowerCase();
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
function getJotOptionsSetting(app) {
  const { options } = parseJotOptionsSetting(
    app.settings?.[JOT_SETTING_OPTIONS]
  );
  const legacyCount = parseInt(app.settings?.[JOT_SETTING_NUMBER_OF_NOTES], 10);
  const numberOfNotes = options.count ?? (Number.isInteger(legacyCount) && legacyCount > 0 ? String(Math.min(legacyCount, MAX_NUMBER_OF_NOTES)) : DEFAULT_NUMBER_OF_NOTES);
  const getLucky = options.random ?? parseBooleanSetting(app.settings?.[JOT_SETTING_GET_LUCKY], true);
  const sortUntagged = options.sort ?? parseBooleanSetting(app.settings?.[JOT_SETTING_SORT_UNTAGGED], true);
  return { numberOfNotes, getLucky, sortUntagged };
}
function getDecideReportTagsSetting(app) {
  return app.settings?.[DECIDE_SETTING_REPORT_TAGS];
}
async function setDecideReportTagsSetting(app, value) {
  if (typeof app.setSetting !== "function") {
    throw new Error("This Amplenote client cannot save plugin settings.");
  }
  await app.setSetting(DECIDE_SETTING_REPORT_TAGS, value);
  try {
    if (app.settings && typeof app.settings === "object") {
      app.settings[DECIDE_SETTING_REPORT_TAGS] = value;
    }
  } catch {
  }
}
function getContextNoteUUID(app) {
  return app.context?.noteUUID;
}
function notifyUser(app, message) {
  try {
    Promise.resolve(app.alert(message)).catch((error) => console.error(error));
  } catch (error) {
    console.error(error);
  }
}
function replaceSelection(app, text) {
  if (typeof app.context?.replaceSelection !== "function") {
    return Promise.resolve(false);
  }
  return app.context.replaceSelection(text);
}
async function alertError(app, error) {
  console.error(error);
  try {
    await app.alert("Operation failed. Please try again.");
  } catch {
  }
}

// anp-07-note-reviewer/lib/api/noteService.js
async function fetchReviewableNotes(app) {
  return app.filterNotes({
    tag: FILTER_TAG_EXCLUDING_REVIEWER,
    group: FILTER_GROUP_PLUGIN
  });
}
async function createNoteWithContent(app, filename, tags, text) {
  const noteUUID = await app.createNote(filename, tags);
  await app.insertNoteContent({ uuid: noteUUID }, text);
  return noteUUID;
}
async function findOrCreateNote(app, noteHandle) {
  let note = await app.findNote({
    name: noteHandle.name,
    tags: noteHandle.tags
  });
  if (!note) {
    const uuid = await app.createNote(noteHandle.name, noteHandle.tags);
    note = await app.findNote({ uuid }) || { uuid };
  }
  return note;
}
function findNoteByUuid(app, uuid) {
  return app.findNote({ uuid });
}
function insertContentIntoNote(app, uuid, text) {
  return app.insertNoteContent({ uuid }, text);
}

// anp-07-note-reviewer/lib/utils/dateUtils.js
function formatDateTime(dateTimeStr) {
  const date = new Date(dateTimeStr);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}
function formatAuditDate(date) {
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}
function buildTimestampedNoteName(now = /* @__PURE__ */ new Date()) {
  if (Number.isNaN(now.getTime())) {
    return "Notes_Reviewer_unknown";
  }
  const pad = (value) => String(value).padStart(2, "0");
  const datePart = `${pad(now.getFullYear() % 100)}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const timePart = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `Notes_Reviewer_${datePart}_${timePart}`;
}

// anp-07-note-reviewer/lib/utils/noteUtils.js
var UUID_EXACT_REGEX = new RegExp(`^${UUID_REGEX.source}$`, "i");
function shuffleArray(array) {
  for (let index = array.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [array[index], array[randomIndex]] = [array[randomIndex], array[index]];
  }
  return array;
}
function sortByUntaggedFirst(notes) {
  return notes.sort((a, b) => {
    const aUntagged = !a.tags || a.tags.length === 0;
    const bUntagged = !b.tags || b.tags.length === 0;
    if (aUntagged === bUntagged) return 0;
    return aUntagged ? -1 : 1;
  });
}
function limitNotes(notes, notesCountInput) {
  if (notesCountInput === void 0 || notesCountInput === null || notesCountInput === "") {
    return notes;
  }
  const notesCount = parseInt(String(notesCountInput).trim(), 10);
  if (!Number.isFinite(notesCount) || notesCount <= 0) {
    return notes;
  }
  return notes.slice(0, notesCount);
}
function tagMatches(noteTags, queryTag) {
  if (!Array.isArray(noteTags) || !queryTag) {
    return false;
  }
  return noteTags.some(
    (tag) => tag === queryTag || tag.startsWith(`${queryTag}/`)
  );
}
function normalizeTagName(tag) {
  return String(tag ?? "").trim().toLowerCase().replace(/\s+/g, "-");
}
function filterByMonthYear(notes, monthYearInput, overrideModified) {
  const [inputMonth, inputYear] = monthYearInput.split("-").map(Number);
  return notes.filter((note) => {
    const noteDate = overrideModified ? new Date(note.created) : new Date(note.updated);
    const noteMonth = noteDate.getMonth() + 1;
    const noteYear = noteDate.getFullYear();
    return noteMonth === inputMonth && noteYear === inputYear;
  });
}
function parseTagList(value) {
  const parts = Array.isArray(value) ? value : String(value ?? "").split(",");
  return [...new Set(parts.map((tag) => String(tag).trim()).filter(Boolean))];
}
function filterByTags(notes, includeTags, excludeTags) {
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
function isValidMonthYear(input) {
  return MONTH_YEAR_PATTERN.test(String(input ?? "").trim());
}
function isValidNotesCount(input) {
  return NOTES_COUNT_PATTERN.test(String(input ?? "").trim());
}
function isAmplenoteNoteUrl(url) {
  return typeof url === "string" && url.startsWith(NOTE_URL_PREFIX);
}
function parseAllowedReportTags(settingValue) {
  const configured = (settingValue || "").split(",").map((tag) => tag.trim()).filter(Boolean);
  return [.../* @__PURE__ */ new Set([TAG_REPORTS, ...configured])];
}
function isReportNote(noteHandle, allowedTags = [TAG_REPORTS]) {
  if (!noteHandle || !Array.isArray(noteHandle.tags)) return false;
  return allowedTags.some((tag) => noteHandle.tags.includes(tag));
}
function escapeMarkdownText(text) {
  return String(text ?? "").replace(/\r\n|\r|\n/g, " ").replace(/([\\[\]<|])/g, "\\$1");
}
function extractUuidFromUrl(href) {
  if (!isAmplenoteNoteUrl(href)) {
    return "";
  }
  const path = href.slice(NOTE_URL_PREFIX.length).split(/[?#]/)[0];
  return UUID_EXACT_REGEX.test(path) ? path.toLowerCase() : "";
}
function selectNotes(notes, options = {}) {
  const {
    monthYear = "",
    overrideModified = false,
    includeTags = "",
    excludeTags = "",
    lucky = false,
    sortUntagged = false,
    limit = ""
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

// anp-07-note-reviewer/lib/utils/pivotTable.js
function buildPivotTable(notes, dateField) {
  const matrix = {};
  notes.forEach((note) => {
    const date = new Date(note[dateField]);
    if (Number.isNaN(date.getTime())) {
      return;
    }
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    if (!matrix[month]) {
      matrix[month] = {};
    }
    if (!matrix[month][year]) {
      matrix[month][year] = 0;
    }
    matrix[month][year]++;
  });
  return matrix;
}
function generatePivotMarkdownTable(pivotTable) {
  const allYears = /* @__PURE__ */ new Set();
  Object.values(pivotTable).forEach(
    (years) => Object.keys(years).forEach((year) => allYears.add(year))
  );
  const sortedYears = Array.from(allYears).sort(
    (a, b) => Number(a) - Number(b)
  );
  if (sortedYears.length === 0) {
    return "_No notes found for the selected date field._";
  }
  let markdownTable = "| Month | " + sortedYears.join(" | ") + " |\n";
  markdownTable += "|-------|" + sortedYears.map(() => "---").join("|") + "|\n";
  for (let month = 1; month <= 12; month++) {
    markdownTable += "| " + MONTH_NAMES[month - 1] + " | ";
    const row = sortedYears.map(
      (year) => pivotTable[month] && pivotTable[month][year] ? pivotTable[month][year] : 0
    );
    markdownTable += row.join(" | ") + " |\n";
  }
  return markdownTable;
}

// anp-07-note-reviewer/lib/utils/promptResult.js
function toScalar(value) {
  return Array.isArray(value) ? value[0] : value;
}
function toArray(value) {
  return Array.isArray(value) ? value : [value];
}

// anp-07-note-reviewer/lib/ui/prompts.js
var ANALYZE_PROMPT_TITLE = "Step 1 - Review: Analyze. >> Get a glimpse of your whole bunch of notes";
function buildAnalyzePrompt() {
  return {
    inputs: [
      {
        label: "How do you want to proceed with building the Analysis By?",
        type: "radio",
        options: [
          { label: "Note Created Date", value: "created" },
          { label: "Note Last Modified Date (Suggested)", value: "updated" }
        ]
      }
    ]
  };
}
var REPORT_PROMPT_TITLE = "Step 2 - Review: Report. >> Select based on your Today's Availability!";
function buildReportPrompt() {
  return {
    inputs: [
      {
        label: "I am feeling Lucky! \u2014 random notes from any month",
        type: "checkbox"
      },
      {
        label: "Month-Year for this Report (leave empty if Lucky is checked)",
        placeholder: "e.g. 1-2024",
        type: "string"
      },
      {
        label: "Override to Created Date (Month-Year only; default: Last Modified)",
        type: "checkbox"
      },
      {
        label: "Include Tags (any of these; leave empty for all)",
        type: "tags",
        limit: 10
      },
      {
        label: "Exclude Tags (skip notes with any of these)",
        type: "tags",
        limit: 10
      },
      {
        label: "How many Notes would you like to Review today? (5 - 25)",
        placeholder: "Default: 5",
        type: "string"
      },
      {
        label: "Sort by Untagged Notes first.",
        type: "checkbox"
      }
    ]
  };
}
var DECIDE_PROMPT_TITLE = "Step 3 - Review: Decide. >> Proceed with making the right Move!";
function buildDecidePrompt() {
  return {
    inputs: [
      {
        label: "Select The Review Decision!",
        type: "select",
        options: [
          {
            label: "No Decision - apply the tags below only",
            value: ""
          },
          { label: "Keep - Review Completed!", value: TAG_KEEP },
          { label: "Discard - Review Completed!", value: TAG_DISCARD },
          { label: "Review - Review Pending!", value: TAG_REVIEW }
        ]
      },
      {
        label: "Select Tags outside the Standardized Review Tags!",
        type: "tags",
        limit: 10
      },
      {
        label: "Free to Type Tag(s) to apply (comma-separated)",
        placeholder: "Your tag here",
        type: "string"
      },
      {
        label: "Add your comments for this Review!",
        placeholder: "To remind yourself why you made this move!",
        type: "text"
      }
    ]
  };
}
var SET_REPORT_TAG_PROMPT_TITLE = "Review: Decide >> Select tag(s) for notes Decide is allowed to run from";
function buildSetReportTagPrompt(currentTags = "") {
  return {
    inputs: [
      {
        label: "Select Tag(s) for the Containing Note (Eg: your Daily Jot tag) - leave empty for reports tag only",
        type: "tags",
        value: currentTags,
        limit: 10
      }
    ]
  };
}

// anp-07-note-reviewer/lib/ui/templates.js
function buildNotesMarkdownTable(notes) {
  const tableHeader = "| Notes | Created_On | Updated_On | Tags |\n|---|---|---|---|";
  const noteRows = notes.map((note) => {
    const tags = Array.isArray(note.tags) ? note.tags.join(",") : "";
    return `|[${escapeMarkdownText(note.name || "Untitled Note")}](${NOTE_URL_PREFIX}${note.uuid})|${escapeMarkdownText(formatDateTime(note.created))}|${escapeMarkdownText(formatDateTime(note.updated))}|${escapeMarkdownText(tags)}|`;
  });
  const noteRowsString = noteRows.join("\n");
  return `${tableHeader}
${noteRowsString}`;
}
function buildInputSummary(selections) {
  const {
    getLucky,
    numberOfNotes,
    sortUntagged,
    monthyearNumber,
    overrideModified,
    includeTags,
    excludeTags
  } = selections;
  const yesNo = (value) => value ? "Yes" : "No";
  const displayValue = (value) => {
    if (Array.isArray(value)) {
      return value.length ? value.join(",") : "None";
    }
    return value || "None";
  };
  return `
> **Input Selections:**
> - Feeling Lucky!: ${escapeMarkdownText(yesNo(getLucky))}.
> - Filter used on Month-Year: ${escapeMarkdownText(displayValue(monthyearNumber))}.
> - Override to Created Date: ${escapeMarkdownText(yesNo(overrideModified))}.
> - Include Tags: ${escapeMarkdownText(displayValue(includeTags))}.
> - Exclude Tags: ${escapeMarkdownText(displayValue(excludeTags))}.
> - Number of Notes (Default:5): ${escapeMarkdownText(displayValue(numberOfNotes))}.
> - Sort by Untagged Notes first: ${escapeMarkdownText(yesNo(sortUntagged))}.
`;
}
function buildAnalysisReportText({ fDate, dateField, markdownTable }) {
  const hLine = HORIZONTAL_LINE;
  return `
${hLine}

### *<mark>Expand to Read more: Details on [Analysis Report: Count of Notes (Table)]</mark>* <!-- {"collapsed":true} -->

> **Review: Analyze** - Run on <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">**${fDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, with Selected option: <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">**${dateField} date**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>.
- <mark style="color:${MARK_COLOR_STEP};">**Step 1:**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Identify Note Trends <mark style="color:${MARK_COLOR_STEP};">[Review: Analyze!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. To understand your note-taking patterns, analyze the provided Pivot Table. <!-- {"indent":2} -->
        1. This table summarizes your notes (excluding standard review tags) by year and month, showing the number of notes created or modified.
        1. **Focus on High-Activity Periods:** Start by identifying the year and month with the highest number of notes. This will help you pinpoint your most active note-taking periods for deeper analysis.
        1. If you prefer a broader overview, proceed to Step 2 without selecting a specific timeframe.

${markdownTable}

### *<mark>Expand to Read more: Details on [How to Get: List of Notes]</mark>* <!-- {"collapsed":true} -->

- <mark style="color:${MARK_COLOR_STEP};">**Step 2:**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Generate Note Report <mark style="color:${MARK_COLOR_STEP};">[Review: Report!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. To generate the report, click the "{Notes Reviewer: Report}" plugin link below.
        1. To create a list of notes for review, use the following options:
            1. **Quick Start:** Check "I am feeling Lucky! \u2014 random notes from any month" for a random selection (default 5 notes).
            1. **Custom Report:**
                1. Leave it unchecked and type a Month-Year from the Pivot Table (e.g. 1-2024).
                1. Check "Override to Created Date (Month-Year only; default: Last Modified)" to judge the month by creation date instead of last modified date.
                1. Optionally pick Include Tags (only notes carrying any of them) and/or Exclude Tags (skip notes carrying any of them).
                1. Specify the desired number of notes (between 5 and 25).
                1. Check "Sort by Untagged Notes first." to prioritize untagged items.

${hLine}

{Notes Reviewer: Report}
`;
}
function buildDecideGuidance(heading) {
  return `- <mark style="color:${MARK_COLOR_STEP};">**${heading}**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Review and Categorize Notes <mark style="color:${MARK_COLOR_STEP};">[Review: Decide!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. **Review Each Note:** Click on each note link to access its content. Evaluate its importance and relevance.<!-- {"indent":2} -->
        1. **Make a Decision:** Once reviewed, use the "Notes Reviewer: Decide!" button to select one of the following options:
            1. **Keep:** Preserve the note for future reference.
            1. **Discard:** Tag the note for later deletion \u2014 this plugin only applies tags, it never deletes notes.
            1. **Review:** Flag the note for another review later.
            1. **No Decision:** Leave the decision unselected and pick tags below to retag the note instead of deciding.
            1. **Add Tags (Optional):** Apply new tags instead of a decision; all previous review tags are replaced and the note gets the 3-moved tag.
            1. **Provide Context:** Briefly explain your decision to help you remember the reasoning behind it in the future.
        1. **Start with an Audit:** Begin by reviewing the audit log at the top of the page to track your progress.`;
}
function buildDailyJotReportText({
  fDate,
  markdownTable,
  numberOfNotes = DEFAULT_NUMBER_OF_NOTES,
  getLucky = true,
  sortUntagged = true
}) {
  const hLine = HORIZONTAL_LINE;
  const selectionLabel = getLucky ? "random selection" : "selection";
  const sortLabel = sortUntagged ? "untagged first" : "no untagged priority";
  return `
### *<mark>Expand to Read more: Details on [How to Use: List of Notes]</mark>* <!-- {"collapsed":true} -->

> **Review: Report** - Run on <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">**${fDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, with ${selectionLabel}: ${numberOfNotes} notes, ${sortLabel}.

${buildDecideGuidance("Next Step:")}

${hLine} 

${markdownTable}

${hLine} 
`;
}
function buildInsertReportText({ fDate, inputSummary, markdownTable }) {
  const hLine = HORIZONTAL_LINE;
  return `
### *<mark>Expand to Read more: Details on [How to Use: List of Notes]</mark>* <!-- {"collapsed":true} -->

> **Review: Report** - Run on <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">**${fDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, with Selected options:

${inputSummary}

${buildDecideGuidance("Step 3:")}

${hLine} 

${markdownTable}

${hLine} 
`;
}
function buildAuditText({
  formattedDate,
  noteName,
  fTagsArray,
  noteComment
}) {
  const safeTags = (Array.isArray(fTagsArray) ? fTagsArray : [fTagsArray]).filter((tag) => tag != null).map((tag) => escapeMarkdownText(tag)).join(",");
  const safeComment = escapeMarkdownText(noteComment);
  return `
> Review: Decide (Audit) - Notes: On <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">**${formattedDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, The Note Titled: **${noteName}** underwent a review decision process. The tag: <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">[**${safeTags}**]<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark> was/were added. With comments: <mark data-text-color="${MARK_CYCLE_DATE}" style="color: ${MARK_COLOR_DATE};">[**${safeComment}**]<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>.
`;
}
function buildNotReportNoteAlert(allowedTags) {
  return `Operation has been cancelled. Review: Decide can only be used from a note tagged with one of: ${allowedTags.join(", ")}. Tata! Bye Bye! Cya!`;
}
function buildReportTagsUpdatedAlert(allowedTags) {
  return `Decide can now run from notes tagged with: ${allowedTags.join(", ")}.`;
}
function buildTagFailureAlert(failedItems) {
  let detail = "";
  if (typeof failedItems === "number") {
    detail = ` (${failedItems})`;
  } else if (Array.isArray(failedItems) && failedItems.length) {
    detail = `: ${failedItems.join(", ")}`;
  }
  return `Some tags could not be applied${detail}. The note may be shared or read-only; please review it.`;
}

// anp-07-note-reviewer/lib/features/analyze.js
async function handleAnalyze(app) {
  try {
    await analyzeNotes(app);
  } catch (error) {
    await alertError(app, error);
  }
}
async function analyzeNotes(app) {
  const result = await promptUser(
    app,
    ANALYZE_PROMPT_TITLE,
    buildAnalyzePrompt()
  );
  if (!result) {
    await alertUser(app, ALERT_CANCELLED);
    return;
  }
  notifyUser(app, ALERT_WORKING);
  const dateField = toScalar(result) === "created" ? "created" : "updated";
  const notes = await fetchReviewableNotes(app);
  const pivotTable = buildPivotTable(notes, dateField);
  const markdownTable = generatePivotMarkdownTable(pivotTable);
  const filename = buildTimestampedNoteName();
  const currentDate = formatAuditDate(/* @__PURE__ */ new Date());
  const resultText = buildAnalysisReportText({
    fDate: currentDate,
    dateField,
    markdownTable
  });
  const reportTags = [TAG_REPORTS];
  await createNoteWithContent(app, filename, reportTags, resultText);
}

// anp-07-note-reviewer/lib/api/tagService.js
async function addInboxTagToNotes(app, notes) {
  const failedNotes = [];
  for (const note of notes) {
    if (!note?.uuid) {
      continue;
    }
    const added = await app.addNoteTag({ uuid: note.uuid }, TAG_INBOX);
    if (added === false) {
      failedNotes.push(note.uuid);
    }
  }
  return failedNotes;
}
async function applyDecideTags(app, uuid, selection) {
  const { decisionTagName, multiTag, singleTag } = selection;
  const addedTags = /* @__PURE__ */ new Set();
  const failedTags = [];
  const addTag = async (tag) => {
    const added = await app.addNoteTag({ uuid }, tag);
    if (added === false) {
      failedTags.push(tag);
      return;
    }
    addedTags.add(tag);
  };
  const removeTag = async (tag) => {
    const removed = await app.removeNoteTag({ uuid }, tag);
    if (removed === false) {
      failedTags.push(tag);
    }
  };
  const selectedTags = [
    ...new Set(
      [...parseTagList(multiTag), ...parseTagList(singleTag)].map(normalizeTagName).filter(Boolean)
    )
  ];
  if (!decisionTagName && selectedTags.length === 0) {
    return { addedTags, failedTags };
  }
  for (const tag of REVIEW_TAGS) {
    await removeTag(tag);
  }
  if (decisionTagName) {
    await addTag(decisionTagName);
  }
  for (const tag of selectedTags) {
    await addTag(tag);
  }
  if (selectedTags.length) {
    await addTag(TAG_MOVED);
  }
  return { addedTags, failedTags };
}

// anp-07-note-reviewer/lib/features/dailyJotReport.js
async function handleDailyJotReport(app, noteHandle) {
  try {
    await reportDailyJot(app, noteHandle);
  } catch (error) {
    await alertError(app, error);
  }
}
async function reportDailyJot(app, noteHandle) {
  notifyUser(app, ALERT_WORKING);
  const { numberOfNotes, getLucky, sortUntagged } = getJotOptionsSetting(app);
  const notes = await fetchReviewableNotes(app);
  const selectedNotes = selectNotes(notes, {
    lucky: getLucky,
    sortUntagged,
    limit: numberOfNotes
  });
  const markdownTable = buildNotesMarkdownTable(selectedNotes);
  const resultText = buildDailyJotReportText({
    fDate: formatAuditDate(/* @__PURE__ */ new Date()),
    markdownTable,
    numberOfNotes,
    getLucky,
    sortUntagged
  });
  const jotNote = noteHandle?.uuid ? { uuid: noteHandle.uuid } : await findOrCreateNote(app, noteHandle);
  await insertContentIntoNote(app, jotNote.uuid, resultText);
  const failedNotes = await addInboxTagToNotes(app, selectedNotes);
  if (failedNotes.length) {
    await alertUser(app, buildTagFailureAlert(failedNotes.length));
  }
}

// anp-07-note-reviewer/lib/features/insertReport.js
async function handleInsertReport(app) {
  try {
    return await insertReport(app);
  } catch (error) {
    await alertError(app, error);
    return "";
  }
}
async function insertReport(app) {
  const result = await promptUser(
    app,
    REPORT_PROMPT_TITLE,
    buildReportPrompt()
  );
  if (!result) {
    await alertUser(app, ALERT_CANCELLED);
    return "";
  }
  const [
    rawGetLucky,
    rawMonthYear,
    rawOverrideModified,
    includeTags,
    excludeTags,
    rawNumberOfNotes,
    rawSortUntagged
  ] = toArray(result);
  const getLucky = Boolean(rawGetLucky);
  const overrideModified = Boolean(rawOverrideModified);
  const sortUntagged = Boolean(rawSortUntagged);
  const monthyearNumber = String(rawMonthYear ?? "").trim();
  const numberOfNotesInput = String(rawNumberOfNotes ?? "").trim() || DEFAULT_NUMBER_OF_NOTES;
  if (!isValidMonthYear(monthyearNumber) && !getLucky) {
    await alertUser(app, ALERT_INVALID_MONTH_YEAR);
    return "";
  }
  if (!isValidNotesCount(numberOfNotesInput)) {
    await alertUser(app, ALERT_INVALID_NUMBER_OF_NOTES);
    return "";
  }
  notifyUser(app, ALERT_WORKING);
  const notes = await fetchReviewableNotes(app);
  const selectedNotes = selectNotes(notes, {
    monthYear: getLucky ? "" : monthyearNumber,
    overrideModified,
    includeTags,
    excludeTags,
    lucky: getLucky,
    sortUntagged,
    limit: numberOfNotesInput
  });
  const markdownTable = buildNotesMarkdownTable(selectedNotes);
  const inputSummary = buildInputSummary({
    getLucky,
    numberOfNotes: numberOfNotesInput,
    sortUntagged,
    monthyearNumber,
    overrideModified,
    includeTags,
    excludeTags
  });
  const resultText = buildInsertReportText({
    fDate: formatAuditDate(/* @__PURE__ */ new Date()),
    inputSummary,
    markdownTable
  });
  if (typeof app.context?.replaceSelection === "function") {
    try {
      const replacementApplied = await replaceSelection(app, resultText);
      if (replacementApplied !== false) {
        await tagSelectedNotes(app, selectedNotes);
        return "";
      }
    } catch (error) {
      console.error(error);
    }
  }
  await tagSelectedNotes(app, selectedNotes);
  return resultText;
}
async function tagSelectedNotes(app, notes) {
  const failedNotes = await addInboxTagToNotes(app, notes);
  if (failedNotes.length) {
    await alertUser(app, buildTagFailureAlert(failedNotes.length));
  }
}

// anp-07-note-reviewer/lib/features/decide.js
async function handleDecide(app, link) {
  try {
    await decideLink(app, link);
  } catch (error) {
    await alertError(app, error);
  }
}
async function resolveDecideContext(app) {
  const reportNoteUUID = getContextNoteUUID(app);
  const allowedReportTags = parseAllowedReportTags(
    getDecideReportTagsSetting(app)
  );
  const reportNote = reportNoteUUID ? await findNoteByUuid(app, reportNoteUUID) : null;
  return {
    reportNoteUUID,
    allowedReportTags,
    allowed: isReportNote(reportNote, allowedReportTags)
  };
}
async function checkDecide(app, link) {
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
  const { reportNoteUUID, allowedReportTags, allowed } = await resolveDecideContext(app);
  if (!allowed) {
    await alertUser(app, buildNotReportNoteAlert(allowedReportTags));
    return;
  }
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
  const targetNote = await findNoteByUuid(app, decideUUID);
  if (!targetNote) {
    await alertUser(app, ALERT_TARGET_NOT_FOUND);
    return;
  }
  if (Array.isArray(targetNote.tags) && targetNote.tags.includes(TAG_REPORTS)) {
    await alertUser(app, ALERT_TARGET_IS_REPORT);
    return;
  }
  const result = await promptUser(
    app,
    DECIDE_PROMPT_TITLE,
    buildDecidePrompt()
  );
  if (!result) {
    await alertUser(app, ALERT_CANCELLED);
    return;
  }
  const [rawDecisionTagName, multiTag, singleTag, noteComment] = toArray(result);
  const decisionTagName = DECISION_TAGS.includes(rawDecisionTagName) ? rawDecisionTagName : "";
  const selectedTags = [...parseTagList(multiTag), ...parseTagList(singleTag)];
  if (selectedTags.length && decisionTagName) {
    await alertUser(app, ALERT_DECISION_WITH_TAGS);
    return;
  }
  if (!decisionTagName && selectedTags.length === 0) {
    await alertUser(app, ALERT_NO_DECISION);
    return;
  }
  const { addedTags, failedTags } = await applyDecideTags(app, decideUUID, {
    decisionTagName,
    multiTag,
    singleTag
  });
  if (failedTags.length) {
    await alertUser(app, buildTagFailureAlert(failedTags));
  }
  if (addedTags.size === 0) {
    return;
  }
  const formattedDate = formatAuditDate(/* @__PURE__ */ new Date());
  const noteName = `[${escapeMarkdownText(targetNote.name || "Untitled Note")}](${NOTE_URL_PREFIX}${decideUUID})`;
  const textFinal = buildAuditText({
    formattedDate,
    noteName,
    fTagsArray: Array.from(addedTags),
    noteComment
  });
  await insertContentIntoNote(app, reportNoteUUID, textFinal);
}

// anp-07-note-reviewer/lib/features/setReportTag.js
async function handleSetDecideReportTag(app) {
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
    buildSetReportTagPrompt(getDecideReportTagsSetting(app) || "")
  );
  if (result === null || result === void 0) {
    await alertUser(app, ALERT_CANCELLED);
    return;
  }
  const rawSelectedTags = toScalar(result);
  const selectedTags = Array.isArray(rawSelectedTags) ? rawSelectedTags.join(",") : rawSelectedTags || "";
  await setDecideReportTagsSetting(app, selectedTags);
  await alertUser(
    app,
    buildReportTagsUpdatedAlert(parseAllowedReportTags(selectedTags))
  );
}

// anp-07-note-reviewer/lib/features/validateSettings.js
var BOOLEAN_SETTING_VALUES = [
  "true",
  "false",
  "1",
  "0",
  "yes",
  "no",
  "on",
  "off"
];
function validatePluginSettings(settings = {}) {
  const errors = [];
  const jotCount = settings[JOT_SETTING_NUMBER_OF_NOTES];
  if (jotCount !== void 0 && String(jotCount).trim() !== "") {
    const parsed = Number(String(jotCount).trim());
    if (!Number.isInteger(parsed) || parsed <= 0 || parsed > MAX_NUMBER_OF_NOTES) {
      errors.push(
        `"${JOT_SETTING_NUMBER_OF_NOTES}" must be a whole number between 1 and ${MAX_NUMBER_OF_NOTES}.`
      );
    }
  }
  for (const key of [JOT_SETTING_GET_LUCKY, JOT_SETTING_SORT_UNTAGGED]) {
    const value = settings[key];
    if (value === void 0 || String(value).trim() === "") {
      continue;
    }
    if (!BOOLEAN_SETTING_VALUES.includes(String(value).trim().toLowerCase())) {
      errors.push(`"${key}" must be true or false.`);
    }
  }
  const jotOptions = settings[JOT_SETTING_OPTIONS];
  if (jotOptions !== void 0 && String(jotOptions).trim() !== "") {
    const { invalid } = parseJotOptionsSetting(jotOptions);
    for (const token of invalid) {
      errors.push(
        `"${JOT_SETTING_OPTIONS}" has an invalid entry "${token}" (expected entries like count=5, random=true, sort=true).`
      );
    }
  }
  const decideTags = settings[DECIDE_SETTING_REPORT_TAGS];
  if (decideTags !== void 0 && String(decideTags).trim() !== "") {
    const tags = String(decideTags).split(",").map((tag) => tag.trim()).filter(Boolean);
    if (!tags.length) {
      errors.push(
        `"${DECIDE_SETTING_REPORT_TAGS}" must contain at least one tag or be empty.`
      );
    }
    if (tags.some((tag) => /\s/.test(tag))) {
      errors.push(
        `"${DECIDE_SETTING_REPORT_TAGS}" tags cannot contain spaces.`
      );
    }
  }
  return errors.length ? errors : void 0;
}

// anp-07-note-reviewer/note-reviewer.js
var plugin = {
  appOption: {
    Analyze: handleAnalyze,
    "Decide: Set Report Tag": handleSetDecideReportTag
  },
  dailyJotOption: {
    Report: handleDailyJotReport
  },
  insertText: {
    Report: handleInsertReport
  },
  linkOption: {
    // check/run form: Amplenote only shows the Decide button on links
    // inside a report note (0-reports or a configured tag); run keeps
    // the same guard as a safeguard.
    Decide: {
      check: checkDecide,
      run: handleDecide
    }
  },
  /**
   * Reports invalid plugin settings when they are saved.
   * @param {object} app
   * @param {object} settings
   * @returns {Array<string>|undefined} error strings, or undefined when valid
   */
  validateSettings(app, settings) {
    return validatePluginSettings(settings);
  }
};
var note_reviewer_default = plugin;


return note_reviewer_default;
})()