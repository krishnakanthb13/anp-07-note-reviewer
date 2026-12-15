// Reviewer tag hierarchy
export const TAG_REPORTS = "-reports/-notes-reviewer/0-reports";
export const TAG_INBOX = "-reports/-notes-reviewer/1-inbox";
export const TAG_KEEP = "-reports/-notes-reviewer/2-keep";
export const TAG_DISCARD = "-reports/-notes-reviewer/2-discard";
export const TAG_REVIEW = "-reports/-notes-reviewer/2-review";
export const TAG_MOVED = "-reports/-notes-reviewer/3-moved";

// Valid Decide decision tags (the select's allowlist)
export const DECISION_TAGS = [TAG_KEEP, TAG_DISCARD, TAG_REVIEW];

// Predefined review tags removed when a decision tag is applied (order preserved)
const REVIEW_TAGS_CSV =
  "-reports/-notes-reviewer,-reports/-notes-reviewer/0-reports,-reports/-notes-reviewer/1-inbox,-reports/-notes-reviewer/2-discard,-reports/-notes-reviewer/2-keep,-reports/-notes-reviewer/2-review,-reports/-notes-reviewer/3-moved";
export const REVIEW_TAGS = REVIEW_TAGS_CSV.split(",").map((tag) => tag.trim());

// Note filters used to build the reviewable-notes set
export const FILTER_TAG_EXCLUDING_REVIEWER = "^-reports/-notes-reviewer";
export const FILTER_GROUP_PLUGIN = "^plugin";

// Misc strings
export const NOTE_URL_PREFIX = "https://www.amplenote.com/notes/";
export const HORIZONTAL_LINE = "---";
// Highlight colors used by the <mark> elements in report templates
export const MARK_COLOR_DATE = "#F8D616";
export const MARK_COLOR_STEP = "#9AD62A";
export const MARK_CYCLE_DATE = "25";
export const MARK_CYCLE_STEP = "26";
export const MONTH_NAMES = [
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
  "Dec_12",
];
export const DEFAULT_NUMBER_OF_NOTES = "5";
export const MAX_NUMBER_OF_NOTES = 25;
// Single daily-jot setting: comma-separated key=value entries, e.g.
// "count=5, random=true, sort=true" (any subset; defaults per field).
export const JOT_SETTING_OPTIONS =
  "Jot Option [Notes, Random, Sort, Default: count=5, random=true, sort=true]";
// Legacy per-option keys, kept only as a read fallback for installs that
// were configured before the combined setting (not shown in new installs).
export const JOT_SETTING_NUMBER_OF_NOTES =
  "Jot Option [Number of Notes, Default: 5]";
export const JOT_SETTING_GET_LUCKY =
  "Jot Option [Select Random Notes, Default: true]";
export const JOT_SETTING_SORT_UNTAGGED =
  "Jot Option [Sort Untagged First, Default: true]";
// Additional tag(s) (comma-separated) Decide is allowed to run from, on top
// of TAG_REPORTS - e.g. the tag on the user's daily jot note
export const DECIDE_SETTING_REPORT_TAGS = "Decide: Report Note Tag";

// Alert messages
export const ALERT_CANCELLED =
  "Operation has been cancelled. Tata! Bye Bye! Cya!";
export const ALERT_WORKING =
  "Working on it... This may take a few minutes for large notebooks. The app might seem unresponsive but we're working on it.";
export const ALERT_INVALID_MONTH_YEAR =
  "Invalid Month-Year format. Please enter in the format 'M-YYYY' or 'MM-YYYY'. OR just select the 'I am feeling Lucky!' checkbox.";
export const ALERT_INVALID_NUMBER_OF_NOTES =
  "Invalid number of notes. Please enter a number between 5 and 25.";
export const ALERT_NOT_AMPLENOTE_URL =
  "Operation has been cancelled. As the Link is not a Amplenote note URL. Tata! Bye Bye! Cya!";
export const ALERT_NO_UUID_FOUND = "No UUID found in the URL.";
export const ALERT_TARGET_NOT_FOUND =
  "Operation has been cancelled. The linked note could not be found. Tata! Bye Bye! Cya!";
export const ALERT_DECISION_WITH_TAGS =
  "Review Decision should not be selected when Multiple Tags or Single Tag are Used or Selected!";
export const ALERT_NO_DECISION =
  "No Decision or Tags were selected. Operation has been cancelled. Tata! Bye Bye! Cya!";
export const ALERT_TARGET_IS_REPORT =
  "Operation has been cancelled. The linked note is a Review report note. Tata! Bye Bye! Cya!";

// Validation patterns
export const MONTH_YEAR_PATTERN = /^(0?[1-9]|1[0-2])-(\d{4})$/;
// 5-25, optionally zero-padded below 10 (e.g. "5", "09", "20", "25")
export const NOTES_COUNT_PATTERN = /^(0?[5-9]|1\d|2[0-5])$/;
export const UUID_REGEX =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
