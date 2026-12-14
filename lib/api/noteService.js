import {
  FILTER_GROUP_PLUGIN,
  FILTER_TAG_EXCLUDING_REVIEWER,
} from "../constants.js";
import { intersectByUuid } from "../utils/noteUtils.js";

/**
 * Note fetching/creation wrappers: all app.filterNotes / app.createNote /
 * app.findNote / app.insertContent / app.insertNoteContent calls live here.
 */

/**
 * Fetches reviewable notes: tagged outside the reviewer hierarchy and in
 * the plugin group (intersection of the two filters).
 * @param {object} app
 * @returns {Promise<Array<object>>}
 */
export async function fetchReviewableNotes(app) {
  // Filter by tag and by group in parallel (invoked in this order)
  const [notesByTag, notesByGroup] = await Promise.all([
    app.filterNotes({ tag: FILTER_TAG_EXCLUDING_REVIEWER }),
    app.filterNotes({ group: FILTER_GROUP_PLUGIN }),
  ]);
  // Find the intersection of the two sets
  return intersectByUuid(notesByTag, notesByGroup);
}

/**
 * Creates a new note and inserts content into it (Analyze report note).
 * @param {object} app
 * @param {string} filename
 * @param {Array<string>} tags
 * @param {string} text
 * @returns {Promise<string>} the new note UUID
 */
export async function createNoteWithContent(app, filename, tags, text) {
  const noteUUID = await app.createNote(filename, tags);
  await app.insertContent({ uuid: noteUUID }, text);
  return noteUUID;
}

/**
 * Finds a note by name+tags, creating it when missing (daily-jot Report).
 * @param {object} app
 * @param {object} noteHandle - { name, tags }
 * @returns {Promise<object>} the note handle
 */
export async function findOrCreateNote(app, noteHandle) {
  let note = await app.findNote({
    name: noteHandle.name,
    tags: noteHandle.tags,
  });
  if (!note) {
    const uuid = await app.createNote(noteHandle.name, noteHandle.tags);
    // Fall back to a minimal handle if the re-lookup misses, so callers
    // always receive a usable uuid
    note = (await app.findNote({ uuid })) || { uuid };
  }
  return note;
}

/**
 * Finds a note by UUID.
 * @param {object} app
 * @param {string} uuid
 * @returns {Promise<object>}
 */
export function findNoteByUuid(app, uuid) {
  return app.findNote({ uuid });
}

/**
 * Inserts content into an existing note.
 * @param {object} app
 * @param {string} uuid
 * @param {string} text
 * @returns {Promise<void>}
 */
export function insertContentIntoNote(app, uuid, text) {
  return app.insertNoteContent({ uuid }, text);
}
