"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { useLocale } from "next-intl";
import { learningApi, type LearningContent } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";

const ignored = new Set([
  "about", "after", "also", "because", "before", "could", "from", "have", "help",
  "more", "should", "some", "that", "their", "them", "these", "they", "this",
  "using", "what", "when", "where", "which", "with", "would", "your", "you",
  "अगर", "आपके", "आपको", "अपने", "इसके", "करना", "करने", "क्या",
  "चाहिए", "लिए", "सकते", "सकती", "होता", "होती",
]);

function terms(value: string) {
  return new Set(
    (value.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [])
      .filter(word => word.length >= 3 && !ignored.has(word))
      .map(word => /^[a-z]{5,}s$/.test(word) ? word.slice(0, -1) : word)
  );
}

export function ChatLearningLinks({ question, answer }: { question: string; answer: string }) {
  const locale = useLocale();
  const token = useAuthStore(state => state.token);
  const language = useAuthStore(state => state.user?.language) || locale;
  const [catalog, setCatalog] = useState<{ token: string; language: string; items: LearningContent[] }>();

  useEffect(() => {
    if (!token) return;
    let current = true;
    // Compare the conversation to the catalog on-device, without sending chat text to Learning.
    learningApi.getFeed(token, { language, limit: 100 })
      .then(result => {
        if (current) setCatalog({ token, language, items: result.items });
      })
      .catch(() => {});
    return () => { current = false; };
  }, [token, language]);

  const matches = useMemo(() => {
    if (!catalog || catalog.token !== token || catalog.language !== language) return [];
    const questionTerms = terms(question);
    const answerTerms = terms(answer);
    return catalog.items
      .filter(item => item.language === language && item.status === "PUBLISHED")
      .map(item => {
        const keywords = terms([item.title, item.category, ...(item.tags ?? [])].join(" "));
        let score = 0;
        let answerHits = 0;
        for (const term of keywords) {
          if (questionTerms.has(term)) score += 3;
          if (answerTerms.has(term)) answerHits++;
        }
        if (answerHits >= 2) score += answerHits;
        return { item, score };
      })
      .filter(({ score }) => score >= 3)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [catalog, token, language, question, answer]);

  if (!matches.length) return null;
  const prefix = language === "en" ? "" : "/" + language;
  return (
    <aside className="mt-3 rounded-2xl border border-peach bg-white p-3 text-ink">
      <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold text-berry">
        <BookOpen size={15} aria-hidden="true" />
        {language === "hi" ? "इस विषय पर और पढ़ें" : "Explore related learning"}
      </h3>
      <ul className="space-y-1">
        {matches.map(({ item }) => (
          <li key={item.id}>
            <Link href={prefix + "/learn/" + encodeURIComponent(item.id)}
              className="flex items-start justify-between gap-2 rounded-lg px-2 py-2 text-sm hover:bg-blush focus-visible:outline-berry">
              <span>{item.title}</span>
              <ArrowUpRight size={15} className="mt-0.5 shrink-0 text-berry" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
