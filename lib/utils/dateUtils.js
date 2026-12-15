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
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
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
 * Both the date and time parts use local time so a report created near
 * midnight is named after the same day the user sees.
 * @param {Date} [now]
 * @returns {string}
 */
export function buildTimestampedNoteName(now = new Date()) {
  if (Number.isNaN(now.getTime())) {
    return "Notes_Reviewer_unknown";
  }
  const pad = (value) => String(value).padStart(2, "0");
  const datePart = `${pad(now.getFullYear() % 100)}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const timePart = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `Notes_Reviewer_${datePart}_${timePart}`;
}
