"use client";

import { Practice } from "@/components/learning/Practice";
import Link from "next/link";
import { useEffect, useState, useCallback, useMemo, Suspense } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { learningApi, authApi, type LearningContent } from "@/lib/api";
import { normalizeUser } from "@/lib/api-config";
import { useAuthStore } from "@/lib/auth-store";
import { useAuthModalStore } from "@/lib/auth-modal-store";
import { useAnonymousModalStore } from "@/lib/anonymous-modal-store";
import { Loader2, ChevronDown, Sparkles, Shield, AlertCircle, RefreshCw } from "lucide-react";

import { LearnSidebar } from "@/components/learning/sidebar/LearnSidebar";
import { LearnMobileDrawer } from "@/components/learning/sidebar/LearnMobileDrawer";
import { LearnHeader } from "@/components/learning/LearnHeader";
import { ContinueJourneySection } from "@/components/learning/sections/ContinueJourneySection";
import { LearningPaths } from "@/components/learning/sections/LearningPaths";

import { LearningVideoCard } from "@/components/learning/feed/LearningVideoCard";
import { LearningArticleCard } from "@/components/learning/feed/LearningArticleCard";
import { LearningPostCard } from "@/components/learning/feed/LearningPostCard";
import { AdSlot } from "@/components/monetization/AdSlot";

const TYPES = [
  { id: "", label: "all" },
  { id: "ARTICLE", label: "articles" },
  { id: "VIDEO", label: "videos" },
  { id: "POST", label: "posts" },
];

