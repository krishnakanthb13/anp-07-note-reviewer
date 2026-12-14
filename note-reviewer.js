import { handleAnalyze } from "./lib/features/analyze.js";
import { handleDailyJotReport } from "./lib/features/dailyJotReport.js";
import { handleInsertReport } from "./lib/features/insertReport.js";
import { handleDecide, checkDecide } from "./lib/features/decide.js";
import { handleSetDecideReportTag } from "./lib/features/setReportTag.js";

/**
 * Amplenote Plugin: Note Reviewer (anp-07-note-reviewer)
 *
 * Three-step note review workflow:
 * 1. Analyze - pivot table of notes by month/year, saved to a report note.
 * 2. Report  - pick notes to review (lucky / month-year), tagged inbox.
 * 3. Decide  - keep/discard/review (or retag) a linked note, with audit log.
 */
const plugin = {
  appOption: {
    Analyze: handleAnalyze,
    "Decide: Set Report Tag": handleSetDecideReportTag,
  },
  dailyJotOption: {
    Report: handleDailyJotReport,
  },
  insertText: {
    Report: handleInsertReport,
  },
  linkOption: {
    // check/run form: Amplenote only shows the Decide button on links
    // inside a report note (0-reports or a configured tag); run keeps
    // the same guard as a safeguard.
    Decide: {
      check: checkDecide,
      run: handleDecide,
    },
  },
};

export default plugin;
