"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { learningApi, type LearningSummary } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { useLocale, useTranslations } from "next-intl";

export function ContinueJourneySection() {
  const tr = useTranslations("LearnUI");
  const { token } = useAuthStore();
  const [summary, setSummary] = useState<LearningSummary | null>(null);

  const locale = useLocale();
  const [percent, setPercent] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setSummary(null);
    setPercent(null);
    if (!token) return;
    async function load(auth: string) {
      const result = await learningApi.getSummary(auth);
      if (!active) return;
      setSummary(result);
      if (!result.continue_learning) return;
      const progress = await learningApi.getProgress(auth, result.continue_learning.id);
      if (active) setPercent(progress.progress_percent);
    }
    void load(token).catch(() => { /* Library remains available without progress. */ });
    return () => { active = false; };
  }, [token]);

  if (!summary) return null;
  const content = summary.continue_learning;
  const showDetails = (locale !== "hi" && locale !== "mr") || content?.language?.toLowerCase().startsWith(locale);
  return (
    <section className="mb-8 grid gap-5 sm:grid-cols-2">
      <Link className="rounded-3xl bg-blush p-6 text-ink" href={content ? `/${locale}/learn/${content.id}` : `/${locale}/learn/quick`}>
        <span className="text-xs font-semibold uppercase tracking-widest text-berry">{content ? tr("continue") : tr("quick")}</span>
        <h2 className="my-3 font-display text-2xl">{content && !showDetails ? tr("resumeLesson") : content?.title || tr("short")}</h2>
        {showDetails && content?.description && <p className="line-clamp-2 text-sm">{content.description}</p>}
        {percent !== null && <progress aria-label={tr("lessonProgress")} className="mt-3 w-full accent-berry" max={100} value={percent} />}
      </Link>
      <Link href={`/${locale}/learn/progress`} className="rounded-3xl bg-mint p-6 text-ink">
        <h2 className="font-display text-2xl">{tr("learningProgress")}</h2>
        <p className="mt-3">{tr("completed", { count: summary.completed_lessons, minutes: summary.learning_minutes })}</p>
        <p className="mt-2 text-sm">{tr("stats", { articles: summary.articles_read, videos: summary.videos_watched })}</p>
      </Link>
    </section>
  );
}
