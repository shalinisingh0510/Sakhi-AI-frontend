"use client";

import { useLanguageSwitch } from "@/hooks/useLanguageSwitch";
import { useLocale, useTranslations } from "next-intl";
import React, { useState } from "react";
import { LocalizedLink } from "@/lib/navigation";
import Link from "next/link";
import {
  Shield,
  Globe,
  EyeOff,
  ChevronDown,
} from "lucide-react";
import { useAuthStore, type SupportedLanguage } from "@/lib/auth-store";
import { useAnonymousModalStore } from "@/lib/anonymous-modal-store";
import { useAuthModalStore } from "@/lib/auth-modal-store";
import { authApi } from "@/lib/api";
import { normalizeUser } from "@/lib/api-config";

const LANGUAGES: { code: SupportedLanguage; label: string; native: string }[] = [
  { code: "en", label: "English", native: "English" },
  { code: "hi", label: "Hindi", native: "हिंदी" },
  { code: "bn", label: "Bengali", native: "বাংলা" },
  { code: "mr", label: "Marathi", native: "मराठी" },
  { code: "ta", label: "Tamil", native: "தமிழ்" },
  { code: "te", label: "Telugu", native: "తెలుగు" },
  { code: "kn", label: "Kannada", native: "ಕನ್ನಡ" },
  { code: "gu", label: "Gujarati", native: "ગુજરાતી" },
  { code: "pa", label: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "or", label: "Odia", native: "ଓଡ଼ିଆ" },
];

