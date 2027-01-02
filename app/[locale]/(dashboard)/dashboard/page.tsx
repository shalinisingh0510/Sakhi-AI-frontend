"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MessagesSquare, BookOpen, ChartNoAxesColumn, UserRound, ArrowUpRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useAuthStore } from "@/lib/auth-store";
import { Card } from "@/components/ui/Card";
import { wellnessApi, learningApi, type WellnessDashboardResponse, type LearningContent, type LearningSummary } from "@/lib/api";
import { HealthCard } from "@/components/dashboard/HealthCard";
import { LearningCard } from "@/components/dashboard/LearningCard";
import { AnonymousBanner } from "@/components/privacy/AnonymousBanner";

const QUICK_TILE_META = [
  { href: "/chat", icon: MessagesSquare, bg: "from-rose/10 to-blush", border: "border-rose/20" },
  { href: "/learn", icon: BookOpen, bg: "from-lavender to-lavender/40", border: "border-berry/20" },
  { href: "/progress", icon: ChartNoAxesColumn, bg: "from-mint to-mint/40", border: "border-moss/20" },
  { href: "/profile", icon: UserRound, bg: "from-peach to-peach/40", border: "border-rose/20" },
];



export default function DashboardPage() {
  const { user, token } = useAuthStore();
  const t = useTranslations("Dashboard");

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? t("greetings.morning") : hour < 17 ? t("greetings.afternoon") : t("greetings.evening");

  const [healthData, setHealthData] = useState<WellnessDashboardResponse | null>(null);
  const [learningData, setLearningData] = useState<LearningSummary | null>(null);

  const locale = useLocale();
  const preferredLanguage = user?.language || locale || "en";
  const [stories, setStories] = useState<LearningContent[]>([]);
  const [recommended, setRecommended] = useState<LearningContent | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    setHealthData(null);
    setLearningData(null);
    setStories([]);
    setRecommended(null);
    setLoaded(false);
    if (!token) return;
    learningApi.getFeed(token, { is_short_form: true, language: preferredLanguage, limit: 4 })
      .then(({items}) => { if (active) setStories(items); })
      .catch(() => { /* The library link stays available offline. */ });
    learningApi.getRecommendations(token, 4, false, preferredLanguage)
      .then(({items}) => { if (active) setRecommended(items[0]?.content ?? null); })
      .catch(() => { /* Continue with the language-filtered short-form feed. */ });
    Promise.allSettled([wellnessApi.getDashboard(token), learningApi.getSummary(token)])
      .then(([health, learning]) => {
        if (!active) return;
        if (health.status === "fulfilled") setHealthData(health.value);
        if (learning.status === "fulfilled") setLearningData(learning.value);
        setLoaded(true);
      });
    return () => { active = false; };
  }, [token, preferredLanguage]);

  const preferredContinuation = learningData?.continue_learning?.language === preferredLanguage
    ? learningData.continue_learning
    : undefined;
  const learningCardData = learningData ? { ...learningData, continue_learning: preferredContinuation } : null;
  const current = recommended ?? preferredContinuation ?? stories[0];
  const nav = useTranslations("Navigation");
  const quickTiles = t.raw("quickTiles") as { title: string; desc: string }[];
  const topics = t.raw("topics") as string[];

  return (
    <div className="mx-auto max-w-7xl signature-dashboard px-4 py-8 md:px-8">
      <AnonymousBanner />
      <section className="mb-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-moss">{greeting}</p>
            <h1 className="mt-1 font-display text-3xl font-bold text-ink">
              {user?.isAnonymous
                ? "Anonymous Friend"
                : (user?.name ? t("hiName", { name: user.name }) : t("welcomeFallback"))}
            </h1>
            <p className="mt-1 text-sm text-ink/60">{t("subtitle")}</p>
          </div>
          <Link href={`/${locale}/chat`} className="signature-action">
            <MessagesSquare size={19} />{nav("chat")}
          </Link>
        </div>
        <div className="signature-board">
          <div className="signature-cover">
            <span className="text-xs font-bold uppercase tracking-widest">{nav("learn")}</span>
            <h2>{current?.title || t("exploreTopics")}</h2>
            <div className="flex flex-wrap gap-3">
              <Link href={current ? `/${locale}/learn/${current.id}` : `/${locale}/learn`}>
                {nav("learn")} <ArrowUpRight size={18} />
              </Link>
              <Link href={`/${locale}/learn/quick`}>Quick Learn</Link>
            </div>
          </div>
          {loaded && !healthData ? (
            <Card className="flex flex-col justify-center gap-4">
              <h2 className="font-display text-3xl">{nav("health")}</h2>
              <Link className="signature-action" href={`/${locale}/health`}>{nav("health")} <ArrowUpRight size={18} /></Link>
            </Card>
          ) : <HealthCard data={healthData} />}
        </div>
        <div className="signature-actions">
          <Link href={`/${locale}/health/check-in`}>{locale === "hi" ? "चेक-इन" : "Check-in"}</Link>
          <Link href={`/${locale}/health/cycle`}>{locale === "hi" ? "मासिक चक्र" : "Cycle"}</Link>
          <Link href={`/${locale}/health/nutrition`}>{locale === "hi" ? "पोषण" : "Nutrition"}</Link>
          <Link href={`/${locale}/health/activity`}>{locale === "hi" ? "गतिविधि" : "Activity"}</Link>
          <Link href={`/${locale}/tools`}>{nav("tools")}</Link>
        </div>
        {stories.length > 0 && (
          <div className="signature-feed">
            {stories.map((story, index) => (
              <Link key={story.id} href={`/${locale}/learn/${story.id}`}>
                <span aria-hidden="true" style={{backgroundPosition: ["0 0","100% 0","0 100%","100% 100%"][index % 4]}} />
                {story.title}
              </Link>
            ))}
          </div>
        )}
        {(!loaded || learningData) && <LearningCard data={learningCardData} />}
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-base font-semibold text-ink">{t("quickTilesTitle")}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {quickTiles.map((tile, index) => {
            const meta = QUICK_TILE_META[index];
            return (
              <Link key={meta.href} href={meta.href}>
                <div
                  className={[
                    "group flex items-center gap-4 rounded-3xl border bg-gradient-to-br p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft",
                    meta.bg,
                    meta.border,
                  ].join(" ")}
                >
                  <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-white/70 text-2xl shadow-sm">
                    <meta.icon size={22} />
                  </span>
                  <div>
                    <p className="font-semibold text-ink">{tile.title}</p>
                    <p className="mt-0.5 text-xs text-ink/60">{tile.desc}</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mb-8">
        <Card className="border-berry/20 bg-gradient-to-br from-blush/60 to-lavender/40">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-rose to-berry text-lg shadow-sm">
              <MessagesSquare size={18} />
            </span>
            <div>
              <p className="font-semibold text-ink">{t("sakhiName")}</p>
              <p className="text-xs text-ink/50">{t("sakhiRole")}</p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-ink/80">
            {t("sakhiMessage", { name: user?.name ?? t("sakhiMessageFallback") })}
          </p>
          <Link
            href="/chat"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-rose to-berry px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-berry hover:to-rose"
          >
            <span>{t("askSakhi")}</span>
            <span>?</span>
          </Link>
        </Card>
      </section>

      <section>
        <h2 className="mb-4 text-base font-semibold text-ink">{t("exploreTopics")}</h2>
        <div className="flex flex-wrap gap-2">
          {topics.map((label) => (
            <Link
              key={label}
              href={`/learn?topic=${encodeURIComponent(label)}`}
              className="flex items-center gap-2 rounded-full border border-peach/70 bg-white px-4 py-2 text-sm font-medium text-ink transition-all hover:border-berry/30 hover:bg-blush/50"
            >
              <ArrowUpRight size={15} />
              <span>{label}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

