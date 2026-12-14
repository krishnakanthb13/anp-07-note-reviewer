import { jest } from "@jest/globals";
import { addInboxTagToNotes, applyDecideTags } from "../lib/api/tagService.js";
import { REVIEW_TAGS, TAG_INBOX, TAG_MOVED } from "../lib/constants.js";

// Factory: records every tag mutation in call order.
function makeApp() {
  const calls = [];
  return {
    calls,
    addNoteTag: jest.fn(async (arg, tag) => {
      calls.push(["add", arg.uuid, tag]);
    }),
    removeNoteTag: jest.fn(async (arg, tag) => {
      calls.push(["remove", arg.uuid, tag]);
    }),
  };
}

describe("addInboxTagToNotes — Happy Path", () => {
  test("adds inbox tag to each note in order", async () => {
    const app = makeApp();
    await addInboxTagToNotes(app, [{ uuid: "a" }, { uuid: "b" }]);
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
    await addInboxTagToNotes(app, []);
    expect(app.calls).toEqual([]);
  });
});

describe("applyDecideTags — decision tag", () => {
  test("removes all review tags in order, then adds the decision tag", async () => {
    const app = makeApp();
    const added = await applyDecideTags(app, "u1", {
      decisionTagName: "-reports/-notes-reviewer/2-keep",
      multiTag: "",
      singleTag: "",
    });
    expect(app.calls).toEqual([
      ...REVIEW_TAGS.map((t) => ["remove", "u1", t]),
      ["add", "u1", "-reports/-notes-reviewer/2-keep"],
    ]);
    expect(added).toEqual(new Set(["-reports/-notes-reviewer/2-keep"]));
  });
});

describe("applyDecideTags — multi tags", () => {
  test("adds each trimmed tag, then the moved tag", async () => {
    const app = makeApp();
    const added = await applyDecideTags(app, "u1", {
      decisionTagName: "",
      multiTag: "alpha, beta ,gamma",
      singleTag: "",
    });
    expect(app.calls).toEqual([
      ["add", "u1", "alpha"],
      ["add", "u1", "beta"],
      ["add", "u1", "gamma"],
      ["add", "u1", TAG_MOVED],
    ]);
    expect(added).toEqual(new Set(["alpha", "beta", "gamma", TAG_MOVED]));
  });

  test("ignores empty segments in comma-separated tags", async () => {
    const app = makeApp();
    await applyDecideTags(app, "u1", {
      decisionTagName: "",
      multiTag: "a,,b,",
      singleTag: "",
    });
    expect(app.calls).toEqual([
      ["add", "u1", "a"],
      ["add", "u1", "b"],
      ["add", "u1", TAG_MOVED],
    ]);
  });
});

describe("applyDecideTags — single tag", () => {
  test("adds the single tag, then the moved tag", async () => {
    const app = makeApp();
    const added = await applyDecideTags(app, "u1", {
      decisionTagName: "",
      multiTag: "",
      singleTag: "solo",
    });
    expect(app.calls).toEqual([
      ["add", "u1", "solo"],
      ["add", "u1", TAG_MOVED],
    ]);
    expect(added).toEqual(new Set(["solo", TAG_MOVED]));
  });
});

describe("applyDecideTags — combined and empty selections", () => {
  test("applies decision removals, then multi, then single in order", async () => {
    const app = makeApp();
    await applyDecideTags(app, "u1", {
      decisionTagName: "decision-tag",
      multiTag: "m1",
      singleTag: "s1",
    });
    expect(app.calls).toEqual([
      ...REVIEW_TAGS.map((t) => ["remove", "u1", t]),
      ["add", "u1", "decision-tag"],
      ["add", "u1", "m1"],
      ["add", "u1", TAG_MOVED],
      ["add", "u1", "s1"],
      ["add", "u1", TAG_MOVED],
    ]);
  });

  test("empty selection makes no calls and returns an empty set", async () => {
    const app = makeApp();
    const added = await applyDecideTags(app, "u1", {
      decisionTagName: "",
      multiTag: "",
      singleTag: "",
    });
    expect(app.calls).toEqual([]);
    expect(added).toEqual(new Set());
  });
});
