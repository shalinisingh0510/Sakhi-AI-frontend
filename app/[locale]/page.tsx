"use client";

import { useLocale, useTranslations } from "next-intl";
import { SignatureBrand } from "@/components/layout/SignatureBrand";
import { useState, FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuthModalStore } from "@/lib/auth-modal-store";
import { AuthPromptModal } from "@/components/auth/AuthPromptModal";
import { AppFooter } from "@/components/layout/AppFooter";
import { AnonymousShieldModal } from "@/components/privacy/AnonymousShieldModal";
import { AnonymousPaywallModal } from "@/components/privacy/AnonymousPaywallModal";
import { AnonymousTrialBanner } from "@/components/privacy/AnonymousTrialBanner";
import { PanicBlurCurtain } from "@/components/privacy/PanicBlurCurtain";
import { LanguageSelector } from "@/components/layout/LanguageSelector";
import {
  BookOpen,
  Search,
  Sparkles,
  ShieldCheck,
  Volume2,
  VolumeX,
  Play,
  ArrowRight,
  Share2,
  ThumbsUp,
  CheckCircle2,
  Clock,
  Mic,
  Calendar,
  HeartHandshake,
  Lightbulb,
  Droplet,
  User,
  Users,
  X,
} from "lucide-react";

interface QuestionAnswer {
  id: string;
  question: string;
  paragraphs: string[];
  facts: string[];
  audioText: string;
}

function questions(t: ReturnType<typeof useTranslations<"HomeUI">>): QuestionAnswer[] {
  return [
    {
      id: "q1",
      question: t("periodsQuestion"),
      paragraphs: [
        t("periodsIntro"),
        t("periodsBody"),
      ],
      facts: [
        t("periodsFact"),
        t("periodsNote"),
      ],
      audioText:
        t("periodsAudio"),
    },
    {
      id: "q2",
      question: t("firstPeriodQuestion"),
      paragraphs: [
        t("firstPeriodIntro"),
        t("firstPeriodBody"),
      ],
      facts: [
        t("firstPeriodFact"),
        t("firstPeriodNote"),
      ],
      audioText:
        t("firstPeriodAudio"),
    },
    {
      id: "q3",
      question: t("irregularQuestion"),
      paragraphs: [
        t("irregularIntro"),
        t("irregularBody"),
      ],
      facts: [
        t("irregularFact"),
        t("irregularNote"),
      ],
      audioText:
        t("irregularAudio"),
    },
  ];
}

function coreTopics(t: ReturnType<typeof useTranslations<"HomeUI">>) {
  return [
    {
      title: t("pubertyTopic"),
      description: t("pubertyDescription"),
      duration: t("pubertyDuration"),
      tag: t("pubertyTag"),
      icon: User,
      color: "from-pink-500/20 to-rose-500/10 text-pink-700",
      slug: "puberty-changes",
    },
    {
      title: t("menarcheTopic"),
      description: t("menarcheDescription"),
      duration: t("menarcheDuration"),
      tag: t("menarcheTag"),
      icon: Droplet,
      color: "from-berry/20 to-purple-500/10 text-berry",
      slug: "first-period",
    },
    {
      title: t("cycleTopic"),
      description: t("cycleDescription"),
      duration: t("cycleDuration"),
      tag: t("cycleTag"),
      icon: Calendar,
      color: "from-rose/20 to-orange-500/10 text-rose",
      slug: "cycle-tracking",
    },
    {
      title: t("hygieneTopic"),
      description: t("hygieneDescription"),
      duration: t("hygieneDuration"),
      tag: t("hygieneTag"),
      icon: Sparkles,
      color: "from-emerald-500/20 to-teal-500/10 text-emerald-800",
      slug: "intimate-wellness",
    },
    {
      title: t("mythsTopic"),
      description: t("mythsDescription"),
      duration: t("mythsDuration"),
      tag: t("mythsTag"),
      icon: Lightbulb,
      color: "from-amber-500/20 to-yellow-500/10 text-amber-800",
      slug: "myths-facts",
    },
  ];
}

