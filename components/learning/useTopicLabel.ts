import { useLocale, useTranslations } from "next-intl";

// Topic names come from the API. Subtopic slugs are unique only within a topic.
export function useTopicLabel() {
  const locale = useLocale();
  const names = useTranslations("LearnUI.topicNames");

  return (topic: { slug: string; name: string }, parent?: string) => {
    const key = parent ? `${parent}_${topic.slug}` : topic.slug;
    return (locale === "hi" || locale === "mr") && names.has(key) ? names(key) : topic.name;
  };
}
