"use client";

import { useLocale } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { HeartPulse, LockKeyhole, Send, Sparkles, X } from "lucide-react";
import { request, healthApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { ChatLearningLinks } from "@/components/chat/ChatLearningLinks";
import { HealthInsights } from "./HealthInsights";

const topics = {
  cycle: ["Periods", "पीरियड्स"],
  symptoms: ["Symptoms", "लक्षण"],
  mood: ["Mood", "मूड"],
  energy: ["Energy", "ऊर्जा"],
  nutrition: ["Nutrition", "पोषण"],
  activity: ["Activity", "गतिविधि"],
} as const;

type Topic = keyof typeof topics;
type Answer = { answer: string; start: string; end: string; records_used: number; truncated: boolean };
type Turn = { question: string; result: Answer };

export function HealthHistoryAssistant({ initialConsent }: { initialConsent: boolean }) {
  const locale = useLocale();
  const language = useAuthStore(state => state.user?.language) || locale;
  const hi = language === "hi";
  const [consent, setConsent] = useState(initialConsent);
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState<Topic>("cycle");
  const [days, setDays] = useState(30);
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const thread = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [open, turns, busy]);

  async function run(action: (token: string, stillSignedIn: () => boolean) => Promise<void>) {
    const { token, user } = useAuthStore.getState();
    if (pending.current || !token || !user) return;
    const stillSignedIn = () => useAuthStore.getState().user?.id === user.id;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await action(token, stillSignedIn);
    } catch (err) {
      if (stillSignedIn()) {
        setError(err instanceof Error ? err.message : (hi ? "फिर से कोशिश करें।" : "Please try again."));
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function ask(event: FormEvent) {
    event.preventDefault();
    const message = question.trim();
    if (!consent || !message) return;
    void run(async (token, stillSignedIn) => {
      const history = turns.slice(-3).flatMap(turn => [
        { role: "user", content: turn.question },
        { role: "assistant", content: turn.result.answer.slice(0, 2000) },
      ]);
      const result = await request<Answer>("/health-history/question", {
        method: "POST", token, body: { message, days, topic, history },
      });
      if (stillSignedIn()) {
        setTurns(current => [...current, { question: message, result }]);
        setQuestion("");
      }
    });
  }

  function changeConsent(enabled: boolean) {
    void run(async (token, stillSignedIn) => {
      await healthApi.updatePermissions({ ai_health_personalization_enabled: enabled }, token);
      if (!stillSignedIn()) return;
      setConsent(enabled);
      if (!enabled) reset();
    });
  }

  function reset() {
    setTurns([]);
    setQuestion("");
    setError("");
  }

  return (
    <>
      <button ref={launcher} type="button" aria-haspopup="dialog"
        onClick={() => { dialog.current?.showModal(); setOpen(true); }}
        className="fixed bottom-24 right-4 z-30 inline-flex items-center gap-2.5 rounded-full bg-[#48253c] px-4 py-3.5 text-sm font-semibold text-white shadow-xl ring-1 ring-white/70 transition hover:bg-[#67334e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-berry lg:bottom-7 lg:right-7">
        <Sparkles size={19} aria-hidden="true" />
        {hi ? "सखी हेल्थ चैट" : "Ask Sakhi Health"}
      </button>
      <dialog ref={dialog} aria-labelledby="health-assistant-title"
        onClose={() => { setOpen(false); launcher.current?.focus(); }}
        className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[94dvh] w-full max-w-none overflow-hidden rounded-t-[1.75rem] bg-[#fcfaf7] p-0 text-ink shadow-2xl backdrop:bg-[#241421]/45 backdrop:backdrop-blur-sm sm:bottom-6 sm:left-auto sm:right-6 sm:mx-0 sm:w-[30rem] sm:rounded-[1.75rem]">
        <div className="flex h-[min(46rem,92dvh)] flex-col">
          <header className="flex shrink-0 items-center gap-3 bg-gradient-to-br from-[#42233c] to-[#733d58] px-5 py-4 text-white">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/15"><HeartPulse size={21} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <h2 id="health-assistant-title" className="font-display text-lg font-semibold">{hi ? "सखी · स्वास्थ्य चैट" : "Sakhi · Health History"}</h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/85"><LockKeyhole size={12} aria-hidden="true" />{hi ? "आपके चुने हुए स्वास्थ्य रिकॉर्ड" : "Your selected health records"}</p>
            </div>
            <button type="button" aria-label={hi ? "चैट बंद करें" : "Close chat"} onClick={() => dialog.current?.close()}
              className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/15 focus-visible:outline focus-visible:outline-2">
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          {consent && (
            <div className="flex shrink-0 flex-wrap items-end gap-2 border-b border-peach px-4 py-2.5 text-xs">
              <label className="flex flex-1 flex-col gap-1">
                {hi ? "रिकॉर्ड" : "Records"}
                <select className="rounded-lg border border-peach bg-white px-2 py-2" value={topic} disabled={busy}
                  onChange={event => { setTopic(event.target.value as Topic); reset(); }}>
                  {Object.entries(topics).map(([key, labels]) => <option key={key} value={key}>{labels[hi ? 1 : 0]}</option>)}
                </select>
              </label>
              <label className="flex flex-1 flex-col gap-1">
                {hi ? "समय" : "Time range"}
                <select className="rounded-lg border border-peach bg-white px-2 py-2" value={days} disabled={busy}
                  onChange={event => { setDays(Number(event.target.value)); reset(); }}>
                  {[7, 30, 90].map(value => <option key={value} value={value}>{hi ? `पिछले ${value} दिन` : `Last ${value} days`}</option>)}
                </select>
              </label>
              {turns.length > 0 && <button type="button" disabled={busy} onClick={reset} className="rounded-lg px-2 py-2 font-semibold text-berry underline">{hi ? "नई चैट" : "New chat"}</button>}
            </div>
          )}
          <div ref={thread} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
            {!consent ? (
              <div className="space-y-4 rounded-2xl border border-peach bg-white p-4 text-sm">
                <p>{hi ? "सुझाव पाने के लिए, सखी आपके सवाल के साथ संबंधित रिकॉर्ड अपनी AI सेवा से साझा करती है। रिपोर्ट के लिए चुने हुए आँकड़े साझा होते हैं।" : "To answer your questions, Sakhi shares relevant records with its AI provider. If you request a report, it shares selected statistics."}</p>
                <button type="button" disabled={busy} onClick={() => changeConsent(true)} className="rounded-xl bg-berry px-4 py-2.5 font-semibold text-white disabled:opacity-50">
                  {hi ? "AI सुझाव चालू करें" : "Enable AI personalization"}
                </button>
              </div>
            ) : (
              <>
                {turns.length === 0 && (
                  <>
                    <p className="rounded-2xl rounded-tl-sm border border-peach bg-white p-4 text-sm">
                      {hi ? "कोई रिकॉर्ड और समय चुनें। मुझसे पैटर्न या अगले कदम के बारे में पूछें।" : "Choose a record type and time range. Ask about patterns in your logs or what you could track next."}
                    </p>
                    <button type="button" disabled={busy}
                      onClick={() => setQuestion(hi ? "मेरे रिकॉर्ड में क्या पैटर्न दिखते हैं?" : "What patterns do you see in these records?")}
                      className="rounded-full border border-peach bg-white px-3 py-2 text-xs font-semibold text-berry hover:bg-blush">
                      {hi ? "मेरे रिकॉर्ड में पैटर्न" : "Find patterns in my logs"}
                    </button>
                  </>
                )}
                <div role="log" aria-live="polite" className="space-y-4">
                  {turns.map(({ question: asked, result }, index) => (
                    <div key={index} className="space-y-2">
                      <p className="ml-auto w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-[#53283f] px-4 py-3 text-sm text-white">{asked}</p>
                      <div className="mr-3 rounded-2xl rounded-tl-sm border border-peach bg-white p-4">
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{result.answer}</p>
                        <p className="mt-2 text-xs text-ink/65">
                          {result.records_used} {hi ? "रिकॉर्ड" : "records"} · {result.start} – {result.end}
                          {result.truncated && (hi ? " · नवीनतम 200 रिकॉर्ड" : " · Latest 200 records")}
                        </p>
                      </div>
                      {index === turns.length - 1 && <ChatLearningLinks question={asked} answer={result.answer} />}
                    </div>
                  ))}
                </div>
                {busy && <p role="status" className="text-sm text-berry">{hi ? "रिकॉर्ड देख रही हूँ…" : "Checking your logs…"}</p>}
              </>
            )}
            {error && <p role="alert" className="rounded-xl bg-blush p-3 text-sm text-berry">{error}</p>}
          </div>
          {consent && (
            <footer className="shrink-0 border-t border-peach bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <form onSubmit={ask} className="flex items-end gap-2">
                <textarea aria-label={hi ? "अपना सवाल लिखें" : "Your health question"} value={question} maxLength={2000} rows={2}
                  onChange={event => setQuestion(event.target.value)} disabled={busy}
                  placeholder={hi ? "अपने रिकॉर्ड पर सवाल पूछें…" : "Ask about your records…"}
                  className="min-w-0 flex-1 resize-none rounded-xl border border-peach bg-[#fcfaf7] px-3 py-2 text-sm focus-visible:outline-berry" />
                <button type="submit" aria-label={hi ? "सवाल भेजें" : "Send question"} disabled={busy || !question.trim()}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-berry text-white disabled:opacity-45"><Send size={18} aria-hidden="true" /></button>
              </form>
              <button type="button" disabled={busy} onClick={() => changeConsent(false)} className="mt-2 text-xs text-berry underline">{hi ? "AI सुझाव बंद करें" : "Disable AI personalization"}</button>
            </footer>
          )}
        </div>
      </dialog>
      {consent && <HealthInsights />}
    </>
  );
}
