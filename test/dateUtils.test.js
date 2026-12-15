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
  // Regression (EDGE-04): missing/invalid timestamps use a readable fallback
  test("returns 'Unknown' for unparseable input", () => {
    expect(formatDateTime("not-a-date")).toBe("Unknown");
  });

  test("returns 'Unknown' for undefined input", () => {
    expect(formatDateTime(undefined)).toBe("Unknown");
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
  // Regression (BUG-06): both parts come from the same (local) clock
  test("builds Notes_Reviewer_<YYMMDD>_<HHMMSS> from local components", () => {
    const instant = new Date(2024, 2, 15, 10, 20, 30);
    expect(buildTimestampedNoteName(instant)).toBe(
      "Notes_Reviewer_240315_102030",
    );
  });

  test("uses the local date around midnight instead of the UTC date", () => {
    const justAfterMidnight = new Date(2024, 2, 16, 0, 30, 0);
    expect(buildTimestampedNoteName(justAfterMidnight)).toBe(
      "Notes_Reviewer_240316_003000",
    );
  });

  test("defaults to the current date when no argument is given", () => {
    expect(buildTimestampedNoteName()).toMatch(/^Notes_Reviewer_\d{6}_\d{6}$/);
  });

  test("returns a stable name for an invalid Date", () => {
    expect(buildTimestampedNoteName(new Date("not-a-date"))).toBe(
      "Notes_Reviewer_unknown",
    );
  });
});
