import {
  buildNotesMarkdownTable,
  buildInputSummary,
  buildAnalysisReportText,
  buildDailyJotReportText,
  buildInsertReportText,
  buildAuditText,
  buildNotReportNoteAlert,
  buildReportTagsUpdatedAlert,
} from "../lib/ui/templates.js";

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
});

describe("buildNotesMarkdownTable — Regression (security W1)", () => {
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
});

describe("buildInputSummary", () => {
  test("prints provided selections", () => {
    const out = buildInputSummary({
      getLucky: true,
      numberOfNotes: "9",
      sortUntagged: true,
      monthyearNumber: "1-2024",
      overrideModified: false,
      includeTags: "x,y",
      excludeTags: "z",
    });
    expect(out).toContain("Feeling Lucky!: true");
    expect(out).toContain("Number of Notes (Default:5): 9");
    expect(out).toContain("Month-Year: 1-2024");
    expect(out).toContain("Include Tags: x,y");
    expect(out).toContain("Exclude Tags: z");
    expect(out).toContain("Override to Created Date: None");
    expect(out).toContain("Sort by Untagged Notes first: true");
  });

  test("prints 'None' for falsy selections", () => {
    const out = buildInputSummary({
      getLucky: false,
      numberOfNotes: "",
      sortUntagged: false,
      monthyearNumber: "",
      overrideModified: false,
      includeTags: "",
      excludeTags: "",
    });
    expect(out.match(/None/g)).toHaveLength(7);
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
});

describe("report text builders — Happy Path", () => {
  test("analysis text embeds date field, pivot table and report placeholder", () => {
    const out = buildAnalysisReportText({
      fDate: "DATE_SENTINEL",
      dateField: "updated",
      markdownTable: "PIVOT_SENTINEL",
    });
    expect(out).toContain("DATE_SENTINEL");
    expect(out).toContain("updated date");
    expect(out).toContain("PIVOT_SENTINEL");
    expect(out).toContain("{Notes Reviewer: Report");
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
});
