"use client";
import { localDate } from "@/lib/local-date";

import React, { useEffect, useRef, useState, Suspense } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  Shield,
  AlertCircle,
  Check,
} from "lucide-react";
import { useAuthStore, type SupportedLanguage, type AgeGroup } from "@/lib/auth-store";
import { useAnonymousModalStore } from "@/lib/anonymous-modal-store";
import {
  authApi,
  request,
} from "@/lib/api";
import { ageOn } from "@/lib/local-date";
import { normalizeUser, safeRedirect } from "@/lib/api-config";
import { QuestionScreen } from "@/components/onboarding/QuestionScreen";
import { tracks, trackKeys, questionsFor, type Track, type Answers } from "@/components/onboarding/tracks";
import { timelineDate, shiftDate } from "@/components/onboarding/pregnancy";
import { evaluateAnswers } from "@/components/onboarding/evaluate";

// Preset Language List
const LANGUAGES: { value: SupportedLanguage; label: string; native: string }[] = [
  { value: "en", label: "English", native: "English" },
  { value: "hi", label: "Hindi", native: "हिंदी" },
  { value: "bn", label: "Bengali", native: "বাংলা" },
  { value: "mr", label: "Marathi", native: "मराठी" },
  { value: "ta", label: "Tamil", native: "தமிழ்" },
  { value: "te", label: "Telugu", native: "తెలుగు" },
  { value: "kn", label: "Kannada", native: "ಕನ್ನಡ" },
  { value: "gu", label: "Gujarati", native: "ગુજરાતી" },
  { value: "pa", label: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { value: "or", label: "Odia", native: "ଓଡ଼ିଆ" },
];

function OnboardingContent() {
  const router = useRouter();
  const locale = useLocale();
  const prefix = locale === "en" ? "" : `/${locale}`;
  const searchParams = useSearchParams();
  const redirectTarget = safeRedirect(searchParams?.get("redirect"));

  const { user, token, login, completeOnboarding, isAuthenticated } = useAuthStore();
  const openAnonymousModal = useAnonymousModalStore((s) => s.openModal);

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [goal, setGoal] = useState<Track | null>(null);
  const [referral, setReferral] = useState("");
  const [drafts, setDrafts] = useState<Partial<Record<Track, Answers>>>({});
  const [report, setReport] = useState("");
  const [analyze, setAnalyze] = useState(false);
  const [consent, setConsent] = useState(false);
  const [birthDate, setBirthDate] = useState("");
  const answers = goal ? drafts[goal] ?? {} : {};
  const questions = goal ? questionsFor(goal, answers, (ageOn(birthDate) ?? 0) >= 18) : [];
  const flow = [1, 2, ...questions.map((_, index) => index + 20), 11];
  const activeIndex = flow.indexOf(step);
  const question = questions[step - 20];
  const plan = goal ? tracks[goal] : null;
  const planHref = prefix + (plan?.destination ?? "/dashboard");
  const selectedAnswers: Answers = Object.fromEntries(questions.map(q => {
    const value = answers[q.id];
    return [q.id, q.choices && value ? value.split(" · ").filter(item => q.choices?.includes(item)).join(" · ") : value];
  }).filter(([, value]) => value));
  const estimatedDue = goal === "pregnancy" ? timelineDate(selectedAnswers) : "";
  const reportFields = ["regularity", "symptoms", "today", "sleepGoals", "sleepHours", "activity", "duration", "length", "flow", "dietType", "pregnancyTopics", "pregnancyToday"];
  const reportAnswers = Object.fromEntries(Object.entries(selectedAnswers).filter(([key]) => reportFields.includes(key)));
  const startingAssessment = goal ? evaluateAnswers(goal, { ...selectedAnswers, due: estimatedDue }, Object.keys(selectedAnswers).length) : null;
  function changeAnswer(value: string) {
    if (!goal || !question) return;
    setAnalyze(false);
    setDrafts(current => {
      const next = { ...current[goal], [question.id]: value };
      const visible = questionsFor(goal, next, (ageOn(birthDate) ?? 0) >= 18);
      return { ...current, [goal]: Object.fromEntries(visible.map(q => [q.id, next[q.id]])) };
    });
  }
  const questionnaire = useRef<HTMLDivElement>(null);
  const previousStep = useRef(step);

  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    questionnaire.current?.focus();
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [step]);

  // Step 11: Account Credentials
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [language, setLanguage] = useState<SupportedLanguage>(user?.language ?? (locale as SupportedLanguage));

  // Age calculations
  const calculatedAge = ageOn(birthDate);
  const eligible = calculatedAge !== null && calculatedAge >= 14 && calculatedAge <= 120;
  const computedAgeGroup: AgeGroup = calculatedAge !== null && calculatedAge < 18 ? "14-18" : "18+";

  async function save(anonymous: boolean) {
    if (loading || !eligible || !plan || questions.some(q => q.choices && !selectedAnswers[q.id])) return;
    if (!consent) {
      setErrorMsg("Please confirm that you want to save your setup.");
      return;
    }
    const includePeriod = goal !== "pregnancy" && selectedAnswers.start && selectedAnswers.start <= localDate();
    if (estimatedDue && (estimatedDue < shiftDate(localDate(), -14) || estimatedDue > shiftDate(localDate(), 280))) {
      setErrorMsg("Check your pregnancy dates or skip the date question.");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      let activeToken = token;
      if (!activeToken) {
        const session = anonymous
          ? await authApi.createAnonymous(language)
          : await authApi.register(name.trim(), email.trim(), password, language);
        activeToken = session.access_token;
        login({ ...normalizeUser(session.user), onboardingComplete: false }, activeToken, session.refresh_token);
        setPassword("");
      } else if (!anonymous) {
        await authApi.updateProfile(activeToken, { name: name.trim(), preferred_language: language });
      }
      const conditions = [
        { condition_code: "PCOS_PCOD", display_name: "PCOS" },
        { condition_code: "ENDOMETRIOSIS", display_name: "Endometriosis" },
        { condition_code: "OTHER", display_name: "Fibroids" },
      ].filter(c => selectedAnswers.conditions?.split(" · ").includes(c.display_name));
      const activity = ["Mostly sitting", "Light movement", "Moderately active", "Active", "Very active"];
      const diet = ["Vegetarian", "Non-vegetarian", "Vegan", "Vegetarian with eggs", "Other"];
      await request("/health-profile/onboarding", {
        method: "POST", token: useAuthStore.getState().token ?? activeToken,
        body: {
          profile: {
            date_of_birth: birthDate,
            biological_sex: "FEMALE",
            activity_level: ["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE"][activity.indexOf(selectedAnswers.activity)] ?? "MODERATE",
            diet_type: ["VEGETARIAN", "NON_VEGETARIAN", "VEGAN", "EGGETARIAN", "OTHER"][diet.indexOf(selectedAnswers.dietType)] ?? "OTHER",
            height_cm: selectedAnswers.height ? Number(selectedAnswers.height) : null,
            weight_kg: selectedAnswers.weight ? Number(selectedAnswers.weight) : null,
          },
          setup: {
            goal: plan.title,
            due: estimatedDue || null,
            answers: { ...selectedAnswers, ...(referral ? { Discovery: referral } : {}) },
          },
          ...(includePeriod ? { period: {
            start_date: selectedAnswers.start,
            time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            flow: selectedAnswers.flow?.toUpperCase() || "UNKNOWN",
          } } : {}),
          conditions,
        },
      });
      completeOnboarding(computedAgeGroup, language, anonymous ? "Anonymous Friend" : name.trim());
      if (anonymous) openAnonymousModal("shield");
      if (analyze && Object.keys(reportAnswers).length) {
        try {
          const result = await request<{report: string}>("/journal/setup-report", {
            body: { consent: true, answers: reportAnswers, language },
            method: "POST", token: useAuthStore.getState().token ?? activeToken,
          });
          setReport(result.report);
        } catch {
          setReport("AI report unavailable. Your answers are saved in your journal.");
        }
        setStep(99);
      } else {
        router.push(redirectTarget || planHref);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Setup failed. Please retry.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void save(!!user?.isAnonymous);
  }

  return (
    <div className="signature-setup track-setup min-h-screen bg-[#FFFDFB] flex flex-col justify-between py-6 px-4 sm:px-6 lg:px-8">
      {/* Background ambient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-blush/60 blur-3xl" />
        <div className="absolute top-1/3 -right-24 h-80 w-80 rounded-full bg-lavender/50 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 h-72 w-72 rounded-full bg-peach/40 blur-3xl" />
      </div>

      {/* Header with Step Counter & Progress Bar */}
      <header className="mx-auto w-full max-w-xl space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {step > 1 && step !== 99 && !loading && (
              <button
                type="button"
                onClick={() => setStep(flow[activeIndex - 1])}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-peach/70 bg-white/80 text-ink/70 hover:bg-white hover:text-ink transition-all shadow-2xs"
                aria-label="Previous question"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <span className="text-xs font-bold uppercase tracking-wider text-berry">
              {step === 99 ? "Your report" : `Step ${activeIndex + 1} of ${flow.length}`}
            </span>
          </div>

          <Link
            href={`${prefix}/login?redirect=${encodeURIComponent(redirectTarget || planHref)}`}
            className="text-xs font-semibold text-ink/65 hover:text-berry underline underline-offset-2 transition-colors"
          >
            Already have an account? Log In
          </Link>
        </div>

        {/* Multi-segment progress bar */}
        <div className="flex gap-1 h-1.5 w-full overflow-hidden rounded-full bg-peach/30" aria-hidden="true">
          {Array.from({ length: flow.length }).map((_, i) => (
            <div
              key={i}
              className={`flex-1 transition-all duration-300 rounded-full ${
                step === 99 || i <= activeIndex ? "bg-berry shadow-2xs" : "bg-transparent"
              }`}
            />
          ))}
        </div>
      </header>

      {/* Main Questionnaire Card Container */}
      <div className="mx-auto my-auto w-full max-w-xl py-6">
        <div ref={questionnaire} tabIndex={-1} className="signature-questionnaire">
          {/* STEP 1: Primary Goal */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="signature-onboarding-cover">
                <h1>What would you like to focus on?</h1>
                <p>Choose where to start. You can explore other tools any time.</p>
              </div>
              <div className="signature-goal-grid" role="group" aria-label="Health focus">
                {trackKeys.map((key) => {
                  const { icon: Icon, title } = tracks[key];
                  return (
                    <button key={key} type="button" className="signature-goal-option"
                      aria-pressed={goal === key} onClick={() => { setGoal(key); setAnalyze(false); }}>
                      <span className="signature-goal-icon"><Icon size={22} aria-hidden="true" /></span>
                      <span className="signature-goal-copy"><strong>{title}</strong></span>
                      {goal === key && <Check className="shrink-0" size={17} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>

              <label className="signature-conception-field">
                How did you hear about Sakhi? (optional)
                <select value={referral} onChange={e => setReferral(e.target.value)}>
                  <option value="">Skip</option>
                  {["Search", "Friends or family", "Instagram or Facebook", "TikTok", "YouTube", "Podcast or music app", "TV or streaming", "Creator", "Healthcare professional", "Other"].map(option => <option key={option}>{option}</option>)}
                </select>
              </label>
              <button
                type="button"
                disabled={!goal}
                onClick={() => { if (goal) setStep(2); }}
                className="w-full rounded-2xl bg-berry py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-berry/90 transition-all flex items-center justify-center gap-2"
              >
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* STEP 2: Year of Birth & Age Calibration */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="space-y-2 text-center">
                <span className="inline-block rounded-full bg-peach/40 px-3 py-1 text-xs font-bold text-berry">
                  Clinical Calibration
                </span>
                <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
                  When were you born?
                </h1>
                <p className="text-xs sm:text-sm text-ink/70 max-w-md mx-auto">
                  Reproductive hormones, cycle length, and follicular phase durations shift across biological ages.
                </p>
              </div>

              <div className="space-y-4">
                <label className="block text-sm font-semibold">Date of birth
                  <input type="date" value={birthDate} max={localDate()}
                    onChange={event => setBirthDate(event.target.value)}
                    className="mt-2 block w-full rounded-xl border border-peach p-3" />
                </label>
                {birthDate && <p role="status">{eligible ? "Age " + calculatedAge : "Health tracking requires age 14 or older. Please check your date of birth."}</p>}
              </div>
              <button
                type="button"
                disabled={!eligible} onClick={() => setStep(20)}
                className="w-full rounded-2xl bg-berry py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-berry/90 transition-all flex items-center justify-center gap-2"
              >
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {goal && question && (
            <QuestionScreen key={question.id} track={goal} question={question} answers={answers}
              onChange={changeAnswer} next={() => setStep(flow[activeIndex + 1])} />
          )}

          {step === 99 && plan && (
            <section className="space-y-5">
              <h1>Your onboarding report</h1>
              <p className="whitespace-pre-line leading-relaxed">{report}</p>
              <Link className="signature-onboarding-next" href={redirectTarget || planHref}>Continue to {redirectTarget ? "your next page" : plan.title}</Link>
              <Link className="block text-center text-berry" href={prefix + "/health/journal"}>Open health journal</Link>
            </section>
          )}
          {step === 11 && plan && startingAssessment && (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2 text-center">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Review your answers</span>
                </div>
                <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
                  Your Sakhi plan
                </h1>
                <p className="text-xs sm:text-sm text-ink/70 max-w-md mx-auto">
                  Save your setup to get started.
                </p>
              </div>

              <section className="signature-goal-question" aria-label="Your starting tool">
                <h2 className="font-display text-2xl">{plan.title}</h2>
                <p>{Object.keys(selectedAnswers).length} of {questions.length} questions answered</p>
                <details>
                  <summary className="cursor-pointer text-berry">Review your answers</summary>
                  {questions.filter(q => selectedAnswers[q.id]).map(q => (
                    <p key={q.id} className="my-3 text-sm"><strong>{q.title}</strong><br />{selectedAnswers[q.id]}</p>
                  ))}
                </details>
              </section>

              <section className="signature-assessment" aria-labelledby="assessment-title">
                <div className="signature-assessment-topline">
                  <span className="signature-assessment-mark"><Sparkles size={17} aria-hidden="true" /></span>
                  <div>
                    <p className="signature-assessment-kicker">A personal starting point</p>
                    <h2 id="assessment-title">{startingAssessment.heading}</h2>
                  </div>
                </div>
                <p className="signature-assessment-summary">{startingAssessment.summary}</p>
                <div className="signature-assessment-grid">
                  <article>
                    <span>What you told us</span>
                    <p>{startingAssessment.signal}</p>
                    {startingAssessment.focus.length > 0 && <div className="signature-assessment-chips">
                      {startingAssessment.focus.slice(0, 3).map(item => <span key={item}>{item}</span>)}
                    </div>}
                  </article>
                  <article>
                    <span>Your next useful step</span>
                    <p>{startingAssessment.nextStep}</p>
                  </article>
                </div>
                <p className="signature-assessment-footnote">Sakhi will show personal patterns only after you have enough dated logs. These answers do not diagnose a condition.</p>
              </section>

              {errorMsg && (
                <div className="rounded-2xl bg-rose-50 p-3.5 border border-rose-200 flex items-center gap-2.5 text-xs text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <p className="text-sm text-ink/70">Your selected track and answers will shape the Health Hub and can be reviewed or cleared from your tracker setup.</p>
              {/* Account Credentials */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/75 mb-1">
                    Your Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3.5 h-4 w-4 text-ink/40" />
                    <input
                      type="text"
                      placeholder="e.g. Priya Sharma"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-2xl border border-peach bg-cream/30 pl-10 pr-4 py-2.5 text-sm text-ink font-medium focus:border-berry focus:bg-white focus:outline-none shadow-2xs"
                      required={!user?.isAnonymous}
                    />
                  </div>
                </div>

                {!isAuthenticated && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-ink/75 mb-1">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-ink/40" />
                        <input
                          type="email"
                          placeholder="name@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full rounded-2xl border border-peach bg-cream/30 pl-10 pr-4 py-2.5 text-sm text-ink font-medium focus:border-berry focus:bg-white focus:outline-none shadow-2xs"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-ink/75 mb-1">
                        Create Password (min. 8 characters)
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-ink/40" />
                        <input
                          type={showPassword ? "text" : "password"}
                          placeholder="Minimum 8 characters"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full rounded-2xl border border-peach bg-cream/30 pl-10 pr-10 py-2.5 text-sm text-ink font-medium focus:border-berry focus:bg-white focus:outline-none shadow-2xs"
                          required
                          minLength={8}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3.5 top-3 text-ink/40 hover:text-ink"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/75 mb-1">
                    Preferred Language
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                    className="w-full rounded-2xl border border-peach bg-cream/30 px-3.5 py-2.5 text-sm font-semibold text-ink focus:border-berry focus:bg-white focus:outline-none shadow-2xs"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label} ({l.native})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="signature-answer text-sm">
                <input type="checkbox" required checked={consent} onChange={e => setConsent(e.target.checked)} />
                Save my health profile and setup answers in my private journal. I can clear the answers later.
              </label>
              {Object.keys(reportAnswers).length > 0 && <section className="space-y-2 text-sm">
                <p>Optional AI report · Only these answers and your language preference will go to the AI provider.</p>
                {questions.filter(q => reportAnswers[q.id]).map(q => <p key={q.id}><strong>{q.title}</strong> {reportAnswers[q.id]}</p>)}
                <label className="signature-answer">
                  <input type="checkbox" disabled={loading} checked={analyze} onChange={e => setAnalyze(e.target.checked)} />
                  Share the answers shown above for this one report.
                </label>
              </section>}
              {/* Sakhi Trust & Security Badge */}
              <div className="rounded-2xl bg-cream/60 p-3.5 border border-peach/50 flex items-center gap-3 text-xs text-ink/70">
                <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
                <span>
                  Partner access is optional. Only your pregnancy week can be shared.
                </span>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setStep(flow[activeIndex - 1])}
                  className="rounded-2xl border border-peach bg-white px-5 py-3 text-sm font-semibold text-ink hover:bg-cream transition-all flex items-center gap-1.5"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 rounded-2xl bg-berry py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-berry/90 transition-all flex items-center justify-center gap-2"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {loading ? "Saving your setup…" : "Complete setup"}
                  </span>
                </button>
              </div>

              {!isAuthenticated && (
                <div className="space-y-3 pt-3 border-t border-peach/50">
                  <div className="flex items-center gap-2 text-xs text-ink/50 justify-center">
                    <span className="h-px w-10 bg-peach/60" />
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-ink/40">Or Private Mode</span>
                    <span className="h-px w-10 bg-peach/60" />
                  </div>

                  <button
                    type="button"
                    onClick={() => void save(true)}
                    disabled={loading}
                    className="w-full rounded-2xl border-2 border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 text-emerald-800 p-3.5 transition-all text-left flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-emerald-500/20 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Shield className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                          Save & Track in Sakhi AI Anonymous Mode 🛡️
                        </p>
                        <p className="text-[11px] text-emerald-800/80 mt-0.5">
                          Zero personal identity stored. You get a private 16-character recovery key.
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-emerald-700 shrink-0 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              )}

              {/* Already have an account */}
              <div className="text-center pt-2">
                <Link
                  href={`${prefix}/login?redirect=${encodeURIComponent(redirectTarget || planHref)}`}
                  className="text-xs text-ink/60 hover:text-berry underline underline-offset-2"
                >
                  Already have an account? Log in directly
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Footer Disclaimer */}
      <footer className="mx-auto w-full max-w-xl text-center pt-4 text-[11px] text-ink/45">
        Your answers help you choose what to track. They cannot establish a diagnosis.
      </footer>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FFFDFB]">
          <div className="flex flex-col items-center gap-3 text-ink/50">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-berry/30 border-t-berry" />
            <span className="text-xs">Loading Sakhi AI Onboarding...</span>
          </div>
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
