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
  const byTag = overrides.byTag ?? [];
  const byGroup = overrides.byGroup ?? [];
  return {
    filterNotes: jest.fn(async (arg) => clone(arg.tag ? byTag : byGroup)),
    createNote: jest.fn(async () => "created-uuid-1"),
    findNote:
      overrides.findNote ??
      jest.fn(async () => ({ uuid: "found-1", name: "Found", tags: [] })),
    insertContent: jest.fn(async () => {}),
    insertNoteContent: jest.fn(async () => {}),
  };
}

describe("fetchReviewableNotes — Happy Path", () => {
  test("intersects tag-filtered and group-filtered notes by uuid", async () => {
    const a = { uuid: "a" };
    const b = { uuid: "b" };
    const c = { uuid: "c" };
    const app = makeApp({ byTag: [a, b], byGroup: [b, c] });
    const out = await fetchReviewableNotes(app);
    expect(out.map((x) => x.uuid)).toEqual(["b"]);
  });

  test("invokes both filters with the exact reviewer filters", async () => {
    const app = makeApp();
    await fetchReviewableNotes(app);
    expect(app.filterNotes).toHaveBeenCalledTimes(2);
    expect(app.filterNotes.mock.calls[0][0]).toEqual({
      tag: FILTER_TAG_EXCLUDING_REVIEWER,
    });
    expect(app.filterNotes.mock.calls[1][0]).toEqual({
      group: FILTER_GROUP_PLUGIN,
    });
  });
});

describe("fetchReviewableNotes — Edge Cases", () => {
  test("returns [] when intersection is empty", async () => {
    const app = makeApp({ byTag: [{ uuid: "a" }], byGroup: [{ uuid: "b" }] });
    await expect(fetchReviewableNotes(app)).resolves.toEqual([]);
  });
});

describe("createNoteWithContent — Happy Path", () => {
  test("creates the note first, then inserts content into it, returns uuid", async () => {
    const app = makeApp();
    const uuid = await createNoteWithContent(app, "Name", ["t"], "TEXT");
    expect(uuid).toBe("created-uuid-1");
    expect(app.createNote).toHaveBeenCalledWith("Name", ["t"]);
    expect(app.insertContent).toHaveBeenCalledWith(
      { uuid: "created-uuid-1" },
      "TEXT",
    );
    expect(app.createNote.mock.invocationCallOrder[0]).toBeLessThan(
      app.insertContent.mock.invocationCallOrder[0],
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
