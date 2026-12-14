import {
  formatDateTime,
  formatAuditDate,
  buildTimestampedNoteName,
} from "../lib/utils/dateUtils.js";

describe("formatDateTime — Happy Path", () => {
  test("formats a valid ISO string containing the year", () => {
    const out = formatDateTime("2024-01-15T12:00:00Z");
    expect(typeof out).toBe("string");
    expect(out).toContain("2024");
  });
});

describe("formatDateTime — Edge Cases", () => {
  test("returns 'Invalid Date' for unparseable input", () => {
    expect(formatDateTime("not-a-date")).toBe("Invalid Date");
  });

  test("returns 'Invalid Date' for undefined input", () => {
    expect(formatDateTime(undefined)).toBe("Invalid Date");
  });
});

describe("formatAuditDate — Happy Path", () => {
  test("uses en-US MM/DD/YYYY, hh:mm:ss AM/PM formatting", () => {
    const date = new Date(2024, 0, 15, 10, 20, 30);
    const expected = date.toLocaleString("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    expect(formatAuditDate(date)).toBe(expected);
    expect(formatAuditDate(date)).toMatch(/^\d{2}\/\d{2}\/\d{4}/);
  });
});

describe("buildTimestampedNoteName — Happy Path", () => {
  test("builds Notes_Reviewer_<YYMMDD>_<HHMMSS> from the given instant (UTC date part)", () => {
    const instant = new Date("2024-03-15T10:20:30.000Z");
    const name = buildTimestampedNoteName(instant);
    expect(name).toMatch(/^Notes_Reviewer_\d{6}_\d{6}$/);
    expect(name.startsWith("Notes_Reviewer_240315_")).toBe(true);
  });

  test("defaults to the current date when no argument is given", () => {
    expect(buildTimestampedNoteName()).toMatch(/^Notes_Reviewer_\d{6}_\d{6}$/);
  });
});
