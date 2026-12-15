import { jest } from "@jest/globals";
import {
  promptUser,
  alertUser,
  alertError,
  notifyUser,
  getJotOptionsSetting,
  parseBooleanSetting,
  parseJotOptionsSetting,
  getDecideReportTagsSetting,
  setDecideReportTagsSetting,
  getContextNoteUUID,
  replaceSelection,
} from "../lib/api/dialogService.js";
import {
  DECIDE_SETTING_REPORT_TAGS,
  JOT_SETTING_GET_LUCKY,
  JOT_SETTING_NUMBER_OF_NOTES,
  JOT_SETTING_OPTIONS,
  JOT_SETTING_SORT_UNTAGGED,
} from "../lib/constants.js";

// Factory: only the app.* surface dialogService actually calls.
function makeApp(overrides = {}) {
  return {
    prompt: jest.fn().mockResolvedValue(overrides.promptResult ?? null),
    alert: jest.fn().mockResolvedValue(undefined),
    setSetting: jest.fn().mockResolvedValue(undefined),
    settings: overrides.settings ?? {},
    context: {
      noteUUID: "ctx-uuid-1",
      replaceSelection: jest.fn().mockResolvedValue(true),
    },
  };
}

describe("promptUser / alertUser — Happy Path", () => {
  test("promptUser delegates title+config and returns the result", async () => {
    const app = makeApp({ promptResult: ["updated"] });
    const config = { inputs: [{ label: "L", type: "radio" }] };
    await expect(promptUser(app, "Title", config)).resolves.toEqual([
      "updated",
    ]);
    expect(app.prompt).toHaveBeenCalledWith("Title", config);
  });

  test("promptUser passes through cancellation (null)", async () => {
    const app = makeApp({ promptResult: null });
    await expect(promptUser(app, "T", { inputs: [] })).resolves.toBeNull();
  });

  test("alertUser delegates the message", async () => {
    const app = makeApp();
    await alertUser(app, "hello");
    expect(app.alert).toHaveBeenCalledWith("hello");
  });
});

describe("notifyUser — fire-and-forget alerts (BUG-11)", () => {
  afterEach(() => jest.restoreAllMocks());

  test("shows the alert without waiting for dismissal", () => {
    const app = makeApp();
    notifyUser(app, "working");
    expect(app.alert).toHaveBeenCalledWith("working");
  });

  test("swallows a rejected alert instead of creating an unhandled rejection", async () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    const app = makeApp();
    app.alert.mockRejectedValue(new Error("alert down"));
    expect(() => notifyUser(app, "working")).not.toThrow();
    await Promise.resolve();
    expect(spy).toHaveBeenCalled();
  });
});

describe("alertError — Error Handling", () => {
  afterEach(() => jest.restoreAllMocks());

  // Regression (IMP-15): raw error text is logged, a stable message is shown
  test("alerts a stable message and logs the error", async () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    const app = makeApp();
    const err = new Error("filter boom");
    await alertError(app, err);
    expect(spy).toHaveBeenCalledWith(err);
    expect(app.alert).toHaveBeenCalledWith(
      "Operation failed. Please try again.",
    );
  });

  test("formats non-Error throwables only in the log", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const app = makeApp();
    await alertError(app, "oops-string");
    expect(app.alert).toHaveBeenCalledWith(
      "Operation failed. Please try again.",
    );
  });

  test("swallows secondary alert failures (never throws)", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const app = makeApp();
    app.alert.mockRejectedValue(new Error("alert down"));
    await expect(
      alertError(app, new Error("primary")),
    ).resolves.toBeUndefined();
  });
});

