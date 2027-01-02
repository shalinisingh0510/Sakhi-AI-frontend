import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";
import OnboardingPage from "@/app/[locale]/(auth)/onboarding/page";
import { HealthOnboarding } from "@/components/health/onboarding";
import { QuestionScreen } from "@/components/onboarding/QuestionScreen";
import messages from "@/messages/en.json";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

function renderPage(page: React.ReactNode) {
  return render(<NextIntlClientProvider locale="en" messages={messages}>{page}</NextIntlClientProvider>);
}

it("requires a focus and a choice before advancing", async () => {
  window.scrollTo = vi.fn();
  renderPage(<OnboardingPage />);
  const next = await screen.findByRole("button", { name: "Continue" });
  expect(next).toBeDisabled();
  expect(screen.queryByRole("button", { pressed: true })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Weight & nutrition" }));
  fireEvent.click(next);
  fireEvent.change(screen.getByLabelText("Date of birth"), { target: { value: "2000-01-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  const choiceNext = screen.getByRole("button", { name: "Continue" });
  expect(choiceNext).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
  fireEvent.submit(choiceNext.closest("form")!);
  expect(choiceNext).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Log meals" }));
  expect(choiceNext).toBeEnabled();
  fireEvent.click(choiceNext);
  expect(choiceNext).not.toBeInTheDocument();
});

it("blocks empty and stale multi-select answers and allows an explicit None", () => {
  const next = vi.fn();
  const onChange = vi.fn();
  const question = { id: "today", title: "Today", choices: ["Cramps", "None"], multiple: true, exclusive: ["None"] };
  const screenFor = (today: string) => <QuestionScreen track="cycle" question={question} answers={{ today }} onChange={onChange} next={next} />;
  const { rerender } = render(screenFor("stale"));
  const button = screen.getByRole("button", { name: "Continue" });
  expect(button).toBeDisabled();
  rerender(screenFor("Cramps"));
  fireEvent.click(screen.getByRole("button", { name: "Cramps" }));
  expect(onChange).toHaveBeenCalledWith("");
  rerender(screenFor(""));
  expect(button).toBeDisabled();
  rerender(screenFor("None"));
  fireEvent.click(button);
  expect(next).toHaveBeenCalledTimes(1);
});

it("requires explicit activity, diet and condition responses in Health Hub", () => {
  renderPage(<HealthOnboarding token="test" locale="en" />);
  const next = () => screen.getByRole("button", { name: messages.HealthProfile.onboarding.next });
  for (const [id, value] of [["day", "01"], ["month", "01"], ["year", "2000"]]) {
    fireEvent.change(document.getElementById("dob-" + id)!, { target: { value } });
  }
  const activity = screen.getByLabelText(messages.HealthProfile.aboutYou.activityLabel);
  expect(activity).toHaveValue("");
  fireEvent.click(next());
  expect(activity).toBeInTheDocument();
  fireEvent.change(activity, { target: { value: "SEDENTARY" } });
  fireEvent.click(next());
  const diet = screen.getByLabelText(messages.HealthProfile.diet.typeLabel);
  expect(diet).toHaveValue("");
  fireEvent.click(next());
  expect(diet).toBeInTheDocument();
  fireEvent.change(diet, { target: { value: "OTHER" } });
  fireEvent.click(next());
  expect(next()).toBeDisabled();
  fireEvent.click(screen.getByLabelText(messages.HealthProfile.conditions.none));
  expect(next()).toBeEnabled();
  fireEvent.click(screen.getByLabelText(messages.HealthProfile.conditions.none));
  expect(next()).toBeDisabled();
  fireEvent.click(screen.getByLabelText(messages.HealthProfile.conditions.preferNotToSay));
  fireEvent.click(next());
  expect(screen.getByRole("button", { name: messages.HealthProfile.onboarding.complete })).toBeInTheDocument();
});
