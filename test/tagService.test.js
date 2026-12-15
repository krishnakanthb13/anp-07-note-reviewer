import { jest } from "@jest/globals";
import { addInboxTagToNotes, applyDecideTags } from "../lib/api/tagService.js";
import { REVIEW_TAGS, TAG_INBOX, TAG_MOVED } from "../lib/constants.js";

// Factory: records every tag mutation in call order.
function makeApp({ addResult = true, removeResult = true } = {}) {
  const calls = [];
  return {
    calls,
    addNoteTag: jest.fn(async (arg, tag) => {
      calls.push(["add", arg.uuid, tag]);
      return typeof addResult === "function" ? addResult(tag) : addResult;
    }),
    removeNoteTag: jest.fn(async (arg, tag) => {
      calls.push(["remove", arg.uuid, tag]);
      return typeof removeResult === "function"
        ? removeResult(tag)
        : removeResult;
    }),
  };
}

const removals = (uuid) => REVIEW_TAGS.map((tag) => ["remove", uuid, tag]);

describe("addInboxTagToNotes — Happy Path", () => {
  test("adds inbox tag to each note in order and returns no failures", async () => {
    const app = makeApp();
    await expect(
      addInboxTagToNotes(app, [{ uuid: "a" }, { uuid: "b" }]),
    ).resolves.toEqual([]);
    expect(app.calls).toEqual([
      ["add", "a", TAG_INBOX],
      ["add", "b", TAG_INBOX],
    ]);
  });
});

describe("addInboxTagToNotes — Edge Cases", () => {
  test("skips notes without uuid (including null entries)", async () => {
    const app = makeApp();
    await addInboxTagToNotes(app, [{ uuid: "a" }, {}, null, { uuid: "b" }]);
    expect(app.calls).toEqual([
      ["add", "a", TAG_INBOX],
      ["add", "b", TAG_INBOX],
    ]);
  });

  test("no-op for empty list", async () => {
    const app = makeApp();
    await expect(addInboxTagToNotes(app, [])).resolves.toEqual([]);
    expect(app.calls).toEqual([]);
  });

  // Regression (BUG-17): shared-tag failures are reported
  test("returns UUIDs whose inbox tag could not be added", async () => {
    const app = makeApp({ addResult: false });
    await expect(
      addInboxTagToNotes(app, [{ uuid: "a" }, { uuid: "b" }]),
    ).resolves.toEqual(["a", "b"]);
  });

  test("undefined API results are treated as success", async () => {
    const app = makeApp({ addResult: undefined });
    await expect(addInboxTagToNotes(app, [{ uuid: "a" }])).resolves.toEqual([]);
  });
});

describe("applyDecideTags — decision tag", () => {
  // Regression (BUG-21): every decision replaces the previous review state
  test("removes all review tags in order, then adds the decision tag", async () => {
    const app = makeApp();
    const result = await applyDecideTags(app, "u1", {
      decisionTagName: "-reports/-notes-reviewer/2-keep",
      multiTag: "",
      singleTag: "",
    });
    expect(app.calls).toEqual([
      ...removals("u1"),
      ["add", "u1", "-reports/-notes-reviewer/2-keep"],
    ]);
    expect(result).toEqual({
      addedTags: new Set(["-reports/-notes-reviewer/2-keep"]),
      failedTags: [],
    });
  });
});

