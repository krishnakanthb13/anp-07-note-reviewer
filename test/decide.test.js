import { jest } from "@jest/globals";
import { handleDecide, checkDecide } from "../lib/features/decide.js";
import { handleSetDecideReportTag } from "../lib/features/setReportTag.js";
import { buildNotReportNoteAlert } from "../lib/ui/templates.js";
import {
  ALERT_CANCELLED,
  ALERT_DECISION_WITH_TAGS,
  ALERT_NOT_AMPLENOTE_URL,
  ALERT_NO_UUID_FOUND,
  ALERT_TARGET_NOT_FOUND,
  DECIDE_SETTING_REPORT_TAGS,
  NOTE_URL_PREFIX,
  REVIEW_TAGS,
  TAG_KEEP,
  TAG_REPORTS,
} from "../lib/constants.js";

const U = (n) => `0000000${n}-1111-2222-3333-44444444444${n}`;
const TARGET_UUID = U(2);
const TARGET_URL = `${NOTE_URL_PREFIX}${TARGET_UUID}`;
const REPORT_UUID = "report-uuid";

// Factory: only app.* methods the Decide flow (and picker) call.
// setSetting deliberately does NOT update app.settings (documented lag).
function makeApp(overrides = {}) {
  const calls = [];
  const contextTags = overrides.contextTags ?? [TAG_REPORTS];
  return {
    calls,
    settings:
      "decideSetting" in overrides
        ? { [DECIDE_SETTING_REPORT_TAGS]: overrides.decideSetting }
        : {},
    context: { noteUUID: REPORT_UUID, replaceSelection: jest.fn() },
    prompt: jest
      .fn()
      .mockResolvedValue(
        "promptResult" in overrides
          ? overrides.promptResult
          : [TAG_KEEP, "", "", "a comment"],
      ),
    alert: jest.fn().mockResolvedValue(undefined),
    setSetting: jest.fn().mockResolvedValue(undefined),
    findNote: jest.fn(async (arg) => {
      if (arg.uuid === REPORT_UUID) {
        if (overrides.contextRejects) throw new Error("context boom");
        return overrides.contextMissing
          ? null
          : { uuid: REPORT_UUID, name: "Report Note", tags: contextTags };
      }
      if (arg.uuid === TARGET_UUID) {
        if (overrides.targetRejects) throw new Error("find boom");
        return overrides.targetMissing
          ? null
          : {
              uuid: TARGET_UUID,
              name: overrides.targetName ?? "Beta",
              tags: ["x"],
            };
      }
      return { uuid: arg.uuid, name: "Other", tags: [] };
    }),
    addNoteTag: jest.fn(async (arg, tag) => {
      calls.push(["add", arg.uuid, tag]);
    }),
    removeNoteTag: jest.fn(async (arg, tag) => {
      calls.push(["remove", arg.uuid, tag]);
    }),
    insertNoteContent: jest.fn(async () => {}),
  };
}

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("handleDecide — report-note guard (Regression: tag checkpoint)", () => {
  test("context note without reports tag: alerts and aborts before prompting", async () => {
    const app = makeApp({ contextTags: ["daily"] });
    await handleDecide(app, { href: TARGET_URL });
    expect(app.prompt).not.toHaveBeenCalled();
    expect(app.alert).toHaveBeenCalledWith(
      buildNotReportNoteAlert([TAG_REPORTS]),
    );
    expect(app.calls).toEqual([]);
    expect(app.insertNoteContent).not.toHaveBeenCalled();
  });

  test("context note not found: alerts and aborts before prompting", async () => {
    const app = makeApp({ contextMissing: true });
    await handleDecide(app, { href: TARGET_URL });
    expect(app.prompt).not.toHaveBeenCalled();
    expect(app.alert).toHaveBeenCalledWith(
      buildNotReportNoteAlert([TAG_REPORTS]),
    );
  });

  test("configured daily-jot tag on context note passes the guard", async () => {
    const app = makeApp({ contextTags: ["daily"], decideSetting: "daily" });
    await handleDecide(app, { href: TARGET_URL });
    expect(app.prompt).toHaveBeenCalledTimes(1);
    expect(app.insertNoteContent).toHaveBeenCalledTimes(1);
  });

  test("reports tag still passes alongside a configured tag", async () => {
    const app = makeApp({
      contextTags: [TAG_REPORTS],
      decideSetting: "daily",
    });
    await handleDecide(app, { href: TARGET_URL });
    expect(app.insertNoteContent).toHaveBeenCalledTimes(1);
  });
});

