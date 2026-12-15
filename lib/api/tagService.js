import { REVIEW_TAGS, TAG_INBOX, TAG_MOVED } from "../constants.js";
import { normalizeTagName, parseTagList } from "../utils/noteUtils.js";

/**
 * Tag wrappers: all app.addNoteTag / app.removeNoteTag calls live here.
 */

/**
 * Adds the inbox tag to every given note that has a UUID.
 * @param {object} app
 * @param {Array<object>} notes
 * @returns {Promise<Array<string>>} UUIDs whose tag could not be added
 */
export async function addInboxTagToNotes(app, notes) {
  const failedNotes = [];
  for (const note of notes) {
    if (!note?.uuid) {
      continue;
    }
    const added = await app.addNoteTag({ uuid: note.uuid }, TAG_INBOX);
    if (added === false) {
      failedNotes.push(note.uuid);
    }
  }
  return failedNotes;
}

/**
 * Applies a Decide outcome to a note. A decision or a retag replaces the
 * previous review state: all review tags are removed first, then the
 * decision tag or the selected tags are added. A retag also adds the moved
 * tag. Mutations stay sequential by design — ordering is user-visible state.
 * @param {object} app
 * @param {string} uuid
 * @param {object} selection - { decisionTagName, multiTag, singleTag }
 * @returns {Promise<{addedTags: Set<string>, failedTags: Array<string>}>}
 */
export async function applyDecideTags(app, uuid, selection) {
  const { decisionTagName, multiTag, singleTag } = selection;
  const addedTags = new Set();
  const failedTags = [];

  const addTag = async (tag) => {
    const added = await app.addNoteTag({ uuid }, tag);
    if (added === false) {
      failedTags.push(tag);
      return;
    }
    addedTags.add(tag);
  };

  const removeTag = async (tag) => {
    const removed = await app.removeNoteTag({ uuid }, tag);
    if (removed === false) {
      failedTags.push(tag);
    }
  };

  // Normalize and de-duplicate both tag inputs (tags inputs may resolve to
  // a comma-separated string or an array, and free-text may contain commas).
  const selectedTags = [
    ...new Set(
      [...parseTagList(multiTag), ...parseTagList(singleTag)]
        .map(normalizeTagName)
        .filter(Boolean),
    ),
  ];

  // Nothing selected: leave the note untouched (the handler also guards this).
  if (!decisionTagName && selectedTags.length === 0) {
    return { addedTags, failedTags };
  }

  for (const tag of REVIEW_TAGS) {
    await removeTag(tag);
  }

  if (decisionTagName) {
    await addTag(decisionTagName);
  }

  for (const tag of selectedTags) {
    await addTag(tag);
  }

  if (selectedTags.length) {
    await addTag(TAG_MOVED);
  }

  return { addedTags, failedTags };
}