export function AppFooter() {
  const t = useTranslations("FooterUI");
  const locale = useLocale();
  const switchLanguage = useLanguageSwitch();
  const { user, isAuthenticated, login, togglePanicBlur } = useAuthStore();
  const openAnonymousModal = useAnonymousModalStore((s) => s.openModal);
  const openAuthModal = useAuthModalStore((s) => s.openAuthModal);

  const [startingAnon, setStartingAnon] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  const handleStartAnonymous = async () => {
    if (user?.isAnonymous) {
      openAnonymousModal("shield");
      return;
    }
    setStartingAnon(true);
    try {
      const res = await authApi.createAnonymous(LANGUAGES.find(l => l.code === locale)?.label.toLowerCase());
      const normalized = normalizeUser(res.user, "");
      normalized.onboardingComplete = true;
      login(normalized, res.access_token, res.refresh_token);
      openAnonymousModal("shield");
    } catch (err) {
      console.error("Anonymous creation failed:", err);
      openAnonymousModal("shield");
    } finally {
      setStartingAnon(false);
    }
  };

  return (
    <footer className="signature-footer border-t border-peach/70 bg-[#0C151B] pb-20 text-slate-300 text-xs selection:bg-rose-500 selection:text-white lg:pb-0">
      {/* Top Banner: Brand Statement & Badges */}
      <div className="border-b border-slate-800 bg-[#091015] py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Logo & Slogan */}
          <div className="flex items-center gap-4 text-center md:text-left">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-berry to-rose text-white text-xl shadow-lg shadow-rose-900/30">
              🌸
            </div>
            <div>
              <div className="flex items-center justify-center md:justify-start gap-2">
                <span className="font-display text-xl font-extrabold text-white tracking-tight">
                  {t("brand")}
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
                  {t("privacyBadge")}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-slate-400 font-medium">
                {t("tagline")}
              </p>
            </div>
          </div>

          {/* Quick Action Badges */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleStartAnonymous}
              disabled={startingAnon}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-950/60 hover:bg-emerald-900/80 px-4 py-2.5 text-xs font-semibold text-emerald-300 transition-all shadow-sm active:scale-98"
            >
              <Shield className="h-4 w-4 text-emerald-400" />
              <span>
                {user?.isAnonymous
                  ? t("anonymousActive")
                  : t("track")}
              </span>
            </button>

            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => openAuthModal("general")}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 px-4 py-2.5 text-xs font-semibold text-white transition-all shadow-sm active:scale-98"
              >
                <span>{t("signIn")}</span>
              </button>
            )}

            <button
              type="button"
              onClick={togglePanicBlur}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 px-3 py-2 text-[11px] font-medium text-slate-400 hover:text-white transition-colors"
              title={t("hideTitle")}
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span>{t("hide")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 4-Column Navigation */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 lg:gap-12">
          {/* Column 1: Sakhi AI App */}
          <div className="space-y-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-rose-400">
              {t("app")}
            </h3>
            <ul className="space-y-2 text-slate-400">
              <li>
                <Link href="/health/tracker" className="hover:text-white transition-colors">
                  {t("tracker")}
                </Link>
              </li>
              <li>
                <Link href="/chat" className="hover:text-white transition-colors flex items-center gap-1.5">
                  <span>{t("assistant")}</span>
                  <span className="rounded-full bg-rose-500/20 px-1.5 py-0.2 text-[9px] font-bold text-rose-300">
                    24/7
                  </span>
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white transition-colors text-berry-200 font-medium">
                  {t("about")}
                </Link>
              </li>
              <li>
                <Link href="/caregivers" className="hover:text-white transition-colors">
                  {t("bridge")}
                </Link>
              </li>
              <li>
                <Link href="/onboarding" className="hover:text-white transition-colors">
                  {t("quiz")}
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={handleStartAnonymous}
                  className="text-left text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1"
                >
                  <Shield className="h-3 w-3" />
                  <span>{t("anonymous")}</span>
                </button>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-white transition-colors">
                  {t("feed")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Calculators & Tools */}
          <div className="space-y-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-teal-400">
              {t("tools")}
            </h3>
            <ul className="space-y-2 text-slate-400">
              <li>
                <LocalizedLink href="/tools/period-calculator" className="hover:text-white transition-colors">
                  {t("period")}
                </LocalizedLink>
              </li>
              <li>
                <LocalizedLink href="/tools/ovulation-calculator" className="hover:text-white transition-colors">
                  {t("ovulation")}
                </LocalizedLink>
              </li>
              <li>
                <LocalizedLink href="/tools/due-date-calculator" className="hover:text-white transition-colors">
                  {t("due")}
                </LocalizedLink>
              </li>
              <li>
                <LocalizedLink href="/tools/menstrual-cycle-calculator" className="hover:text-white transition-colors">
                  {t("rhythm")}
                </LocalizedLink>
              </li>
              <li>
                <LocalizedLink href="/tools/implantation-calculator" className="hover:text-white transition-colors">
                  {t("implantation")}
                </LocalizedLink>
              </li>
              <li>
                <LocalizedLink href="/tools/hcg-calculator" className="hover:text-white transition-colors">
                  {t("hcg")}
                </LocalizedLink>
              </li>
              <li>
                <LocalizedLink href="/tools/pregnancy-weeks-to-months-calculator" className="hover:text-white transition-colors">
                  {t("weeks")}
                </LocalizedLink>
              </li>
              <li>
                <LocalizedLink href="/tools" className="text-teal-300 hover:text-white transition-colors font-medium">
                  {t("allTools")}
                </LocalizedLink>
              </li>
            </ul>
          </div>

          {/* Column 3: Health Library */}
          <div className="space-y-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-amber-400">
              {t("library")}
            </h3>
            <ul className="space-y-2 text-slate-400">
              <li>
                <Link href="/learn" className="hover:text-white transition-colors">
                  {t("science")}
                </Link>
              </li>
              <li>
                <Link href="/learn?topic=pcos" className="hover:text-white transition-colors">
                  {t("pcos")}
                </Link>
              </li>
              <li>
                <Link href="/learn?topic=endometriosis" className="hover:text-white transition-colors">
                  {t("endometriosis")}
                </Link>
              </li>
              <li>
                <Link href="/learn?topic=thyroid" className="hover:text-white transition-colors">
                  {t("thyroid")}
                </Link>
              </li>
              <li>
                <Link href="/learn?topic=nutrition" className="hover:text-white transition-colors">
                  {t("food")}
                </Link>
              </li>
              <li>
                <Link href="/learn?topic=mental-health" className="hover:text-white transition-colors">
                  {t("mood")}
                </Link>
              </li>
              <li>
                <Link href="/learn" className="text-amber-300 hover:text-white transition-colors font-medium">
                  {t("articles")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Privacy & Standards */}
          <div className="space-y-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-emerald-400">
              {t("privacyLegal")}
            </h3>
            <ul className="space-y-2 text-slate-400">
              <li>
                <span className="font-semibold text-white">{t("data")}</span>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openAnonymousModal("shield")}
                  className="text-left text-emerald-300 hover:text-emerald-200 transition-colors"
                >
                  {t("security")}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openAnonymousModal("restore")}
                  className="text-left hover:text-white transition-colors"
                >
                  {t("restore")}
                </button>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">
                  {t("policy")}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">
                  {t("terms")}
                </Link>
              </li>
              <li>
                <span className="text-[11px] text-slate-500">
                  {t("separation")}
                </span>
              </li>
              <li>
                <span className="text-[11px] text-slate-500">
                  {t("iso")}
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Trust Badges Bar */}
        <div className="mt-10 pt-8 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-3">
            <p className="font-display text-base font-bold text-white">4.9 ★★★★★</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{t("women")}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-3">
            <p className="font-display text-base font-bold text-emerald-400">{t("decoupled")}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{t("medical")}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-3">
            <p className="font-display text-base font-bold text-teal-400">{t("standard")}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{t("cloud")}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-3">
            <p className="font-display text-base font-bold text-rose-400">{t("verified")}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{t("clinical")}</p>
          </div>
        </div>
      </div>

      {/* Sakhi AI Medical Disclaimer */}
      <div className="border-t border-slate-800/90 bg-[#070D11] py-5">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center sm:text-left text-[11px] text-slate-400 leading-relaxed">
          <p>
            <strong className="text-slate-300">{t("disclaimer")}</strong> {t("disclaimerBody")}
          </p>
        </div>
      </div>

      {/* Bottom Bar: Copyright, Language, and Socials */}
      <div className="border-t border-slate-800/90 bg-[#05090C] py-5">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-slate-400 text-xs">
            <span>{t("copyright")}</span>
          </div>

          <div className="flex items-center gap-4 text-slate-400 text-xs">
            {/* Language indicator */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setLangMenuOpen(!langMenuOpen)}
                className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-slate-300 hover:text-white transition-colors"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{locale.toUpperCase()}</span>
                <ChevronDown className="h-3 w-3" />
              </button>

              {langMenuOpen && (
                <div className="absolute bottom-full right-0 mb-2 w-40 rounded-2xl border border-slate-700 bg-[#0C151B] p-1.5 shadow-xl z-20">
                  {LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => {
                        setLangMenuOpen(false);
                        switchLanguage(l.code);
                      }}
                      className="w-full text-left rounded-xl px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                    >
                      {l.label} ({l.native})
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Link href="/privacy" className="hover:text-white transition-colors">
              {t("privacy")}
            </Link>
            <Link href="/terms" className="hover:text-white transition-colors">
              {t("termsLink")}
            </Link>
            <button
              type="button"
              onClick={togglePanicBlur}
              className="hover:text-white transition-colors flex items-center gap-1 text-slate-400"
            >
              <EyeOff className="h-3 w-3" />
              <span>{t("decoy")}</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
