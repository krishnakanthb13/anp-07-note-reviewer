import {
  buildNotesMarkdownTable,
  buildInputSummary,
  buildAnalysisReportText,
  buildDailyJotReportText,
  buildInsertReportText,
  buildAuditText,
  buildNotReportNoteAlert,
  buildReportTagsUpdatedAlert,
  buildTagFailureAlert,
} from "../lib/ui/templates.js";
import { MARK_CYCLE_DATE } from "../lib/constants.js";

const U1 = "00000001-1111-2222-3333-444444444441";
const U2 = "00000002-1111-2222-3333-444444444442";

describe("buildNotesMarkdownTable — Happy Path", () => {
  test("renders header and linked rows with formatted dates and tags", () => {
    const out = buildNotesMarkdownTable([
      {
        name: "Alpha",
        uuid: U1,
        created: "2024-01-15T12:00:00Z",
        updated: "2024-02-15T12:00:00Z",
        tags: ["x", "y"],
      },
    ]);
    const lines = out.split("\n");
    expect(lines[0]).toContain("| Notes | Created_On | Updated_On | Tags |");
    expect(lines[1]).toBe("|---|---|---|---|");
    expect(lines[2]).toContain(
      `|[Alpha](https://www.amplenote.com/notes/${U1})|`,
    );
    expect(lines[2]).toContain("|x,y|");
  });

  test("falls back to 'Untitled Note' when name is missing", () => {
    const out = buildNotesMarkdownTable([
      {
        uuid: U2,
        created: "2024-01-15T12:00:00Z",
        updated: "2024-01-15T12:00:00Z",
        tags: [],
      },
    ]);
    expect(out).toContain(
      `|[Untitled Note](https://www.amplenote.com/notes/${U2})|`,
    );
  });

  test("renders missing tags as an empty cell, not 'undefined'", () => {
    const out = buildNotesMarkdownTable([
      {
        name: "Alpha",
        uuid: U1,
        created: "2024-01-15T12:00:00Z",
        updated: "2024-01-15T12:00:00Z",
      },
    ]);
    expect(out).not.toContain("undefined");
    expect(out.split("\n")[2].endsWith("||")).toBe(true);
  });

  // Regression (EDGE-04): missing timestamps use the readable fallback
  test("uses 'Unknown' for missing timestamps", () => {
    const out = buildNotesMarkdownTable([
      { name: "Alpha", uuid: U1, tags: [] },
    ]);
    expect(out).toContain("Unknown");
  });
});

describe("buildNotesMarkdownTable — Regression (security W1, BUG-07)", () => {
  test("crafted note title cannot break out of link text", () => {
    const out = buildNotesMarkdownTable([
      {
        name: "Evil ](https://evil.example) <mark>hi",
        uuid: U2,
        created: "2024-01-15T12:00:00Z",
        updated: "2024-01-15T12:00:00Z",
        tags: [],
      },
    ]);
    expect(out).toContain(`](https://www.amplenote.com/notes/${U2})`);
    expect(out).toContain("\\](https://evil.example)");
    expect(out).toContain("\\<mark>");
  });

  // Regression (BUG-07): pipes/newlines must not split a table row
  test("escapes pipes and flattens newlines in note names", () => {
    const out = buildNotesMarkdownTable([
      {
        name: "Alpha | Beta\nGamma",
        uuid: U1,
        created: "2024-01-15T12:00:00Z",
        updated: "2024-01-15T12:00:00Z",
        tags: [],
      },
    ]);
    expect(out).toContain("Alpha \\| Beta Gamma");
    expect(out.split("\n")).toHaveLength(3);
  });
});

describe("buildInputSummary", () => {
  test("prints provided selections with Yes/No checkboxes", () => {
    const out = buildInputSummary({
      getLucky: true,
      numberOfNotes: "9",
      sortUntagged: true,
      monthyearNumber: "1-2024",
      overrideModified: false,
      includeTags: "x,y",
      excludeTags: "z",
    });
    expect(out).toContain("Feeling Lucky!: Yes");
    expect(out).toContain("Number of Notes (Default:5): 9");
    expect(out).toContain("Month-Year: 1-2024");
    expect(out).toContain("Include Tags: x,y");
    expect(out).toContain("Exclude Tags: z");
    expect(out).toContain("Override to Created Date: No");
    expect(out).toContain("Sort by Untagged Notes first: Yes");
  });

  test("prints 'None' for empty values and 'No' for unchecked boxes", () => {
    const out = buildInputSummary({
      getLucky: false,
      numberOfNotes: "",
      sortUntagged: false,
      monthyearNumber: "",
      overrideModified: false,
      includeTags: "",
      excludeTags: "",
    });
    expect(out.match(/None/g)).toHaveLength(4);
    expect(out.match(/: No\./g)).toHaveLength(3);
  });

  // Regression (security W2): raw prompt text is escaped
  test("escapes crafted month-year input", () => {
    const out = buildInputSummary({
      getLucky: true,
      numberOfNotes: "5",
      sortUntagged: false,
      monthyearNumber: "x](bad) <b>",
      overrideModified: false,
    });
    expect(out).toContain("x\\](bad) \\<b>");
  });

  // Regression (BUG-10/EDGE-11): array-shaped tag results render readably
  test("renders array-shaped tag selections", () => {
    const out = buildInputSummary({
      getLucky: false,
      numberOfNotes: "5",
      sortUntagged: false,
      monthyearNumber: "",
      overrideModified: false,
      includeTags: ["x", "y"],
      excludeTags: [],
    });
    expect(out).toContain("Include Tags: x,y");
    expect(out).toContain("Exclude Tags: None");
  });
});

