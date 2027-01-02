"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, BookOpen, Clock3 } from "lucide-react";
import { useLocale } from "next-intl";
import { learningApi, type LearningContent } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { localDate } from "@/lib/local-date";

const topics: Record<string, RegExp> = {
  "Period & cycle": /menstrua|period|cycle|माहवारी|मासिक|पीरियड/i,
  "Trying to conceive": /fertility|conceiv|ovulation|गर्भधारण|ओव्यूलेशन/i,
  "Track pregnancy": /pregnan|गर्भावस्था/i,
  "Weight & nutrition": /nutrition|diet|पोषण|आहार/i,
  "Understand discharge": /discharge|स्राव/i,
  "Wellbeing & discharge": /wellbeing|sleep|नींद|सेहत/i,
  "Contraception": /contracept|गर्भनिरोध/i,
  "Sexual wellbeing": /sexual|यौन/i,
  sleep: /sleep|नींद/i, steps: /movement|exercise|व्यायाम/i, wellbeing: /mood|wellbeing|मनोदशा/i,
  weight: /nutrition|पोषण/i, pregnancy: /pregnan|गर्भावस्था/i, discharge: /discharge|स्राव/i,
};

export function HealthLearningSpotlight({ goal, cycleDay, pregnancyWeek, recentLogKinds }: { goal?: string; cycleDay?: number; pregnancyWeek?: number; recentLogKinds?: string }) {
  const { token, user } = useAuthStore();
  const locale = useLocale();
  const preferredLanguage = user?.language || locale || "en";
  const [content, setContent] = useState<LearningContent | null>(null);

  useEffect(() => {
    let active = true;
    setContent(null);
    if (!token) return;
    // Match in memory so neither journal categories nor pregnancy weeks appear in URLs.
    const load = async () => {
      try {
        const recommendations = await learningApi.getRecommendations(token, 24, true, preferredLanguage);
        let items = recommendations.items.map(item => item.content);
        if (!items.length) items = (await learningApi.getFeed(token, { language: preferredLanguage, limit: 24 })).items;
        if (!active || !items.length) return;
      const signals = [goal, ...(recentLogKinds || "").split(",")];
      const matches = items.filter(item => signals.some(key =>
        key && topics[key]?.test([item.title, item.category, ...(item.tags ?? [])].join(" "))));
      const pool = matches.length ? matches : items;
      const day = Date.parse(localDate()) / 86400000;
        setContent(pool[day % pool.length]);
      } catch {
        if (active) setContent(null);
      }
    };
    void load();
    return () => { active = false; };
  }, [goal, locale, preferredLanguage, token, cycleDay, pregnancyWeek, recentLogKinds]);

  if (!content) return null;
  return (
    <section className="signature-learning-spotlight" aria-labelledby="health-reading-title">
      <div className="signature-learning-spotlight-mark"><BookOpen size={19} aria-hidden="true" /></div>
      <div className="signature-learning-spotlight-body">
        <p className="signature-personal-track-eyebrow">{locale === "hi" ? "आज की पढ़ाई" : "Today’s read"}</p>
        <h2 id="health-reading-title">{content.title}</h2>
        {content.description && <p>{content.description}</p>}
        <div className="signature-learning-spotlight-meta"><span>{content.category}</span>{content.duration_minutes > 0 && <span><Clock3 size={13} aria-hidden="true" />{content.duration_minutes} min</span>}</div>
      </div>
      <Link href={locale === "en" ? `/learn/${content.id}` : `/${locale}/learn/${content.id}`} className="signature-learning-spotlight-link" aria-label={`Read ${content.title}`}>
        <span>Read</span><ArrowUpRight size={17} aria-hidden="true" />
      </Link>
      <div className="signature-learning-spotlight-library">
        <Link href={locale === "en" ? "/learn" : `/${locale}/learn`}>Browse the learning library</Link>
        <Link href={locale === "en" ? "/learn/progress#saved" : `/${locale}/learn/progress#saved`}>Open saved reads</Link>
      </div>
    </section>
  );
}
