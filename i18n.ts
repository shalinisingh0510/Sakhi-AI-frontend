import { getRequestConfig } from 'next-intl/server';
import { locales, Locale, defaultLocale } from './lib/i18n-config';

export default getRequestConfig(async ({ locale: override, requestLocale }) => {
  const locale = override ?? await requestLocale;
  // Validate that the incoming `locale` parameter is valid
  const validLocale: Locale = locales.includes(locale as Locale) 
    ? (locale as Locale) 
    : defaultLocale;

  const messages = (await import(`./messages/${validLocale}.json`)).default;
  // Only fall back for sections that have not been translated in this locale.
  const defaults = (await import('./messages/en.json')).default;
  return {
    locale: validLocale,
    messages: {
      ...messages,
      LearnUI: messages.LearnUI ?? defaults.LearnUI,
      HomeUI: messages.HomeUI ?? defaults.HomeUI,
      FooterUI: messages.FooterUI ?? defaults.FooterUI,
      LanguageMenu: messages.LanguageMenu ?? defaults.LanguageMenu,
    },
  };
});