describe("getJotOptionsSetting + parseBooleanSetting", () => {
  test("reads the combined count/random/sort entries", () => {
    const app = makeApp({
      settings: {
        [JOT_SETTING_OPTIONS]: "count=7, random=false, sort=true",
      },
    });
    expect(getJotOptionsSetting(app)).toEqual({
      numberOfNotes: "7",
      getLucky: false,
      sortUntagged: true,
    });
  });

  test("partial entries fall back to defaults per field", () => {
    const app = makeApp({
      settings: { [JOT_SETTING_OPTIONS]: "random=false" },
    });
    expect(getJotOptionsSetting(app)).toEqual({
      numberOfNotes: "5",
      getLucky: false,
      sortUntagged: true,
    });
  });

  test("defaults when unset, blank, or settings container missing", () => {
    const defaults = { numberOfNotes: "5", getLucky: true, sortUntagged: true };
    expect(getJotOptionsSetting(makeApp())).toEqual(defaults);
    expect(
      getJotOptionsSetting(
        makeApp({ settings: { [JOT_SETTING_OPTIONS]: "  " } }),
      ),
    ).toEqual(defaults);
    expect(getJotOptionsSetting({})).toEqual(defaults);
  });

  // Legacy fallback: installs configured with the old per-option keys
  test("reads legacy per-option settings when the combined setting is unset", () => {
    const app = makeApp({
      settings: {
        [JOT_SETTING_NUMBER_OF_NOTES]: "7",
        [JOT_SETTING_GET_LUCKY]: "false",
        [JOT_SETTING_SORT_UNTAGGED]: "off",
      },
    });
    expect(getJotOptionsSetting(app)).toEqual({
      numberOfNotes: "7",
      getLucky: false,
      sortUntagged: false,
    });
  });

  test("combined entries take precedence over legacy settings per field", () => {
    const app = makeApp({
      settings: {
        [JOT_SETTING_OPTIONS]: "count=9, sort=true",
        [JOT_SETTING_NUMBER_OF_NOTES]: "7",
        [JOT_SETTING_GET_LUCKY]: "false",
        [JOT_SETTING_SORT_UNTAGGED]: "false",
      },
    });
    expect(getJotOptionsSetting(app)).toEqual({
      numberOfNotes: "9",
      getLucky: false,
      sortUntagged: true,
    });
  });

  test("invalid entries are ignored at runtime; oversized counts clamp to 25", () => {
    const app = makeApp({
      settings: {
        [JOT_SETTING_OPTIONS]: "count=9999, random=maybe, bogus=1",
      },
    });
    expect(getJotOptionsSetting(app)).toEqual({
      numberOfNotes: "25",
      getLucky: true,
      sortUntagged: true,
    });
  });

  test("parseJotOptionsSetting is case/space tolerant and reports invalid tokens", () => {
    expect(
      parseJotOptionsSetting(" COUNT = 7 , Random = OFF ,sort=yes,"),
    ).toEqual({
      options: { count: "7", random: false, sort: true },
      invalid: [],
    });
    expect(parseJotOptionsSetting("count=0, count=26, nope, random=")).toEqual({
      options: { count: "25" },
      invalid: ["count=0", "count=26", "nope", "random="],
    });
    expect(parseJotOptionsSetting(undefined)).toEqual({
      options: {},
      invalid: [],
    });
    expect(parseJotOptionsSetting("")).toEqual({ options: {}, invalid: [] });
  });

  // Regression (IMP-11): booleans come from settings, with safe defaults
  test("parseBooleanSetting recognizes common spellings and defaults", () => {
    for (const falsy of ["false", "FALSE", "0", "no", "off"]) {
      expect(parseBooleanSetting(falsy, true)).toBe(false);
    }
    for (const truthy of ["true", "TRUE", "1", "yes", "on"]) {
      expect(parseBooleanSetting(truthy, false)).toBe(true);
    }
    expect(parseBooleanSetting(undefined, true)).toBe(true);
    expect(parseBooleanSetting("", true)).toBe(true);
    expect(parseBooleanSetting("garbage", true)).toBe(true);
    expect(parseBooleanSetting("garbage", false)).toBe(false);
  });
});

describe("getDecideReportTagsSetting / setDecideReportTagsSetting", () => {
  test("reads the setting directly (no module-level shadow)", () => {
    const app = makeApp({
      settings: { [DECIDE_SETTING_REPORT_TAGS]: "from-settings" },
    });
    expect(getDecideReportTagsSetting(app)).toBe("from-settings");
  });

  test("returns undefined when setting unset and settings container missing", () => {
    expect(getDecideReportTagsSetting({})).toBeUndefined();
  });

  // Regression (BUG-05): write-through makes the value visible immediately
  test("successful set persists and writes through to app.settings", async () => {
    const app = makeApp({
      settings: { [DECIDE_SETTING_REPORT_TAGS]: "from-settings" },
    });
    await setDecideReportTagsSetting(app, "picked");
    expect(app.setSetting).toHaveBeenCalledWith(
      DECIDE_SETTING_REPORT_TAGS,
      "picked",
    );
    expect(app.settings[DECIDE_SETTING_REPORT_TAGS]).toBe("picked");
    expect(getDecideReportTagsSetting(app)).toBe("picked");
  });

  test("a failed setSetting propagates and does not write through", async () => {
    const app = makeApp({
      settings: { [DECIDE_SETTING_REPORT_TAGS]: "from-settings" },
    });
    app.setSetting.mockRejectedValueOnce(new Error("set boom"));
    await expect(
      setDecideReportTagsSetting(app, "picked-later"),
    ).rejects.toThrow("set boom");
    expect(app.settings[DECIDE_SETTING_REPORT_TAGS]).toBe("from-settings");
  });

  // Regression (BUG-05): missing persistence is an error, not a silent success
  test("missing setSetting rejects instead of faking success", async () => {
    const app = makeApp({ settings: {} });
    delete app.setSetting;
    await expect(setDecideReportTagsSetting(app, "picked")).rejects.toThrow(
      "cannot save plugin settings",
    );
    expect(app.settings[DECIDE_SETTING_REPORT_TAGS]).toBeUndefined();
  });

  test("a read-only app.settings container does not fail the save", async () => {
    const app = makeApp({ settings: {} });
    Object.freeze(app.settings);
    await expect(
      setDecideReportTagsSetting(app, "picked"),
    ).resolves.toBeUndefined();
    expect(app.setSetting).toHaveBeenCalledWith(
      DECIDE_SETTING_REPORT_TAGS,
      "picked",
    );
  });
});

describe("getContextNoteUUID / replaceSelection", () => {
  test("returns context noteUUID", () => {
    expect(getContextNoteUUID(makeApp())).toBe("ctx-uuid-1");
  });

  test("returns undefined when context is missing (no throw)", () => {
    expect(getContextNoteUUID({})).toBeUndefined();
  });

  test("replaceSelection delegates to app.context.replaceSelection", async () => {
    const app = makeApp();
    await replaceSelection(app, "some text");
    expect(app.context.replaceSelection).toHaveBeenCalledWith("some text");
  });

  // Regression (BUG-22): a missing selection context is a false result
  test("replaceSelection resolves false when the context is unavailable", async () => {
    expect(await replaceSelection({}, "text")).toBe(false);
    expect(await replaceSelection({ context: {} }, "text")).toBe(false);
  });
});
