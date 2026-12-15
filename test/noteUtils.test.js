import { jest } from "@jest/globals";
import {
  shuffleArray,
  sortByUntaggedFirst,
  limitNotes,
  tagMatches,
  normalizeTagName,
  filterByMonthYear,
  parseTagList,
  filterByTags,
  selectNotes,
  isValidMonthYear,
  isValidNotesCount,
  isAmplenoteNoteUrl,
  parseAllowedReportTags,
  isReportNote,
  escapeMarkdownText,
  extractUuidFromUrl,
} from "../lib/utils/noteUtils.js";
import { NOTE_URL_PREFIX, TAG_REPORTS } from "../lib/constants.js";

const n = (uuid, extra = {}) => ({ uuid, ...extra });

describe("shuffleArray", () => {
  afterEach(() => jest.restoreAllMocks());

  test("returns the same array containing exactly the same elements", () => {
    const arr = [1, 2, 3, 4, 5];
    const out = shuffleArray(arr);
    expect(out).toBe(arr);
    expect([...out].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
  });

  test("handles empty and single-element arrays", () => {
    expect(shuffleArray([])).toEqual([]);
    expect(shuffleArray([42])).toEqual([42]);
  });

  test("deterministic swap sequence with stubbed Math.random", () => {
    const seq = [0.0, 0.9];
    jest.spyOn(Math, "random").mockImplementation(() => seq.shift());
    // i=2: j=floor(0.0*3)=0 -> [3,2,1]; i=1: j=floor(0.9*2)=1 -> unchanged
    expect(shuffleArray([1, 2, 3])).toEqual([3, 2, 1]);
  });
});

describe("sortByUntaggedFirst", () => {
  // Regression (refactor #4): old comparator never returned 0 and ignored b
  test("puts every untagged note before every tagged note, stable within groups", () => {
    const tagged1 = n("t1", { tags: ["x"] });
    const untagged1 = n("u1", { tags: [] });
    const tagged2 = n("t2", { tags: ["y"] });
    const untagged2 = n("u2", { tags: [] });
    const out = sortByUntaggedFirst([tagged1, untagged1, tagged2, untagged2]);
    expect(out.map((x) => x.uuid)).toEqual(["u1", "u2", "t1", "t2"]);
  });

  test("treats missing tags as untagged without throwing", () => {
    const noTags = n("n1");
    const tagged = n("t1", { tags: ["x"] });
    expect(() => sortByUntaggedFirst([tagged, noTags])).not.toThrow();
    expect(sortByUntaggedFirst([tagged, noTags])[0].uuid).toBe("n1");
  });

  test("handles empty array", () => {
    expect(sortByUntaggedFirst([])).toEqual([]);
  });
});

describe("limitNotes", () => {
  const notes = [n("1"), n("2"), n("3")];

  test("slices to the requested count (trimmed)", () => {
    expect(limitNotes(notes, "2").map((x) => x.uuid)).toEqual(["1", "2"]);
    expect(limitNotes(notes, " 2 ").map((x) => x.uuid)).toEqual(["1", "2"]);
  });

  test("returns the same array when count is falsy", () => {
    expect(limitNotes(notes, "")).toBe(notes);
    expect(limitNotes(notes, null)).toBe(notes);
    expect(limitNotes(notes, undefined)).toBe(notes);
  });

  // Regression (EDGE-02): non-numeric/zero/negative must not erase the list
  test("non-numeric, zero and negative counts leave the list unchanged", () => {
    expect(limitNotes(notes, "abc")).toBe(notes);
    expect(limitNotes(notes, "0")).toBe(notes);
    expect(limitNotes(notes, "-1")).toBe(notes);
  });
});

describe("tagMatches", () => {
  test("matches exact tags and child tags", () => {
    expect(tagMatches(["work"], "work")).toBe(true);
    expect(tagMatches(["work/project"], "work")).toBe(true);
    expect(tagMatches(["work/project/deep"], "work")).toBe(true);
  });

  test("does not match unrelated prefixes", () => {
    expect(tagMatches(["workshop"], "work")).toBe(false);
    expect(tagMatches(["my-work/project"], "work")).toBe(false);
  });

  test("handles missing tags and empty queries", () => {
    expect(tagMatches(undefined, "work")).toBe(false);
    expect(tagMatches(["work"], "")).toBe(false);
  });
});

describe("normalizeTagName", () => {
  test("lowercases, trims and converts whitespace to dashes", () => {
    expect(normalizeTagName(" My Tag ")).toBe("my-tag");
    expect(normalizeTagName("WORK  project")).toBe("work-project");
  });

  test("handles null/undefined/numbers", () => {
    expect(normalizeTagName(null)).toBe("");
    expect(normalizeTagName(undefined)).toBe("");
    expect(normalizeTagName(42)).toBe("42");
  });
});

describe("filterByMonthYear", () => {
  const notes = [
    n("a", {
      created: "2024-01-15T12:00:00Z",
      updated: "2024-02-15T12:00:00Z",
    }),
    n("b", {
      created: "2023-06-15T12:00:00Z",
      updated: "2024-01-15T12:00:00Z",
    }),
  ];

  test("filters by updated date by default", () => {
    expect(
      filterByMonthYear(notes, "1-2024", false).map((x) => x.uuid),
    ).toEqual(["b"]);
    expect(
      filterByMonthYear(notes, "2-2024", false).map((x) => x.uuid),
    ).toEqual(["a"]);
  });

  test("filters by created date when overrideModified is set", () => {
    expect(filterByMonthYear(notes, "1-2024", true).map((x) => x.uuid)).toEqual(
      ["a"],
    );
    expect(filterByMonthYear(notes, "6-2023", true).map((x) => x.uuid)).toEqual(
      ["b"],
    );
  });

  test("returns [] for no matches and for malformed input", () => {
    expect(filterByMonthYear(notes, "3-2024", false)).toEqual([]);
    expect(filterByMonthYear(notes, "abc", false)).toEqual([]);
  });
});

describe("parseTagList", () => {
  test("splits comma-separated string, trims, drops empties, dedupes", () => {
    expect(parseTagList("a, b,,a, c ")).toEqual(["a", "b", "c"]);
  });

  test("accepts an array of tag strings", () => {
    expect(parseTagList(["x", " y ", ""])).toEqual(["x", "y"]);
  });

  test("empty/missing values yield an empty list", () => {
    expect(parseTagList("")).toEqual([]);
    expect(parseTagList(null)).toEqual([]);
    expect(parseTagList(undefined)).toEqual([]);
  });

  // Regression (EDGE-08): non-string scalars must not throw
  test("coerces non-string scalars instead of throwing", () => {
    expect(parseTagList(42)).toEqual(["42"]);
  });
});

describe("filterByTags", () => {
  const notes = [
    n("1", { tags: ["x"] }),
    n("2", { tags: ["y", "z"] }),
    n("3", { tags: [] }),
    n("4", {}),
    n("5", { tags: null }),
    n("6", { tags: ["work/project"] }),
  ];
  const ids = (list) => list.map((x) => x.uuid);

  test("include ANY: keeps notes carrying at least one included tag", () => {
    expect(ids(filterByTags(notes, "x,y", ""))).toEqual(["1", "2"]);
  });

  test("empty include imposes no restriction", () => {
    expect(ids(filterByTags(notes, "", ""))).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
    ]);
  });

  test("exclude: drops notes carrying any excluded tag, keeps untagged/missing-tags notes", () => {
    expect(ids(filterByTags(notes, "", "z"))).toEqual([
      "1",
      "3",
      "4",
      "5",
      "6",
    ]);
  });

  test("exclude wins over include when a note carries both", () => {
    expect(ids(filterByTags(notes, "x,y", "y"))).toEqual(["1"]);
  });

  test("accepts array inputs", () => {
    expect(ids(filterByTags(notes, ["x"], []))).toEqual(["1"]);
  });

  // Regression (BUG-13): parent tags match child tags
  test("include/exclude honor the tag hierarchy", () => {
    expect(ids(filterByTags(notes, "work", ""))).toEqual(["6"]);
    expect(ids(filterByTags(notes, "", "work"))).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);
  });
});

