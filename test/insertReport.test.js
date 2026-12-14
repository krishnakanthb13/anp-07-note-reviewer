import { jest } from "@jest/globals";
import { handleInsertReport } from "../lib/features/insertReport.js";
import { REPORT_PROMPT_TITLE } from "../lib/ui/prompts.js";
import {
  ALERT_CANCELLED,
  ALERT_INVALID_MONTH_YEAR,
  ALERT_INVALID_NUMBER_OF_NOTES,
  ALERT_WORKING,
  TAG_INBOX,
} from "../lib/constants.js";

const U = (n) => `0000000${n}-1111-2222-3333-44444444444${n}`;
const clone = (v) => JSON.parse(JSON.stringify(v));

function makeNotes() {
  return [
    {
      uuid: U(1),
      name: "Alpha",
      created: "2023-01-15T12:00:00Z",
      updated: "2024-01-15T12:00:00Z",
      tags: [],
    },
    {
      uuid: U(2),
      name: "Beta",
      created: "2024-01-15T12:00:00Z",
      updated: "2024-02-15T12:00:00Z",
      tags: ["x"],
    },
    {
      uuid: U(3),
      name: "Gamma",
      created: "2024-02-15T12:00:00Z",
      updated: "2023-06-15T12:00:00Z",
      tags: [],
    },
    {
      uuid: U(4),
      name: "Delta",
      created: "2022-12-15T12:00:00Z",
      updated: "2024-01-15T12:00:00Z",
      tags: ["y", "z"],
    },
    {
      uuid: U(5),
      name: "ExcludedByGroup",
      created: "2024-01-15T12:00:00Z",
      updated: "2024-01-15T12:00:00Z",
      tags: [],
    },
    {
      uuid: U(6),
      name: "ExcludedByTag",
      created: "2024-01-15T12:00:00Z",
      updated: "2024-01-15T12:00:00Z",
      tags: [],
    },
    {
      uuid: U(7),
      created: "2024-03-15T12:00:00Z",
      updated: "2024-03-15T12:00:00Z",
      tags: [],
    },
  ];
}

// Factory: only app.* methods the insertText Report flow calls.
// promptResult is positional in buildReportPrompt order:
// [lucky, monthYear, overrideModified, includeTags, excludeTags,
//  numberOfNotes, sortUntagged]
function makeApp(overrides = {}) {
  const notes = makeNotes();
  const byTag = notes.filter((n) => n.uuid !== U(6));
  const byGroup = notes.filter((n) => n.uuid !== U(5));
  return {
    prompt: jest
      .fn()
      .mockResolvedValue(
        "promptResult" in overrides
          ? overrides.promptResult
          : [true, "", false, "", "", "5", false],
      ),
    alert: jest.fn().mockResolvedValue(undefined),
    filterNotes: overrides.filterRejects
      ? jest.fn(async () => {
          throw new Error("filter boom");
        })
      : jest.fn(async (arg) => clone(arg.tag ? byTag : byGroup)),
    addNoteTag: jest.fn(async () => {}),
    context: { replaceSelection: jest.fn(async () => {}) },
  };
}

let seed;
function seedRandom() {
  seed = 42;
  jest.spyOn(Math, "random").mockImplementation(() => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  });
}

function taggedUuids(app) {
  return app.addNoteTag.mock.calls.map((c) => c[0].uuid);
}

// Regression (refactor #4): after sorting, no tagged note precedes an untagged one
function expectUntaggedFirst(uuids) {
  const tagsByUuid = new Map(makeNotes().map((n) => [n.uuid, n.tags]));
  let seenTagged = false;
  for (const uuid of uuids) {
    const untagged = (tagsByUuid.get(uuid) || []).length === 0;
    if (!untagged) seenTagged = true;
    else expect(seenTagged).toBe(false);
  }
}