describe("report text builders — Happy Path", () => {
  test("analysis text embeds the formatted date, pivot table and closed placeholder", () => {
    const out = buildAnalysisReportText({
      fDate: "DATE_SENTINEL",
      dateField: "updated",
      markdownTable: "PIVOT_SENTINEL",
    });
    expect(out).toContain("DATE_SENTINEL");
    expect(out).toContain("updated date");
    expect(out).toContain("PIVOT_SENTINEL");
    expect(out).toContain("{Notes Reviewer: Report}");
    expect(out).toContain("**Step 1:**");
    expect(out).toContain("**Step 2:**");
    expect(out).toContain("random selection (default 5 notes)");
    expect(out).toContain("Include Tags");
    expect(out).toContain("Exclude Tags");
    expect(out).toContain("Sort by Untagged Notes first.");
  });

  test("daily-jot and insert reports keep their distinct step wording", () => {
    const daily = buildDailyJotReportText({
      fDate: "DATE_SENTINEL",
      markdownTable: "TABLE_SENTINEL",
    });
    const insert = buildInsertReportText({
      fDate: "DATE_SENTINEL",
      inputSummary: "SUMMARY_SENTINEL",
      markdownTable: "TABLE_SENTINEL",
    });
    expect(daily).toContain("**Next Step:**");
    expect(daily).not.toContain("**Step 3:**");
    expect(insert).toContain("**Step 3:**");
    expect(insert).toContain("SUMMARY_SENTINEL");
    expect(insert).toContain("TABLE_SENTINEL");
    expect(daily).toContain("TABLE_SENTINEL");
    // Shared Decide guidance: tag-only discard wording, no stale text.
    for (const out of [daily, insert]) {
      expect(out).toContain(
        "this plugin only applies tags, it never deletes notes",
      );
      expect(out).toContain("Apply new tags instead of a decision");
      expect(out).toContain("all previous review tags are replaced");
      expect(out).toContain("**No Decision:**");
      expect(out).not.toContain("Delete the note permanently");
      expect(out).not.toContain("manually add tags");
    }
    // Daily run line records the effective selection (default 5).
    expect(daily).toContain("with random selection: 5 notes, untagged first.");
    expect(
      buildDailyJotReportText({
        fDate: "DATE_SENTINEL",
        markdownTable: "TABLE_SENTINEL",
        numberOfNotes: "7",
      }),
    ).toContain("with random selection: 7 notes, untagged first.");
    // Regression (IMP-11): the run line follows the lucky/sort settings
    // instead of always claiming a random, untagged-first selection.
    expect(
      buildDailyJotReportText({
        fDate: "DATE_SENTINEL",
        markdownTable: "TABLE_SENTINEL",
        numberOfNotes: "2",
        getLucky: false,
        sortUntagged: false,
      }),
    ).toContain("with selection: 2 notes, no untagged priority.");
    expect(
      buildDailyJotReportText({
        fDate: "DATE_SENTINEL",
        markdownTable: "TABLE_SENTINEL",
        numberOfNotes: "2",
        getLucky: false,
        sortUntagged: true,
      }),
    ).toContain("with selection: 2 notes, untagged first.");
  });
});

describe("buildAuditText", () => {
  test("joins tags with commas (no spaces) inside the audit line", () => {
    const out = buildAuditText({
      formattedDate: "DATE",
      noteName: "[Beta](https://www.amplenote.com/notes/x)",
      fTagsArray: ["tag1", "tag2"],
      noteComment: "looks good",
    });
    expect(out).toContain("[**tag1,tag2**]");
    expect(out).toContain("looks good");
    // Regression (INT-08): mark colors come from the constant, not literals.
    expect(out).toContain(`data-text-color="${MARK_CYCLE_DATE}"`);
  });

  // Regression (security W2): comment/tags escaped, pre-built link untouched
  test("escapes crafted comment and tags without double-escaping the link", () => {
    const out = buildAuditText({
      formattedDate: "DATE",
      noteName: `[Beta](https://www.amplenote.com/notes/${U2})`,
      fTagsArray: ["tag]evil"],
      noteComment: "x ](bad) <b>",
    });
    expect(out).toContain("tag\\]evil");
    expect(out).toContain("x \\](bad) \\<b>");
    expect(out).toContain(`[Beta](https://www.amplenote.com/notes/${U2})`);
  });

  // Regression (BUG-07): a multi-line comment stays on the audit line
  test("flattens newlines in the comment", () => {
    const out = buildAuditText({
      formattedDate: "DATE",
      noteName: "[Beta](https://www.amplenote.com/notes/x)",
      fTagsArray: ["tag1"],
      noteComment: "line1\nline2",
    });
    expect(out).toContain("line1 line2");
    expect(
      out.split("\n").filter((line) => line.includes("line1")),
    ).toHaveLength(1);
  });
});

describe("alert builders — Happy Path", () => {
  test("not-report-note alert lists allowed tags joined with ', '", () => {
    expect(buildNotReportNoteAlert(["tag-a", "tag-b"])).toBe(
      "Operation has been cancelled. Review: Decide can only be used from a note tagged with one of: tag-a, tag-b. Tata! Bye Bye! Cya!",
    );
  });

  test("updated-tags alert lists effective tags", () => {
    expect(buildReportTagsUpdatedAlert(["tag-a"])).toBe(
      "Decide can now run from notes tagged with: tag-a.",
    );
  });

  // Regression (BUG-17): partial tag failures are surfaced
  test("tag-failure alert accepts a count or a tag list", () => {
    expect(buildTagFailureAlert(2)).toContain("(2)");
    expect(buildTagFailureAlert(["alpha", "beta"])).toContain(": alpha, beta");
    expect(buildTagFailureAlert([])).toContain(
      "Some tags could not be applied.",
    );
  });
});
