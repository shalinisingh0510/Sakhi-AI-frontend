import { shiftDate } from "./pregnancy";
import { ArrowRight, Check } from "lucide-react";
import { localDate } from "@/lib/local-date";
import { tracks, type Answers, type Question, type Track } from "./tracks";

export function QuestionScreen({track, question, answers, onChange, next}: {
  track: Track;
  question: Question;
  answers: Answers;
  onChange: (value: string) => void;
  next: () => void;
}) {
  const {title, id, choices, multiple, exclusive, input, range, hint} = question;
  const value = answers[id] ?? "";
  const selected = value.split(" · ").filter(option => choices?.includes(option));
  const canContinue = choices ? selected.length > 0 : value.trim() !== "";
  const Icon = tracks[track].icon;
  function choose(option: string) {
    if (!multiple) return onChange(option);
    if (selected.includes(option)) return onChange(selected.filter(item => item !== option).join(" · "));
    if (exclusive?.includes(option)) return onChange(option);
    onChange([...selected.filter(item => !exclusive?.includes(item)), option].join(" · "));
  }

  return (
    <form className="track-screen" data-question={id} data-track={track} onSubmit={event => {
      event.preventDefault();
      if (canContinue) next();
    }}>
      <div className="track-art" aria-hidden="true"><Icon size={44} strokeWidth={1.4} /></div>
      <h1>{title}</h1>
      <p>{hint || (multiple ? "Choose all that apply." : choices ? "Choose one option to continue." : "You can skip this question.")}</p>
      {choices && <div role="group" aria-label={title} className={id === "focus" || id === "today" ? "track-tiles" : "track-options"}>
        {choices.map(option => <button type="button" key={option} aria-pressed={selected.includes(option)}
          onClick={() => choose(option)}>
          <span>{option}</span>
          {selected.includes(option) && <Check size={19} aria-hidden="true" />}
        </button>)}
      </div>}
      {input && <input required aria-label={title} type={input} value={value} onChange={event => onChange(event.target.value)}
        min={id === "due" ? shiftDate(localDate(), -14) : track === "pregnancy" && id === "start" ? shiftDate(localDate(), -294) : range?.[0]} max={input === "date" ? id === "due" ? shiftDate(localDate(), 280) : localDate() : range?.[1]}
        step={id === "height" || id === "weight" ? "0.1" : undefined} />}
      <div className="track-actions">
        {input && <button type="button" onClick={() => {onChange(""); next();}}>Skip</button>}
        <button type="submit" disabled={!canContinue} className="signature-onboarding-next">Continue <ArrowRight size={17} /></button>
      </div>
    </form>
  );
}
