import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import mr from "@/messages/mr.json";
import { request } from "@/lib/api";

afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = "NEXT_LOCALE=; max-age=0; path=/";
});

describe("Marathi translations", () => {
  it("keeps top-level structure and Devanagari text across core sections", () => {
    expect(Object.keys(mr).sort()).toEqual(Object.keys(en).sort());
    const coreSections = [
      "SiteNav",
      "Navigation",
      "Accessibility",
      "Dashboard",
      "Progress",
      "Settings",
      "Profile",
      "Health",
      "CycleTracker",
      "Learn",
      "LearnDetail",
      "Notifications",
    ] as const;

    for (const section of coreSections) {
      expect(JSON.stringify(mr[section])).toMatch(/[\u0900-\u097F]/);
    }
    expect(mr.Learn.progressSummary).toContain("{completed}");
    expect(mr.Learn.progressSummary).toContain("{total}");
    expect(mr.LearnDetail.lessonsCompleted).toContain("{completed}");
    expect(mr.LearnDetail.lessonsCompleted).toContain("{total}");
    expect(mr.Dashboard.hiName).toContain("{name}");
  });

  it("returns the network error message in Marathi when NEXT_LOCALE=mr", async () => {
    document.cookie = "NEXT_LOCALE=mr; path=/";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(request("/learning")).rejects.toThrow("सर्व्हरशी संपर्क साधता आला नाही.");
  });
});