describe("selectNotes", () => {
  const notes = [
    n("a", {
      created: "2024-01-15T12:00:00Z",
      updated: "2024-01-15T12:00:00Z",
      tags: ["x"],
    }),
    n("b", {
      created: "2024-02-15T12:00:00Z",
      updated: "2024-02-15T12:00:00Z",
      tags: [],
    }),
    n("c", {
      created: "2023-06-15T12:00:00Z",
      updated: "2024-02-20T12:00:00Z",
      tags: [],
    }),
    n("d", {
      created: "2024-02-01T12:00:00Z",
      updated: "2024-02-01T12:00:00Z",
      tags: ["y"],
    }),
  ];
  const ids = (list) => list.map((x) => x.uuid);

  test("applies month-year, tag, untagged-first sort and limit in one pipeline", () => {
    const out = selectNotes(notes, {
      monthYear: "2-2024",
      includeTags: "",
      excludeTags: "y",
      sortUntagged: true,
      limit: "2",
    });
    // Month-year mode also shuffles (the original Report behavior), so only
    // the selected set is deterministic here.
    expect(ids(out).sort()).toEqual(["b", "c"]);
  });

  test("does not mutate the input array", () => {
    const before = ids(notes);
    selectNotes(notes, { lucky: true, sortUntagged: true });
    expect(ids(notes)).toEqual(before);
  });

  test("lucky shuffles while preserving the element set", () => {
    jest.spyOn(Math, "random").mockReturnValue(0);
    const out = selectNotes(notes, { lucky: true });
    expect(out.map((x) => x.uuid).sort()).toEqual(["a", "b", "c", "d"]);
    jest.restoreAllMocks();
  });

  test("a month-year filter also shuffles a copy of the matches", () => {
    jest.spyOn(Math, "random").mockReturnValue(0);
    const out = selectNotes(notes, { monthYear: "2-2024" });
    expect(out.map((x) => x.uuid).sort()).toEqual(["b", "c", "d"]);
    jest.restoreAllMocks();
  });

  test("empty options return a new array with the same elements", () => {
    const out = selectNotes(notes, {});
    expect(out).not.toBe(notes);
    expect(ids(out)).toEqual(ids(notes));
  });
});

