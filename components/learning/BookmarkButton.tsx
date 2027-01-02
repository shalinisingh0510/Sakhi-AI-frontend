"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Bookmark } from "lucide-react";
import { learnApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { useAuthModalStore } from "@/lib/auth-modal-store";

interface BookmarkButtonProps {
  contentId: string;
  initialSaved?: boolean;
  className?: string;
  showLabel?: boolean;
  size?: number;
}

export function BookmarkButton({ 
  contentId, 
  initialSaved = false, 
  className = "", 
  showLabel = false,
  size = 18 
}: BookmarkButtonProps) {
  const tr = useTranslations("LearnUI");
  const { token } = useAuthStore();
  const { openAuthModal } = useAuthModalStore();
  const [isSaved, setIsSaved] = useState(initialSaved);
  const [loading, setLoading] = useState(false);

  const handleToggle = async (e: React.MouseEvent) => {
    e.preventDefault(); // Prevent navigating if wrapped in a Link
    if (!token) {
      openAuthModal("bookmark");
      return;
    }
    if (loading) return;

    // Optimistic UI changes
    setIsSaved(!isSaved);
    setLoading(true);

    try {
      const res = await learnApi.toggleBookmark(contentId, token);
      setIsSaved(res.saved);
    } catch (err) {
      console.error("Failed to toggle bookmark", err);
      // Revert on error
      setIsSaved(isSaved);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleToggle}
      disabled={loading}
      aria-label={isSaved ? tr("removeBookmark") : tr("bookmark")}
      className={`flex items-center gap-2 transition-colors ${isSaved ? "text-berry" : "text-slate-400 hover:text-berry"
        } ${className}`}
    >
      <Bookmark
        size={size}
        className={isSaved ? "fill-berry text-berry" : "fill-transparent"}
      />
      {showLabel && (
        <span className="text-sm font-medium">
          {isSaved ? tr("saved") : tr("save")}
        </span>
      )}
    </button>
  );
}
