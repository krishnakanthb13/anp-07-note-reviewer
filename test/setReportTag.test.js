import { jest } from "@jest/globals";
import { handleSetDecideReportTag } from "../lib/features/setReportTag.js";
import { getDecideReportTagsSetting } from "../lib/api/dialogService.js";
import {
  ALERT_CANCELLED,
  DECIDE_SETTING_REPORT_TAGS,
  TAG_REPORTS,
} from "../lib/constants.js";

// Factory: only app.* methods the picker flow calls. promptResult
// defaults to the scalar shape Amplenote returns for a single-input
// prompt (see prompt.md: single input resolves to its value).
function makeApp(overrides = {}) {
  return {
    prompt: jest
      .fn()
      .mockResolvedValue(
        "promptResult" in overrides ? overrides.promptResult : "daily",
      ),
    alert: jest.fn().mockResolvedValue(undefined),
    setSetting:
      overrides.setSettingRejects !== undefined
        ? jest.fn().mockRejectedValue(new Error(overrides.setSettingRejects))
        : jest.fn().mockResolvedValue(undefined),
    settings:
      "decideSetting" in overrides
        ? { [DECIDE_SETTING_REPORT_TAGS]: overrides.decideSetting }
        : {},
  };
}

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("handleSetDecideReportTag — Error Handling (Regression refactor #3)", () => {
  test("setSetting rejection is alerted, not thrown, and does not write through", async () => {
    const app = makeApp({
      promptResult: "daily",
      setSettingRejects: "set boom",
    });
    await expect(handleSetDecideReportTag(app)).resolves.toBeUndefined();
    expect(app.alert).toHaveBeenLastCalledWith(
      "Operation failed. Please try again.",
    );
    expect(getDecideReportTagsSetting(app)).toBeUndefined();
    expect(app.settings[DECIDE_SETTING_REPORT_TAGS]).toBeUndefined();
  });

  // Regression (BUG-05): missing persistence must not be reported as success
  test("missing setSetting shows an error and does not fake a save", async () => {
    const app = makeApp({ promptResult: "daily" });
    delete app.setSetting;
    await expect(handleSetDecideReportTag(app)).resolves.toBeUndefined();
    expect(app.alert).toHaveBeenLastCalledWith(
      "Operation failed. Please try again.",
    );
    expect(app.settings[DECIDE_SETTING_REPORT_TAGS]).toBeUndefined();
  });
});

describe("handleSetDecideReportTag — pre-filled picker", () => {
  test("reopening the picker shows currently saved tags as the initial value", async () => {
    const app = makeApp({
      decideSetting: "daily,weekly",
      promptResult: "daily",
    });
    await handleSetDecideReportTag(app);
    expect(app.prompt.mock.calls[0][1].inputs[0].value).toBe("daily,weekly");
    // Removing "weekly" in the pre-filled picker saves only the remainder.
    expect(app.setSetting).toHaveBeenCalledWith(
      DECIDE_SETTING_REPORT_TAGS,
      "daily",
    );
  });
});

describe("handleSetDecideReportTag — Edge Cases", () => {
  test("cancelled prompt aborts without saving", async () => {
    const app = makeApp({ promptResult: null });
    // Regression (BUG-11): the cancel alert is awaited, so a rejecting
    // app.alert routes to alertError instead of an unhandled rejection.
    app.alert = jest
      .fn()
      .mockRejectedValueOnce(new Error("alert boom"))
      .mockResolvedValue(undefined);
    await expect(handleSetDecideReportTag(app)).resolves.toBeUndefined();
    expect(app.alert).toHaveBeenCalledWith(ALERT_CANCELLED);
    expect(app.alert).toHaveBeenLastCalledWith(
      "Operation failed. Please try again.",
    );
    expect(app.setSetting).not.toHaveBeenCalled();
  });
});

describe("handleSetDecideReportTag — Happy Path", () => {
  test("saves picked tags, writes through, and confirms the effective list", async () => {
    const app = makeApp({ promptResult: "daily,weekly" });
    await handleSetDecideReportTag(app);
    expect(app.setSetting).toHaveBeenCalledWith(
      DECIDE_SETTING_REPORT_TAGS,
      "daily,weekly",
    );
    // Regression (BUG-05): the value is immediately visible in app.settings
    expect(app.settings[DECIDE_SETTING_REPORT_TAGS]).toBe("daily,weekly");
    expect(app.alert).toHaveBeenCalledWith(
      `Decide can now run from notes tagged with: ${TAG_REPORTS}, daily, weekly.`,
    );
  });

  test("empty selection clears to reports-tag-only and says so", async () => {
    const app = makeApp({ promptResult: "" });
    await handleSetDecideReportTag(app);
    expect(app.setSetting).toHaveBeenCalledWith(DECIDE_SETTING_REPORT_TAGS, "");
    expect(app.settings[DECIDE_SETTING_REPORT_TAGS]).toBe("");
    expect(app.alert).toHaveBeenCalledWith(
      `Decide can now run from notes tagged with: ${TAG_REPORTS}.`,
    );
  });

  // Regression (live-reported): a single-input prompt resolves to its
  // scalar value, so destructuring it as an array saved only "-".
  test("scalar dash-prefixed tag is saved whole, not just its first character", async () => {
    const app = makeApp({ promptResult: "-0-planner" });
    await handleSetDecideReportTag(app);
    expect(app.setSetting).toHaveBeenCalledWith(
      DECIDE_SETTING_REPORT_TAGS,
      "-0-planner",
    );
    expect(app.alert).toHaveBeenCalledWith(
      `Decide can now run from notes tagged with: ${TAG_REPORTS}, -0-planner.`,
    );
  });

  test("array-wrapped tags value is still tolerated", async () => {
    const app = makeApp({ promptResult: ["-0-planner"] });
    await handleSetDecideReportTag(app);
    expect(app.setSetting).toHaveBeenCalledWith(
      DECIDE_SETTING_REPORT_TAGS,
      "-0-planner",
    );
  });
});
