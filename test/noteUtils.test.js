import { jest } from "@jest/globals";
import {
  intersectByUuid,
  shuffleArray,
  sortByUntaggedFirst,
  limitNotes,
  filterByMonthYear,
  parseTagList,
  filterByTags,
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

describe("intersectByUuid", () => {
  test("keeps only notes present in both lists, preserving first-list order", () => {
    const byTag = [n("a"), n("b"), n("c")];
    const byGroup = [n("c"), n("a")];
    expect(intersectByUuid(byTag, byGroup).map((x) => x.uuid)).toEqual([
      "a",
      "c",
    ]);
  });

  test("returns [] when either list is empty", () => {
    expect(intersectByUuid([], [n("a")])).toEqual([]);
    expect(intersectByUuid([n("a")], [])).toEqual([]);
    expect(intersectByUuid([], [])).toEqual([]);
  });
});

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

  test("slices to the requested count", () => {
    expect(limitNotes(notes, "2").map((x) => x.uuid)).toEqual(["1", "2"]);
  });

  test("returns the same array when count is falsy", () => {
    expect(limitNotes(notes, "")).toBe(notes);
    expect(limitNotes(notes, null)).toBe(notes);
    expect(limitNotes(notes, undefined)).toBe(notes);
  });

  test("non-numeric count yields [] (parseInt NaN slice semantics, characterized)", () => {
    expect(limitNotes(notes, "abc")).toEqual([]);
    expect(limitNotes(notes, "0")).toEqual([]);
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
});

describe("filterByTags", () => {
  const notes = [
    n("1", { tags: ["x"] }),
    n("2", { tags: ["y", "z"] }),
    n("3", { tags: [] }),
    n("4", {}),
    n("5", { tags: null }),
  ];
  const ids = (list) => list.map((x) => x.uuid);

  test("include ANY: keeps notes carrying at least one included tag", () => {
    expect(ids(filterByTags(notes, "x,y", ""))).toEqual(["1", "2"]);
  });

  test("empty include imposes no restriction", () => {
    expect(ids(filterByTags(notes, "", ""))).toEqual(["1", "2", "3", "4", "5"]);
  });

  test("exclude: drops notes carrying any excluded tag, keeps untagged/missing-tags notes", () => {
    expect(ids(filterByTags(notes, "", "z"))).toEqual(["1", "3", "4", "5"]);
  });

  test("exclude wins over include when a note carries both", () => {
    expect(ids(filterByTags(notes, "x,y", "y"))).toEqual(["1"]);
  });

  test("accepts array inputs", () => {
    expect(ids(filterByTags(notes, ["x"], []))).toEqual(["1"]);
  });
});

describe("isValidMonthYear / isValidNotesCount", () => {
  test("month-year validation boundaries", () => {
    expect(isValidMonthYear("1-2024")).toBe(true);
    expect(isValidMonthYear("12-2024")).toBe(true);
    expect(isValidMonthYear("13-2024")).toBe(false);
    expect(isValidMonthYear("")).toBe(false);
    expect(isValidMonthYear(undefined)).toBe(false);
    expect(isValidMonthYear(null)).toBe(false);
  });

  // Regression (refactor #5)
  test("notes-count validation accepts 5-25 including 20/21, rejects outside", () => {
    for (const ok of ["5", "20", "21", "25"]) {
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

describe("escapeMarkdownText — Regression (security W1/W2)", () => {
  test("escapes backslash, brackets and angle bracket", () => {
    expect(escapeMarkdownText("a\\b[c]d<e")).toBe("a\\\\b\\[c\\]d\\<e");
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

  test("matches uppercase UUIDs and returns them as-is", () => {
    const upper = uuid.toUpperCase();
    expect(extractUuidFromUrl(`https://x.test/${upper}`)).toBe(upper);
  });

  test("returns empty string when no UUID is present or href is falsy", () => {
    expect(
      extractUuidFromUrl("https://www.amplenote.com/notes/not-a-uuid"),
    ).toBe("");
    expect(extractUuidFromUrl(null)).toBe("");
    expect(extractUuidFromUrl(undefined)).toBe("");
    expect(extractUuidFromUrl("")).toBe("");
  });
});