describe("isValidMonthYear / isValidNotesCount", () => {
  test("month-year validation boundaries and trimming", () => {
    expect(isValidMonthYear("1-2024")).toBe(true);
    expect(isValidMonthYear(" 12-2024 ")).toBe(true);
    expect(isValidMonthYear("12-2024")).toBe(true);
    expect(isValidMonthYear("13-2024")).toBe(false);
    expect(isValidMonthYear("")).toBe(false);
    expect(isValidMonthYear(undefined)).toBe(false);
    expect(isValidMonthYear(null)).toBe(false);
  });

  // Regression (refactor #5)
  test("notes-count validation accepts 5-25 including 20/21, rejects outside and trims", () => {
    for (const ok of ["5", "20", "21", "25", " 5 "]) {
      expect(isValidNotesCount(ok)).toBe(true);
    }
    for (const bad of ["4", "26", "", "abc"]) {
      expect(isValidNotesCount(bad)).toBe(false);
    }
    expect(isValidNotesCount(undefined)).toBe(false);
  });
});

describe("isAmplenoteNoteUrl", () => {
  test("accepts only Amplenote note URL prefixes", () => {
    expect(isAmplenoteNoteUrl(`${NOTE_URL_PREFIX}abc`)).toBe(true);
    expect(isAmplenoteNoteUrl("http://www.amplenote.com/notes/abc")).toBe(
      false,
    );
    expect(isAmplenoteNoteUrl("https://example.com/notes/abc")).toBe(false);
  });

  test("rejects non-string inputs", () => {
    expect(isAmplenoteNoteUrl(null)).toBe(false);
    expect(isAmplenoteNoteUrl(undefined)).toBe(false);
    expect(isAmplenoteNoteUrl(123)).toBe(false);
  });
});

