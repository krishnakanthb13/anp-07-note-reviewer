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
        label: "I am feeling Lucky!",
        type: "checkbox",
      },
      {
        label:
          "How many Notes would you like to Review today? (Between: 5 - 25)",
        placeholder: "Default: 5",
        type: "string",
      },
      {
        label: "Sort by Untagged Notes.",
        type: "checkbox",
      },
      {
        label:
          "Type the Month-Year that you want the Report for! (Skip if the Get Lucky! is Selected!)",
        placeholder: "Eg: 1-2024",
        type: "string",
      },
      {
        label: "Override to Created Date. (Default: Last Modified / Updated)",
        type: "checkbox",
      },
    ],
  };
}

export const DECIDE_PROMPT_TITLE =
  "Step 3 - Review: Decide. >> Proceed with making the right Move!";

/**
 * Prompt config for Decide.
 * @returns {{ inputs: Array<object> }}
 */
export function buildDecidePrompt() {
  return {
    inputs: [
      {
        label: "Select The Review Decision!",
        type: "select",
        options: [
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
        label: "Free to Type a Tag to apply",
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
export function buildSetReportTagPrompt() {
  return {
    inputs: [
      {
        label:
          "Select Tag(s) for the Containing Note (Eg: your Daily Jot tag) - leave empty for reports tag only",
        type: "tags",
        limit: 10,
      },
    ],
  };
}
