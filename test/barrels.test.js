import * as utilsBarrel from "../lib/utils/index.js";
import * as noteUtils from "../lib/utils/noteUtils.js";
import * as dateUtils from "../lib/utils/dateUtils.js";
import * as pivotTable from "../lib/utils/pivotTable.js";
import * as promptResult from "../lib/utils/promptResult.js";
import * as apiBarrel from "../lib/api/index.js";
import * as dialogService from "../lib/api/dialogService.js";
import * as noteService from "../lib/api/noteService.js";
import * as tagService from "../lib/api/tagService.js";
import * as featuresBarrel from "../lib/features/index.js";
import { handleAnalyze } from "../lib/features/analyze.js";
import { handleDecide, checkDecide } from "../lib/features/decide.js";
import { validatePluginSettings } from "../lib/features/validateSettings.js";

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
        "isAmplenoteNoteUrl",
        "isReportNote",
        "isValidMonthYear",
        "isValidNotesCount",
        "limitNotes",
        "normalizeTagName",
        "parseAllowedReportTags",
        "parseTagList",
        "selectNotes",
        "shuffleArray",
        "sortByUntaggedFirst",
        "tagMatches",
        "toArray",
        "toScalar",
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
    expect(utilsBarrel.toScalar).toBe(promptResult.toScalar);
    expect(utilsBarrel.toArray).toBe(promptResult.toArray);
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
        "getJotOptionsSetting",
        "insertContentIntoNote",
        "notifyUser",
        "parseBooleanSetting",
        "parseJotOptionsSetting",
        "promptUser",
        "replaceSelection",
        "setDecideReportTagsSetting",
      ].sort(),
    );
  });

  test("re-exported functions are the direct module functions", () => {
    expect(apiBarrel.alertError).toBe(dialogService.alertError);
    expect(apiBarrel.notifyUser).toBe(dialogService.notifyUser);
    expect(apiBarrel.fetchReviewableNotes).toBe(
      noteService.fetchReviewableNotes,
    );
    expect(apiBarrel.applyDecideTags).toBe(tagService.applyDecideTags);
  });
});

describe("features barrel", () => {
  test("re-exports all handlers, the Decide check and validateSettings", () => {
    expect(Object.keys(featuresBarrel).sort()).toEqual(
      [
        "checkDecide",
        "handleAnalyze",
        "handleDailyJotReport",
        "handleDecide",
        "handleInsertReport",
        "handleSetDecideReportTag",
        "validatePluginSettings",
      ].sort(),
    );
    expect(featuresBarrel.handleAnalyze).toBe(handleAnalyze);
    expect(featuresBarrel.handleDecide).toBe(handleDecide);
    expect(featuresBarrel.checkDecide).toBe(checkDecide);
    expect(featuresBarrel.validatePluginSettings).toBe(validatePluginSettings);
  });
});
