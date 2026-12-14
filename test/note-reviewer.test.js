import { jest } from "@jest/globals";
import plugin from "../note-reviewer.js";
import { handleAnalyze } from "../lib/features/analyze.js";
import { handleDailyJotReport } from "../lib/features/dailyJotReport.js";
import { handleInsertReport } from "../lib/features/insertReport.js";
import { handleDecide, checkDecide } from "../lib/features/decide.js";
import { handleSetDecideReportTag } from "../lib/features/setReportTag.js";
import { ALERT_CANCELLED } from "../lib/constants.js";

describe("plugin entry — wiring", () => {
  test("exposes the four Amplenote entry points", () => {
    expect(Object.keys(plugin).sort()).toEqual([
      "appOption",
      "dailyJotOption",
      "insertText",
      "linkOption",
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
