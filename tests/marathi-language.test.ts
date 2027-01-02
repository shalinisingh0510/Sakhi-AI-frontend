import { describe, expect, it } from "vitest";
import { localeUrl } from "../lib/locale-url";
import en from "../messages/en.json";
import mr from "../messages/mr.json";

describe("Marathi language switching", () => {
  it("switches home in both directions without stacking prefixes", () => {
    expect(localeUrl(new URL("https://example.org/"), "mr")).toBe("/mr");
    expect(localeUrl(new URL("https://example.org/mr"), "en")).toBe("/");
    expect(localeUrl(new URL("https://example.org/hi/profile?tab=edit#name"), "mr"))
      .toBe("/mr/profile?tab=edit#name");
  });

  it("preserves the Learn search and filters and resets pagination", () => {
    const page = new URL("https://example.org/learn?type=ARTICLE&page=4&language=en#results");
    const next = new URL(localeUrl(page, "mr", "पाळी"), page);
    expect(next.pathname).toBe("/mr/learn");
    expect(next.hash).toBe("#results");
    expect(Object.fromEntries(next.searchParams)).toEqual({
      type: "ARTICLE", language: "mr", search: "पाळी",
    });
    expect(localeUrl(next, "en", "")).toBe("/learn?type=ARTICLE&language=en#results");
  });

  it("provides Marathi labels for the selectors, home, footer and Learn", () => {
    for (const section of ["LanguageMenu", "HomeUI", "FooterUI", "LearnUI"] as const) {
      expect(Object.keys(mr[section]).sort()).toEqual(Object.keys(en[section]).sort());
    }
    expect(Object.keys(mr.LearnUI.topicNames)).toEqual(Object.keys(en.LearnUI.topicNames));
    expect(mr.Navigation.learn).toBe("शिका");
    expect(mr.HomeUI.startLearning).toBe("शिकायला सुरुवात करा");
    expect(mr.LearnUI.greeting).toContain("{name}");
  });
});
