import * as utilsBarrel from "../lib/utils/index.js";
import * as noteUtils from "../lib/utils/noteUtils.js";
import * as dateUtils from "../lib/utils/dateUtils.js";
import * as pivotTable from "../lib/utils/pivotTable.js";
import * as apiBarrel from "../lib/api/index.js";
import * as dialogService from "../lib/api/dialogService.js";
import * as noteService from "../lib/api/noteService.js";
import * as tagService from "../lib/api/tagService.js";
import * as featuresBarrel from "../lib/features/index.js";
import { handleAnalyze } from "../lib/features/analyze.js";
import { handleDecide, checkDecide } from "../lib/features/decide.js";

describe("utils barrel", () => {
  test("re-exports exactly the utils public surface", () => {
    expect(Object.keys(utilsBarrel).sort()).toEqual(
      [
        "buildPivotTable",
        "buildTimestampedNoteName",
        "escapeMarkdownText",
        "extractUuidFromUrl",
        "filterByMonthYear",
        "filterByTags",
        "formatAuditDate",
        "formatDateTime",
        "generatePivotMarkdownTable",
        "intersectByUuid",
        "isAmplenoteNoteUrl",
        "isReportNote",
        "isValidMonthYear",
        "isValidNotesCount",
        "limitNotes",
        "parseAllowedReportTags",
        "parseTagList",
        "shuffleArray",
        "sortByUntaggedFirst",
      ].sort(),
    );
  });

  test("re-exported functions are the direct module functions", () => {
    expect(utilsBarrel.shuffleArray).toBe(noteUtils.shuffleArray);
    expect(utilsBarrel.escapeMarkdownText).toBe(noteUtils.escapeMarkdownText);
    expect(utilsBarrel.formatDateTime).toBe(dateUtils.formatDateTime);
    expect(utilsBarrel.buildPivotTable).toBe(pivotTable.buildPivotTable);
    expect(utilsBarrel.filterByTags).toBe(noteUtils.filterByTags);
    expect(utilsBarrel.parseTagList).toBe(noteUtils.parseTagList);
  });
});

describe("api barrel", () => {
  test("re-exports exactly the api public surface", () => {
    expect(Object.keys(apiBarrel).sort()).toEqual(
      [
        "addInboxTagToNotes",
        "alertError",
        "alertUser",
        "applyDecideTags",
        "createNoteWithContent",
        "fetchReviewableNotes",
        "findNoteByUuid",
        "findOrCreateNote",
        "getContextNoteUUID",
        "getDecideReportTagsSetting",
        "getJotNumberOfNotesSetting",
        "insertContentIntoNote",
        "promptUser",
        "replaceSelection",
        "setDecideReportTagsSetting",
      ].sort(),
    );
  });

  test("re-exported functions are the direct module functions", () => {
    expect(apiBarrel.alertError).toBe(dialogService.alertError);
    expect(apiBarrel.fetchReviewableNotes).toBe(
      noteService.fetchReviewableNotes,
    );
    expect(apiBarrel.applyDecideTags).toBe(tagService.applyDecideTags);
  });
});

describe("features barrel", () => {
  test("re-exports all five handlers plus the Decide check", () => {
    expect(Object.keys(featuresBarrel).sort()).toEqual(
      [
        "checkDecide",
        "handleAnalyze",
        "handleDailyJotReport",
        "handleDecide",
        "handleInsertReport",
        "handleSetDecideReportTag",
      ].sort(),
    );
    expect(featuresBarrel.handleAnalyze).toBe(handleAnalyze);
    expect(featuresBarrel.handleDecide).toBe(handleDecide);
    expect(featuresBarrel.checkDecide).toBe(checkDecide);
  });
});
