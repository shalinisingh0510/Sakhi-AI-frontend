import { getRequestConfig } from 'next-intl/server';
import { locales, Locale, defaultLocale } from './lib/i18n-config';

export default getRequestConfig(async ({ locale: override, requestLocale }) => {
  const locale = override ?? await requestLocale;
  // Validate that the incoming `locale` parameter is valid
  const validLocale: Locale = locales.includes(locale as Locale) 
    ? (locale as Locale) 
    : defaultLocale;

  const messages = (await import(`./messages/${validLocale}.json`)).default;
  // Preserve the English Learn interface for locales without a translation yet.
  const LearnUI = messages.LearnUI ?? (await import('./messages/en.json')).default.LearnUI;

  return {
    locale: validLocale,
    messages: { ...messages, LearnUI },
  };
});
