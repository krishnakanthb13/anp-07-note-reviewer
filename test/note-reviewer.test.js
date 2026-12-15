import { jest } from "@jest/globals";
import plugin from "../note-reviewer.js";
import { handleAnalyze } from "../lib/features/analyze.js";
import { handleDailyJotReport } from "../lib/features/dailyJotReport.js";
import { handleInsertReport } from "../lib/features/insertReport.js";
import { handleDecide, checkDecide } from "../lib/features/decide.js";
import { handleSetDecideReportTag } from "../lib/features/setReportTag.js";
import {
  ALERT_CANCELLED,
  DECIDE_SETTING_REPORT_TAGS,
  JOT_SETTING_GET_LUCKY,
  JOT_SETTING_NUMBER_OF_NOTES,
  JOT_SETTING_OPTIONS,
} from "../lib/constants.js";

describe("plugin entry — wiring", () => {
  test("exposes the Amplenote entry points", () => {
    expect(Object.keys(plugin).sort()).toEqual([
      "appOption",
      "dailyJotOption",
      "insertText",
      "linkOption",
      "validateSettings",
    ]);
    expect(Object.keys(plugin.appOption)).toEqual([
      "Analyze",
      "Decide: Set Report Tag",
    ]);
    expect(Object.keys(plugin.dailyJotOption)).toEqual(["Report"]);
    expect(Object.keys(plugin.insertText)).toEqual(["Report"]);
    expect(Object.keys(plugin.linkOption)).toEqual(["Decide"]);
  });

  test("entry points reference the feature handlers directly", () => {
    expect(plugin.appOption["Analyze"]).toBe(handleAnalyze);
    expect(plugin.appOption["Decide: Set Report Tag"]).toBe(
      handleSetDecideReportTag,
    );
    expect(plugin.dailyJotOption["Report"]).toBe(handleDailyJotReport);
    expect(plugin.insertText["Report"]).toBe(handleInsertReport);
    expect(Object.keys(plugin.linkOption["Decide"]).sort()).toEqual([
      "check",
      "run",
    ]);
    expect(plugin.linkOption["Decide"].run).toBe(handleDecide);
    expect(plugin.linkOption["Decide"].check).toBe(checkDecide);
  });
});

describe("plugin entry — validateSettings (IMP-06)", () => {
  test("valid/blank settings return a falsy value", () => {
    expect(plugin.validateSettings({}, {})).toBeUndefined();
    expect(
      plugin.validateSettings(
        {},
        {
          [JOT_SETTING_NUMBER_OF_NOTES]: "10",
          [JOT_SETTING_GET_LUCKY]: "false",
          [DECIDE_SETTING_REPORT_TAGS]: "daily,weekly",
        },
      ),
    ).toBeUndefined();
    expect(
      plugin.validateSettings(
        {},
        {
          [JOT_SETTING_OPTIONS]: "count=10, random=false, sort=true",
        },
      ),
    ).toBeUndefined();
  });

  test("rejects an out-of-range or non-numeric jot count", () => {
    expect(
      plugin.validateSettings({}, { [JOT_SETTING_NUMBER_OF_NOTES]: "0" }),
    ).toEqual([expect.stringContaining("between 1 and 25")]);
    expect(
      plugin.validateSettings({}, { [JOT_SETTING_NUMBER_OF_NOTES]: "26" }),
    ).toEqual([expect.stringContaining("between 1 and 25")]);
    expect(
      plugin.validateSettings({}, { [JOT_SETTING_NUMBER_OF_NOTES]: "abc" }),
    ).toEqual([expect.stringContaining("between 1 and 25")]);
  });

  test("rejects an unrecognized boolean setting", () => {
    expect(
      plugin.validateSettings({}, { [JOT_SETTING_GET_LUCKY]: "maybe" }),
    ).toEqual([expect.stringContaining("must be true or false")]);
    expect(
      plugin.validateSettings({}, { [JOT_SETTING_OPTIONS]: "random=maybe" }),
    ).toEqual([expect.stringContaining("invalid entry")]);
  });

  test("rejects Decide tags containing spaces", () => {
    expect(
      plugin.validateSettings(
        {},
        { [DECIDE_SETTING_REPORT_TAGS]: "daily jot" },
      ),
    ).toEqual([expect.stringContaining("cannot contain spaces")]);
  });
});

describe("plugin entry — smoke", () => {
  test("Analyze with cancelled prompt resolves after the cancelled alert", async () => {
    const app = {
      prompt: jest.fn().mockResolvedValue(null),
      alert: jest.fn().mockResolvedValue(undefined),
    };
    await expect(plugin.appOption["Analyze"](app)).resolves.toBeUndefined();
    expect(app.alert).toHaveBeenCalledWith(ALERT_CANCELLED);
  });
});