describe("checkDecide — linkOption visibility (check/run form)", () => {
  test("visible on a note link inside a reports-tagged note", async () => {
    const app = makeApp();
    await expect(checkDecide(app, { href: TARGET_URL })).resolves.toBe(true);
  });

  test("hidden in a note without an allowed tag", async () => {
    const app = makeApp({ contextTags: ["daily"] });
    await expect(checkDecide(app, { href: TARGET_URL })).resolves.toBe(false);
  });

  test("visible in a note carrying a configured tag", async () => {
    const app = makeApp({ contextTags: ["daily"], decideSetting: "daily" });
    await expect(checkDecide(app, { href: TARGET_URL })).resolves.toBe(true);
  });

  test("hidden on a non-Amplenote link even in a report note, without lookup", async () => {
    const app = makeApp();
    await expect(
      checkDecide(app, { href: "https://example.com/x" }),
    ).resolves.toBe(false);
    expect(app.findNote).not.toHaveBeenCalled();
  });

  test("hidden when the context note is missing", async () => {
    const app = makeApp({ contextMissing: true });
    await expect(checkDecide(app, { href: TARGET_URL })).resolves.toBe(false);
  });

  test("hidden (not thrown) when the context lookup rejects", async () => {
    const app = makeApp({ contextRejects: true });
    await expect(checkDecide(app, { href: TARGET_URL })).resolves.toBe(false);
  });
});

describe("handleDecide — Happy Path", () => {
  test("keep: removes review tags in order, adds decision, writes audit line", async () => {
    const app = makeApp({
      promptResult: [TAG_KEEP, "", "", "looks good"],
    });
    await handleDecide(app, { href: TARGET_URL });

    expect(app.calls).toEqual([
      ...REVIEW_TAGS.map((t) => ["remove", TARGET_UUID, t]),
      ["add", TARGET_UUID, TAG_KEEP],
    ]);

    expect(app.insertNoteContent).toHaveBeenCalledTimes(1);
    const [handle, text] = app.insertNoteContent.mock.calls[0];
    expect(handle).toEqual({ uuid: REPORT_UUID });
    expect(text).toContain("Review: Decide (Audit)");
    expect(text).toContain(
      `[Beta](https://www.amplenote.com/notes/${TARGET_UUID})`,
    );
    expect(text).toContain("looks good");
  });

  test("multi tags: adds each tag plus moved tag, no removals", async () => {
    const app = makeApp({
      promptResult: ["", "alpha, beta", "", "retagging"],
    });
    await handleDecide(app, { href: TARGET_URL });
    expect(app.calls).toEqual([
      ["add", TARGET_UUID, "alpha"],
      ["add", TARGET_UUID, "beta"],
      ["add", TARGET_UUID, "-reports/-notes-reviewer/3-moved"],
    ]);
    expect(app.insertNoteContent).toHaveBeenCalledTimes(1);
  });

  test("single tag: adds tag plus moved tag", async () => {
    const app = makeApp({ promptResult: ["", "", "solo", "one tag"] });
    await handleDecide(app, { href: TARGET_URL });
    expect(app.calls).toEqual([
      ["add", TARGET_UUID, "solo"],
      ["add", TARGET_UUID, "-reports/-notes-reviewer/3-moved"],
    ]);
  });
});