describe("parseAllowedReportTags", () => {
  test("defaults to reports tag only for unset/blank settings", () => {
    expect(parseAllowedReportTags(undefined)).toEqual([TAG_REPORTS]);
    expect(parseAllowedReportTags("")).toEqual([TAG_REPORTS]);
    expect(parseAllowedReportTags("  , ,")).toEqual([TAG_REPORTS]);
  });

  test("adds configured tags after the reports tag, trimmed and deduped", () => {
    expect(parseAllowedReportTags("daily")).toEqual([TAG_REPORTS, "daily"]);
    expect(
      parseAllowedReportTags(` daily , work ,daily, ${TAG_REPORTS} `),
    ).toEqual([TAG_REPORTS, "daily", "work"]);
  });
});

describe("isReportNote", () => {
  test("true for reports tag by default", () => {
    expect(isReportNote({ tags: [TAG_REPORTS, "x"] })).toBe(true);
  });

  test("false for reviewer root tag alone and for untagged notes (strict default)", () => {
    expect(isReportNote({ tags: ["-reports/-notes-reviewer"] })).toBe(false);
    expect(isReportNote({ tags: [] })).toBe(false);
  });

  test("honors custom allowed tags (e.g. daily-jot tag)", () => {
    expect(isReportNote({ tags: ["daily"] }, [TAG_REPORTS, "daily"])).toBe(
      true,
    );
    expect(isReportNote({ tags: ["daily"] })).toBe(false);
  });

  test("false for null/missing/malformed handles", () => {
    expect(isReportNote(null)).toBe(false);
    expect(isReportNote(undefined)).toBe(false);
    expect(isReportNote({})).toBe(false);
    expect(isReportNote({ tags: "daily" })).toBe(false);
  });
});

describe("escapeMarkdownText — Regression (security W1/W2, BUG-07)", () => {
  test("escapes backslash, brackets, angle bracket and pipe", () => {
    expect(escapeMarkdownText("a\\b[c]d<e|f")).toBe("a\\\\b\\[c\\]d\\<e\\|f");
  });

  test("flattens newlines so a table row/audit line stays on one line", () => {
    expect(escapeMarkdownText("line1\nline2\r\nline3\rline4")).toBe(
      "line1 line2 line3 line4",
    );
  });

  test("leaves plain text unchanged", () => {
    expect(escapeMarkdownText("plain name 123")).toBe("plain name 123");
  });

  test("handles null/undefined/numbers like the original interpolation contract", () => {
    expect(escapeMarkdownText(null)).toBe("");
    expect(escapeMarkdownText(undefined)).toBe("");
    expect(escapeMarkdownText(123)).toBe("123");
    expect(escapeMarkdownText(0)).toBe("0");
  });
});

describe("extractUuidFromUrl", () => {
  const uuid = "00000002-1111-2222-3333-444444444442";

  test("extracts the UUID from an Amplenote note URL", () => {
    expect(extractUuidFromUrl(`${NOTE_URL_PREFIX}${uuid}`)).toBe(uuid);
  });

  test("lowercases uppercase UUIDs", () => {
    const upper = uuid.toUpperCase();
    expect(extractUuidFromUrl(`https://www.amplenote.com/notes/${upper}`)).toBe(
      uuid,
    );
  });

  test("allows section/query suffixes after the UUID", () => {
    expect(extractUuidFromUrl(`${NOTE_URL_PREFIX}${uuid}#Section`)).toBe(uuid);
    expect(
      extractUuidFromUrl(`${NOTE_URL_PREFIX}${uuid}?highlightTaskUUID=x`),
    ).toBe(uuid);
  });

  // Regression (BUG-14): only the complete /notes/<uuid> path segment counts
  test("rejects task links, query-string UUIDs and non-UUID paths", () => {
    expect(
      extractUuidFromUrl(`https://www.amplenote.com/notes/tasks/${uuid}`),
    ).toBe("");
    expect(
      extractUuidFromUrl(
        `https://www.amplenote.com/notes/not-a-uuid?ref=${uuid}`,
      ),
    ).toBe("");
    expect(
      extractUuidFromUrl("https://www.amplenote.com/notes/not-a-uuid"),
    ).toBe("");
    expect(extractUuidFromUrl("https://example.com/notes/" + uuid)).toBe("");
  });

  test("returns empty string for falsy/non-string input", () => {
    expect(extractUuidFromUrl(null)).toBe("");
    expect(extractUuidFromUrl(undefined)).toBe("");
    expect(extractUuidFromUrl("")).toBe("");
  });
});
