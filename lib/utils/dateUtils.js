/**
 * Pure date/time formatting helpers (no app calls).
 */

/**
 * Formats a date-time string for the notes table.
 * @param {string} dateTimeStr
 * @returns {string}
 */
export function formatDateTime(dateTimeStr) {
  const date = new Date(dateTimeStr);
  return date.toLocaleString();
}

/**
 * Formats a Date for the Decide audit line.
 * @param {Date} date
 * @returns {string}
 */
export function formatAuditDate(date) {
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/**
 * Builds the timestamped report-note name, e.g. Notes_Reviewer_260114_123456.
 * @param {Date} [now]
 * @returns {string}
 */
export function buildTimestampedNoteName(now = new Date()) {
  const datePart = now.toISOString().slice(2, 10).replace(/-/g, "");
  const timePart = now.toTimeString().slice(0, 8).replace(/:/g, "");
  return `Notes_Reviewer_${datePart}_${timePart}`;
}
