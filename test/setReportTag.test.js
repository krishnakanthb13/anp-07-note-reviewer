import { jest } from "@jest/globals";
import { handleSetDecideReportTag } from "../lib/features/setReportTag.js";
import { getDecideReportTagsSetting } from "../lib/api/dialogService.js";
import {
  ALERT_CANCELLED,
  DECIDE_SETTING_REPORT_TAGS,
  TAG_REPORTS,
} from "../lib/constants.js";

// Factory: only app.* methods the picker flow calls.
function makeApp(overrides = {}) {
  return {
    prompt: jest
      .fn()
      .mockResolvedValue(
        "promptResult" in overrides ? overrides.promptResult : ["daily"],
      ),
    alert: jest.fn().mockResolvedValue(undefined),
    setSetting:
      overrides.setSettingRejects !== undefined
        ? jest.fn().mockRejectedValue(new Error(overrides.setSettingRejects))
        : jest.fn().mockResolvedValue(undefined),
    settings: {},
  };
}

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

// Order matters: failure test runs while the dialogService mirror is unset.
describe("handleSetDecideReportTag — Error Handling (Regression refactor #3)", () => {
  test("setSetting rejection is alerted, not thrown, and does not poison the cache", async () => {
    const app = makeApp({
      promptResult: ["daily"],
      setSettingRejects: "set boom",
    });
    await expect(handleSetDecideReportTag(app)).resolves.toBeUndefined();
    expect(app.alert).toHaveBeenLastCalledWith("Operation failed: set boom");
    expect(getDecideReportTagsSetting(app)).toBeUndefined();
  });
});

describe("handleSetDecideReportTag — Edge Cases", () => {
  test("cancelled prompt aborts without saving", async () => {
    const app = makeApp({ promptResult: null });
    await handleSetDecideReportTag(app);
    expect(app.alert).toHaveBeenCalledWith(ALERT_CANCELLED);
    expect(app.setSetting).not.toHaveBeenCalled();
  });
});

describe("handleSetDecideReportTag — Happy Path", () => {
  test("saves picked tags and confirms the effective allowed list", async () => {
    const app = makeApp({ promptResult: ["daily,weekly"] });
    await handleSetDecideReportTag(app);
    expect(app.setSetting).toHaveBeenCalledWith(
      DECIDE_SETTING_REPORT_TAGS,
      "daily,weekly",
    );
    expect(app.alert).toHaveBeenCalledWith(
      `Decide can now run from notes tagged with: ${TAG_REPORTS}, daily, weekly.`,
    );
  });

  test("empty selection clears to reports-tag-only and says so", async () => {
    const app = makeApp({ promptResult: [""] });
    await handleSetDecideReportTag(app);
    expect(app.setSetting).toHaveBeenCalledWith(DECIDE_SETTING_REPORT_TAGS, "");
    expect(app.alert).toHaveBeenCalledWith(
      `Decide can now run from notes tagged with: ${TAG_REPORTS}.`,
    );
  });
});