describe("applyDecideTags — multi tags", () => {
  test("removes review tags, adds each trimmed tag, then the moved tag", async () => {
    const app = makeApp();
    const result = await applyDecideTags(app, "u1", {
      decisionTagName: "",
      multiTag: "alpha, beta ,gamma",
      singleTag: "",
    });
    expect(app.calls).toEqual([
      ...removals("u1"),
      ["add", "u1", "alpha"],
      ["add", "u1", "beta"],
      ["add", "u1", "gamma"],
      ["add", "u1", TAG_MOVED],
    ]);
    expect(result.addedTags).toEqual(
      new Set(["alpha", "beta", "gamma", TAG_MOVED]),
    );
    expect(result.failedTags).toEqual([]);
  });

  test("ignores empty segments in comma-separated tags", async () => {
    const app = makeApp();
    await applyDecideTags(app, "u1", {
      decisionTagName: "",
      multiTag: "a,,b,",
      singleTag: "",
    });
    expect(app.calls).toEqual([
      ...removals("u1"),
      ["add", "u1", "a"],
      ["add", "u1", "b"],
      ["add", "u1", TAG_MOVED],
    ]);
  });

  // Regression (BUG-10/18): array-shaped tags inputs are accepted
  test("accepts an array-shaped tags input", async () => {
    const app = makeApp();
    await applyDecideTags(app, "u1", {
      decisionTagName: "",
      multiTag: ["a", "b"],
      singleTag: "",
    });
    expect(app.calls).toEqual([
      ...removals("u1"),
      ["add", "u1", "a"],
      ["add", "u1", "b"],
      ["add", "u1", TAG_MOVED],
    ]);
  });

  // Regression (BUG-18): user-typed tags are normalized like the API does
  test("normalizes free-text tag names before adding", async () => {
    const app = makeApp();
    const result = await applyDecideTags(app, "u1", {
      decisionTagName: "",
      multiTag: "My Tag, WORK",
      singleTag: "",
    });
    expect(app.calls).toEqual([
      ...removals("u1"),
      ["add", "u1", "my-tag"],
      ["add", "u1", "work"],
      ["add", "u1", TAG_MOVED],
    ]);
    expect(result.addedTags).toContain("my-tag");
  });
});

describe("applyDecideTags — single tag", () => {
  test("removes review tags, adds the single tag, then the moved tag", async () => {
    const app = makeApp();
    const result = await applyDecideTags(app, "u1", {
      decisionTagName: "",
      multiTag: "",
      singleTag: "solo",
    });
    expect(app.calls).toEqual([
      ...removals("u1"),
      ["add", "u1", "solo"],
      ["add", "u1", TAG_MOVED],
    ]);
    expect(result.addedTags).toEqual(new Set(["solo", TAG_MOVED]));
  });

  test("splits comma-separated free-text tags", async () => {
    const app = makeApp();
    await applyDecideTags(app, "u1", {
      decisionTagName: "",
      multiTag: "",
      singleTag: "a, b",
    });
    expect(app.calls).toEqual([
      ...removals("u1"),
      ["add", "u1", "a"],
      ["add", "u1", "b"],
      ["add", "u1", TAG_MOVED],
    ]);
  });
});

describe("applyDecideTags — combined and empty selections", () => {
  test("applies decision removals, then decision, then de-duplicated tags + moved", async () => {
    const app = makeApp();
    await applyDecideTags(app, "u1", {
      decisionTagName: "decision-tag",
      multiTag: "m1",
      singleTag: "s1",
    });
    expect(app.calls).toEqual([
      ...removals("u1"),
      ["add", "u1", "decision-tag"],
      ["add", "u1", "m1"],
      ["add", "u1", "s1"],
      ["add", "u1", TAG_MOVED],
    ]);
  });

  test("empty selection makes no calls and returns empty results", async () => {
    const app = makeApp();
    const result = await applyDecideTags(app, "u1", {
      decisionTagName: "",
      multiTag: "",
      singleTag: "",
    });
    expect(app.calls).toEqual([]);
    expect(result).toEqual({ addedTags: new Set(), failedTags: [] });
  });
});

describe("applyDecideTags — failures (BUG-17)", () => {
  test("collects failed tag additions and omits them from addedTags", async () => {
    const app = makeApp({
      addResult: (tag) => tag !== "beta",
    });
    const result = await applyDecideTags(app, "u1", {
      decisionTagName: "",
      multiTag: "alpha,beta",
      singleTag: "",
    });
    expect(result.failedTags).toEqual(["beta"]);
    expect(result.addedTags).toEqual(new Set(["alpha", TAG_MOVED]));
  });

  test("collects failed tag removals", async () => {
    const app = makeApp({ removeResult: false });
    const result = await applyDecideTags(app, "u1", {
      decisionTagName: "-reports/-notes-reviewer/2-keep",
      multiTag: "",
      singleTag: "",
    });
    expect(result.failedTags).toEqual(REVIEW_TAGS);
    expect(result.addedTags).toEqual(
      new Set(["-reports/-notes-reviewer/2-keep"]),
    );
  });
});
