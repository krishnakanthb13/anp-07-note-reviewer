import { TAG_DISCARD, TAG_KEEP, TAG_REVIEW } from "../constants.js";

/**
 * Pure prompt definitions (no app calls, no side effects).
 */

export const ANALYZE_PROMPT_TITLE =
  "Step 1 - Review: Analyze. >> Get a glimpse of your whole bunch of notes";

/**
 * Prompt config for Analyze: how to bucket notes by date.
 * @returns {{ inputs: Array<object> }}
 */
export function buildAnalyzePrompt() {
  return {
    inputs: [
      {
        label: "How do you want to proceed with building the Analysis By?",
        type: "radio",
        options: [
          { label: "Note Created Date", value: "created" },
          { label: "Note Last Modified Date (Suggested)", value: "updated" },
        ],
      },
    ],
  };
}

export const REPORT_PROMPT_TITLE =
  "Step 2 - Review: Report. >> Select based on your Today's Availability!";

/**
 * Prompt config for insertText Report.
 * @returns {{ inputs: Array<object> }}
 */
export function buildReportPrompt() {
  return {
    inputs: [
      {
        label: "I am feeling Lucky! — random notes from any month",
        type: "checkbox",
      },
      {
        label: "Month-Year for this Report (leave empty if Lucky is checked)",
        placeholder: "e.g. 1-2024",
        type: "string",
      },
      {
        label:
          "Override to Created Date (Month-Year only; default: Last Modified)",
        type: "checkbox",
      },
      {
        label: "Include Tags (any of these; leave empty for all)",
        type: "tags",
        limit: 10,
      },
      {
        label: "Exclude Tags (skip notes with any of these)",
        type: "tags",
        limit: 10,
      },
      {
        label: "How many Notes would you like to Review today? (5 - 25)",
        placeholder: "Default: 5",
        type: "string",
      },
      {
        label: "Sort by Untagged Notes first.",
        type: "checkbox",
      },
    ],
  };
}

export const DECIDE_PROMPT_TITLE =
  "Step 3 - Review: Decide. >> Proceed with making the right Move!";

/**
 * Prompt config for Decide.
 *
 * The select deliberately starts with an empty value: a select cannot be
 * cleared once a value is chosen, so without a "no decision" option the
 * retag-only path below would be unreachable (and the first option would be
 * applied by default).
 * @returns {{ inputs: Array<object> }}
 */
export function buildDecidePrompt() {
  return {
    inputs: [
      {
        label: "Select The Review Decision!",
        type: "select",
        options: [
          {
            label: "No Decision - apply the tags below only",
            value: "",
          },
          { label: "Keep - Review Completed!", value: TAG_KEEP },
          { label: "Discard - Review Completed!", value: TAG_DISCARD },
          { label: "Review - Review Pending!", value: TAG_REVIEW },
        ],
      },
      {
        label: "Select Tags outside the Standardized Review Tags!",
        type: "tags",
        limit: 10,
      },
      {
        label: "Free to Type Tag(s) to apply (comma-separated)",
        placeholder: "Your tag here",
        type: "string",
      },
      {
        label: "Add your comments for this Review!",
        placeholder: "To remind yourself why you made this move!",
        type: "text",
      },
    ],
  };
}

export const SET_REPORT_TAG_PROMPT_TITLE =
  "Review: Decide >> Select tag(s) for notes Decide is allowed to run from";

/**
 * Prompt config for "Decide: Set Report Tag": pick additional tag(s) for
 * the containing note (on top of the built-in reports tag), e.g. the tag
 * on the user's daily jot note. Returns a comma-separated tags string.
 * @returns {{ inputs: Array<object> }}
 */
export function buildSetReportTagPrompt(currentTags = "") {
  return {
    inputs: [
      {
        label:
          "Select Tag(s) for the Containing Note (Eg: your Daily Jot tag) - leave empty for reports tag only",
        type: "tags",
        value: currentTags,
        limit: 10,
      },
    ],
  };
}
