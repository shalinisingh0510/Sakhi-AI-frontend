import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import messages from "@/messages/hi.json";
import LearnPage from "@/app/[locale]/(dashboard)/learn/page";
import { learningApi } from "@/lib/api";
import { ApiError } from "@/lib/api-config";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/hi/learn",
}));

vi.mock("@/components/learning/Practice", () => ({
  Practice: () => null,
}));
vi.mock("@/components/learning/sidebar/LearnSidebar", () => ({
  LearnSidebar: () => <div data-testid="learn-sidebar" />,
}));
vi.mock("@/components/learning/sidebar/LearnMobileDrawer", () => ({
  LearnMobileDrawer: () => null,
}));
vi.mock("@/components/learning/LearnHeader", () => ({
  LearnHeader: () => <div data-testid="learn-header" />,
}));
vi.mock("@/components/learning/sections/ContinueJourneySection", () => ({
  ContinueJourneySection: () => null,
}));
vi.mock("@/components/learning/sections/LearningPaths", () => ({
  LearningPaths: () => null,
}));
vi.mock("@/components/monetization/AdSlot", () => ({
  AdSlot: () => null,
}));

afterEach(() => {
  vi.restoreAllMocks();
});

describe("LearnPage server error handling", () => {
  it("shows a retryable alert without triggering console.error when the API is unreachable", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const feedSpy = vi
      .spyOn(learningApi, "getFeed")
      .mockRejectedValueOnce(new ApiError("Unable to reach the server. Check your connection."))
      .mockResolvedValueOnce({
        items: [],
        total: 0,
        page: 1,
        page_size: 24,
      });

    render(
      <NextIntlClientProvider locale="hi" messages={messages}>
        <LearnPage />
      </NextIntlClientProvider>
    );

    const alert = await screen.findByRole("alert");
    expect(feedSpy).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ language: "hi" }));
    expect(alert).toHaveTextContent("शिक्षण सामग्री लोड नहीं हो सकी");
    expect(screen.queryByText("No learning content found for this selection.")).not.toBeInTheDocument();
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "पुनः प्रयास करें" }));
    await waitFor(() => expect(feedSpy).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });
});