export default function HomePage() {
  const t = useTranslations("HomeUI");
  const locale = useLocale();
  const router = useRouter();
  const questionsList = questions(t);
  const topics = coreTopics(t);
  const { openAuthModal } = useAuthModalStore();

  const [searchQuery, setSearchQuery] = useState("");

  // Hero Companion Audio state
  const [heroAudioPlaying, setHeroAudioPlaying] = useState(false);

  // Try it out interactive state
  const [activeQuestionId, setActiveQuestionId] = useState("q1");
  const [tryOutAudioPlaying, setTryOutAudioPlaying] = useState(false);
  const [helpfulCount, setHelpfulCount] = useState<Record<string, number>>({ q1: 142, q2: 98, q3: 115 });
  const [hasLiked, setHasLiked] = useState<Record<string, boolean>>({});
  const [copiedShare, setCopiedShare] = useState(false);

  // Video modal preview state
  const [activeVideo, setActiveVideo] = useState<{ title: string; desc: string } | null>(null);

  const activeQuestion = questionsList.find((q) => q.id === activeQuestionId) || questionsList[0];

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/learn?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      router.push("/learn");
    }
  };

  const playSpeech = (text: string, isHindi = true, onFinish?: () => void) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      alert(t("unsupported"));
      if (onFinish) onFinish();
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale === "mr" ? "mr-IN" : isHindi ? "hi-IN" : "en-US";
    utterance.rate = 0.95;
    utterance.pitch = 1.05;

    utterance.onend = () => {
      if (onFinish) onFinish();
    };
    utterance.onerror = () => {
      if (onFinish) onFinish();
    };

    window.speechSynthesis.speak(utterance);
  };

  const handleToggleHeroAudio = () => {
    if (heroAudioPlaying) {
      if (typeof window !== "undefined") window.speechSynthesis.cancel();
      setHeroAudioPlaying(false);
    } else {
      setHeroAudioPlaying(true);
      playSpeech(
        t("heroAudio"),
        true,
        () => setHeroAudioPlaying(false)
      );
    }
  };

  const handleToggleTryOutAudio = () => {
    if (tryOutAudioPlaying) {
      if (typeof window !== "undefined") window.speechSynthesis.cancel();
      setTryOutAudioPlaying(false);
    } else {
      setTryOutAudioPlaying(true);
      playSpeech(activeQuestion.audioText, true, () => setTryOutAudioPlaying(false));
    }
  };

  const handleToggleHelpful = (id: string) => {
    const isLiked = !!hasLiked[id];
    setHasLiked((prev) => ({ ...prev, [id]: !isLiked }));
    setHelpfulCount((prev) => ({
      ...prev,
      [id]: (prev[id] || 0) + (isLiked ? -1 : 1),
    }));
  };

  const handleShareGuide = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2500);
    }
  };

  return (
    <main id="main-content" className="min-h-screen bg-[#FFFDF9] text-ink selection:bg-rose/20 selection:text-berry" tabIndex={-1}>
      <AnonymousTrialBanner />
      {/* 1. TOP NAVBAR (Matches Stitch Screenshot 1) */}
      <header className="sticky top-0 z-40 border-b border-peach/70 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          {/* Logo & Slogan */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <SignatureBrand />
          </Link>

          {/* Navigation Center Links */}
          <nav aria-label={t("nav")} className="hidden lg:flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Link
              href="/"
              className="rounded-full bg-blush/60 px-3.5 py-1.5 text-berry transition-all hover:bg-blush"
            >
              {t("home")}
            </Link>
            <Link
              href="/learn"
              className="rounded-full px-3.5 py-1.5 transition-all hover:bg-peach/40 hover:text-berry"
            >
              {t("learn")}
            </Link>
            <Link
              href="/chat"
              className="rounded-full px-3.5 py-1.5 transition-all hover:bg-peach/40 hover:text-berry"
            >
              {t("assistant")}
            </Link>
            <Link
              href="/learn?type=VIDEO"
              className="rounded-full px-3.5 py-1.5 transition-all hover:bg-peach/40 hover:text-berry"
            >
              {t("video")}
            </Link>
            <Link
              href="/caregivers"
              className="rounded-full px-3.5 py-1.5 transition-all hover:bg-peach/40 hover:text-berry"
            >
              {t("caregivers")}
            </Link>
            <Link
              href="/about"
              className="rounded-full px-3.5 py-1.5 transition-all hover:bg-peach/40 hover:text-berry"
            >
              {t("about")}
            </Link>
          </nav>

          {/* Search, Language & Sign In */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Search Bar */}
            <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
              <input
                type="text"
                placeholder={t("search")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-48 xl:w-64 rounded-full border border-peach/80 bg-slate-50/80 py-1.5 pl-8 pr-3 text-xs font-medium text-ink placeholder:text-slate-400 outline-none transition-all hover:bg-white focus:w-72 focus:border-berry focus:bg-white focus:ring-1 focus:ring-berry/20"
              />
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            </form>

            {/* Language Selector */}
            <LanguageSelector />

            {/* Sign In Button */}
            <button
              type="button"
              onClick={() => openAuthModal("general")}
              className="flex items-center gap-2 rounded-full border border-peach/90 bg-white px-3.5 py-1.5 text-xs font-semibold text-berry shadow-2xs hover:bg-blush/30 hover:border-berry/30 transition-all active:scale-[0.98]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-berry/10 text-[11px] font-bold text-berry">
                <User className="h-3.5 w-3.5" />
              </span>
              <span>{t("signIn")}</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. HERO SECTION (Matches Stitch Screenshot 1) */}
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-8">
        <div className="signature-cover signature-intro">
          <span className="text-xs uppercase font-bold tracking-widest">{t("eyebrow")}</span>
          <h1>{t("heroStart")}<br /><em>{t("heroEnd")}</em></h1>
          <p>{t("intro")}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/register">{t("start")} <ArrowRight size={17} /></Link>
            <Link href="/learn">{t("startLearning")}</Link>
            <Link href="/chat">{t("talk")}</Link>
          </div>
        </div>
        <div className="mt-8">
          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 signature-story">
              <h2>{t("questionTitle")}</h2>
              <p>{t("questionIntro")}</p>
              <Link href="/chat" className="font-semibold underline">{t("ask")}</Link>
            </div>
            {/* Right Hero Card: Sakhi AI Companion Interactive Card */}
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-3xl border border-peach/80 bg-white/95 p-5 shadow-soft backdrop-blur-sm">
                {/* Companion Header */}
                <div className="flex items-center justify-between pb-4 border-b border-peach/50">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-berry to-rose text-white shadow-sm font-bold text-base">
                      🌸
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-ink">{t("companion")}</h2>
                      <p className="text-[11px] text-slate-500 font-medium">{t("active")}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {t("online")}
                  </span>
                </div>

                {/* Simulated Conversation */}
                <div className="mt-4 space-y-3.5">
                  {/* User Bubble */}
                  <div className="rounded-2xl rounded-tr-xs bg-peach/40 p-3.5 text-xs text-ink">
                    <p className="font-medium text-slate-800 leading-relaxed">
                      {t("sampleQuestion")}
                    </p>
                    <div className="mt-1.5 text-right text-[10px] text-slate-400 font-medium">
                      {t("sampleTime")}
                    </div>
                  </div>

                  {/* Sakhi Answer Bubble */}
                  <div className="rounded-2xl rounded-tl-xs border border-purple-100 bg-[#FCF8FA] p-4 text-xs text-ink space-y-2.5">
                    <div className="flex items-center gap-1.5 font-bold text-berry">
                      <span>💜</span>
                      <span>{t("answer")}</span>
                    </div>

                    <p className="text-slate-700 leading-relaxed">
                      {t("sampleAnswer")}
                    </p>

                    {/* Quick Relief Box */}
                    <div className="rounded-xl border border-amber-200/60 bg-amber-50/70 p-2.5 text-[11px] font-medium text-amber-900 leading-snug">
                      <strong>{t("relief")}</strong> {t("reliefText")}
                    </div>

                    {/* Card Footer: Audio & Verification */}
                    <div className="flex items-center justify-between pt-1 border-t border-purple-50 text-[11px]">
                      <button
                        type="button"
                        onClick={handleToggleHeroAudio}
                        className="inline-flex items-center gap-1 font-semibold text-berry hover:text-berry/80 transition-colors"
                      >
                        {heroAudioPlaying ? (
                          <>
                            <VolumeX className="h-3.5 w-3.5 text-rose animate-pulse" />
                            <span>{t("stop")}</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5 text-berry" />
                            <span>{t("listen")}</span>
                          </>
                        )}
                      </button>
                      <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        {t("verified")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tap to Ask Sakhi Prompt Pills */}
                <div className="mt-4 pt-3 border-t border-peach/50">
                  <div className="text-[11px] font-bold text-slate-500 mb-2">{t("askTitle")}</div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/chat?prompt=${encodeURIComponent(t("checklist"))}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-peach bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-berry/30 hover:bg-peach/20 hover:text-berry transition-all"
                    >
                      <span>🌸</span>
                      <span>{t("checklist")}</span>
                    </Link>
                    <Link
                      href={`/chat?prompt=${encodeURIComponent(t("darkBlood"))}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-peach bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-berry/30 hover:bg-peach/20 hover:text-berry transition-all"
                    >
                      <span>🩸</span>
                      <span>{t("darkBlood")}</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. EXPLORE CORE HEALTH TOPICS (Matches Stitch Screenshot 2) */}
      <section className="py-16 sm:py-20 bg-white border-t border-peach/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-berry">
                {t("modules")}
              </div>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-ink tracking-tight">
                {t("topics")}
              </h2>
              <p className="mt-2 text-sm text-slate-500 max-w-xl">
                {t("writtenBy")}
              </p>
            </div>

            <Link
              href="/learn"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-berry hover:text-berry/80 hover:gap-2 transition-all"
            >
              <span>{t("guides")}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* 5 Topic Cards Row */}
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {topics.map((topic) => {
              const Icon = topic.icon;
              return (
                <Link
                  key={topic.title}
                  href={`/learn?search=${encodeURIComponent(topic.title)}`}
                  className="group flex flex-col justify-between rounded-3xl border border-peach/70 bg-[#FFFDFB] p-5 shadow-2xs transition-all duration-200 hover:-translate-y-1 hover:border-berry/30 hover:shadow-md"
                >
                  <div>
                    {/* Icon and duration */}
                    <div className="flex items-center justify-between">
                      <div className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${topic.color} shadow-2xs`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                        <Clock className="h-3 w-3" />
                        {topic.duration}
                      </span>
                    </div>

                    <h3 className="mt-4 font-display text-base font-bold text-ink group-hover:text-berry transition-colors">
                      {topic.title}
                    </h3>

                    <p className="mt-2 text-xs text-slate-500 leading-relaxed line-clamp-3">
                      {topic.description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between pt-3 border-t border-peach/40 text-xs font-semibold text-slate-500">
                    <span className="text-[11px] font-bold text-slate-400">{topic.tag}</span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-peach/40 text-berry group-hover:bg-berry group-hover:text-white transition-colors">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. OUR CORE COMMITMENT (Matches Stitch Screenshot 3) */}
      <section className="py-16 sm:py-20 bg-gradient-to-b from-[#FFFDF9] to-peach/20 border-t border-peach/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <div className="text-xs font-bold uppercase tracking-widest text-berry">
              {t("commitment")}
            </div>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-ink tracking-tight">
              {t("learnFree")}
            </h2>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-600">
              {t("mission")}
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {/* Commitment Card 1 */}
            <div className="flex flex-col justify-between rounded-3xl border border-peach/70 bg-white p-6 sm:p-7 shadow-2xs hover:shadow-soft transition-all">
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blush/80 text-berry shadow-inner">
                  <HeartHandshake className="h-6 w-6 text-berry" />
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-ink">
                  {t("privacyTitle")}
                </h3>
                <p className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {t("privacyText")}
                </p>
              </div>
              <div className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-peach/40 px-3 py-1.5 text-xs font-semibold text-berry">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{t("safety")}</span>
              </div>
            </div>

            {/* Commitment Card 2 */}
            <div className="flex flex-col justify-between rounded-3xl border border-peach/70 bg-white p-6 sm:p-7 shadow-2xs hover:shadow-soft transition-all">
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-700 shadow-inner">
                  <BookOpen className="h-6 w-6 text-purple-800" />
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-ink">
                  {t("simpleTitle")}
                </h3>
                <p className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {t("simpleText")}
                </p>
              </div>
              <div className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-800">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t("visual")}</span>
              </div>
            </div>

            {/* Commitment Card 3 */}
            <div className="flex flex-col justify-between rounded-3xl border border-peach/70 bg-white p-6 sm:p-7 shadow-2xs hover:shadow-soft transition-all">
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 shadow-inner">
                  <Volume2 className="h-6 w-6 text-amber-800" />
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-ink">
                  {t("audioTitle")}
                </h3>
                <p className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {t("audioText")}
                </p>
              </div>
              <div className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
                <Volume2 className="h-3.5 w-3.5" />
                <span>{t("calibrated")}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. TRY IT OUT INTERACTIVE SIMULATOR (Matches Stitch Screenshot 4) */}
      <section className="py-16 sm:py-20 bg-white border-t border-peach/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-widest text-berry">
              {t("tryOut")}
            </div>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-ink tracking-tight">
              {t("curious")}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {t("workshops")}
            </p>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:gap-10 items-start">
            {/* Left Question Selectors */}
            <div className="lg:col-span-5 space-y-3">
              {questionsList.map((item) => {
                const isActive = item.id === activeQuestionId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveQuestionId(item.id);
                      setTryOutAudioPlaying(false);
                      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
                    }}
                    className={`w-full flex items-center justify-between rounded-2xl border p-4 text-left text-sm font-semibold transition-all ${
                      isActive
                        ? "border-berry bg-[#FCF8FA] text-berry shadow-2xs ring-1 ring-berry/20"
                        : "border-peach/70 bg-white text-slate-700 hover:border-berry/30 hover:bg-peach/20"
                    }`}
                  >
                    <span>&ldquo;{item.question}&rdquo;</span>
                    <ArrowRight className={`h-4 w-4 shrink-0 transition-transform ${isActive ? "text-berry translate-x-1" : "text-slate-400"}`} />
                  </button>
                );
              })}

              {/* Mic feature callout */}
              <div className="mt-6 flex items-center gap-3 rounded-2xl border border-peach/80 bg-[#FFF9F5] p-4 text-xs text-slate-700">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-berry/10 text-berry">
                  <Mic className="h-4 w-4" />
                </div>
                <p className="leading-snug">
                  {t("microphone")}
                </p>
              </div>
            </div>

            {/* Right Question Response Box */}
            <div className="lg:col-span-7">
              <div className="rounded-3xl border border-peach/80 bg-[#FCF8FA] p-6 sm:p-8 shadow-soft">
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-purple-100">
                  <div className="flex items-center gap-2">
                    <span className="text-xl" aria-hidden="true">💬</span>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-ink">
                      {activeQuestion.question}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose/15 px-3 py-1 text-xs font-semibold text-rose">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t("sample")}
                  </span>
                </div>

                {/* Paragraphs */}
                <div className="mt-5 space-y-3.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {activeQuestion.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>

                {/* Fact Pills */}
                <div className="mt-6 flex flex-wrap gap-2.5">
                  {activeQuestion.facts.map((fact, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-purple-200/60 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs"
                    >
                      {fact}
                    </div>
                  ))}
                </div>

                {/* Action Bar */}
                <div className="mt-7 flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-purple-100 text-xs">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleToggleTryOutAudio}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 font-semibold text-berry border border-peach/80 shadow-2xs hover:bg-blush/40 transition-all"
                    >
                      {tryOutAudioPlaying ? (
                        <>
                          <VolumeX className="h-4 w-4 text-rose animate-pulse" />
                          <span>{t("stopAudio")}</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-4 w-4 text-berry" />
                          <span>{t("hear")}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleShareGuide}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 font-semibold text-slate-700 border border-peach/80 shadow-2xs hover:bg-peach/20 transition-all"
                    >
                      <Share2 className="h-3.5 w-3.5 text-slate-500" />
                      <span>{copiedShare ? t("copied") : t("share")}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggleHelpful(activeQuestion.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-semibold transition-all border ${
                        hasLiked[activeQuestion.id]
                          ? "bg-berry text-white border-berry"
                          : "bg-white text-slate-700 border-peach/80 hover:bg-peach/20"
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>{t("helpful")}{helpfulCount[activeQuestion.id]})</span>
                    </button>

                    <Link
                      href={`/chat?prompt=${encodeURIComponent(activeQuestion.question)}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-berry hover:underline"
                    >
                      <span>{t("followUp")}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. VISUAL EXPLAINER HUB & CAREGIVERS (Matches Stitch Screenshot 5) */}
      <section className="py-16 sm:py-20 bg-gradient-to-b from-[#FFFDF9] to-peach/20 border-t border-peach/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-berry">
                {t("videos")}
              </div>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-ink tracking-tight">
                {t("videoTitle")}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {t("videoIntro")}
              </p>
            </div>

            <Link
              href="/learn?type=VIDEO"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-peach/80 bg-white px-4 py-2.5 text-xs font-bold text-berry shadow-2xs hover:bg-blush/30 hover:border-berry/30 transition-all"
            >
              <span>{t("episodes")}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* 2 Animated Video Cards */}
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {/* Video Card 1 */}
            <div className="group overflow-hidden rounded-3xl border border-peach/80 bg-white shadow-2xs hover:shadow-soft transition-all">
              <div className="relative aspect-video w-full bg-slate-900 overflow-hidden">
                {/* Fallback image with Unsplash visual */}
                <Image
                  src="https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=80"
                  alt={t("cycleTitle")}
                  fill
                  className="object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                  sizes="(max-width: 768px) 100vw, 50vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                {/* Top Badge */}
                <span className="absolute left-4 top-4 rounded-full bg-black/60 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                  {t("season")}
                </span>

                {/* Duration */}
                <span className="absolute right-4 bottom-4 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                  {t("cycleTime")}
                </span>

                {/* Play Button Overlay */}
                <button
                  type="button"
                  onClick={() =>
                    setActiveVideo({
                      title: t("cycleTitle"),
                      desc: t("cycleDesc"),
                    })
                  }
                  className="absolute inset-0 m-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-berry shadow-lg backdrop-blur-sm transition-transform hover:scale-110 active:scale-95"
                  aria-label={t("playCycle")}
                >
                  <Play className="h-6 w-6 fill-berry ml-1 text-berry" />
                </button>
              </div>

              <div className="p-6">
                <h3 className="font-display text-lg font-bold text-ink group-hover:text-berry transition-colors">
                  {t("cycleTitle")}
                </h3>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                  {t("cycleDesc")}
                </p>

                <div className="mt-5 flex items-center justify-between pt-4 border-t border-peach/50 text-xs font-semibold">
                  <span className="text-slate-500">{t("dubbed")}</span>
                  <Link
                    href="/learn?type=VIDEO"
                    className="inline-flex items-center gap-1 text-berry hover:underline"
                  >
                    <span>{t("watch")}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Video Card 2 */}
            <div className="group overflow-hidden rounded-3xl border border-peach/80 bg-white shadow-2xs hover:shadow-soft transition-all">
              <div className="relative aspect-video w-full bg-slate-900 overflow-hidden">
                <Image
                  src="https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=800&q=80"
                  alt={t("productsTitle")}
                  fill
                  className="object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                  sizes="(max-width: 768px) 100vw, 50vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                <span className="absolute left-4 top-4 rounded-full bg-black/60 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                  {t("skills")}
                </span>

                <span className="absolute right-4 bottom-4 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                  {t("productsTime")}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setActiveVideo({
                      title: t("productsTitle"),
                      desc: t("productsDesc"),
                    })
                  }
                  className="absolute inset-0 m-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-berry shadow-lg backdrop-blur-sm transition-transform hover:scale-110 active:scale-95"
                  aria-label={t("playProducts")}
                >
                  <Play className="h-6 w-6 fill-berry ml-1 text-berry" />
                </button>
              </div>

              <div className="p-6">
                <h3 className="font-display text-lg font-bold text-ink group-hover:text-berry transition-colors">
                  {t("productsTitle")}
                </h3>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                  {t("productsDesc")}
                </p>

                <div className="mt-5 flex items-center justify-between pt-4 border-t border-peach/50 text-xs font-semibold">
                  <span className="text-slate-500">{t("illustrated")}</span>
                  <Link
                    href="/learn?type=VIDEO"
                    className="inline-flex items-center gap-1 text-berry hover:underline"
                  >
                    <span>{t("watchAgain")}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Caregiver Guide Card Banner */}
          <div className="mt-12 overflow-hidden rounded-3xl border border-peach/80 bg-gradient-to-br from-white via-[#FCF8FA] to-blush/40 p-6 sm:p-8 lg:p-10 shadow-soft">
            <div className="grid gap-8 items-center lg:grid-cols-12">
              <div className="lg:col-span-8">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-berry/10 px-3.5 py-1 text-xs font-bold text-berry">
                  <Users className="h-3.5 w-3.5" />
                  <span>{t("guardians")}</span>
                </span>

                <h2 className="mt-4 font-display text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
                  {t("support")}
                </h2>

                <p className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
                  {t("supportDesc")}
                </p>

                <div className="mt-6 flex flex-wrap gap-2.5">
                  <div className="rounded-xl border border-peach bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs">
                    {t("scripts")}
                  </div>
                  <div className="rounded-xl border border-peach bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs">
                    {t("kit")}
                  </div>
                  <div className="rounded-xl border border-peach bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs">
                    {t("myths")}
                  </div>
                </div>

                <div className="mt-7">
                  <Link
                    href="/caregivers"
                    className="inline-flex items-center gap-2 rounded-2xl bg-berry px-6 py-3 text-xs sm:text-sm font-semibold text-white shadow-2xs hover:bg-berry/90 transition-all active:scale-[0.99]"
                  >
                    <span>{t("caregiverHub")}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              {/* Photo on right */}
              <div className="lg:col-span-4 relative aspect-[4/3] rounded-2xl overflow-hidden shadow-md">
                <Image
                  src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80"
                  alt={t("mother")}
                  fill
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 33vw"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Video Modal Preview */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl border border-peach">
            <button
              type="button"
              onClick={() => setActiveVideo(null)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-xs font-bold text-berry uppercase tracking-wider">
              <Play className="h-4 w-4 fill-berry" />
              <span>{t("preview")}</span>
            </div>

            <h3 className="mt-2 font-display text-xl font-bold text-ink">
              {activeVideo.title}
            </h3>

            <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
              {activeVideo.desc}
            </p>

            <div className="mt-6 aspect-video rounded-2xl bg-slate-900 flex flex-col items-center justify-center text-white text-center p-4">
              <div className="h-12 w-12 rounded-full bg-berry flex items-center justify-center text-white mb-3">
                <Play className="h-6 w-6 fill-white ml-0.5" />
              </div>
              <p className="text-sm font-semibold">{t("streaming")}</p>
              <p className="text-xs text-slate-400 mt-1">{t("tracks")}</p>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                {t("close")}
              </button>
              <Link
                href="/learn?type=VIDEO"
                className="rounded-xl bg-berry px-5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-berry/90"
              >
                {t("videoHub")}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Sakhi AI AppFooter */}
      <AppFooter />

      {/* Global Modals & Privacy Curtains */}
      <AuthPromptModal />
      <AnonymousShieldModal />
      <AnonymousPaywallModal />
      <PanicBlurCurtain />
    </main>
  );
}
