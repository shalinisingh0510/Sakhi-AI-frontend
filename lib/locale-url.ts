import { defaultLocale, locales, type Locale } from "./i18n-config";

export function localeUrl(url: URL, locale: Locale, searchTerm?: string) {
  const segments = url.pathname.split("/").slice(1);
  if (locales.includes(segments[0] as Locale)) segments.shift();
  const path = "/" + segments.join("/").replace(/^[/]+/, "");
  const prefix = locale === defaultLocale ? "" : "/" + locale;
  const query = new URLSearchParams(url.search);
  if (path === "/learn" || path.startsWith("/learn/")) {
    query.set("language", locale);
    query.delete("page");
    if (searchTerm !== undefined) {
      if (searchTerm) query.set("search", searchTerm);
      else query.delete("search");
    }
  }
  return (prefix && path === "/" ? prefix : prefix + path)
    + (query.size ? "?" + query.toString() : "") + url.hash;
}
