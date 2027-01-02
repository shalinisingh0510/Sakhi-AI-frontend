import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useAuthStore } from "@/lib/auth-store";
import { useNotificationStore } from "@/lib/notification-store";
import type { ApiNotificationItem } from "@/lib/api";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";
import { NotificationToast } from "@/components/notifications/NotificationToast";

const makeItem = (id: string, overrides: Partial<ApiNotificationItem> = {}): ApiNotificationItem => ({
  id,
  user_id: "user-1",
  title: `Alert ${id}`,
  body: `Body for ${id}`,
  notification_type: "cycle_alert",
  metadata: { action_url: "/health/tracker", cta: "Open" },
  is_read: false,
  created_at: new Date().toISOString(),
  read_at: null,
  ...overrides,
});

type ObserverCallback = (entries: Partial<IntersectionObserverEntry>[]) => void;

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];
  callback: ObserverCallback;
  observed: Element[] = [];
  constructor(cb: ObserverCallback) {
    this.callback = cb;
    MockIntersectionObserver.instances.push(this);
  }
  observe(el: Element) {
    this.observed.push(el);
  }
  unobserve(el: Element) {
    this.observed = this.observed.filter((item) => item !== el);
  }
  disconnect() {
    this.observed = [];
  }
  trigger(ids: string[]) {
    const entries = this.observed
      .filter((el) => ids.includes((el as HTMLElement).dataset.notificationId ?? ""))
      .map((target) => ({ isIntersecting: true, target }));
    this.callback(entries);
  }
}

beforeEach(() => {
  MockIntersectionObserver.instances = [];
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  useAuthStore.setState({ user: null, token: null, refreshToken: null, isAuthenticated: false });
  useNotificationStore.setState({
    notifications: [],
    unreadCount: 0,
    activeToast: null,
    isLoading: false,
    browserPermission: "default",
    lastTickTime: 0,
    topicIndex: 0,
  });
});

describe("seen notification unread count updates", () => {
  it("decrements unreadCount only for notifications that actually enter view in the dropdown", async () => {
    const list = [makeItem("n1"), makeItem("n2"), makeItem("n3")];
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/unread-count")) return Response.json({ unread_count: 5 });
      if (url.includes("/read")) return Response.json(makeItem("n1", { is_read: true }));
      return Response.json(list);
    });
    vi.stubGlobal("fetch", fetchMock);
    useAuthStore.setState({
      user: {
        id: "user-1",
        name: "Asha",
        email: "asha@example.com",
        role: "user",
        ageGroup: "18+",
        language: "en",
        onboardingComplete: true,
      },
      token: "tok",
      isAuthenticated: true,
    });

    render(
      <NextIntlClientProvider locale="en" messages={{}}>
        <NotificationDropdown isOpen onClose={vi.fn()} />
      </NextIntlClientProvider>
    );

    await waitFor(() => expect(useNotificationStore.getState().isLoading).toBe(false));
    expect(useNotificationStore.getState().unreadCount).toBe(5);
    expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0);

    // User sees n1 and n2, while n3 (and 2 older unseen items) remain unread
    const observer = MockIntersectionObserver.instances[MockIntersectionObserver.instances.length - 1];
    observer.trigger(["n1", "n2"]);

    await waitFor(() => expect(useNotificationStore.getState().unreadCount).toBe(3));
    const state = useNotificationStore.getState();
    expect(state.notifications.find((n) => n.id === "n1")?.is_read).toBe(true);
    expect(state.notifications.find((n) => n.id === "n2")?.is_read).toBe(true);
    expect(state.notifications.find((n) => n.id === "n3")?.is_read).toBe(false);

    // Seeing n1 again does not double-decrement unreadCount
    await state.markAsRead("n1");
    expect(useNotificationStore.getState().unreadCount).toBe(3);
  });

  it("removes a notification from unreadCount when dismissing its toast", async () => {
    const fetchMock = vi.fn(async () => Response.json(makeItem("t1", { is_read: true })));
    vi.stubGlobal("fetch", fetchMock);
    useAuthStore.setState({
      user: {
        id: "user-1",
        name: "Asha",
        email: "asha@example.com",
        role: "user",
        ageGroup: "18+",
        language: "en",
        onboardingComplete: true,
      },
      token: "tok",
      isAuthenticated: true,
    });
    const toastItem = makeItem("t1");
    useNotificationStore.setState({
      notifications: [toastItem, makeItem("t2")],
      unreadCount: 2,
      activeToast: toastItem,
    });

    render(
      <NextIntlClientProvider locale="en" messages={{}}>
        <NotificationToast />
      </NextIntlClientProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Dismiss alert" }));

    await waitFor(() => expect(useNotificationStore.getState().unreadCount).toBe(1));
    expect(useNotificationStore.getState().notifications.find((n) => n.id === "t1")?.is_read).toBe(true);
    expect(useNotificationStore.getState().notifications.find((n) => n.id === "t2")?.is_read).toBe(false);
    expect(useNotificationStore.getState().activeToast).toBeNull();
  });

  it("preserves a notification marked read while fetchNotifications is in flight", async () => {
    let resolveList!: (res: Response) => void;
    const listPromise = new Promise<Response>((resolve) => {
      resolveList = resolve;
    });
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/unread-count")) return Response.json({ unread_count: 2 });
      if (url.includes("/read")) return Response.json(makeItem("r1", { is_read: true }));
      return listPromise;
    });
    vi.stubGlobal("fetch", fetchMock);
    useAuthStore.setState({
      user: {
        id: "user-1",
        name: "Asha",
        email: "asha@example.com",
        role: "user",
        ageGroup: "18+",
        language: "en",
        onboardingComplete: true,
      },
      token: "tok",
      isAuthenticated: true,
    });
    useNotificationStore.setState({
      notifications: [makeItem("r1"), makeItem("r2")],
      unreadCount: 2,
    });

    const fetchDone = useNotificationStore.getState().fetchNotifications();
    await useNotificationStore.getState().markAsRead("r1");
    resolveList(Response.json([makeItem("r1"), makeItem("r2")]));
    await fetchDone;

    expect(useNotificationStore.getState().notifications.find((n) => n.id === "r1")?.is_read).toBe(true);
    expect(useNotificationStore.getState().unreadCount).toBe(1);
  });
});
