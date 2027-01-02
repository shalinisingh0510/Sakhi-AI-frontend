"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { notificationApi, type ApiNotificationItem } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";

export const NOTIFICATION_INTERVAL_MS = 2 * 60 * 60 * 1000; // 2 hours

const ROTATING_TOPICS = [
  "period_cycle",
  "ovulation",
  "energy",
  "activity",
  "learning",
];

const LOCAL_TOPIC_TEMPLATES: Record<
  string,
  {
    title: string;
    body: string;
    type: ApiNotificationItem["notification_type"];
    action_url: string;
    cta: string;
  }[]
> = {
  period_cycle: [
    {
      title: "🌸 Cycle Rhythm: Luteal Phase Transition",
      body: "Progesterone is elevating to support your cycle. A warm herbal chamomile tea and gentle magnesium ease lower back tension.",
      type: "cycle_alert",
      action_url: "/health/tracker",
      cta: "Log Symptoms",
    },
    {
      title: "🩸 Cycle Health: Menstrual Phase Preparation",
      body: "Your period is estimated to arrive in ~3 days. Keep your period pouch ready with comfortable pads and hydrate well.",
      type: "cycle_alert",
      action_url: "/tools/period-calculator",
      cta: "Open Period Calculator",
    },
  ],
  ovulation: [
    {
      title: "✨ Fertile Window Opening",
      body: "Your biological rhythm indicates entering your fertile window. Estrogen is reaching peak levels, supporting vitality and positive mood.",
      type: "ovulation_alert",
      action_url: "/tools/ovulation-calculator",
      cta: "Check Fertile Days",
    },
  ],
  energy: [
    {
      title: "⚡ Energy Forecast: Estrogen Peak",
      body: "Follicular energy surge! Your metabolic stamina is elevated today—ideal timing for demanding projects and movement.",
      type: "energy_insight",
      action_url: "/dashboard",
      cta: "View Energy Forecast",
    },
    {
      title: "🌙 Restorative Energy Notice",
      body: "Progesterone encourages restorative pacing. Reduce screen exposure 30 minutes before sleep to support your sleep rhythm.",
      type: "energy_insight",
      action_url: "/chat?prompt=How+to+ease+low+energy+during+PMS",
      cta: "Ask Sakhi AI",
    },
  ],
  activity: [
    {
      title: "💧 Hydration Milestone",
      body: "Pelvic organs benefit from steady hydration. Drink a glass of warm water now to reduce water retention and support cellular balance.",
      type: "activity_checkin",
      action_url: "/dashboard",
      cta: "Log Hydration",
    },
    {
      title: "🧘 Pelvic Care & Gentle Movement",
      body: "Take a 5-minute break for gentle child's pose and cat-cow breathing. Spinal decompression eases menstrual tension.",
      type: "activity_checkin",
      action_url: "/learn",
      cta: "Guided Movement",
    },
  ],
  learning: [
    {
      title: "📚 Learning Byte: Seed Cycling Balance",
      body: "Pumpkin and flax seeds in days 1-14, followed by sunflower and sesame seeds in days 15-28, naturally support hormone synthesis.",
      type: "learning_tip",
      action_url: "/learn",
      cta: "Read Clinical Article",
    },
  ],
};

