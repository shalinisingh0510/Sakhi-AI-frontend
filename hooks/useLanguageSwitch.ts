"use client";

import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { authApi } from "@/lib/api";
import { useAuthStore, type SupportedLanguage } from "@/lib/auth-store";
import { localeUrl } from "@/lib/locale-url";

export function useLanguageSwitch() {
  const locale = useLocale();
  const router = useRouter();
  const { token, updateUser } = useAuthStore();

  return (language: SupportedLanguage, searchTerm?: string) => {
    if (language === locale) return;
    const target = localeUrl(new URL(window.location.href), language, searchTerm);
    // updateUser sets NEXT_LOCALE for guests as well as signed-in users.
    updateUser({ language });
    router.replace(target, { scroll: false });
    if (token) {
      void authApi.updateProfile(token, { preferred_language: language }).catch(() => {
        console.warn("Language changed locally, but the profile could not be updated.");
      });
    }
  };
}
