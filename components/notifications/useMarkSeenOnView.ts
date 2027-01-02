"use client";

import { useEffect, type RefObject } from "react";

interface UseMarkSeenOnViewOptions {
  containerRef: RefObject<HTMLElement | null>;
  rootRef?: RefObject<HTMLElement | null>;
  enabled: boolean;
  depsKey: string;
  onSeen: (id: string) => void;
  threshold?: number;
}

/**
 * Marks unread notifications as read when they actually enter view
 * inside the provided scroll root (or viewport when rootRef is omitted).
 */
export function useMarkSeenOnView({
  containerRef,
  rootRef,
  enabled,
  depsKey,
  onSeen,
  threshold = 0.25,
}: UseMarkSeenOnViewOptions) {
  useEffect(() => {
    if (!enabled) return;
    const container = containerRef.current;
    if (!container) return;
    if (typeof IntersectionObserver === "undefined") return;

    const unreadEls = container.querySelectorAll<HTMLElement>(
      '[data-notification-id][data-unread="true"]'
    );
    if (unreadEls.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          const id = el.dataset.notificationId;
          observer.unobserve(el);
          if (id) {
            onSeen(id);
          }
        }
      },
      {
        root: rootRef?.current ?? null,
        threshold,
      }
    );

    unreadEls.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [containerRef, rootRef, enabled, depsKey, onSeen, threshold]);
}
