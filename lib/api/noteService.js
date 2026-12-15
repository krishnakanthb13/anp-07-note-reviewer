import {
  FILTER_GROUP_PLUGIN,
  FILTER_TAG_EXCLUDING_REVIEWER,
} from "../constants.js";

/**
 * Note fetching/creation wrappers: all app.filterNotes / app.createNote /
 * app.findNote / app.insertNoteContent calls live here.
 */

/**
 * Fetches reviewable notes in one filter request: tagged outside the
 * reviewer hierarchy and outside the active-plugin group.
 *
 * Note: `^plugin` group negation is not documented in the API reference
 * (the `^` prefix is documented for tag filters; group values are a closed
 * set), but it is the filter the original plugin has always used and the
 * host's query parser accepts. This single combined request also relies on
 * the host applying BOTH criteria from one `filterParams` object (AND
 * semantics) — the previous two-call version guaranteed the intersection
 * in code. Both behaviors are recorded as live-notebook assumptions in
 * CODE_DOCUMENTATION.md §6; keep this call site documented if the host
 * behavior ever changes.
 * @param {object} app
 * @returns {Promise<Array<object>>}
 */
export async function fetchReviewableNotes(app) {
  return app.filterNotes({
    tag: FILTER_TAG_EXCLUDING_REVIEWER,
    group: FILTER_GROUP_PLUGIN,
  });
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
  await app.insertNoteContent({ uuid: noteUUID }, text);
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
 * Inserts content at the top of an existing note (Amplenote's default;
 * pass `{ atEnd: true }` if append semantics are ever required).
 * @param {object} app
 * @param {string} uuid
 * @param {string} text
 * @returns {Promise<void>}
 */
export function insertContentIntoNote(app, uuid, text) {
  return app.insertNoteContent({ uuid }, text);
}
