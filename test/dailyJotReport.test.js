import { jest } from "@jest/globals";
import { handleDailyJotReport } from "../lib/features/dailyJotReport.js";
import {
  ALERT_WORKING,
  JOT_SETTING_GET_LUCKY,
  JOT_SETTING_NUMBER_OF_NOTES,
  JOT_SETTING_OPTIONS,
  JOT_SETTING_SORT_UNTAGGED,
  TAG_INBOX,
} from "../lib/constants.js";
import { buildTagFailureAlert } from "../lib/ui/templates.js";

const U = (n) => `0000000${n}-1111-2222-3333-44444444444${n}`;
const clone = (v) => JSON.parse(JSON.stringify(v));
const JOT_HANDLE = { name: "Daily Jot", tags: ["daily"] };
const JOT_HANDLE_WITH_UUID = {
  uuid: "jot-uuid",
  name: "Daily Jot",
  tags: ["daily"],
};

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

const reviewableNotes = () =>
  makeNotes().filter((note) => note.uuid !== U(5) && note.uuid !== U(6));

// Factory: only app.* methods the daily-jot Report flow calls.
// findBehavior: "existing" | "create-refind" | "create-null-refind"
function makeApp(overrides = {}) {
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
  // Overrides compose the single combined jot setting; legacySettings
  // exercises the pre-combined fallback keys.
  const jotParts = [];
  if (overrides.jotSetting !== undefined) {
    jotParts.push(`count=${overrides.jotSetting}`);
  }
  if (overrides.getLucky !== undefined) {
    jotParts.push(`random=${overrides.getLucky}`);
  }
  if (overrides.sortUntagged !== undefined) {
    jotParts.push(`sort=${overrides.sortUntagged}`);
  }
  return {
    settings: {
      ...(overrides.settings ?? {}),
      ...(jotParts.length
        ? { [JOT_SETTING_OPTIONS]: jotParts.join(", ") }
        : {}),
      ...(overrides.legacySettings ?? {}),
    },
    alert: jest.fn().mockResolvedValue(undefined),
    filterNotes: overrides.filterRejects
      ? jest.fn(async () => {
          throw new Error("filter boom");
        })
      : jest.fn(async () => clone(reviewableNotes())),
    addNoteTag: overrides.addNoteTag ?? jest.fn(async () => true),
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
  const tagsByUuid = new Map(reviewableNotes().map((n) => [n.uuid, n.tags]));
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
    // Regression (BUG-08): formatted date, not a raw Date
    expect(text).toMatch(/\d{2}\/\d{2}\/\d{4}/);
    expect(text).not.toContain("GMT");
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

  // Regression (BUG-02): the supplied UUID is used directly
  test("uses the note handle UUID without re-resolving by name+tags", async () => {
    const app = makeApp({ jotSetting: "5" });
    await handleDailyJotReport(app, JOT_HANDLE_WITH_UUID);
    expect(app.findNote).not.toHaveBeenCalled();
    expect(app.createNote).not.toHaveBeenCalled();
    expect(app.insertNoteContent.mock.calls[0][0]).toEqual({
      uuid: "jot-uuid",
    });
  });

  // Regression (BUG-03 order): the report is written before notes are tagged
  test("writes the report before applying inbox tags", async () => {
    const app = makeApp({ jotSetting: "5" });
    await handleDailyJotReport(app, JOT_HANDLE_WITH_UUID);
    expect(app.insertNoteContent.mock.invocationCallOrder[0]).toBeLessThan(
      app.addNoteTag.mock.invocationCallOrder[0],
    );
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

  // Regression (EDGE-03): the jot count is clamped to the documented maximum
  test("clamps a huge jot count to the maximum", async () => {
    const app = makeApp({ jotSetting: "9999" });
    await handleDailyJotReport(app, JOT_HANDLE);
    expect(app.insertNoteContent.mock.calls[0][1]).toContain("25 notes");
  });

  // Regression (IMP-11): lucky/sort can be turned off via settings
  test("honors false lucky/sort settings (no shuffle, first N in filter order)", async () => {
    const app = makeApp({
      jotSetting: "2",
      getLucky: "false",
      sortUntagged: "false",
    });
    await handleDailyJotReport(app, JOT_HANDLE);
    expect(taggedUuids(app)).toEqual([U(1), U(2)]);
    // The generated run line must not claim random/untagged-first here.
    const text = app.insertNoteContent.mock.calls[0][1];
    expect(text).toContain("with selection: 2 notes, no untagged priority.");
    expect(text).not.toContain("random selection");
  });

  test("honors true lucky/sort settings", async () => {
    const app = makeApp({
      jotSetting: "2",
      getLucky: "true",
      sortUntagged: "true",
    });
    await handleDailyJotReport(app, JOT_HANDLE);
    expect(taggedUuids(app)).toHaveLength(2);
    expectUntaggedFirst(taggedUuids(app));
    expect(app.insertNoteContent.mock.calls[0][1]).toContain(
      "with random selection: 2 notes, untagged first.",
    );
  });

  // Legacy fallback: pre-combined per-option settings are still honored
  test("honors legacy per-option jot settings when combined setting is unset", async () => {
    const app = makeApp({
      legacySettings: {
        [JOT_SETTING_NUMBER_OF_NOTES]: "2",
        [JOT_SETTING_GET_LUCKY]: "false",
        [JOT_SETTING_SORT_UNTAGGED]: "false",
      },
    });
    await handleDailyJotReport(app, JOT_HANDLE);
    expect(taggedUuids(app)).toEqual([U(1), U(2)]);
    expect(app.insertNoteContent.mock.calls[0][1]).toContain(
      "with selection: 2 notes, no untagged priority.",
    );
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

describe("handleDailyJotReport — tag failures (BUG-17)", () => {
  test("alerts when some inbox tags could not be added", async () => {
    const app = makeApp({
      jotSetting: "5",
      addNoteTag: jest.fn(async () => false),
    });
    await handleDailyJotReport(app, JOT_HANDLE_WITH_UUID);
    expect(app.alert).toHaveBeenCalledWith(buildTagFailureAlert(5));
  });
});

describe("handleDailyJotReport — Error Handling (Regression refactor #3)", () => {
  test("filterNotes rejection is alerted, not thrown; nothing inserted", async () => {
    const app = makeApp({ filterRejects: true });
    await expect(
      handleDailyJotReport(app, JOT_HANDLE),
    ).resolves.toBeUndefined();
    expect(app.alert).toHaveBeenLastCalledWith(
      "Operation failed. Please try again.",
    );
    expect(app.insertNoteContent).not.toHaveBeenCalled();
  });
});
