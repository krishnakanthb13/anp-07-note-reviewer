(() => {
// anp-07-note-reviewer/lib/constants.js
var TAG_REPORTS = "-reports/-notes-reviewer/0-reports";
var TAG_INBOX = "-reports/-notes-reviewer/1-inbox";
var TAG_KEEP = "-reports/-notes-reviewer/2-keep";
var TAG_DISCARD = "-reports/-notes-reviewer/2-discard";
var TAG_REVIEW = "-reports/-notes-reviewer/2-review";
var TAG_MOVED = "-reports/-notes-reviewer/3-moved";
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
var JOT_SETTING_NUMBER_OF_NOTES = "Jot Option [Number of Notes, Default: 5]";
var DECIDE_SETTING_REPORT_TAGS = "Decide: Report Note Tag";
var ALERT_CANCELLED = "Operation has been cancelled. Tata! Bye Bye! Cya!";
var ALERT_WORKING = "Working on it... This may take a few minutes for large notebooks. The app might seem unresponsive but we're working on it.";
var ALERT_INVALID_MONTH_YEAR = "Invalid Month-Year format. Please enter in the format 'M-YYYY' or 'MM-YYYY'. OR just select the 'I am feeling Lucky!' checkbox.";
var ALERT_INVALID_NUMBER_OF_NOTES = "Invalid number of notes. Please enter a number between 5 and 25.";
var ALERT_NOT_AMPLENOTE_URL = "Operation has been cancelled. As the Link is not a Amplenote note URL. Tata! Bye Bye! Cya!";
var ALERT_NO_UUID_FOUND = "No UUID found in the URL.";
var ALERT_TARGET_NOT_FOUND = "Operation has been cancelled. The linked note could not be found. Tata! Bye Bye! Cya!";
var ALERT_DECISION_WITH_TAGS = "Review Decision should not be selected when Multiple Tags or Single Tag are Used or Selected!";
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
function getJotNumberOfNotesSetting(app) {
  return app.settings?.[JOT_SETTING_NUMBER_OF_NOTES];
}
var cachedDecideReportTags;
function getDecideReportTagsSetting(app) {
  return cachedDecideReportTags ?? app.settings?.[DECIDE_SETTING_REPORT_TAGS];
}
async function setDecideReportTagsSetting(app, value) {
  if (typeof app.setSetting === "function") {
    await app.setSetting(DECIDE_SETTING_REPORT_TAGS, value);
  }
  cachedDecideReportTags = value;
}
function getContextNoteUUID(app) {
  return app.context?.noteUUID;
}
function replaceSelection(app, text) {
  return app.context.replaceSelection(text);
}
async function alertError(app, error) {
  console.error(error);
  try {
    await app.alert(`Operation failed: ${error?.message || String(error)}`);
  } catch {
  }
}

// anp-07-note-reviewer/lib/utils/noteUtils.js
function intersectByUuid(notesByTag, notesByGroup) {
  const notesByGroupSet = new Set(notesByGroup.map((note) => note.uuid));
  return notesByTag.filter((note) => notesByGroupSet.has(note.uuid));
}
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
  if (notesCountInput) {
    const notesCount = parseInt(notesCountInput, 10);
    return notes.slice(0, notesCount);
  }
  return notes;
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
  const parts = Array.isArray(value) ? value : (value || "").split(",");
  return [...new Set(parts.map((tag) => String(tag).trim()).filter(Boolean))];
}
function filterByTags(notes, includeTags, excludeTags) {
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
function isValidMonthYear(input) {
  return MONTH_YEAR_PATTERN.test(input);
}
function isValidNotesCount(input) {
  return NOTES_COUNT_PATTERN.test(input);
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
  return String(text ?? "").replace(/([\\[\]<])/g, "\\$1");
}
function extractUuidFromUrl(href) {
  const uuidMatch = href && href.match(UUID_REGEX);
  return uuidMatch ? uuidMatch[0] : "";
}

// anp-07-note-reviewer/lib/api/noteService.js
async function fetchReviewableNotes(app) {
  const [notesByTag, notesByGroup] = await Promise.all([
    app.filterNotes({ tag: FILTER_TAG_EXCLUDING_REVIEWER }),
    app.filterNotes({ group: FILTER_GROUP_PLUGIN })
  ]);
  return intersectByUuid(notesByTag, notesByGroup);
}
async function createNoteWithContent(app, filename, tags, text) {
  const noteUUID = await app.createNote(filename, tags);
  await app.insertContent({ uuid: noteUUID }, text);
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
  return date.toLocaleString();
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
  const datePart = now.toISOString().slice(2, 10).replace(/-/g, "");
  const timePart = now.toTimeString().slice(0, 8).replace(/:/g, "");
  return `Notes_Reviewer_${datePart}_${timePart}`;
}

// anp-07-note-reviewer/lib/utils/pivotTable.js
function buildPivotTable(notes, dateField) {
  const matrix = {};
  notes.forEach((note) => {
    const date = new Date(note[dateField]);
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
  const sortedYears = Array.from(allYears).sort();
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
        label: "Free to Type a Tag to apply",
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
  const noteRows = notes.map(
    (note) => `|[${escapeMarkdownText(note.name || "Untitled Note")}](${NOTE_URL_PREFIX}${note.uuid})|${formatDateTime(note.created)}|${formatDateTime(note.updated)}|${note.tags}|`
  );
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
  return `
> **Input Selections:**
> - Feeling Lucky!: ${escapeMarkdownText(getLucky || "None")}.
> - Filter used on Month-Year: ${escapeMarkdownText(monthyearNumber || "None")}.
> - Override to Created Date: ${escapeMarkdownText(overrideModified || "None")}.
> - Include Tags: ${escapeMarkdownText(includeTags || "None")}.
> - Exclude Tags: ${escapeMarkdownText(excludeTags || "None")}.
> - Number of Notes (Default:5): ${escapeMarkdownText(numberOfNotes || "None")}.
> - Sort by Untagged Notes first: ${escapeMarkdownText(sortUntagged || "None")}.
`;
}
function buildAnalysisReportText({ fDate, dateField, markdownTable }) {
  const hLine = HORIZONTAL_LINE;
  return `
${hLine}

### *<mark>Expand to Read more: Details on [Analysis Report: Count of Notes (Table)]</mark>* <!-- {"collapsed":true} -->

> **Review: Analyze** - Run on <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">**${fDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, with Selected option: <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">**${dateField} date**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>.
- <mark style="color:${MARK_COLOR_STEP};">**Step 1:**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Identify Note Trends <mark style="color:${MARK_COLOR_STEP};">[Review: Analyze!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. To understand your note-taking patterns, analyze the provided Pivot Table. <!-- {"indent":2} -->
        1. This table summarizes your notes (excluding standard review tags) by year and month, showing the number of notes created or modified.
        1. **Focus on High-Activity Periods:** Start by identifying the year and month with the highest number of notes. This will help you pinpoint your most active note-taking periods for deeper analysis.
        1. If you prefer a broader overview, proceed to Step 2 without selecting a specific timeframe.

${markdownTable}

### *<mark>Expand to Read more: Details on [How to Get: List of Notes]</mark>* <!-- {"collapsed":true} -->

- <mark style="color:${MARK_COLOR_STEP};">**Step 2:**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Generate Note Report <mark style="color:${MARK_COLOR_STEP};">[Review: Report!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. To generate the report, hover your mouse pointer at the end of this line and select the desired option from the pop-up menu.
        1. To create a list of notes for review, use the following options:
            1. **Quick Start:** Check "I am feeling Lucky! \u2014 random notes from any month" for a random selection (default 5 notes).
            1. **Custom Report:**
                1. Leave it unchecked and type a Month-Year from the Pivot Table (e.g. 1-2024).
                1. Check "Override to Created Date (Month-Year only; default: Last Modified)" to judge the month by creation date instead of last modified date.
                1. Optionally pick Include Tags (only notes carrying any of them) and/or Exclude Tags (skip notes carrying any of them).
                1. Specify the desired number of notes (between 5 and 25).
                1. Check "Sort by Untagged Notes first." to prioritize untagged items.

${hLine}

{Notes Reviewer: Report
 
`;
}
function buildDecideGuidance(heading) {
  return `- <mark style="color:${MARK_COLOR_STEP};">**${heading}**<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark> **Review and Categorize Notes <mark style="color:${MARK_COLOR_STEP};">[Review: Decide!]<!-- {"cycleColor":"${MARK_CYCLE_STEP}"} --></mark>**
    1. **Review Each Note:** Click on each note link to access its content. Evaluate its importance and relevance.<!-- {"indent":2} -->
        1. **Make a Decision:** Once reviewed, use the "Notes Reviewer: Decide!" button to select one of the following options:
            1. **Keep:** Preserve the note for future reference.
            1. **Discard:** Tag the note for later deletion \u2014 this plugin only applies tags, it never deletes notes.
            1. **Review:** Flag the note for another review later.
            1. **Add Tags (Optional):** Apply new tags instead of a decision; the note also gets the 3-moved tag.
            1. **Provide Context:** Briefly explain your decision to help you remember the reasoning behind it in the future.
        1. **Start with an Audit:** Begin by reviewing the audit log at the top of the page to track your progress.`;
}
function buildDailyJotReportText({
  fDate,
  markdownTable,
  numberOfNotes = DEFAULT_NUMBER_OF_NOTES
}) {
  const hLine = HORIZONTAL_LINE;
  return `
### *<mark>Expand to Read more: Details on [How to Use: List of Notes]</mark>* <!-- {"collapsed":true} -->

> **Review: Report** - Run on <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">**${fDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, with random selection: ${numberOfNotes} notes, untagged first.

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

> **Review: Report** - Run on <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">**${fDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, with Selected options:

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
> Review: Decide (Audit) - Notes: On <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">**${formattedDate}**<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>, The Note Titled: **${noteName}** underwent a review decision process. The tag: <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">[**${safeTags}**]<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark> was/were added. With comments: <mark data-text-color="25" style="color: ${MARK_COLOR_DATE};">[**${safeComment}**]<!-- {"cycleColor":"${MARK_CYCLE_DATE}"} --></mark>.
`;
}
function buildNotReportNoteAlert(allowedTags) {
  return `Operation has been cancelled. Review: Decide can only be used from a note tagged with one of: ${allowedTags.join(", ")}. Tata! Bye Bye! Cya!`;
}
function buildReportTagsUpdatedAlert(allowedTags) {
  return `Decide can now run from notes tagged with: ${allowedTags.join(", ")}.`;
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
    alertUser(app, ALERT_CANCELLED);
    return;
  }
  alertUser(app, ALERT_WORKING);
  const dateField = result;
  const notes = await fetchReviewableNotes(app);
  const pivotTable = buildPivotTable(notes, dateField);
  const markdownTable = generatePivotMarkdownTable(pivotTable);
  const filename = buildTimestampedNoteName();
  const currentDate = /* @__PURE__ */ new Date();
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
  for (const note of notes) {
    if (note?.uuid) {
      await app.addNoteTag({ uuid: note.uuid }, TAG_INBOX);
    }
  }
}
async function applyDecideTags(app, uuid, selection) {
  const { decisionTagName, multiTag, singleTag } = selection;
  const addedTags = /* @__PURE__ */ new Set();
  if (decisionTagName) {
    for (const tag of REVIEW_TAGS) {
      if (tag) {
        await app.removeNoteTag({ uuid }, tag);
      }
    }
    await app.addNoteTag({ uuid }, decisionTagName);
    addedTags.add(decisionTagName);
  }
  if (multiTag) {
    const selectedTags = multiTag.split(",").map((tag) => tag.trim());
    for (const tag of selectedTags) {
      if (tag) {
        await app.addNoteTag({ uuid }, tag);
        addedTags.add(tag);
      }
    }
    await app.addNoteTag({ uuid }, TAG_MOVED);
    addedTags.add(TAG_MOVED);
  }
  if (singleTag) {
    await app.addNoteTag({ uuid }, singleTag);
    addedTags.add(singleTag);
    await app.addNoteTag({ uuid }, TAG_MOVED);
    addedTags.add(TAG_MOVED);
  }
  return addedTags;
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
  alertUser(app, ALERT_WORKING);
  const jotNumberNotes = getJotNumberOfNotesSetting(app);
  const parsedNumberOfNotes = parseInt(jotNumberNotes, 10);
  const numberOfNotes = Number.isInteger(parsedNumberOfNotes) && parsedNumberOfNotes > 0 ? String(parsedNumberOfNotes) : DEFAULT_NUMBER_OF_NOTES;
  const getLucky = true;
  const sortUntagged = true;
  let notes = await fetchReviewableNotes(app);
  if (getLucky) {
    shuffleArray(notes);
  }
  if (sortUntagged) {
    sortByUntaggedFirst(notes);
  }
  notes = limitNotes(notes, numberOfNotes);
  await addInboxTagToNotes(app, notes);
  const markdownTable = buildNotesMarkdownTable(notes);
  const currentDate = /* @__PURE__ */ new Date();
  const resultText = buildDailyJotReportText({
    fDate: currentDate,
    markdownTable,
    numberOfNotes
  });
  const jotNote = await findOrCreateNote(app, noteHandle);
  await insertContentIntoNote(app, jotNote.uuid, resultText);
}

// anp-07-note-reviewer/lib/features/insertReport.js
async function handleInsertReport(app) {
  try {
    await insertReport(app);
  } catch (error) {
    await alertError(app, error);
  }
}
async function insertReport(app) {
  const result = await promptUser(
    app,
    REPORT_PROMPT_TITLE,
    buildReportPrompt()
  );
  if (!result) {
    alertUser(app, ALERT_CANCELLED);
    return;
  }
  alertUser(app, ALERT_WORKING);
  const [
    getLucky,
    monthyearNumber,
    overrideModified,
    includeTags,
    excludeTags,
    numberOfNotes,
    sortUntagged
  ] = result;
  const numberOfNotesInput = numberOfNotes || DEFAULT_NUMBER_OF_NOTES;
  if (!isValidMonthYear(monthyearNumber) && !getLucky) {
    await alertUser(app, ALERT_INVALID_MONTH_YEAR);
    return;
  }
  if (!isValidNotesCount(numberOfNotesInput)) {
    await alertUser(app, ALERT_INVALID_NUMBER_OF_NOTES);
    return;
  }
  let notes = await fetchReviewableNotes(app);
  if (getLucky === false && monthyearNumber) {
    notes = filterByMonthYear(notes, monthyearNumber, overrideModified);
    shuffleArray(notes);
  }
  if (getLucky) {
    shuffleArray(notes);
  }
  notes = filterByTags(notes, includeTags, excludeTags);
  if (sortUntagged) {
    sortByUntaggedFirst(notes);
  }
  notes = limitNotes(notes, numberOfNotesInput);
  await addInboxTagToNotes(app, notes);
  const markdownTable = buildNotesMarkdownTable(notes);
  const currentDate = /* @__PURE__ */ new Date();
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
    fDate: currentDate,
    inputSummary,
    markdownTable
  });
  await replaceSelection(app, resultText);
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
    alertUser(app, buildNotReportNoteAlert(allowedReportTags));
    return;
  }
  const result = await promptUser(
    app,
    DECIDE_PROMPT_TITLE,
    buildDecidePrompt()
  );
  if (!result) {
    alertUser(app, ALERT_CANCELLED);
    return;
  }
  const [decisionTagName, multiTag, singleTag, noteComment] = result;
  if ((multiTag || singleTag) && decisionTagName) {
    alertUser(app, ALERT_DECISION_WITH_TAGS);
    return;
  }
  const decideUrl = link.href || "";
  if (!isAmplenoteNoteUrl(decideUrl)) {
    alertUser(app, ALERT_NOT_AMPLENOTE_URL);
    return;
  }
  const decideUUID = extractUuidFromUrl(link.href);
  if (!decideUUID) {
    alertUser(app, ALERT_NO_UUID_FOUND);
    return;
  }
  const targetNote = await findNoteByUuid(app, decideUUID);
  if (!targetNote) {
    alertUser(app, ALERT_TARGET_NOT_FOUND);
    return;
  }
  const addedTags = await applyDecideTags(app, decideUUID, {
    decisionTagName,
    multiTag,
    singleTag
  });
  const currentDate = /* @__PURE__ */ new Date();
  const formattedDate = formatAuditDate(currentDate);
  const noteName = `[${escapeMarkdownText(targetNote.name)}](${NOTE_URL_PREFIX}${decideUUID})`;
  const addedTagsArray = Array.from(addedTags);
  const textFinal = buildAuditText({
    formattedDate,
    noteName,
    fTagsArray: addedTagsArray,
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
    alertUser(app, ALERT_CANCELLED);
    return;
  }
  const rawSelectedTags = Array.isArray(result) ? result[0] : result;
  const selectedTags = Array.isArray(rawSelectedTags) ? rawSelectedTags.join(",") : rawSelectedTags || "";
  await setDecideReportTagsSetting(app, selectedTags);
  alertUser(
    app,
    buildReportTagsUpdatedAlert(parseAllowedReportTags(selectedTags))
  );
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
  }
};
var note_reviewer_default = plugin;


return note_reviewer_default;
})()