import { MONTH_NAMES } from "../constants.js";

/**
 * Pure pivot-table builders for the Analyze report (no app calls).
 */

/**
 * Builds a month -> year -> count matrix from notes.
 * @param {Array<object>} notes
 * @param {string} dateField - note property to bucket by ("created"/"updated")
 * @returns {object} matrix[month][year] = count
 */
export function buildPivotTable(notes, dateField) {
  const matrix = {};

  notes.forEach((note) => {
    const date = new Date(note[dateField]);
    // Skip notes whose date field is missing or unparseable instead of
    // creating a "NaN" month/year bucket.
    if (Number.isNaN(date.getTime())) {
      return;
    }
    const year = date.getFullYear();
    const month = date.getMonth() + 1; // months are 0-based in JavaScript

    if (!matrix[month]) {
      matrix[month] = {};
    }
    if (!matrix[month][year]) {
      matrix[month][year] = 0;
    }
    matrix[month][year]++;
  });

  return matrix;
}

/**
 * Generates a Markdown table from a pivot table.
 * @param {object} pivotTable
 * @returns {string}
 */
export function generatePivotMarkdownTable(pivotTable) {
  const allYears = new Set();
  Object.values(pivotTable).forEach((years) =>
    Object.keys(years).forEach((year) => allYears.add(year)),
  );
  const sortedYears = Array.from(allYears).sort(
    (a, b) => Number(a) - Number(b),
  );

  if (sortedYears.length === 0) {
    return "_No notes found for the selected date field._";
  }

  let markdownTable = "| Month | " + sortedYears.join(" | ") + " |\n";
  markdownTable += "|-------|" + sortedYears.map(() => "---").join("|") + "|\n";

  for (let month = 1; month <= 12; month++) {
    markdownTable += "| " + MONTH_NAMES[month - 1] + " | ";
    const row = sortedYears.map((year) =>
      pivotTable[month] && pivotTable[month][year]
        ? pivotTable[month][year]
        : 0,
    );
    markdownTable += row.join(" | ") + " |\n";
  }

  return markdownTable;
}
