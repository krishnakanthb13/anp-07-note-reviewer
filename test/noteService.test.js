import { jest } from "@jest/globals";
import {
  fetchReviewableNotes,
  createNoteWithContent,
  findOrCreateNote,
  findNoteByUuid,
  insertContentIntoNote,
} from "../lib/api/noteService.js";
import {
  FILTER_GROUP_PLUGIN,
  FILTER_TAG_EXCLUDING_REVIEWER,
} from "../lib/constants.js";

const clone = (v) => JSON.parse(JSON.stringify(v));

// Factory: only app.* methods noteService calls.
function makeApp(overrides = {}) {
  const reviewable = overrides.reviewable ?? [{ uuid: "a" }, { uuid: "b" }];
  return {
    filterNotes:
      overrides.filterNotes ?? jest.fn(async () => clone(reviewable)),
    createNote: jest.fn(async () => "created-uuid-1"),
    findNote:
      overrides.findNote ??
      jest.fn(async () => ({ uuid: "found-1", name: "Found", tags: [] })),
    insertContent: jest.fn(async () => {}),
    insertNoteContent: jest.fn(async () => {}),
  };
}

describe("fetchReviewableNotes — Happy Path", () => {
  // Regression (BUG-04/IMP-02): one combined filter call, no intersection
  test("uses a single filter request with both criteria", async () => {
    const app = makeApp();
    await fetchReviewableNotes(app);
    expect(app.filterNotes).toHaveBeenCalledTimes(1);
    expect(app.filterNotes).toHaveBeenCalledWith({
      tag: FILTER_TAG_EXCLUDING_REVIEWER,
      group: FILTER_GROUP_PLUGIN,
    });
  });

  test("returns the API result as-is", async () => {
    const reviewable = [{ uuid: "a" }, { uuid: "b" }];
    const app = makeApp({ reviewable });
    await expect(fetchReviewableNotes(app)).resolves.toEqual(reviewable);
  });
});

describe("fetchReviewableNotes — Edge Cases", () => {
  test("returns [] when the filter matches nothing", async () => {
    const app = makeApp({ reviewable: [] });
    await expect(fetchReviewableNotes(app)).resolves.toEqual([]);
  });

  test("propagates filter failures to the handler error boundary", async () => {
    const app = makeApp({
      filterNotes: jest.fn(async () => {
        throw new Error("filter boom");
      }),
    });
    await expect(fetchReviewableNotes(app)).rejects.toThrow("filter boom");
  });
});

describe("createNoteWithContent — Happy Path", () => {
  // Regression (BUG-23): uses app.insertNoteContent, not the legacy alias
  test("creates the note first, then inserts content with the current API", async () => {
    const app = makeApp();
    const uuid = await createNoteWithContent(app, "Name", ["t"], "TEXT");
    expect(uuid).toBe("created-uuid-1");
    expect(app.createNote).toHaveBeenCalledWith("Name", ["t"]);
    expect(app.insertNoteContent).toHaveBeenCalledWith(
      { uuid: "created-uuid-1" },
      "TEXT",
    );
    expect(app.insertContent).not.toHaveBeenCalled();
    expect(app.createNote.mock.invocationCallOrder[0]).toBeLessThan(
      app.insertNoteContent.mock.invocationCallOrder[0],
    );
  });
});

describe("findOrCreateNote — Happy Path", () => {
  test("returns existing note without creating", async () => {
    const existing = { uuid: "found-1", name: "Jot", tags: ["daily"] };
    const app = makeApp({ findNote: jest.fn(async () => existing) });
    const handle = { name: "Jot", tags: ["daily"] };
    await expect(findOrCreateNote(app, handle)).resolves.toBe(existing);
    expect(app.createNote).not.toHaveBeenCalled();
    expect(app.findNote).toHaveBeenCalledWith({
      name: "Jot",
      tags: ["daily"],
    });
  });

  test("creates then re-finds when missing", async () => {
    const created = { uuid: "created-uuid-1", name: "Jot", tags: ["daily"] };
    const findNote = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(created);
    const app = makeApp({ findNote });
    const handle = { name: "Jot", tags: ["daily"] };
    await expect(findOrCreateNote(app, handle)).resolves.toBe(created);
    expect(app.createNote).toHaveBeenCalledWith("Jot", ["daily"]);
    expect(findNote.mock.calls[1][0]).toEqual({ uuid: "created-uuid-1" });
  });
});

describe("findOrCreateNote — Regression (refactor #8)", () => {
  test("falls back to { uuid } handle when re-lookup returns null (no crash)", async () => {
    const findNote = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    const app = makeApp({ findNote });
    const handle = { name: "Jot", tags: ["daily"] };
    await expect(findOrCreateNote(app, handle)).resolves.toEqual({
      uuid: "created-uuid-1",
    });
  });
});

describe("findNoteByUuid / insertContentIntoNote — Happy Path", () => {
  test("findNoteByUuid delegates { uuid } to app.findNote", async () => {
    const app = makeApp();
    await findNoteByUuid(app, "u-9");
    expect(app.findNote).toHaveBeenCalledWith({ uuid: "u-9" });
  });

  test("insertContentIntoNote delegates to app.insertNoteContent", async () => {
    const app = makeApp();
    await insertContentIntoNote(app, "u-9", "BODY");
    expect(app.insertNoteContent).toHaveBeenCalledWith({ uuid: "u-9" }, "BODY");
  });
});