beforeEach(() => {
  seedRandom();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("handleInsertReport — Happy Path", () => {
  test("lucky: prompts with report title, tags inbox (untagged first), replaces selection", async () => {
    const app = makeApp({ promptResult: [true, "", false, "", "", "5", true] });
    await handleInsertReport(app);

    expect(app.prompt.mock.calls[0][0]).toBe(REPORT_PROMPT_TITLE);
    expect(app.prompt.mock.calls[0][1].inputs).toHaveLength(7);

    const uuids = taggedUuids(app);
    expect(uuids).toHaveLength(5);
    expectUntaggedFirst(uuids);
    expect(app.addNoteTag.mock.calls.every((c) => c[1] === TAG_INBOX)).toBe(
      true,
    );

    const text = app.context.replaceSelection.mock.calls[0][0];
    expect(text).toContain("**Input Selections:**");
    expect(text).toContain("Feeling Lucky!: true");
    expect(text).toContain("| Notes | Created_On | Updated_On | Tags |");
    expect(text).toContain("**Step 3:**");
  });

  test("month-year (updated): tags only notes updated in that month", async () => {
    const app = makeApp({
      promptResult: [false, "1-2024", false, "", "", "5", false],
    });
    await handleInsertReport(app);
    expect(new Set(taggedUuids(app))).toEqual(new Set([U(1), U(4)]));
    const text = app.context.replaceSelection.mock.calls[0][0];
    expect(text).toContain("Month-Year: 1-2024");
  });

  test("month-year with override: filters by created date", async () => {
    const app = makeApp({
      promptResult: [false, "2-2024", true, "", "", "5", false],
    });
    await handleInsertReport(app);
    expect(taggedUuids(app)).toEqual([U(3)]);
  });
});

describe("handleInsertReport — Tag include/exclude filters", () => {
  test("include ANY: only notes carrying an included tag are selected (lucky)", async () => {
    const app = makeApp({
      promptResult: [true, "", false, "x", "", "5", false],
    });
    await handleInsertReport(app);
    expect(new Set(taggedUuids(app))).toEqual(new Set([U(2)]));
    const text = app.context.replaceSelection.mock.calls[0][0];
    expect(text).toContain("Include Tags: x");
    expect(text).toContain("Exclude Tags: None");
  });

  test("include ANY with multiple tags: notes with any one of them", async () => {
    const app = makeApp({
      promptResult: [true, "", false, "x,y", "", "5", false],
    });
    await handleInsertReport(app);
    expect(new Set(taggedUuids(app))).toEqual(new Set([U(2), U(4)]));
  });

  test("exclude: notes carrying any excluded tag are skipped (lucky)", async () => {
    const app = makeApp({
      promptResult: [true, "", false, "", "x,y,z", "5", false],
    });
    await handleInsertReport(app);
    expect(new Set(taggedUuids(app))).toEqual(new Set([U(1), U(3), U(7)]));
  });

  test("exclude wins over include for a note carrying both", async () => {
    const app = makeApp({
      promptResult: [true, "", false, "x,y", "y", "5", false],
    });
    await handleInsertReport(app);
    expect(new Set(taggedUuids(app))).toEqual(new Set([U(2)]));
  });

  test("tag filter combines with the month-year filter", async () => {
    const app = makeApp({
      promptResult: [false, "1-2024", false, "y", "", "5", false],
    });
    await handleInsertReport(app);
    expect(new Set(taggedUuids(app))).toEqual(new Set([U(4)]));
  });
});

describe("handleInsertReport — Error Handling", () => {
  test("invalid month-year aborts before fetching", async () => {
    const app = makeApp({
      promptResult: [false, "13-2024", false, "", "", "5", false],
    });
    await handleInsertReport(app);
    expect(app.alert).toHaveBeenCalledWith(ALERT_WORKING);
    expect(app.alert).toHaveBeenCalledWith(ALERT_INVALID_MONTH_YEAR);
    expect(app.filterNotes).not.toHaveBeenCalled();
    expect(app.context.replaceSelection).not.toHaveBeenCalled();
  });

  test("invalid count aborts before fetching", async () => {
    const app = makeApp({
      promptResult: [true, "", false, "", "", "3", false],
    });
    await handleInsertReport(app);
    expect(app.alert).toHaveBeenCalledWith(ALERT_INVALID_NUMBER_OF_NOTES);
    expect(app.filterNotes).not.toHaveBeenCalled();
  });

  // Regression (refactor #5): 20/21/25 accepted, 4/26 rejected
  test.each(["20", "21", "25"])("accepts count %s", async (count) => {
    const app = makeApp({
      promptResult: [true, "", false, "", "", count, false],
    });
    await handleInsertReport(app);
    expect(app.alert).not.toHaveBeenCalledWith(ALERT_INVALID_NUMBER_OF_NOTES);
    expect(app.context.replaceSelection).toHaveBeenCalledTimes(1);
  });

  test.each(["4", "26"])("rejects count %s", async (count) => {
    const app = makeApp({
      promptResult: [true, "", false, "", "", count, false],
    });
    await handleInsertReport(app);
    expect(app.alert).toHaveBeenCalledWith(ALERT_INVALID_NUMBER_OF_NOTES);
    expect(app.context.replaceSelection).not.toHaveBeenCalled();
  });
});

describe("handleInsertReport — Edge Cases", () => {
  test("cancelled prompt aborts with no fetches", async () => {
    const app = makeApp({ promptResult: null });
    await handleInsertReport(app);
    expect(app.alert).toHaveBeenCalledWith(ALERT_CANCELLED);
    expect(app.filterNotes).not.toHaveBeenCalled();
    expect(app.context.replaceSelection).not.toHaveBeenCalled();
  });

  // Regression (security W2): unvalidated month-year (lucky path) is escaped in summary
  test("escapes crafted month-year text in the input summary", async () => {
    const app = makeApp({
      promptResult: [true, "x](bad)", false, "", "", "5", false],
    });
    await handleInsertReport(app);
    const text = app.context.replaceSelection.mock.calls[0][0];
    expect(text).toContain("x\\](bad)");
  });
});

describe("handleInsertReport — Error Handling (Regression refactor #3)", () => {
  test("filterNotes rejection is alerted, not thrown", async () => {
    const app = makeApp({ filterRejects: true });
    await expect(handleInsertReport(app)).resolves.toBeUndefined();
    expect(app.alert).toHaveBeenLastCalledWith("Operation failed: filter boom");
    expect(app.context.replaceSelection).not.toHaveBeenCalled();
  });
});
