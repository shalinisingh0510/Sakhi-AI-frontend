import { createNavigation } from "next-intl/navigation";
import { defaultLocale, locales } from "./i18n-config";

export const { Link: LocalizedLink } = createNavigation({
  locales,
  defaultLocale,
  localePrefix: "as-needed",
});
