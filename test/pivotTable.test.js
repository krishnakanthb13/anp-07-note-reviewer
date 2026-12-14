import {
  buildPivotTable,
  generatePivotMarkdownTable,
} from "../lib/utils/pivotTable.js";

const note = (date, field = "created") => ({ [field]: date });

describe("buildPivotTable — Happy Path", () => {
  test("buckets counts by month and year", () => {
    const notes = [
      note("2023-01-15T12:00:00Z"),
      note("2024-01-15T12:00:00Z"),
      note("2024-01-20T12:00:00Z"),
      note("2024-02-15T12:00:00Z"),
    ];
    expect(buildPivotTable(notes, "created")).toEqual({
      1: { 2023: 1, 2024: 2 },
      2: { 2024: 1 },
    });
  });

  test("buckets by the requested date field", () => {
    const notes = [
      { created: "2020-05-15T12:00:00Z", updated: "2024-06-15T12:00:00Z" },
    ];
    expect(buildPivotTable(notes, "updated")).toEqual({ 6: { 2024: 1 } });
    expect(buildPivotTable(notes, "created")).toEqual({ 5: { 2020: 1 } });
  });
});

describe("buildPivotTable — Edge Cases", () => {
  test("returns an empty matrix for no notes", () => {
    expect(buildPivotTable([], "created")).toEqual({});
  });

  test("invalid dates land under a NaN bucket (characterized behavior)", () => {
    const matrix = buildPivotTable([note("not-a-date")], "created");
    expect(Object.keys(matrix)).toContain("NaN");
  });
});

describe("generatePivotMarkdownTable — Happy Path", () => {
  test("renders the exact month x year markdown table", () => {
    const pivot = { 1: { 2023: 1, 2024: 2 }, 6: { 2023: 1 } };
    const expected =
      "| Month | 2023 | 2024 |\n" +
      "|-------|---|---|\n" +
      "| Jan_1 | 1 | 2 |\n" +
      "| Feb_2 | 0 | 0 |\n" +
      "| Mar_3 | 0 | 0 |\n" +
      "| Apr_4 | 0 | 0 |\n" +
      "| May_5 | 0 | 0 |\n" +
      "| Jun_6 | 1 | 0 |\n" +
      "| Jul_7 | 0 | 0 |\n" +
      "| Aug_8 | 0 | 0 |\n" +
      "| Sep_9 | 0 | 0 |\n" +
      "| Oct_10 | 0 | 0 |\n" +
      "| Nov_11 | 0 | 0 |\n" +
      "| Dec_12 | 0 | 0 |\n";
    expect(generatePivotMarkdownTable(pivot)).toBe(expected);
  });
});

describe("generatePivotMarkdownTable — Edge Cases", () => {
  test("renders a header-only table with zero rows for an empty pivot", () => {
    const out = generatePivotMarkdownTable({});
    const lines = out.split("\n");
    expect(lines[0]).toBe("| Month |  |");
    expect(lines[1]).toBe("|-------||");
    expect(lines[2]).toBe("| Jan_1 |  |");
    expect(lines[13]).toBe("| Dec_12 |  |");
  });
});
