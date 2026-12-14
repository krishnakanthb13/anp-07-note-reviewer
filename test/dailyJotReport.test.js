import { jest } from "@jest/globals";
import { handleDailyJotReport } from "../lib/features/dailyJotReport.js";
import {
  ALERT_WORKING,
  JOT_SETTING_NUMBER_OF_NOTES,
  TAG_INBOX,
} from "../lib/constants.js";

const U = (n) => `0000000${n}-1111-2222-3333-44444444444${n}`;
const clone = (v) => JSON.parse(JSON.stringify(v));
const JOT_HANDLE = { name: "Daily Jot", tags: ["daily"] };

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

// Factory: only app.* methods the daily-jot Report flow calls.
// findBehavior: "existing" | "create-refind" | "create-null-refind"
function makeApp(overrides = {}) {
  const notes = makeNotes();
  const byTag = notes.filter((n) => n.uuid !== U(6));
  const byGroup = notes.filter((n) => n.uuid !== U(5));
  const findBehavior = overrides.findBehavior ?? "existing";
  const findNote = jest.fn(async (arg) => {
    if (findBehavior === "existing") {
      return arg.name
        ? { uuid: "jot-uuid", name: "Daily Jot", tags: ["daily"] }
        : { uuid: arg.uuid, name: "Daily Jot", tags: ["daily"] };
    }
    if (arg.name) return null;
    return findBehavior === "create-refind"
      ? { uuid: arg.uuid, name: "Daily Jot", tags: ["daily"] }
      : null;
  });
  return {
    settings: overrides.settings ?? {
      [JOT_SETTING_NUMBER_OF_NOTES]: overrides.jotSetting,
    },
    alert: jest.fn().mockResolvedValue(undefined),
    filterNotes: overrides.filterRejects
      ? jest.fn(async () => {
          throw new Error("filter boom");
        })
      : jest.fn(async (arg) => clone(arg.tag ? byTag : byGroup)),
    addNoteTag: jest.fn(async () => {}),
    findNote,
    createNote: jest.fn(async () => "created-uuid-1"),
    insertNoteContent: jest.fn(async () => {}),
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

describe("handleDailyJotReport — Happy Path", () => {
  test("existing jot note: tags 5 inbox notes untagged-first, inserts table", async () => {
    const app = makeApp({ jotSetting: "5" });
    await handleDailyJotReport(app, JOT_HANDLE);

    expect(app.alert).toHaveBeenCalledWith(ALERT_WORKING);
    expect(app.createNote).not.toHaveBeenCalled();

    const uuids = taggedUuids(app);
    expect(uuids).toHaveLength(5);
    expectUntaggedFirst(uuids);
    expect(app.addNoteTag.mock.calls.every((c) => c[1] === TAG_INBOX)).toBe(
      true,
    );

    expect(app.insertNoteContent).toHaveBeenCalledTimes(1);
    const [handle, text] = app.insertNoteContent.mock.calls[0];
    expect(handle).toEqual({ uuid: "jot-uuid" });
    expect(text).toContain("| Notes | Created_On | Updated_On | Tags |");
    expect(text).toContain("**Next Step:**");
  });

  test("custom setting '2' tags exactly 2 untagged notes", async () => {
    const app = makeApp({ jotSetting: "2" });
    await handleDailyJotReport(app, JOT_HANDLE);
    const uuids = taggedUuids(app);
    expect(uuids).toHaveLength(2);
    expectUntaggedFirst(uuids);
  });

  test("creates the jot note when missing, then inserts into it", async () => {
    const app = makeApp({
      jotSetting: "5",
      findBehavior: "create-refind",
    });
    await handleDailyJotReport(app, JOT_HANDLE);
    expect(app.createNote).toHaveBeenCalledWith("Daily Jot", ["daily"]);
    expect(app.insertNoteContent.mock.calls[0][0]).toEqual({
      uuid: "created-uuid-1",
    });
  });
});

describe("handleDailyJotReport — Edge Cases", () => {
  test("blank setting falls back to 5 notes", async () => {
    const app = makeApp({ jotSetting: "" });
    await handleDailyJotReport(app, JOT_HANDLE);
    expect(taggedUuids(app)).toHaveLength(5);
  });

  test("missing setting falls back to 5 notes", async () => {
    const app = makeApp({ settings: {} });
    await handleDailyJotReport(app, JOT_HANDLE);
    expect(taggedUuids(app)).toHaveLength(5);
  });

  // Regression (refactor #6): garbage setting must not yield an empty report
  test("garbage setting 'abc' falls back to 5 notes", async () => {
    const app = makeApp({ jotSetting: "abc" });
    await handleDailyJotReport(app, JOT_HANDLE);
    expect(taggedUuids(app)).toHaveLength(5);
  });

  // Regression (refactor #8): re-lookup returning null must not crash
  test("null re-lookup after create falls back to the created uuid", async () => {
    const app = makeApp({
      jotSetting: "5",
      findBehavior: "create-null-refind",
    });
    await expect(
      handleDailyJotReport(app, JOT_HANDLE),
    ).resolves.toBeUndefined();
    expect(app.insertNoteContent.mock.calls[0][0]).toEqual({
      uuid: "created-uuid-1",
    });
  });
});

describe("handleDailyJotReport — Error Handling (Regression refactor #3)", () => {
  test("filterNotes rejection is alerted, not thrown; nothing inserted", async () => {
    const app = makeApp({ filterRejects: true });
    await expect(
      handleDailyJotReport(app, JOT_HANDLE),
    ).resolves.toBeUndefined();
    expect(app.alert).toHaveBeenLastCalledWith("Operation failed: filter boom");
    expect(app.insertNoteContent).not.toHaveBeenCalled();
  });
});