const LOCAL_TOPIC_TEMPLATES_HI: Record<string, { title: string; body: string; type: string; action_url: string; cta: string }[]> = {
  period_cycle: [
    {
      title: "🌸 मासिक धर्म चक्र अपडेट",
      body: "आपकी शारीरिक लय के अनुसार, फॉलिक्युलर चरण में ऊर्जा और रचनात्मकता बढ़ रही है। पर्याप्त पानी पिएं और सक्रिय रहें।",
      type: "cycle_update",
      action_url: "/tools/period-calculator",
      cta: "पीरियड कैलकुलेटर खोलें",
    },
    {
      title: "🩸 मासिक धर्म चक्र अवलोकन",
      body: "ल्यूटियल चरण में शरीर को अधिक आराम और पोषण की आवश्यकता होती है। गर्म सिकाई और हल्का भोजन राहत देते हैं।",
      type: "cycle_update",
      action_url: "/tools/period-calculator",
      cta: "कैलकुलेटर में जांचें",
    },
  ],
  ovulation: [
    {
      title: "✨ गर्भधारण की संभावना (ओव्यूलेशन विंडो)",
      body: "आपकी शारीरिक लय के अनुसार ओव्यूलेशन विंडो सक्रिय हो रही है। एस्ट्रोजन का स्तर ऊर्जा और उत्साह को सहारा दे रहा है।",
      type: "ovulation_alert",
      action_url: "/tools/ovulation-calculator",
      cta: "संभावित दिन देखें",
    },
  ],
  energy: [
    {
      title: "⚡ ऊर्जा पूर्वानुमान: चरम स्तर",
      body: "हार्मोनल संतुलन आज आपकी सहनशक्ति और एकाग्रता को बढ़ावा दे रहा है—महत्वपूर्ण कार्यों और व्यायाम के लिए उत्तम समय।",
      type: "energy_insight",
      action_url: "/dashboard",
      cta: "ऊर्जा पूर्वानुमान देखें",
    },
    {
      title: "🌙 विश्राम और ऊर्जा संतुलन",
      body: "प्रोजेस्टेरोन हार्मोन आपको आराम करने का संकेत दे रहा है। सोने से 30 मिनट पहले स्क्रीन का उपयोग कम करें।",
      type: "energy_insight",
      action_url: "/chat?prompt=मासिक+धर्म+के+दौरान+कमजोरी+कैसे+दूर+करें",
      cta: "सखी AI से पूछें",
    },
  ],
  activity: [
    {
      title: "💧 जलपान व हाइड्रेशन अनुस्मारक",
      body: "शारीरिक संतुलन के लिए पर्याप्त जल आवश्यक है। सूजन कम करने और ऊर्जा बनाए रखने के लिए एक गिलास गुनगुना पानी पिएं।",
      type: "activity_checkin",
      action_url: "/dashboard",
      cta: "पानी पीने का हिसाब रखें",
    },
    {
      title: "🧘 पेल्विक स्वास्थ्य व सरल योगासन",
      body: "5 मिनट का ब्रेक लें और बालासन (Child's Pose) या मार्जरी आसन करें। यह मासिक ऐंठन से तुरंत राहत देता है।",
      type: "activity_checkin",
      action_url: "/learn",
      cta: "व्यायाम मार्गदर्शिका",
    },
  ],
  learning: [
    {
      title: "📚 स्वास्थ्य सीख: बीज चक्र (Seed Cycling)",
      body: "चक्र के 1-14 दिनों में कद्दू और अलसी के बीज, और 15-28 दिनों में सूरजमुखी और तिल के बीज प्राकृतिक रूप से हार्मोन संतुलित करते हैं।",
      type: "learning_tip",
      action_url: "/learn",
      cta: "लेख पढ़ें",
    },
  ],
};

interface NotificationState {
  notifications: ApiNotificationItem[];
  unreadCount: number;
  browserPermission: NotificationPermission;
  lastTickTime: number;
  topicIndex: number;
  activeToast: ApiNotificationItem | null;
  isLoading: boolean;

  // Actions
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  requestBrowserPermission: () => Promise<void>;
  triggerEngineTick: (topic?: string, force?: boolean) => Promise<void>;
  triggerEngineTickLocal: (topic?: string) => void;
  dismissToast: () => void;
  showToast: (item: ApiNotificationItem) => void;
  publishModule: (title: string, moduleId: string, category?: string, summary?: string) => Promise<void>;
}

let fetchSeq = 0;
const seenDuringFetch = new Set<string>();
const LOCAL_PREFIXES = ["local-notif-", "pub-mod-"];

