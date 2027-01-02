import { act, fireEvent, render, screen } from "@testing-library/react";
import { useCallback, useState } from "react";
import { expect, it, vi } from "vitest";
import { useCalculation } from "@/components/calculators/useCalculation";
import { calculatorsApi } from "@/lib/calculators-api";

it("ignores stale results and clears the output when a date is removed", async () => {
  let resolveFirst!: (value: string) => void;
  const first = new Promise<string>(resolve => { resolveFirst = resolve; });
  const calculate = vi.fn((date: string) => date === "2026-03-01" ? first : Promise.resolve(date));

  function Calculator() {
    const [date, setDate] = useState("2026-03-01");
    const { formRef, result } = useCalculation(useCallback(() => calculate(date), [date]));
    return (
      <form ref={formRef}>
        <input aria-label="Date" type="date" required value={date} onChange={e => setDate(e.target.value)} />
        <output>{result}</output>
      </form>
    );
  }

  render(<Calculator />);
  const input = screen.getByLabelText("Date");
  fireEvent.change(input, { target: { value: "2026-03-02" } });
  await screen.findByText("2026-03-02");
  await act(async () => resolveFirst("stale"));
  expect(screen.getByRole("status").textContent).toBe("2026-03-02");
  fireEvent.change(input, { target: { value: "" } });
  expect(screen.getByRole("status").textContent).toBe("");
  expect(calculate).toHaveBeenCalledTimes(2);
});

it("keeps the forecast on calendar dates when offline", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 2, 1, 15));
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  try {
    const result = await calculatorsApi.calculatePeriod("2026-03-01");
    expect(result.days_until_next_period).toBe(28);
    expect(result.predicted_cycles[0].period_start).toBe("2026-03-29");
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
