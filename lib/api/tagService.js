import { REVIEW_TAGS, TAG_INBOX, TAG_MOVED } from "../constants.js";

/**
 * Tag wrappers: all app.addNoteTag / app.removeNoteTag calls live here.
 */

/**
 * Adds the inbox tag to every given note that has a UUID.
 * @param {object} app
 * @param {Array<object>} notes
 * @returns {Promise<void>}
 */
export async function addInboxTagToNotes(app, notes) {
  for (const note of notes) {
    if (note?.uuid) {
      await app.addNoteTag({ uuid: note.uuid }, TAG_INBOX);
    }
  }
}

/**
 * Applies a Decide outcome to a note, preserving the original order:
 * decision tag removes all review tags first, then multi/single tags are
 * added followed by the moved tag.
 * @param {object} app
 * @param {string} uuid
 * @param {object} selection - { decisionTagName, multiTag, singleTag }
 * @returns {Promise<Set<string>>} tags added, for the audit line
 */
export async function applyDecideTags(app, uuid, selection) {
  const { decisionTagName, multiTag, singleTag } = selection;
  const addedTags = new Set();

  // Remove predefined tags from the note if a decision tag is selected
  if (decisionTagName) {
    for (const tag of REVIEW_TAGS) {
      if (tag) {
        await app.removeNoteTag({ uuid }, tag);
      }
    }
    await app.addNoteTag({ uuid }, decisionTagName);
    addedTags.add(decisionTagName);
  }

  // Add multiple tags to the note if provided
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

  // Add single tag to the note if provided
  if (singleTag) {
    await app.addNoteTag({ uuid }, singleTag);
    addedTags.add(singleTag);
    await app.addNoteTag({ uuid }, TAG_MOVED);
    addedTags.add(TAG_MOVED);
  }

  return addedTags;
}
