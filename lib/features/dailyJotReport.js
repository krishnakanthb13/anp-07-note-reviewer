import { ALERT_WORKING } from "../constants.js";
import {
  alertError,
  alertUser,
  getJotOptionsSetting,
  notifyUser,
} from "../api/dialogService.js";
import {
  fetchReviewableNotes,
  findOrCreateNote,
  insertContentIntoNote,
} from "../api/noteService.js";
import { addInboxTagToNotes } from "../api/tagService.js";
import { formatAuditDate, selectNotes } from "../utils/index.js";
import {
  buildDailyJotReportText,
  buildNotesMarkdownTable,
  buildTagFailureAlert,
} from "../ui/templates.js";

/**
 * Daily-jot Report: picks the configured number of random notes, inserts
 * the notes table at the top of the jot note, then tags the notes inbox.
 * @param {object} app
 * @param {object} noteHandle - the daily jot note
 * @returns {Promise<void>}
 */
export async function handleDailyJotReport(app, noteHandle) {
  try {
    await reportDailyJot(app, noteHandle);
  } catch (error) {
    await alertError(app, error);
  }
}

/**
 * Daily-jot workflow body: resolves the combined Jot setting, selects
 * notes, writes the report into the jot note, then tags them inbox.
 * Errors propagate to handleDailyJotReport.
 * @param {object} app
 * @param {object} noteHandle - the daily jot note ({ uuid } when supplied)
 * @returns {Promise<void>}
 */
async function reportDailyJot(app, noteHandle) {
  notifyUser(app, ALERT_WORKING);

  // One combined setting (count/random/sort); unset fields fall back to the
  // legacy per-option settings, then to the original daily-jot defaults
  // (5 notes, random selection, untagged first).
  const { numberOfNotes, getLucky, sortUntagged } = getJotOptionsSetting(app);

  const notes = await fetchReviewableNotes(app);
  const selectedNotes = selectNotes(notes, {
    lucky: getLucky,
    sortUntagged,
    limit: numberOfNotes,
  });

  const markdownTable = buildNotesMarkdownTable(selectedNotes);
  const resultText = buildDailyJotReportText({
    fDate: formatAuditDate(new Date()),
    markdownTable,
    numberOfNotes,
    getLucky,
    sortUntagged,
  });

  // The dailyJotOption callback already identifies today's jot by UUID;
  // fall back to find-or-create only when a host omits it. Re-resolving by
  // name+tags can select the wrong note or create a duplicate.
  const jotNote = noteHandle?.uuid
    ? { uuid: noteHandle.uuid }
    : await findOrCreateNote(app, noteHandle);
  await insertContentIntoNote(app, jotNote.uuid, resultText);

  // Tag after the report is delivered so a failed write cannot leave notes
  // shortlisted without a report.
  const failedNotes = await addInboxTagToNotes(app, selectedNotes);
  if (failedNotes.length) {
    await alertUser(app, buildTagFailureAlert(failedNotes.length));
  }
}
