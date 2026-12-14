import { ALERT_WORKING, DEFAULT_NUMBER_OF_NOTES } from "../constants.js";
import {
  alertError,
  alertUser,
  getJotNumberOfNotesSetting,
} from "../api/dialogService.js";
import {
  fetchReviewableNotes,
  findOrCreateNote,
  insertContentIntoNote,
} from "../api/noteService.js";
import { addInboxTagToNotes } from "../api/tagService.js";
import {
  limitNotes,
  shuffleArray,
  sortByUntaggedFirst,
} from "../utils/noteUtils.js";
import {
  buildDailyJotReportText,
  buildNotesMarkdownTable,
} from "../ui/templates.js";

/**
 * Daily-jot Report: picks the configured number of random notes, tags
 * them inbox, and appends the notes table to the jot note.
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

async function reportDailyJot(app, noteHandle) {
  alertUser(app, ALERT_WORKING);

  // Handling Manually (numberOfNotes can be left blank!)
  const jotNumberNotes = getJotNumberOfNotesSetting(app);
  const parsedNumberOfNotes = parseInt(jotNumberNotes, 10);
  const numberOfNotes =
    Number.isInteger(parsedNumberOfNotes) && parsedNumberOfNotes > 0
      ? String(parsedNumberOfNotes)
      : DEFAULT_NUMBER_OF_NOTES;
  const getLucky = true; // Modify if required to "false"
  const sortUntagged = true; // Modify if required to "false"

  let notes = await fetchReviewableNotes(app);

  if (getLucky) {
    // Randomly shuffle the notes
    shuffleArray(notes);
  }

  if (sortUntagged) {
    // Sort notes by whether they are untagged
    sortByUntaggedFirst(notes);
  }

  // Limit the number of notes
  notes = limitNotes(notes, numberOfNotes);

  // Adding Inbox Tag for all the final resulted notes
  await addInboxTagToNotes(app, notes);

  const markdownTable = buildNotesMarkdownTable(notes);

  const currentDate = new Date();
  const resultText = buildDailyJotReportText({
    fDate: currentDate,
    markdownTable,
    numberOfNotes,
  });

  const jotNote = await findOrCreateNote(app, noteHandle);
  await insertContentIntoNote(app, jotNote.uuid, resultText);
}
