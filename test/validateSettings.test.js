import { validatePluginSettings } from "../lib/features/validateSettings.js";
import {
  DECIDE_SETTING_REPORT_TAGS,
  JOT_SETTING_GET_LUCKY,
  JOT_SETTING_NUMBER_OF_NOTES,
  JOT_SETTING_OPTIONS,
  JOT_SETTING_SORT_UNTAGGED,
} from "../lib/constants.js";

describe("validatePluginSettings — Happy Path", () => {
  test("undefined/empty settings are valid", () => {
    expect(validatePluginSettings()).toBeUndefined();
    expect(validatePluginSettings({})).toBeUndefined();
    expect(
      validatePluginSettings({
        [JOT_SETTING_OPTIONS]: "",
        [JOT_SETTING_NUMBER_OF_NOTES]: "",
        [JOT_SETTING_GET_LUCKY]: "",
        [DECIDE_SETTING_REPORT_TAGS]: "",
      }),
    ).toBeUndefined();
  });

  test("accepts valid values across all settings", () => {
    expect(
      validatePluginSettings({
        [JOT_SETTING_OPTIONS]: "count=1, random=false, sort=on",
        [DECIDE_SETTING_REPORT_TAGS]: "daily, -0-planner",
      }),
    ).toBeUndefined();
    expect(
      validatePluginSettings({
        [JOT_SETTING_OPTIONS]: "COUNT=25, Random=TRUE, Sort=0",
        [DECIDE_SETTING_REPORT_TAGS]: "daily",
      }),
    ).toBeUndefined();
    // Partial combined entries and legacy per-option keys remain valid
    expect(
      validatePluginSettings({ [JOT_SETTING_OPTIONS]: "random=false" }),
    ).toBeUndefined();
    expect(
      validatePluginSettings({
        [JOT_SETTING_NUMBER_OF_NOTES]: "25",
        [JOT_SETTING_GET_LUCKY]: "TRUE",
        [JOT_SETTING_SORT_UNTAGGED]: "0",
      }),
    ).toBeUndefined();
  });
});

describe("validatePluginSettings — Edge Cases", () => {
  test("rejects out-of-range or non-integer jot counts", () => {
    for (const bad of ["0", "26", "-1", "5.5", "abc"]) {
      const errors = validatePluginSettings({
        [JOT_SETTING_NUMBER_OF_NOTES]: bad,
      });
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain("between 1 and 25");
    }
  });

  test("rejects unrecognized boolean spellings", () => {
    const errors = validatePluginSettings({
      [JOT_SETTING_GET_LUCKY]: "maybe",
      [JOT_SETTING_SORT_UNTAGGED]: "sometimes",
    });
    expect(errors).toHaveLength(2);
    expect(errors[0]).toContain("must be true or false");
    expect(errors[1]).toContain("must be true or false");
  });

  test("rejects invalid entries in the combined jot setting", () => {
    for (const bad of ["count=0", "count=26", "count=5.5", "count=abc"]) {
      const errors = validatePluginSettings({
        [JOT_SETTING_OPTIONS]: bad,
      });
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain("invalid entry");
      expect(errors[0]).toContain(bad);
    }
    const boolErrors = validatePluginSettings({
      [JOT_SETTING_OPTIONS]: "random=maybe, sort=sometimes",
    });
    expect(boolErrors).toHaveLength(2);
    expect(boolErrors[0]).toContain("invalid entry");
    // Unknown keys and entries without "=" are rejected too
    expect(
      validatePluginSettings({ [JOT_SETTING_OPTIONS]: "bogus=1, count" }),
    ).toHaveLength(2);
  });

  test("rejects Decide tags containing spaces or only separators", () => {
    expect(
      validatePluginSettings({ [DECIDE_SETTING_REPORT_TAGS]: "daily jot" }),
    ).toEqual([expect.stringContaining("cannot contain spaces")]);
    expect(
      validatePluginSettings({ [DECIDE_SETTING_REPORT_TAGS]: " , " }),
    ).toEqual([expect.stringContaining("at least one tag")]);
  });

  test("returns every error at once", () => {
    const errors = validatePluginSettings({
      [JOT_SETTING_NUMBER_OF_NOTES]: "99",
      [JOT_SETTING_GET_LUCKY]: "maybe",
      [JOT_SETTING_OPTIONS]: "sort=sometimes",
      [DECIDE_SETTING_REPORT_TAGS]: "bad tag",
    });
    expect(errors).toHaveLength(4);
  });
});
