import * as C from "../lib/constants.js";

describe("constants — reviewer tag hierarchy", () => {
  test("exports the exact tag strings", () => {
    expect(C.TAG_REPORTS).toBe("-reports/-notes-reviewer/0-reports");
    expect(C.TAG_INBOX).toBe("-reports/-notes-reviewer/1-inbox");
    expect(C.TAG_KEEP).toBe("-reports/-notes-reviewer/2-keep");
    expect(C.TAG_DISCARD).toBe("-reports/-notes-reviewer/2-discard");
    expect(C.TAG_REVIEW).toBe("-reports/-notes-reviewer/2-review");
    expect(C.TAG_MOVED).toBe("-reports/-notes-reviewer/3-moved");
  });

  test("REVIEW_TAGS lists all 7 tags in removal order", () => {
    expect(C.REVIEW_TAGS).toEqual([
      "-reports/-notes-reviewer",
      "-reports/-notes-reviewer/0-reports",
      "-reports/-notes-reviewer/1-inbox",
      "-reports/-notes-reviewer/2-discard",
      "-reports/-notes-reviewer/2-keep",
      "-reports/-notes-reviewer/2-review",
      "-reports/-notes-reviewer/3-moved",
    ]);
  });

  test("DECISION_TAGS is the Decide allowlist", () => {
    expect(C.DECISION_TAGS).toEqual([C.TAG_KEEP, C.TAG_DISCARD, C.TAG_REVIEW]);
  });

  test("REVIEW_TAGS_CSV source string is not exported (internal derivation only)", () => {
    expect(C.REVIEW_TAGS_CSV).toBeUndefined();
    expect(C.REVIEWER_TAG_ROOT).toBeUndefined();
  });
});

describe("constants — filters, misc strings, settings keys", () => {
  test("filter strings match the original plugin filters", () => {
    expect(C.FILTER_TAG_EXCLUDING_REVIEWER).toBe("^-reports/-notes-reviewer");
    expect(C.FILTER_GROUP_PLUGIN).toBe("^plugin");
  });

  test("misc strings and month names", () => {
    expect(C.NOTE_URL_PREFIX).toBe("https://www.amplenote.com/notes/");
    expect(C.HORIZONTAL_LINE).toBe("---");
    expect(C.MONTH_NAMES).toHaveLength(12);
    expect(C.MONTH_NAMES[0]).toBe("Jan_1");
    expect(C.MONTH_NAMES[11]).toBe("Dec_12");
  });

  test("defaults and setting keys", () => {
    expect(C.DEFAULT_NUMBER_OF_NOTES).toBe("5");
    expect(C.MAX_NUMBER_OF_NOTES).toBe(25);
    expect(C.JOT_SETTING_OPTIONS).toBe(
      "Jot Option [Notes, Random, Sort, Default: count=5, random=true, sort=true]",
    );
    // Legacy fallback keys stay pinned for pre-combined installs
    expect(C.JOT_SETTING_NUMBER_OF_NOTES).toBe(
      "Jot Option [Number of Notes, Default: 5]",
    );
    expect(C.JOT_SETTING_GET_LUCKY).toBe(
      "Jot Option [Select Random Notes, Default: true]",
    );
    expect(C.JOT_SETTING_SORT_UNTAGGED).toBe(
      "Jot Option [Sort Untagged First, Default: true]",
    );
    expect(C.DECIDE_SETTING_REPORT_TAGS).toBe("Decide: Report Note Tag");
  });

  test("mark colors and cycle colors", () => {
    expect(C.MARK_COLOR_DATE).toBe("#F8D616");
    expect(C.MARK_COLOR_STEP).toBe("#9AD62A");
    expect(C.MARK_CYCLE_DATE).toBe("25");
    expect(C.MARK_CYCLE_STEP).toBe("26");
  });
});

describe("constants — alert messages", () => {
  test("cancelled and working alerts are verbatim", () => {
    expect(C.ALERT_CANCELLED).toBe(
      "Operation has been cancelled. Tata! Bye Bye! Cya!",
    );
    expect(C.ALERT_WORKING).toContain("Working on it...");
    expect(C.ALERT_WORKING).toContain("large notebooks");
  });

  test("validation and decide alerts are verbatim", () => {
    expect(C.ALERT_INVALID_MONTH_YEAR).toContain("Invalid Month-Year format");
    expect(C.ALERT_INVALID_NUMBER_OF_NOTES).toBe(
      "Invalid number of notes. Please enter a number between 5 and 25.",
    );
    expect(C.ALERT_NOT_AMPLENOTE_URL).toContain("not a Amplenote note URL");
    expect(C.ALERT_NO_UUID_FOUND).toBe("No UUID found in the URL.");
    expect(C.ALERT_TARGET_NOT_FOUND).toContain(
      "linked note could not be found",
    );
    expect(C.ALERT_DECISION_WITH_TAGS).toContain(
      "Review Decision should not be selected",
    );
    expect(C.ALERT_NO_DECISION).toContain("No Decision or Tags were selected");
    expect(C.ALERT_TARGET_IS_REPORT).toContain("Review report note");
  });
});

describe("constants — validation patterns", () => {
  test("MONTH_YEAR_PATTERN accepts M-YYYY and MM-YYYY", () => {
    for (const ok of ["1-2024", "12-2024", "01-2024", "9-1999"]) {
      expect(C.MONTH_YEAR_PATTERN.test(ok)).toBe(true);
    }
  });

  test("MONTH_YEAR_PATTERN rejects out-of-range and malformed values", () => {
    for (const bad of [
      "13-2024",
      "0-2024",
      "00-2024",
      "2024-01",
      "1-24",
      "abc",
      "",
    ]) {
      expect(C.MONTH_YEAR_PATTERN.test(bad)).toBe(false);
    }
  });

  // Regression (refactor #5): prompt promises 5-25, pattern must accept 20/21
  test("NOTES_COUNT_PATTERN accepts the full 5-25 range including 20 and 21", () => {
    for (const ok of [
      "5",
      "6",
      "9",
      "05",
      "09",
      "10",
      "19",
      "20",
      "21",
      "25",
    ]) {
      expect(C.NOTES_COUNT_PATTERN.test(ok)).toBe(true);
    }
  });

  test("NOTES_COUNT_PATTERN rejects below/above range and non-numeric", () => {
    for (const bad of ["4", "04", "0", "26", "99", "", "abc", "5.5", "-5"]) {
      expect(C.NOTES_COUNT_PATTERN.test(bad)).toBe(false);
    }
  });

  test("UUID_REGEX matches canonical UUIDs case-insensitively", () => {
    expect(C.UUID_REGEX.test("00000002-1111-2222-3333-444444444442")).toBe(
      true,
    );
    expect(C.UUID_REGEX.test("ABCDEF12-3456-7890-ABCD-EF1234567890")).toBe(
      true,
    );
    expect(C.UUID_REGEX.test("not-a-uuid")).toBe(false);
    expect(C.UUID_REGEX.test("00000002111122223333444444444442")).toBe(false);
  });
});
