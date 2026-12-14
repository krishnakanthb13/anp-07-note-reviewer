import { jest } from "@jest/globals";
import {
  promptUser,
  alertUser,
  alertError,
  getJotNumberOfNotesSetting,
  getDecideReportTagsSetting,
  setDecideReportTagsSetting,
  getContextNoteUUID,
  replaceSelection,
} from "../lib/api/dialogService.js";
import {
  DECIDE_SETTING_REPORT_TAGS,
  JOT_SETTING_NUMBER_OF_NOTES,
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
      replaceSelection: jest.fn().mockResolvedValue(undefined),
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

describe("alertError — Error Handling", () => {
  afterEach(() => jest.restoreAllMocks());

  test("alerts 'Operation failed: <message>' and logs the error", async () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    const app = makeApp();
    const err = new Error("filter boom");
    await alertError(app, err);
    expect(spy).toHaveBeenCalledWith(err);
    expect(app.alert).toHaveBeenCalledWith("Operation failed: filter boom");
  });

  test("formats non-Error throwables via String()", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const app = makeApp();
    await alertError(app, "oops-string");
    expect(app.alert).toHaveBeenCalledWith("Operation failed: oops-string");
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

describe("getJotNumberOfNotesSetting — Happy Path + Edge", () => {
  test("reads the jot setting value", () => {
    const app = makeApp({
      settings: { [JOT_SETTING_NUMBER_OF_NOTES]: "7" },
    });
    expect(getJotNumberOfNotesSetting(app)).toBe("7");
  });

  test("returns undefined when unset or settings container missing", () => {
    expect(getJotNumberOfNotesSetting(makeApp())).toBeUndefined();
    expect(getJotNumberOfNotesSetting({})).toBeUndefined();
  });
});

// NOTE: cache-sensitive tests run in file order on purpose — the module-level
// mirror must still be unset until the successful-set test near the end.
describe("getDecideReportTagsSetting / setDecideReportTagsSetting", () => {
  test("falls back to app.settings before any successful set (Happy Path)", () => {
    const app = makeApp({
      settings: { [DECIDE_SETTING_REPORT_TAGS]: "from-settings" },
    });
    expect(getDecideReportTagsSetting(app)).toBe("from-settings");
  });

  test("returns undefined when setting unset and settings container missing", () => {
    expect(getDecideReportTagsSetting({})).toBeUndefined();
  });

  // Regression (refactor #3): a failed save must not poison the cache
  test("failed setSetting propagates and does not update the cache (Error Handling)", async () => {
    const app = makeApp({
      settings: { [DECIDE_SETTING_REPORT_TAGS]: "from-settings" },
    });
    app.setSetting.mockRejectedValueOnce(new Error("set boom"));
    await expect(
      setDecideReportTagsSetting(app, "picked-later"),
    ).rejects.toThrow("set boom");
    expect(getDecideReportTagsSetting(app)).toBe("from-settings");
  });

  test("successful set caches the value preferentially over stale settings", async () => {
    const app = makeApp({
      settings: { [DECIDE_SETTING_REPORT_TAGS]: "from-settings" },
    });
    await setDecideReportTagsSetting(app, "picked");
    expect(app.setSetting).toHaveBeenCalledWith(
      DECIDE_SETTING_REPORT_TAGS,
      "picked",
    );
    // Simulates documented setSetting lag: app.settings still holds old value
    expect(getDecideReportTagsSetting(app)).toBe("picked");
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
});