function isLocalNotificationId(id: string): boolean {
  return LOCAL_PREFIXES.some((prefix) => id.startsWith(prefix));
}

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      notifications: [],
      unreadCount: 0,
      browserPermission: typeof window !== "undefined" && "Notification" in window
        ? Notification.permission
        : "default",
      lastTickTime: 0,
      topicIndex: 0,
      activeToast: null,
      isLoading: false,

      fetchNotifications: async () => {
        const token = useAuthStore.getState().token;
        const requestUserId = useAuthStore.getState().user?.id ?? null;
        if (!token) {
          // If guest, calculate unread from local items
          const items = get().notifications;
          set({ unreadCount: items.filter((n) => !n.is_read).length, isLoading: false });
          return;
        }

        const currentSeq = ++fetchSeq;
        seenDuringFetch.clear();
        set({ isLoading: true });
        try {
          const [list, unreadRes] = await Promise.all([
            notificationApi.list(token, 1, 30),
            notificationApi.getUnreadCount(token),
          ]);
          if (
            currentSeq !== fetchSeq ||
            (useAuthStore.getState().user?.id ?? null) !== requestUserId
          ) {
            return;
          }
          // Preserve notifications marked read while this fetch was in flight
          let adjustedUnread = unreadRes.unread_count;
          const nowIso = new Date().toISOString();
          const mergedList = list.map((item) => {
            if (seenDuringFetch.has(item.id) && !item.is_read) {
              adjustedUnread = Math.max(0, adjustedUnread - 1);
              return { ...item, is_read: true, read_at: item.read_at ?? nowIso };
            }
            return item;
          });
          seenDuringFetch.clear();
          set({
            notifications: mergedList,
            unreadCount: adjustedUnread,
            isLoading: false,
          });
        } catch (err) {
          if (
            currentSeq !== fetchSeq ||
            (useAuthStore.getState().user?.id ?? null) !== requestUserId
          ) {
            return;
          }
          seenDuringFetch.clear();
          console.warn("Notification fetch warning:", err);
          set({ isLoading: false });
        }
      },

      markAsRead: async (id: string) => {
        const prevNotifications = get().notifications;
        const prevUnreadCount = get().unreadCount;
        const target = prevNotifications.find((n) => n.id === id);

        // Only decrement count and call backend if the notification is currently unread
        if (!target || target.is_read) {
          return;
        }

        const token = useAuthStore.getState().token;
        const requestUserId = useAuthStore.getState().user?.id ?? null;
        const readAt = new Date().toISOString();

        if (get().isLoading) {
          seenDuringFetch.add(id);
        }

        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === id && !n.is_read ? { ...n, is_read: true, read_at: readAt } : n
          ),
          unreadCount: Math.max(0, state.unreadCount - 1),
        }));

        if (token && !isLocalNotificationId(id)) {
          try {
            await notificationApi.markRead(token, id);
          } catch (err) {
            seenDuringFetch.delete(id);
            console.warn("Failed to sync markRead to backend:", err);
            if ((useAuthStore.getState().user?.id ?? null) === requestUserId) {
              set({
                notifications: prevNotifications,
                unreadCount: prevUnreadCount,
              });
            }
          }
        }
      },

      markAllAsRead: async () => {
        const token = useAuthStore.getState().token;
        set((state) => ({
          notifications: state.notifications.map((n) => ({
            ...n,
            is_read: true,
            read_at: new Date().toISOString(),
          })),
          unreadCount: 0,
        }));

        if (token) {
          try {
            await notificationApi.markAllRead(token);
          } catch (err) {
            console.warn("Failed to sync markAllRead to backend:", err);
          }
        }
      },

      deleteNotification: async (id: string) => {
        const token = useAuthStore.getState().token;
        const target = get().notifications.find((n) => n.id === id);
        set((state) => ({
          notifications: state.notifications.filter((n) => n.id !== id),
          unreadCount: target && !target.is_read ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
        }));

        if (token) {
          try {
            await notificationApi.deleteNotification(token, id);
          } catch (err) {
            console.warn("Failed to delete notification in backend:", err);
          }
        }
      },

      requestBrowserPermission: async () => {
        if (typeof window !== "undefined" && "Notification" in window) {
          try {
            const perm = await Notification.requestPermission();
            set({ browserPermission: perm });
            if (perm === "granted") {
              new Notification("Sakhi AI Notifications Enabled 🌸", {
                body: "You will receive periodic cycle alerts, energy forecasts, and learning updates every 2 hours.",
                icon: "/favicon.ico",
              });
            }
          } catch (err) {
            console.error("Browser notification permission error:", err);
          }
        }
      },

      dismissToast: () => set({ activeToast: null }),

      showToast: (item: ApiNotificationItem) => {
        set({ activeToast: item });

        // Trigger native browser notification if granted
        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          try {
            new Notification(item.title, {
              body: item.body,
              icon: "/favicon.ico",
            });
          } catch {
            // Ignore background error
          }
        }

        // Auto-dismiss in 6 seconds
        setTimeout(() => {
          if (get().activeToast?.id === item.id) {
            set({ activeToast: null });
          }
        }, 6000);
      },

      triggerEngineTick: async (topic?: string, force: boolean = false) => {
        const now = Date.now();
        const { lastTickTime, showToast } = get();
        const token = useAuthStore.getState().token;

        // Check 2-hour interval (unless force)
        if (!force && lastTickTime && now - lastTickTime < NOTIFICATION_INTERVAL_MS) {
          return;
        }

        if (token) {
          try {
            const res = await notificationApi.engineTick(token, topic, force);
            if (res.triggered && res.notification) {
              set((state) => ({
                notifications: [res.notification!, ...state.notifications],
                unreadCount: state.unreadCount + 1,
                lastTickTime: now,
              }));
              showToast(res.notification);
            }
          } catch (err) {
            console.warn("Backend engine tick fallback to local:", err);
            // Fallback to local dispatch
            get().triggerEngineTickLocal(topic);
          }
        } else {
          // Local dispatch for guest/anonymous
          get().triggerEngineTickLocal(topic);
        }
      },

      triggerEngineTickLocal: (topic?: string) => {
        const now = Date.now();
        const { topicIndex, showToast, notifications } = get();
        const chosenTopic = topic || ROTATING_TOPICS[topicIndex % ROTATING_TOPICS.length];
        
        const userLang = useAuthStore.getState().user?.language?.toLowerCase();
        const isHindi = userLang === "hindi" || (typeof document !== "undefined" && document.cookie.includes("NEXT_LOCALE=hi"));
        const templatePool = isHindi ? LOCAL_TOPIC_TEMPLATES_HI : LOCAL_TOPIC_TEMPLATES;
        
        const templates = templatePool[chosenTopic] || templatePool.period_cycle;
        const template = templates[Math.floor(Math.random() * templates.length)];

        const localItem: ApiNotificationItem = {
          id: `local-notif-${now}`,
          user_id: "local-user",
          title: template.title,
          body: template.body,
          notification_type: template.type as ApiNotificationItem["notification_type"],
          metadata: {
            action_url: template.action_url,
            cta: template.cta,
            topic: chosenTopic,
            cadence: "2h",
          },
          is_read: false,
          created_at: new Date().toISOString(),
        };

        set({
          notifications: [localItem, ...notifications],
          unreadCount: get().unreadCount + 1,
          lastTickTime: now,
          topicIndex: topicIndex + 1,
        });

        showToast(localItem);
      },

      publishModule: async (title: string, moduleId: string, category: string = "Puberty & Reproductive Health", summary?: string) => {
        const token = useAuthStore.getState().token;
        const { showToast } = get();

        if (token) {
          try {
            const items = await notificationApi.publishModule(token, {
              module_title: title,
              module_id: moduleId,
              category,
              summary,
            });
            if (items.length > 0) {
              set((state) => ({
                notifications: [...items, ...state.notifications],
                unreadCount: state.unreadCount + items.length,
              }));
              showToast(items[0]);
              return;
            }
          } catch (e) {
            console.warn("Publish module notification sync failed, falling back to local:", e);
          }
        }

        // Local fallback item
        const item: ApiNotificationItem = {
          id: `pub-mod-${Date.now()}`,
          user_id: "local",
          title: `🎉 New Module Published: ${title}`,
          body: summary || `A brand new clinical module '${title}' is now available in the Learning Hub. Explore guided lessons and videos today!`,
          notification_type: "module_published",
          metadata: {
            action_url: `/learn?module=${moduleId}`,
            cta: "Start Learning",
            module_id: moduleId,
          },
          is_read: false,
          created_at: new Date().toISOString(),
        };

        set((state) => ({
          notifications: [item, ...state.notifications],
          unreadCount: state.unreadCount + 1,
        }));
        showToast(item);
      },
    }),
    {
      name: "sakhi-notifications",
      version: 1,
      migrate: () => ({} as NotificationState),
      partialize: (state) => ({

        lastTickTime: state.lastTickTime,
        topicIndex: state.topicIndex,
      }),
    }
  )
);

if (typeof window !== "undefined") {
  useAuthStore.subscribe((current, previous) => {
    if (current.user?.id !== previous.user?.id) {
      fetchSeq += 1;
      seenDuringFetch.clear();
      useNotificationStore.setState({
        notifications: [], unreadCount: 0, activeToast: null, lastTickTime: 0, topicIndex: 0, isLoading: false,
      });
    }
  });
}