describe("handleDecide — Error Handling", () => {
  test("cancelled prompt aborts after guard, no tag calls", async () => {
    const app = makeApp({ promptResult: null });
    await handleDecide(app, { href: TARGET_URL });
    expect(app.alert).toHaveBeenCalledWith(ALERT_CANCELLED);
    expect(app.calls).toEqual([]);
    expect(app.findNote).toHaveBeenCalledTimes(1); // guard lookup only
  });

  test("decision plus tags conflict aborts before any mutation", async () => {
    const app = makeApp({
      promptResult: [TAG_KEEP, "some-tag", "", ""],
    });
    await handleDecide(app, { href: TARGET_URL });
    expect(app.alert).toHaveBeenLastCalledWith(ALERT_DECISION_WITH_TAGS);
    expect(app.calls).toEqual([]);
    expect(app.insertNoteContent).not.toHaveBeenCalled();
  });

  test("non-Amplenote link aborts before target lookup", async () => {
    const app = makeApp();
    await handleDecide(app, { href: "https://example.com/notes/abc" });
    expect(app.alert).toHaveBeenLastCalledWith(ALERT_NOT_AMPLENOTE_URL);
    expect(app.calls).toEqual([]);
    expect(app.findNote).toHaveBeenCalledTimes(1); // guard only
  });

  // Regression (refactor #1): no-UUID must abort, not continue with ""
  test("Amplenote URL without UUID aborts with no tag mutations", async () => {
    const app = makeApp({
      promptResult: ["-reports/-notes-reviewer/2-review", "", "", "c"],
    });
    await handleDecide(app, {
      href: "https://www.amplenote.com/notes/not-a-uuid",
    });
    expect(app.alert).toHaveBeenLastCalledWith(ALERT_NO_UUID_FOUND);
    expect(app.calls).toEqual([]);
    expect(app.insertNoteContent).not.toHaveBeenCalled();
  });

  // Regression (refactor #2): missing target must abort before mutations
  test("missing target note aborts before any tag mutation", async () => {
    const app = makeApp({ targetMissing: true });
    await handleDecide(app, { href: TARGET_URL });
    expect(app.alert).toHaveBeenLastCalledWith(ALERT_TARGET_NOT_FOUND);
    expect(app.calls).toEqual([]);
    expect(app.insertNoteContent).not.toHaveBeenCalled();
  });

  // Regression (refactor #3)
  test("target lookup rejection is alerted, not thrown; no mutations", async () => {
    const app = makeApp({ targetRejects: true });
    await expect(
      handleDecide(app, { href: TARGET_URL }),
    ).resolves.toBeUndefined();
    expect(app.alert).toHaveBeenLastCalledWith("Operation failed: find boom");
    expect(app.calls).toEqual([]);
  });
});

describe("handleDecide — Regression (security W1/W2 escaping)", () => {
  test("crafted target name and comment are escaped in the audit line", async () => {
    const app = makeApp({
      targetName: "Evil ](bad) <b>",
      promptResult: [TAG_KEEP, "", "", "x ](bad) <i>"],
    });
    await handleDecide(app, { href: TARGET_URL });
    const text = app.insertNoteContent.mock.calls[0][1];
    expect(text).toContain("Evil \\](bad) \\<b>");
    expect(text).toContain(`](https://www.amplenote.com/notes/${TARGET_UUID})`);
    expect(text).toContain("x \\](bad) \\<i>");
  });
});

// MUST RUN LAST in this file: populates the dialogService settings mirror,
// which then (by design) takes precedence over app.settings for later calls.
describe("integration — picker-set tag enables Decide (settings mirror)", () => {
  test("tag picked via Set Report Tag works in Decide despite stale app.settings", async () => {
    const app = makeApp({ contextTags: ["daily"] });
    app.prompt
      .mockReset()
      .mockResolvedValueOnce(["daily"])
      .mockResolvedValueOnce([TAG_KEEP, "", "", "picked flow"]);

    await handleSetDecideReportTag(app);
    expect(app.setSetting).toHaveBeenCalledWith(
      DECIDE_SETTING_REPORT_TAGS,
      "daily",
    );
    // app.settings intentionally NOT updated by the mock (documented lag)
    expect(app.settings[DECIDE_SETTING_REPORT_TAGS]).toBeUndefined();

    await handleDecide(app, { href: TARGET_URL });
    expect(app.prompt).toHaveBeenCalledTimes(2);
    expect(app.insertNoteContent).toHaveBeenCalledTimes(1);
  });
});
