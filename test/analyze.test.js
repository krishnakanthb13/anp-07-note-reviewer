import { jest } from "@jest/globals";
import { handleAnalyze } from "../lib/features/analyze.js";
import { ANALYZE_PROMPT_TITLE } from "../lib/ui/prompts.js";
import {
  ALERT_CANCELLED,
  ALERT_WORKING,
  TAG_REPORTS,
} from "../lib/constants.js";

const U = (n) => `0000000${n}-1111-2222-3333-44444444444${n}`;
const clone = (v) => JSON.parse(JSON.stringify(v));

function makeNotes() {
  return [
    {
      uuid: U(1),
      name: "Alpha",
      created: "2023-01-15T12:00:00Z",
      updated: "2024-01-15T12:00:00Z",
      tags: [],
    },
    {
      uuid: U(2),
      name: "Beta",
      created: "2024-01-15T12:00:00Z",
      updated: "2024-02-15T12:00:00Z",
      tags: ["x"],
    },
    {
      uuid: U(3),
      name: "Gamma",
      created: "2024-02-15T12:00:00Z",
      updated: "2023-06-15T12:00:00Z",
      tags: [],
    },
    {
      uuid: U(4),
      name: "Delta",
      created: "2022-12-15T12:00:00Z",
      updated: "2024-01-15T12:00:00Z",
      tags: ["y", "z"],
    },
    {
      uuid: U(5),
      name: "ExcludedByGroup",
      created: "2024-01-15T12:00:00Z",
      updated: "2024-01-15T12:00:00Z",
      tags: [],
    },
    {
      uuid: U(6),
      name: "ExcludedByTag",
      created: "2024-01-15T12:00:00Z",
      updated: "2024-01-15T12:00:00Z",
      tags: [],
    },
    {
      uuid: U(7),
      created: "2024-03-15T12:00:00Z",
      updated: "2024-03-15T12:00:00Z",
      tags: [],
    },
  ];
}

// Factory: only app.* methods the Analyze flow calls.
function makeApp(overrides = {}) {
  const notes = makeNotes();
  const byTag = notes.filter((n) => n.uuid !== U(6));
  const byGroup = notes.filter((n) => n.uuid !== U(5));
  return {
    prompt: jest
      .fn()
      .mockResolvedValue(
        "promptResult" in overrides ? overrides.promptResult : "updated",
      ),
    alert: jest.fn().mockResolvedValue(undefined),
    filterNotes: overrides.filterRejects
      ? jest.fn(async () => {
          throw new Error("filter boom");
        })
      : jest.fn(async (arg) => clone(arg.tag ? byTag : byGroup)),
    createNote: jest.fn(async () => "new-uuid-1"),
    insertContent: jest.fn(async () => {}),
  };
}

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("handleAnalyze — Happy Path", () => {
  test("updated: prompts, fetches, pivots and creates the report note", async () => {
    const app = makeApp({ promptResult: "updated" });
    await handleAnalyze(app);

    expect(app.prompt).toHaveBeenCalledTimes(1);
    expect(app.prompt.mock.calls[0][0]).toBe(ANALYZE_PROMPT_TITLE);
    expect(app.prompt.mock.calls[0][1].inputs[0].type).toBe("radio");
    expect(app.alert).toHaveBeenCalledWith(ALERT_WORKING);
    expect(app.filterNotes).toHaveBeenCalledTimes(2);

    expect(app.createNote).toHaveBeenCalledTimes(1);
    const [filename, tags] = app.createNote.mock.calls[0];
    expect(filename).toMatch(/^Notes_Reviewer_\d{6}_\d{6}$/);
    expect(tags).toEqual([TAG_REPORTS]);

    const [handle, text] = app.insertContent.mock.calls[0];
    expect(handle).toEqual({ uuid: "new-uuid-1" });
    expect(text).toContain("updated date");
    // Updated pivot, years 2023/2024: Jan 0/2, Feb 0/1, Jun 1/0
    expect(text).toContain("| Jan_1 | 0 | 2 |");
    expect(text).toContain("| Feb_2 | 0 | 1 |");
    expect(text).toContain("| Jun_6 | 1 | 0 |");
    expect(text).toContain("{Notes Reviewer: Report");
  });

  test("created: pivots by creation date", async () => {
    const app = makeApp({ promptResult: "created" });
    await handleAnalyze(app);
    const text = app.insertContent.mock.calls[0][1];
    expect(text).toContain("created date");
    // Created pivot, years 2022/2023/2024: Dec 1/0/0, Feb 0/0/1
    expect(text).toContain("| Dec_12 | 1 | 0 | 0 |");
    expect(text).toContain("| Feb_2 | 0 | 0 | 1 |");
  });
});

describe("handleAnalyze — Edge Cases", () => {
  test("cancelled prompt aborts with no fetches or note creation", async () => {
    const app = makeApp({ promptResult: null });
    await handleAnalyze(app);
    expect(app.alert).toHaveBeenCalledWith(ALERT_CANCELLED);
    expect(app.filterNotes).not.toHaveBeenCalled();
    expect(app.createNote).not.toHaveBeenCalled();
    expect(app.insertContent).not.toHaveBeenCalled();
  });
});

describe("handleAnalyze — Error Handling (Regression refactor #3)", () => {
  test("filterNotes rejection is alerted, not thrown", async () => {
    const app = makeApp({ filterRejects: true });
    await expect(handleAnalyze(app)).resolves.toBeUndefined();
    expect(app.alert).toHaveBeenLastCalledWith("Operation failed: filter boom");
    expect(app.createNote).not.toHaveBeenCalled();
  });
});
