import {
  ANALYZE_PROMPT_TITLE,
  REPORT_PROMPT_TITLE,
  DECIDE_PROMPT_TITLE,
  SET_REPORT_TAG_PROMPT_TITLE,
  buildAnalyzePrompt,
  buildReportPrompt,
  buildDecidePrompt,
  buildSetReportTagPrompt,
} from "../lib/ui/prompts.js";
import { TAG_DISCARD, TAG_KEEP, TAG_REVIEW } from "../lib/constants.js";

describe("prompt titles", () => {
  test("exact title strings", () => {
    expect(ANALYZE_PROMPT_TITLE).toBe(
      "Step 1 - Review: Analyze. >> Get a glimpse of your whole bunch of notes",
    );
    expect(REPORT_PROMPT_TITLE).toBe(
      "Step 2 - Review: Report. >> Select based on your Today's Availability!",
    );
    expect(DECIDE_PROMPT_TITLE).toBe(
      "Step 3 - Review: Decide. >> Proceed with making the right Move!",
    );
    expect(SET_REPORT_TAG_PROMPT_TITLE).toContain("Decide is allowed");
  });
});

describe("buildAnalyzePrompt — Happy Path", () => {
  test("single radio input with created/updated options", () => {
    const cfg = buildAnalyzePrompt();
    expect(cfg.inputs).toHaveLength(1);
    expect(cfg.inputs[0].type).toBe("radio");
    expect(cfg.inputs[0].options).toEqual([
      { label: "Note Created Date", value: "created" },
      { label: "Note Last Modified Date (Suggested)", value: "updated" },
    ]);
  });
});

describe("buildReportPrompt — Happy Path", () => {
  test("seven inputs in flow order: lucky, month-year, override, include, exclude, count, sort", () => {
    const cfg = buildReportPrompt();
    expect(cfg.inputs.map((i) => i.type)).toEqual([
      "checkbox",
      "string",
      "checkbox",
      "tags",
      "tags",
      "string",
      "checkbox",
    ]);
    expect(cfg.inputs[0].label).toContain("random notes from any month");
    expect(cfg.inputs[1].label).toContain("leave empty if Lucky is checked");
    expect(cfg.inputs[1].placeholder).toBe("e.g. 1-2024");
    expect(cfg.inputs[2].label).toContain("Month-Year only");
    expect(cfg.inputs[3].label).toContain("Include Tags");
    expect(cfg.inputs[3].limit).toBe(10);
    expect(cfg.inputs[4].label).toContain("Exclude Tags");
    expect(cfg.inputs[4].limit).toBe(10);
    expect(cfg.inputs[5].label).toContain("(5 - 25)");
    expect(cfg.inputs[5].placeholder).toBe("Default: 5");
    expect(cfg.inputs[6].label).toContain("first");
  });
});

describe("buildDecidePrompt — Happy Path", () => {
  // Regression (BUG-01): select starts with a "no decision" empty value so
  // the retag-only path is reachable and the first option is never auto-applied
  test("decision select starts with the no-decision option and uses tag constants", () => {
    const cfg = buildDecidePrompt();
    expect(cfg.inputs).toHaveLength(4);
    expect(cfg.inputs[0].type).toBe("select");
    expect(cfg.inputs[0].options.map((o) => o.value)).toEqual([
      "",
      TAG_KEEP,
      TAG_DISCARD,
      TAG_REVIEW,
    ]);
    expect(cfg.inputs[0].options[0].label).toContain("No Decision");
  });

  test("tags input limits to 10, followed by string and text inputs", () => {
    const cfg = buildDecidePrompt();
    expect(cfg.inputs[1]).toMatchObject({ type: "tags", limit: 10 });
    expect(cfg.inputs[2].type).toBe("string");
    expect(cfg.inputs[2].label).toContain("comma-separated");
    expect(cfg.inputs[3].type).toBe("text");
  });
});

describe("buildSetReportTagPrompt — Happy Path", () => {
  test("single tags input mentioning the daily-jot use case", () => {
    const cfg = buildSetReportTagPrompt();
    expect(cfg.inputs).toHaveLength(1);
    expect(cfg.inputs[0]).toMatchObject({ type: "tags", limit: 10 });
    expect(cfg.inputs[0].label).toContain("Daily Jot");
  });

  test("pre-fills the input with currently saved tags", () => {
    expect(buildSetReportTagPrompt("daily,weekly").inputs[0].value).toBe(
      "daily,weekly",
    );
    expect(buildSetReportTagPrompt().inputs[0].value).toBe("");
  });
});

describe("prompt builders — Edge Cases", () => {
  test("each call returns fresh objects (no shared mutation)", () => {
    const a = buildAnalyzePrompt();
    const b = buildAnalyzePrompt();
    expect(a).not.toBe(b);
    expect(a.inputs).not.toBe(b.inputs);
    expect(a.inputs[0]).not.toBe(b.inputs[0]);
  });
});