function LearnPageContent() {
  const tr = useTranslations("LearnUI");
  const { token, user } = useAuthStore();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const preferredLanguage = user?.language || locale || "en";
  const prefix = locale === "en" ? "" : `/${locale}`;
  const isHi = locale === "hi";
  const isMr = locale === "mr";
  
  const [data, setData] = useState<LearningContent[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  const [sortBy, setSortBy] = useState<string>("recommended");
  
  const searchQuery = searchParams?.get("search") || "";
  const typeFilter = searchParams?.get("type") || "";
  const feedLanguage = searchParams?.get("language") || preferredLanguage;

  const networkErrorMessage = isMr
    ? "सर्व्हरशी संपर्क साधता आला नाही. कृपया तुमचे कनेक्शन तपासा आणि पुन्हा प्रयत्न करा."
    : isHi
      ? "सर्वर से संपर्क नहीं हो सका। कृपया अपना कनेक्शन जांचें और पुनः प्रयास करें।"
      : "Unable to reach the server. Check your connection and try again.";

  const language = preferredLanguage;
  const [ranked, setRanked] = useState<LearningContent[]>([]);
  useEffect(() => {
    let current = true;
    setRanked([]);
    if (token && sortBy === "recommended" && !searchQuery && !typeFilter) {
      learningApi.getRecommendations(token, 12, false, language).then(res => {
        if (current) setRanked(res.items.map(row => row.content).filter(item => item.language === language));
      }).catch(() => {}); // Keep browsing available when ranking is offline.
    }
    return () => { current = false; };
  }, [token, sortBy, language, searchQuery, typeFilter]);

  const fetchContent = useCallback(async (pageNum: number, isLoadMore = false) => {
    if (isLoadMore) {
      setLoadingMore(true);
      setLoadMoreError(false);
    } else {
      setLoading(true);
      setError(null);
      setLoadMoreError(false);
    }

    try {
      const res = await learningApi.getFeed(token || "", {
        type: typeFilter,
        search: searchQuery,
        language: feedLanguage,
        page: pageNum,
        limit: 24,
      });
      
      if (isLoadMore) {
        setData(prev => {
          const existingIds = new Set(prev.map(p => p.id));
          const newItems = res.items.filter(i => !existingIds.has(i.id));
          return [...prev, ...newItems];
        });
      } else {
        setData(res.items);
      }
      
      setHasMore(res.items.length === (res.page_size || 24));
      setPage(pageNum);
    } catch (err) {
      console.warn("Failed to fetch learning content:", err instanceof Error ? err.message : String(err));
      if (isLoadMore) {
        setLoadMoreError(true);
      } else {
        setData([]);
        setHasMore(false);
        setError(networkErrorMessage);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [token, typeFilter, searchQuery, feedLanguage, networkErrorMessage]);

  // Refetch when filters or search changes
  useEffect(() => {
    fetchContent(1, false);
  }, [fetchContent]);

  const handleTypeFilter = (newType: string) => {
    const params = new URLSearchParams(searchParams?.toString() || "");
    if (newType) {
      params.set("type", newType);
    } else {
      params.delete("type");
    }
    params.delete("page");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  // Client-side sorting on loaded items: ALWAYS display user's selected language first (e.g. Hindi first)
  const sortedData = useMemo(() => {
    if (sortBy === "recommended" && !searchQuery && !typeFilter && ranked.length) {
      const ids = new Set(ranked.map(item => item.id));
      return [...ranked, ...data.filter(item => !ids.has(item.id))];
    }
    const items = [...data];
    const targetLang = preferredLanguage.toLowerCase();

    const isMatch = (item: LearningContent) => {
      const l = (item.language || "").toLowerCase();
      return l === targetLang || l.startsWith(targetLang) ? 0 : 1;
    };

    return items.sort((a, b) => {
      // Prioritize active language (e.g. Hindi content appears first)
      const langDiff = isMatch(a) - isMatch(b);
      if (langDiff !== 0) return langDiff;

      if (sortBy === "newest") {
        return new Date(b.created_at || "").getTime() - new Date(a.created_at || "").getTime();
      }
      if (sortBy === "duration") {
        return (a.duration_minutes || 5) - (b.duration_minutes || 5);
      }
      if (sortBy === "az") {
        return a.title.localeCompare(b.title, locale);
      }
      return 0;
    });
  }, [data, sortBy, locale, preferredLanguage, ranked, searchQuery, typeFilter]);

  const isSearchingOrFiltering = !!searchQuery || !!typeFilter;

  return (
    <div className="signature-learning mx-auto flex max-w-[1536px] gap-8 px-4 py-6 md:px-8">
      {/* Left Sidebar (Desktop) - Kept intact as requested */}
      <div className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-24">
          <LearnSidebar />
        </div>
      </div>
      
      {/* Mobile Drawer */}
      <LearnMobileDrawer 
        isOpen={mobileNavOpen} 
        onClose={closeMobileNav}
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0">
        {/* Grounded Health Sanctuary Hero Banner */}
        <LearnHeader onOpenMobileNav={() => setMobileNavOpen(true)} />
        
        {!typeFilter && <Practice language={language} search={searchQuery} />}
        {!isSearchingOrFiltering && (
          <>
            {/* Continue Your Journey & Weekly Rhythm (Dual-card Stitch row) */}
            <ContinueJourneySection />

            {/* Guided Learning Paths */}
            <LearningPaths limit={2} />
          </>
        )}

        {user?.isAnonymous && (
          <div className="mt-4 mb-2 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-950/90 p-3.5 text-xs text-emerald-100 shadow-sm">
            <div className="flex items-center gap-2.5">
              <Shield className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>
                <strong>{tr("anonymous")}</strong> {tr("private")}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => useAnonymousModalStore.getState().openModal("shield")}
                className="rounded-xl bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                {tr("key")}
              </button>
            </div>
          </div>
        )}

        {!token && (
          <div className="mt-4 mb-2 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-peach/80 bg-gradient-to-r from-blush/50 via-white to-peach/30 p-4 text-xs sm:text-sm text-ink shadow-2xs">
            <div className="flex items-center gap-2.5">
              <Shield className="h-4 w-4 text-emerald-600 shrink-0" />
              <span className="leading-snug">
                <strong>{tr("free")}</strong> {tr("guest")}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  authApi
                    .createAnonymous()
                    .then((res) => {
                      const normalized = normalizeUser(res.user, "");
                      normalized.onboardingComplete = true;
                      useAuthStore.getState().login(normalized, res.access_token, res.refresh_token);
                      useAnonymousModalStore.getState().openModal("shield");
                    })
                    .catch((err) => {
                      console.warn("Anonymous mode init failed:", err instanceof Error ? err.message : String(err));
                      setAuthError(networkErrorMessage);
                    });
                }}
                className="rounded-xl border border-emerald-600/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-800 transition-all"
              >
                {tr("anonymousButton")}
              </button>
              <button
                type="button"
                onClick={() => useAuthModalStore.getState().openAuthModal("progress")}
                className="shrink-0 rounded-xl bg-berry px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-berry/90 transition-all active:scale-[0.99]"
              >
                {tr("login")}
              </button>
            </div>
          </div>
        )}

        {authError && (
          <div role="alert" className="mt-2 rounded-2xl border border-rose/30 bg-rose/10 px-4 py-2.5 text-xs font-medium text-rose">
            {authError}
          </div>
        )}

        {/* Curated Health Library Section Header (Matches Stitch Screenshot 5) */}
        <div id="curated-library" className="mt-8 mb-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-berry">
                <Sparkles size={12} />
                <span>{tr("evidence")}</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink tracking-tight mt-1">
                {searchQuery ? tr("results", { query: searchQuery }) : tr("library")}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl">
                {searchQuery 
                  ? tr("matches")
                  : tr("intro")}
              </p>
            </div>

            {/* Controls: Type Filter Tabs + Sort Dropdown */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1 rounded-xl bg-slate-100/90 p-1 border border-slate-200/60">
                {TYPES.map(type => {
                  const isActive = typeFilter === type.id;
                  return (
                    <button
                      key={type.id}
                      onClick={() => handleTypeFilter(type.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                        isActive
                          ? "bg-white text-ink shadow-2xs"
                          : "text-slate-600 hover:text-ink"
                      }`}
                    >
                      {tr(type.label)}
                    </button>
                  );
                })}
              </div>

              {/* Sort Dropdown */}
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-3.5 pr-8 text-xs font-semibold text-slate-700 shadow-2xs outline-none transition-all hover:border-slate-300 focus:border-berry focus:ring-1 focus:ring-berry/20"
                >
                  <option value="recommended">{tr(ranked.length ? "recommended" : "defaultSort")}</option>
                  <option value="newest">{tr("newest")}</option>
                  <option value="duration">{tr("duration")}</option>
                  <option value="az">{tr("az")}</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              </div>
            </div>
          </div>
        </div>

        {/* Feed Grid Area */}
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 py-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
              <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-100 border border-slate-200/60" />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex min-h-64 flex-col items-center justify-center rounded-3xl border border-rose/25 bg-rose/5 text-center px-6 py-8 my-6"
          >
            <AlertCircle className="h-8 w-8 text-rose mb-3" aria-hidden="true" />
            <p className="text-base font-semibold text-ink">
              {isMr
                ? "शिक्षण सामग्री लोड करता आली नाही"
                : isHi
                  ? "शिक्षण सामग्री लोड नहीं हो सकी"
                  : "Could not load learning content"}
            </p>
            <p className="mt-1.5 text-xs sm:text-sm text-ink/70 max-w-md">{error}</p>
            <button
              type="button"
              onClick={() => void fetchContent(1, false)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-berry px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-berry/90"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isMr ? "पुन्हा प्रयत्न करा" : isHi ? "पुनः प्रयास करें" : "Try again"}</span>
            </button>
          </div>
        ) : sortedData.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-[#FCF8FA] text-center px-4 my-6">
            <p className="text-base font-semibold text-slate-700">
              {tr("empty")}
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-sm">
              {(locale || user?.language) !== "en" 
                ? tr("translation")
                : tr("retry")}
            </p>
            {isSearchingOrFiltering && (
              <Link
                href={`${prefix}/learn`}
                className="mt-4 rounded-xl bg-[#3F1F36] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#522947]"
              >
                {tr("clear")}
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* 4-Column Card Grid matching Stitch Screenshot 5 */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {sortedData.map((item, index) => {
                const href = `${prefix}/learn/${item.id}`;
                let card = null;
                switch (item.content_type) {
                  case "VIDEO":
                  case "TUTORIAL":
                    card = <LearningVideoCard key={item.id} content={item} href={href} />;
                    break;
                  case "ARTICLE":
                    card = <LearningArticleCard key={item.id} content={item} href={href} />;
                    break;
                  case "POST":
                    card = <LearningPostCard key={item.id} content={item} href={href} />;
                    break;
                  default:
                    return null;
                }
                
                // Inject an AdSlot after every 8 items (two full 4-card rows)
                if ((index + 1) % 8 === 0) {
                  return (
                    <div key={`wrapper-${item.id}`} className="contents">
                      {card}
                      <div className="col-span-full">
                        <AdSlot placementId="learn-feed-in-feed" className="w-full my-4" />
                      </div>
                    </div>
                  );
                }
                return card;
              })}
            </div>

            {loadMoreError && (
              <p role="alert" className="mt-6 text-center text-xs font-medium text-rose">
                {networkErrorMessage}
              </p>
            )}

            {hasMore && (
              <div className="mt-12 flex justify-center pb-8">
                <button
                  onClick={() => fetchContent(page + 1, true)}
                  disabled={loadingMore}
                  className="flex items-center gap-2 rounded-2xl bg-[#3F1F36] px-7 py-3.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#522947] active:scale-[0.99] disabled:opacity-50"
                >
                  {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{tr("more")}</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function LearnPage() {
  return (
    <Suspense fallback={
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-berry" />
      </div>
    }>
      <LearnPageContent />
    </Suspense>
  );
}
