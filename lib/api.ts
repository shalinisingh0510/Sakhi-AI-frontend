import { localDate as currentLocalDate } from "./local-date";
import { useAuthStore, type User } from "./auth-store";
import { ApiError } from "./api-config";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
}


export interface AuthResponse {
  user: User;
  access_token: string;
  refresh_token?: string;
}

export interface ChatResponse {
  reply: string;
  sessionId: string;
}

let renewal: { token: string; promise: Promise<string> } | undefined;

function renew(token: string, refresh: string) {
  if (renewal?.token === token) return renewal.promise;
  const promise = request<AuthResponse>("/auth/refresh", {
    method: "POST", body: { refresh_token: refresh },
  }).then((session) => {
    if (useAuthStore.getState().token !== token) throw new ApiError("Session changed.");
    useAuthStore.setState({ token: session.access_token, refreshToken: session.refresh_token ?? null });
    return session.access_token;
  }).catch((error) => {
    if (error.status === 401 && useAuthStore.getState().token === token) useAuthStore.getState().logout();
    throw error;
  }).finally(() => {
    if (renewal?.token === token) renewal = undefined;
  });
  renewal = { token, promise };
  return promise;
}

function getNetworkErrorMessage(): string {
  if (typeof document !== "undefined") {
    const isMarathiCookie = /(?:^|;\s*)NEXT_LOCALE=mr(?:;|$)/.test(document.cookie);
    const isMarathiPath =
      typeof window !== "undefined" &&
      (window.location.pathname === "/mr" || window.location.pathname.startsWith("/mr/"));
    if (isMarathiCookie || isMarathiPath) {
      return "सर्व्हरशी संपर्क साधता आला नाही. कृपया तुमचे कनेक्शन तपासा.";
    }
  }
  return "Unable to reach the server. Check your connection.";
}

export async function request<T>(endpoint: string, options: RequestOptions = {}, retry = true): Promise<T> {
  const { method = "GET", body, token } = options;

  const initial = useAuthStore.getState();
  const multipart = body instanceof FormData;
  const headers: Record<string, string> = multipart ? {} : { "Content-Type": "application/json" };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${endpoint}`, {
      method,
      headers,
      body: multipart ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(getNetworkErrorMessage());
  }

  if (token && token === initial.token) {
    const current = useAuthStore.getState();
    if (initial.user?.id !== current.user?.id) throw new ApiError("Session changed.");
    if (res.status === 401 && retry) {
      if (current.token && current.token !== token) return request<T>(endpoint, { ...options, token: current.token }, false);
      if (current.refreshToken) {
        const next = await renew(token, current.refreshToken);
        return request<T>(endpoint, { ...options, token: next }, false);
      }
      current.logout();
    }
  }
  if (res.status === 204 || res.status === 205) return undefined as T;
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
    let errorMsg = errorData.message;
    if (typeof errorData.detail === "string") {
      errorMsg = errorData.detail;
    } else if (Array.isArray(errorData.detail) && errorData.detail.length > 0) {
      errorMsg = errorData.detail
        .map((d: unknown) => {
          if (typeof d === "object" && d !== null) {
            const item = d as Record<string, unknown>;
            return typeof item.msg === "string" ? item.msg : JSON.stringify(d);
          }
          return String(d);
        })
        .join(", ");
    }
    throw new ApiError(errorMsg ?? `Request failed (${res.status})`, res.status);
  }

  const data = await res.json() as T;
  if (token && token === initial.token && useAuthStore.getState().user?.id !== initial.user?.id) {
    throw new ApiError("Session changed.");
  }
  return data;
}

export const authApi = {
  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: { email, password },
    }),

  register: (name: string, email: string, password: string, preferred_language?: string) =>
    request<AuthResponse>("/auth/register", {
      method: "POST",
      body: { name, email, password, ...(preferred_language ? { preferred_language } : {}) },
    }),

  loginWithGoogle: (data: { credential: string }) =>
    request<AuthResponse>("/auth/google", {
      method: "POST",
      body: data,
    }),

  resetPassword: (token: string, password: string) =>
    request<void>("/auth/reset-password", { method: "POST", body: { token, password } }),

  forgotPassword: (email: string) =>
    request<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: { email },
    }),

  updateProfile: async (token: string, data: { name?: string; preferred_language?: string }) => {
    const res = await request<Record<string, unknown>>("/auth/me", {
      method: "PATCH",
      body: data,
      token,
    });
    return { user: res as unknown as User };
  },

  createAnonymous: (preferred_language = "english") =>
    request<AuthResponse>("/auth/anonymous", {
      method: "POST",
      body: { preferred_language },
    }),

  restoreAnonymous: (recovery_key: string) =>
    request<AuthResponse>("/auth/anonymous/restore", {
      method: "POST",
      body: { recovery_key },
    }),

  convertAnonymous: (data: { email: string; password: string; name: string }, token: string) =>
    request<AuthResponse>("/auth/anonymous/convert", {
      method: "POST",
      body: data,
      token,
    }),
};

export interface Citation {
  id?: string;
  source: string;
  text?: string;
  url?: string;
}

export interface ApiMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  created_at: string;
}

export interface ConversationSummary {
  id: string;
  user_id: string;
  title: string;
  preferred_language: string;
  message_count: number;
  created_at: string;
  updated_at: string;
}

export interface ApiConversationDetail {
  conversation: ConversationSummary;
  messages: ApiMessage[];
}

export const conversationApi = {
  getConversations: (token: string, offset: number = 0, limit: number = 20) =>
    request<ConversationSummary[]>(`/conversations?offset=${offset}&limit=${limit}`, { token }),

  getConversation: (conversationId: string, token: string) =>
    request<ApiConversationDetail>(`/conversations/${conversationId}`, { token }),

  createConversation: (initialMessage: string, token: string, mode: "text" | "voice" = "text", language: string = "english") =>
    request<ApiConversationDetail>("/conversations", {
      method: "POST",
      body: { initial_message: initialMessage, mode, preferred_language: language },
      token,
    }),

  sendMessage: (conversationId: string, message: string, token: string, mode: "text" | "voice" = "text", language?: string) =>
    request<ApiConversationDetail>(`/conversations/${conversationId}/messages`, {
      method: "POST",
      body: { message, mode, ...(language ? { preferred_language: language } : {}) },
      token,
    }),
};

export const chatApi = {
  // Legacy chatApi mapped to conversationApi
  sendMessage: async (content: string, sessionId: string | null, token: string, mode: "text" | "voice" = "text", language: string = "english") => {
    let res: ApiConversationDetail;
    if (!sessionId) {
      res = await conversationApi.createConversation(content, token, mode, language);
    } else {
      res = await conversationApi.sendMessage(sessionId, content, token, mode, language);
    }
    const messages = res.messages || [];
    const lastMsg = messages[messages.length - 1];
    return {
      reply: lastMsg ? lastMsg.content : "",
      sessionId: res.conversation.id
    } as ChatResponse;
  },
  transcribeVoice: async (audioBlob: Blob, token: string, language?: string) => {
    const formData = new FormData();
    formData.append("file", audioBlob, audioBlob.type.includes("mp4") ? "recording.mp4" : "recording.webm");
    if (language) {
      formData.append("language", language);
    }
    return request<{ text: string; language: string }>("/chat/voice/transcribe", {
      method: "POST",
      body: formData,
      token,
    });
  },
};

/* eslint-disable @typescript-eslint/no-explicit-any */
export const learnApi = {
  // Progress Center Endpoints — typed generically to avoid forward-reference issues
  // Actual shape: { completed_lessons, videos_watched, articles_read, continue_learning, streak, badges }
  getLearningSummary: (token: string) =>
    request<Record<string, unknown>>("/learning/progress/summary", { token }),

  // Actual shape: { items: LearningHistoryItem[], total, page, page_size }
  getLearningHistory: (token: string) =>
    request<{ items: Record<string, unknown>[]; total: number; page: number; page_size: number }>("/learning/history", { token }),

  // Actual shape: { items: LearningContent[], total, page, page_size }
  getLearningBookmarks: (token: string) =>
    request<{ items: Record<string, unknown>[]; total: number; page: number; page_size: number }>("/learning/bookmarks", { token }),

  toggleBookmark: (contentId: string, token: string) =>
    request<{ saved: boolean }>(`/learning/${contentId}/bookmark`, {
      method: "POST",
      token,
    }),
};
export interface CurrentCycleResponse {
  needs_period_review?: boolean;
  current_cycle_day?: number;
  latest_period_start?: string;
  data_quality: string;
  completed_cycles_count: number;
  estimated_next_period?: { date: string; confidence: string; algorithm_version: string };
  estimated_ovulation?: { date: string; confidence: string; algorithm_version: string };
  estimated_fertile_window?: { start: string; end: string; confidence: string; algorithm_version: string };
  irregularity_observation?: string;
}

export interface CycleStatisticsResponse {
  average_cycle_length?: number;
  average_period_duration?: number;
  shortest_cycle?: number;
  longest_cycle?: number;
  cycle_variability_days?: number;
  completed_cycles: number;
  has_irregular_pattern: boolean;
  irregularity_observation?: string;
}

export interface PeriodLogResponse {
  id: string;
  health_profile_id: string;
  start_date: string;
  end_date?: string;
  flow: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface MenstrualCycleResponse {
  id: string;
  health_profile_id: string;
  cycle_start_date: string;
  cycle_end_date?: string;
  cycle_length_days?: number;
  period_duration_days?: number;
  is_complete: boolean;
  created_at: string;
  updated_at: string;
}

export interface CycleCalendarDay {
  period_id?: string | null;
  period_start?: string | null;
  period_end?: string | null;
  symptom_codes?: string[];
  date: string;
  is_period_day: boolean;
  is_today: boolean;
  is_estimated_period: boolean;
  is_estimated_ovulation: boolean;
  is_estimated_fertile: boolean;
  flow?: string | null;
  aria_label: string;
}

export interface CycleCalendarResponse {
  year: number;
  month: number;
  days: CycleCalendarDay[];
}

export const cycleApi = {
  getCurrentCycle: (token: string) =>
    request<CurrentCycleResponse>(`/cycles/current?local_date=${currentLocalDate()}`, { token }),

  getStatistics: (token: string) =>
    request<CycleStatisticsResponse>("/cycles/statistics", { token }),

  listCycles: (token: string, limit: number = 12) =>
    request<MenstrualCycleResponse[]>(`/cycles?limit=${limit}`, { token }),

  listPeriods: (token: string) =>
    request<PeriodLogResponse[]>("/cycles/periods", { token }),

  getCalendar: (token: string, year: number, month: number) =>
    request<CycleCalendarResponse>(`/cycles/calendar?year=${year}&month=${month}`, { token }),

  logPeriod: (token: string, data: { start_date: string; end_date?: string; flow?: string; notes?: string }) =>
    request<PeriodLogResponse>("/cycles/periods", {
      method: "POST",
      body: { ...data, time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      token,
    }),

  updatePeriod: (token: string, logId: string, data: { end_date?: string | null; flow?: string; notes?: string }) =>
    request<PeriodLogResponse>(`/cycles/periods/${logId}`, {
      method: "PATCH",
      body: { ...data, time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      token,
    }),

  deletePeriod: (token: string, logId: string) =>
    request<void>(`/cycles/periods/${logId}`, {
      method: "DELETE",
      token,
    }),
};

// ---------------------------------------------------------------------------
// Wellness API (Phase 3)
// ---------------------------------------------------------------------------

export interface SymptomLogCreate {
  symptom_code: string;
  category: string;
  severity: string;
  start_date: string;
  end_date?: string;
  notes?: string;
}

export interface SymptomLogResponse extends SymptomLogCreate {
  id: string;
  health_profile_id: string;
  cycle_id?: string;
  cycle_day?: number;
  created_at: string;
  updated_at: string;
}

export interface DailyCheckInResponse {
  log_date: string;
  mood?: {
    id: string;
    mood_code: string;
    intensity: string;
    notes?: string;
  };
  energy?: {
    id: string;
    energy_level: string;
    notes?: string;
  };
  symptoms: SymptomLogResponse[];
}

export interface DashboardProfileSnapshot {
  ai_health_personalization_enabled?: boolean;
  is_complete: boolean;
  mode: string;
}

export interface TodaySnapshot {
  check_in_completed: boolean;
  mood?: string;
  energy?: string;
  symptoms_count: number;
  symptoms: { symptom_code: string; severity: string }[];
}

export interface CycleSnapshot {
  cycle_day?: number;
  next_period?: string;
  ovulation?: string;
  confidence?: string;
}

export interface WellnessTrendsSnapshot {
  symptom_days_last_30: number;
  check_ins_last_7: number;
  check_ins_last_30: number;
}

export interface TrackingStatusSnapshot {
  check_in_status: string;
  cycle_status: string;
  symptoms_status: string;
}

export interface WellnessDashboardResponse {
  date: string;
  profile: DashboardProfileSnapshot;
  today: TodaySnapshot;
  cycle: CycleSnapshot;
  trends: WellnessTrendsSnapshot;
  tracking_status: TrackingStatusSnapshot;
}

export const wellnessApi = {
  getDashboard: (token: string, localDate = currentLocalDate()) => {
    const url = localDate ? `/wellness/dashboard?local_date=${localDate}` : "/wellness/dashboard";
    return request<WellnessDashboardResponse>(url, { token });
  },

  getTodayCheckIn: (token: string, date = currentLocalDate()) =>
    request<DailyCheckInResponse>(`/wellness/check-in/today?local_date=${date}`, { token }),

  submitCheckIn: (token: string, data: Record<string, unknown>) =>
    request<DailyCheckInResponse>("/wellness/check-in", {
      method: "POST",
      body: data,
      token,
    }),

  listSymptoms: (token: string, limit: number = 50, offset: number = 0) =>
    request<SymptomLogResponse[]>(`/wellness/symptoms?limit=${limit}&offset=${offset}`, { token }),
    
  deleteSymptom: (token: string, logId: string) =>
    request<void>(`/wellness/symptoms/${logId}`, {
      method: "DELETE",
      token,
    }),
};

export interface HealthProfileData {
  id: string;
  user_id: string;
  date_of_birth: string;
  biological_sex: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  activity_level: string;
  diet_type: string;
  food_allergies: string[];
  dietary_restrictions: string[];
  cycle_tracking_enabled: boolean;
  nutrition_tracking_enabled: boolean;
  activity_tracking_enabled: boolean;
  ai_health_personalization_enabled: boolean;
  age_band: string;
  is_health_hub_allowed: boolean;
  created_at: string;
  updated_at: string;
}

export interface HealthProfileCreate {
  date_of_birth: string;
  biological_sex?: string | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  activity_level: string;
  diet_type: string;
  food_allergies?: string[];
  dietary_restrictions?: string[];
  cycle_tracking_enabled?: boolean;
  nutrition_tracking_enabled?: boolean;
  activity_tracking_enabled?: boolean;
  ai_health_personalization_enabled?: boolean;
}

export interface HealthCondition {
  id: string;
  user_id: string;
  condition_code: string;
  display_name: string;
  status: string;
  reported_at: string;
  created_at: string;
}

export const healthApi = {
  ping: () => request<{ status: string }>("/health"),

  getProfile: (token: string) =>
    request<HealthProfileData>("/health-profile", { token }),

  createProfile: (data: HealthProfileCreate, token: string) =>
    request<HealthProfileData>("/health-profile", {
      method: "POST",
      body: data,
      token,
    }),

  updateProfile: (data: Partial<HealthProfileCreate>, token: string) =>
    request<HealthProfileData>("/health-profile", {
      method: "PATCH",
      body: data,
      token,
    }),

  getConditions: (token: string) =>
    request<HealthCondition[]>("/health-profile/conditions", { token }),

  addCondition: (
    data: { condition_code: string; display_name: string; notes?: string },
    token: string
  ) =>
    request<HealthCondition>("/health-profile/conditions", {
      method: "POST",
      body: data,
      token,
    }),

  removeCondition: (conditionId: string, token: string) =>
    request<void>(`/health-profile/conditions/${conditionId}`, {
      method: "DELETE",
      token,
    }),

  updatePermissions: (
    data: {
      cycle_tracking_enabled?: boolean;
      nutrition_tracking_enabled?: boolean;
      activity_tracking_enabled?: boolean;
      ai_health_personalization_enabled?: boolean;
    },
    token: string
  ) =>
    request<HealthProfileData>("/health-profile/permissions", {
      method: "PATCH",
      body: data,
      token,
    }),
};

// ---------------------------------------------------------------------------
// Nutrition API (Phase 5)
// ---------------------------------------------------------------------------

export interface NutritionFacts {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
}

export interface FoodServingOptionResponse {
  id: string;
  food_id: string;
  serving_label: string;
  quantity_grams: number;
  is_default: boolean;
  sort_order: number;
}

export interface FoodSearchResultResponse {
  id: string;
  name_en: string;
  name_hi: string | null;
  category: string;
  diet_type: string;
  calories_per_100g: number;
  data_quality: string;
  default_serving_label: string | null;
  default_serving_grams: number | null;
  allergen_warnings: string[];
  is_diet_compatible: boolean;
}

export interface FoodSearchResponse {
  results: FoodSearchResultResponse[];
  total_count: number;
  page: number;
  page_size: number;
  query: string | null;
}

export interface FoodDetailResponse {
  id: string;
  name_en: string;
  name_hi: string | null;
  name_regional: string | null;
  category: string;
  cuisine: string | null;
  diet_type: string;
  search_aliases: string[];
  calories_per_100g: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
  iron_mg: number | null;
  calcium_mg: number | null;
  folate_mcg: number | null;
  data_quality: string;
  data_source: string | null;
  is_active: boolean;
  serving_options: FoodServingOptionResponse[];
  allergen_warnings: string[];
  is_diet_compatible: boolean;
}

export interface NutritionLogItemResponse {
  id: string;
  nutrition_log_id: string;
  food_id: string;
  serving_option_id: string | null;
  quantity_servings: number;
  quantity_grams: number;
  food_name_snapshot: string;
  calories_snapshot: number;
  protein_snapshot: number;
  carbs_snapshot: number;
  fat_snapshot: number;
  fiber_snapshot: number;
  created_at: string;
  updated_at: string;
}

export interface MealSummaryResponse {
  meal_type: string;
  items: NutritionLogItemResponse[];
  subtotal: NutritionFacts;
}

export interface DailyNutritionResponse {
  log_date: string;
  meals: MealSummaryResponse[];
  total: NutritionFacts;
  foods_logged_count: number;
  is_empty: boolean;
}

export interface NutritionHistoryEntry {
  log_date: string;
  total: NutritionFacts;
  foods_logged_count: number;
}

export interface NutritionHistoryResponse {
  entries: NutritionHistoryEntry[];
  start_date: string;
  end_date: string;
}

export interface NutritionLogItemCreate {
  food_id: string;
  serving_option_id?: string;
  quantity_servings: number;
  quantity_grams_override?: number;
  meal_type: "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK" | "OTHER";
  log_date: string;
}

export interface NutritionLogItemUpdate {
  serving_option_id?: string;
  quantity_servings?: number;
  quantity_grams_override?: number;
  meal_type?: "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK" | "OTHER";
  log_date?: string;
}

export const nutritionApi = {
  searchFoods: (
    token: string,
    params: { q?: string; category?: string; diet_type?: string; page?: number; page_size?: number }
  ) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.category) qs.set("category", params.category);
    if (params.diet_type) qs.set("diet_type", params.diet_type);
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    return request<FoodSearchResponse>(`/nutrition/foods?${qs.toString()}`, { token });
  },

  getFoodDetail: (token: string, foodId: string) =>
    request<FoodDetailResponse>(`/nutrition/foods/${foodId}`, { token }),

  logFood: (token: string, data: NutritionLogItemCreate) =>
    request<NutritionLogItemResponse>("/nutrition/logs", {
      method: "POST",
      body: data,
      token,
    }),

  getTodaySummary: (token: string, localDate?: string) => {
    const url = localDate
      ? `/nutrition/logs/today?local_date=${localDate}`
      : "/nutrition/logs/today";
    return request<DailyNutritionResponse>(url, { token });
  },

  getHistory: (token: string, startDate?: string, endDate?: string) => {
    const qs = new URLSearchParams();
    if (startDate) qs.set("start_date", startDate);
    if (endDate) qs.set("end_date", endDate);
    return request<NutritionHistoryResponse>(`/nutrition/logs/history?${qs.toString()}`, { token });
  },

  updateLogItem: (token: string, itemId: string, data: NutritionLogItemUpdate) =>
    request<NutritionLogItemResponse>(`/nutrition/logs/items/${itemId}`, {
      method: "PATCH",
      body: data,
      token,
    }),

  deleteLogItem: (token: string, itemId: string) =>
    request<void>(`/nutrition/logs/items/${itemId}`, {
      method: "DELETE",
      token,
    }),
};

// --- Activity API (Phase 6/7) ---

export interface ActivityResponse {
  id: string;
  health_profile_id: string;
  activity_date: string;
  activity_type: string;
  duration_minutes: number;
  intensity: string;
  distance_km: number | null;
  steps: number | null;
  estimated_calories_burned: number;
  source: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityCreate {
  activity_date: string;
  activity_type: string;
  duration_minutes: number;
  intensity?: string;
  distance_km?: number | null;
  steps?: number | null;
  notes?: string | null;
}

export interface ActivityDailySummary {
  activity_date: string;
  total_duration_minutes: number;
  total_estimated_calories_burned: number;
  total_steps: number | null;
  activities: ActivityResponse[];
}

export const activityApi = {
  addActivity: (token: string, data: ActivityCreate) =>
    request<ActivityResponse>("/activity", {
      method: "POST",
      body: data,
      token,
    }),
  deleteActivity: (token: string, activityId: string) =>
    request<void>(`/activity/${activityId}`, {
      method: "DELETE",
      token,
    }),
};

// --- Energy API (Phase 6/7) ---

export interface EnergySummaryResponse {
  target_date: string;
  calories_consumed: number | null;
  estimated_bmr: number | null;
  activity_calories_burned: number;
  total_estimated_expenditure: number | null;
  energy_balance: number | null;
  calculation_status: "SUCCESS" | "INSUFFICIENT_DATA" | "TEEN_RESTRICTED";
  activity_summary: ActivityDailySummary;
}

export const energyApi = {
  getTodaySummary: (token: string, localDate?: string) => {
    const url = localDate ? `/energy/today?target_date=${localDate}` : "/energy/today";
    return request<EnergySummaryResponse>(url, { token });
  },
};

// --- Longitudinal API (Phase 8) ---

export interface WellnessTrend {
  domain: string;
  metric: string;
  direction: "INCREASING" | "DECREASING" | "STABLE" | "VARIABLE" | "INSUFFICIENT_DATA";
  current_value: number | null;
  previous_value: number | null;
  unit: string | null;
  confidence: "LOW" | "MEDIUM" | "HIGH" | "INSUFFICIENT_DATA";
}

export interface TrackingCompleteness {
  overall_score: number;
  domain_scores: Record<string, number>;
  days_in_range: number;
}

export interface LongitudinalTrendsResponse {
  date_range: string;
  trends: WellnessTrend[];
  completeness: TrackingCompleteness;
}

export interface SymptomPattern {
  period_occurrences?: number | null;
  periods_observed?: number | null;
  symptom_code: string;
  occurrences: number;
  confidence: "LOW" | "MEDIUM" | "HIGH" | "INSUFFICIENT_DATA";
  cycle_correlation: string | null;
}

export interface LongitudinalPatternsResponse {
  date_range: string;
  symptom_patterns: SymptomPattern[];
}

export const longitudinalApi = {
  getTrends: (token: string, timeRange: string = "30d") =>
    request<LongitudinalTrendsResponse>(`/wellness/trends?time_range=${timeRange}`, { token }),
  getPatterns: (token: string, timeRange: string = "90d") =>
    request<LongitudinalPatternsResponse>(`/wellness/patterns?time_range=${timeRange}`, { token }),
};

// --- Learning API (Phase 3 + 4) ---

export type ContentType = "VIDEO" | "ARTICLE" | "POST" | "TUTORIAL";
export type SourceType = "YOUTUBE" | "PRIVATE_VIDEO" | "INTERNAL" | "INSTAGRAM";
export type ContentStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED" | "UNDER_REVIEW" | "MEDICALLY_REVIEWED" | "NEEDS_REVIEW" | "RESEARCHED" | "FACT_CHECKED" | "READY_FOR_REVIEW" | "ADMIN_APPROVED";
export type Audience = "ALL" | "TEEN" | "ADULT";

export interface ArticleSource {
  name: string;
  url?: string;
}

export interface ArticleSection {
  heading: string;
  content: string;
}

export interface ArticleFAQ {
  question: string;
  answer: string;
}

export interface ArticleMythFact {
  myth: string;
  fact: string;
}

export interface StructuredArticleBody {
  tldr?: string;
  introduction?: string;
  sections?: ArticleSection[];
  myths_vs_facts?: ArticleMythFact[];
  faqs?: ArticleFAQ[];
  key_takeaways?: string[];
  medical_disclaimer?: string;
  sources?: ArticleSource[];
  keywords?: string[];
}

export interface ContentBlock {
  type: "heading" | "paragraph" | "image" | "video" | "important_box" | "list" | "callout" | "text" | "bullet_list" | "numbered_list" | "warning" | "tip" | "myth_fact" | "faq" | "comparison";
  text?: string;
  heading?: string;
  content?: string;
  order?: number;
  url?: string;
  media_file_id?: string;
  caption?: string;
}

export interface Subtopic {
  id: string;
  topic_id: string;
  name: string;
  slug: string;
  description?: string;
  display_order: number;
  is_active: boolean;
}

export interface Topic {
  id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  display_order: number;
  is_active: boolean;
  subtopics: Subtopic[];
}

export interface TopicsListResponse {
  items: Topic[];
  total: number;
}

export interface LearningContent {
  id: string;
  title: string;
  description?: string;
  content_type: ContentType;
  source_type: SourceType;
  media_url?: string;
  media_file_id?: string;
  thumbnail_file_id?: string;
  thumbnail_url?: string;
  media_file_url?: string;
  body?: ContentBlock[] | StructuredArticleBody;
  category: string;
  tags: string[];
  language: string;
  is_featured: boolean;
  status: ContentStatus;
  duration_minutes: number;
  author_id: string;
  // Phase 1: Topic taxonomy
  topic_id?: string;
  subtopic_id?: string;
  audience: Audience;
  featured_rank?: number;
  translation_group_id?: string;
  created_at: string;
  updated_at: string;
  published_at?: string;
  is_short_form?: boolean;
  // Phase 8: Medical Trust
  medical_review_status?: string;
  medical_reviewer_id?: string;
  medical_reviewed_at?: string;
  // Phase 10: Sponsorship
  sponsor_id?: string;
  sponsor?: Sponsor;
}

export interface Sponsor {
  id: string;
  name: string;
  logo_url?: string;
  website?: string;
  description?: string;
  status: string;
}

export interface AffiliateProduct {
  id: string;
  partner_id: string;
  name: string;
  description?: string;
  image_url?: string;
  url: string;
  disclosure_text?: string;
  status: string;
}

export interface AdPlacementConfig {
  id: string;
  placement: string;
  provider: string;
  is_enabled: boolean;
  audience_policy: string;
  config_json?: Record<string, unknown>;
}

export interface AdConfigPublicResponse {
  ads_enabled: boolean;
  provider: string;
  publisher_id?: string;
  network_id?: string;
  placements: Record<string, AdPlacementConfig>;
}

export const monetizationApi = {
  getAdConfig: (token?: string) =>
    request<AdConfigPublicResponse>("/monetization/ad-config", { token }),

  getSponsors: (token?: string) =>
    request<Sponsor[]>("/monetization/sponsors", { token }),

  getAffiliateProducts: (token?: string) =>
    request<AffiliateProduct[]>("/monetization/affiliate-products", { token }),
}

export interface RecommendationResponse {
  content: LearningContent;
  reason: string;
  score: number;
}

export interface RecommendationListResponse {
  items: RecommendationResponse[];
  total: number;
  page: number;
  page_size: number;
}

export interface LearningModuleItem {
  id: string;
  module_id: string;
  content_id: string;
  display_order: number;
  is_required: boolean;
  content: LearningContent;
}

export interface LearningModule {
  id: string;
  path_id: string;
  title: string;
  description?: string;
  display_order: number;
  items: LearningModuleItem[];
}

export interface LearningPath {
  id: string;
  title: string;
  slug: string;
  description?: string;
  thumbnail_url?: string;
  topic_id: string;
  language: string;
  audience: Audience;
  status: ContentStatus;
  display_order: number;
  is_featured: boolean;
  modules: LearningModule[];
  created_at: string;
  updated_at: string;
  published_at?: string;
}

export interface LearningPathListResponse {
  items: LearningPath[];
  total: number;
  page: number;
  page_size: number;
}

export interface LearningPathProgressResponse {
  path_id: string;
  completed_content: number;
  total_content: number;
  progress_percent: number;
  module_progress: Record<string, { completed: number; total: number }>;
}


export interface LearningProgress {
  user_id: string;
  content_id: string;
  completed: boolean;
  watch_time_seconds: number;
  progress_percent: number;
  last_accessed_at: string;
  completed_at?: string;
}

export interface LearningSummary {
  completed_lessons: number;
  learning_minutes: number;
  videos_watched: number;
  articles_read: number;
  continue_learning?: LearningContent;
  streak?: { current: number; longest: number };
  badges?: { key: string; earned_at: string }[];
}

export interface LearningContentListResponse {
  items: LearningContent[];
  total: number;
  page: number;
  page_size: number;
}

export interface LearningContentCreateInput {
  title: string;
  description?: string;
  content_type: ContentType;
  source_type: SourceType;
  media_url?: string;
  media_file_id?: string;
  thumbnail_file_id?: string;
  body?: ContentBlock[];
  category: string;
  tags?: string[];
  language?: string;
  is_featured?: boolean;
  status?: ContentStatus;
  topic_id?: string;
  subtopic_id?: string;
  audience?: string;
  duration_minutes?: number;
}

export const learningApi = {
  bookmarks: (token: string, page: number) =>
    request<LearningContentListResponse>(`/learning/bookmarks?page=${page}&page_size=100`, { token }),
  // --- Public ---
  getFeed: (
    token: string,
    params?: {
      category?: string;
      type?: string;
      search?: string;
      page?: number;
      topic_id?: string;
      subtopic_id?: string;
      audience?: string;
      language?: string;
      is_featured?: boolean;
      is_short_form?: boolean;
      limit?: number;
      page_size?: number;
    }
  ) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit || params?.page_size) qs.set("page_size", String(params.limit || params.page_size));
    if (params?.category) qs.set("category", params.category);
    if (params?.type) qs.set("content_type", params.type);
    if (params?.search) qs.set("search", params.search);
    if (params?.topic_id) qs.set("topic_id", params.topic_id);
    if (params?.subtopic_id) qs.set("subtopic_id", params.subtopic_id);
    if (params?.audience) qs.set("audience", params.audience);
    if (params?.language) qs.set("language", params.language);
    if (params?.is_featured !== undefined) qs.set("is_featured", String(params.is_featured));
    if (params?.is_short_form !== undefined) qs.set("is_short_form", String(params.is_short_form));
    return request<LearningContentListResponse>(`/learning?${qs.toString()}`, { token });
  },
  getContent: (token: string, id: string) =>
    request<LearningContent>(`/learning/${id}`, { token }),
  getRelated: (token: string, id: string) =>
    request<LearningContentListResponse>(`/learning/${id}/related`, { token }),
  getProgress: (token: string, id: string) =>
    request<LearningProgress>(`/learning/${id}/progress`, { token }),
  updateProgress: (
    token: string,
    id: string,
    data: { completed: boolean; watch_time_seconds?: number; progress_percent?: number }
  ) =>
    request<LearningProgress>(`/learning/${id}/progress`, {
      method: "POST",
      body: data,
      token,
    }),
  getSummary: (token: string) =>
    request<LearningSummary>(`/learning/progress/summary`, { token }),
    
  toggleBookmark: (contentId: string, token: string) =>
    request<{ saved: boolean }>(`/learning/${contentId}/bookmark`, {
      method: "POST",
      token,
    }),

  getRecommendations: (token: string, limit?: number, includeCompleted?: boolean, language?: string) => {
    const qs = new URLSearchParams();
    if (limit) qs.set("limit", String(limit));
    if (language) qs.set("language", language);
    if (includeCompleted !== undefined) qs.set("include_completed", String(includeCompleted));
    return request<RecommendationListResponse>(`/learning/recommendations?${qs.toString()}`, { token });
  },

  // --- Topic API (Phase 1) ---
  getTopics: (token: string) =>
    request<TopicsListResponse>(`/learning/topics`, { token }),
  getTopicBySlug: (token: string, slug: string) =>
    request<Topic>(`/learning/topics/${slug}`, { token }),
  getTopicContent: (
    token: string,
    slug: string,
    params?: { subtopic?: string; content_type?: string; language?: string; page?: number; limit?: number; page_size?: number }
  ) => {
    const qs = new URLSearchParams();
    if (params?.subtopic) qs.set("subtopic", params.subtopic);
    if (params?.content_type) qs.set("content_type", params.content_type);
    if (params?.language) qs.set("language", params.language);
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit || params?.page_size) qs.set("limit", String(params.limit || params.page_size));
    return request<LearningContentListResponse>(`/learning/topics/${slug}/content?${qs.toString()}`, { token });
  },

  // --- Learning Paths API (Phase 5) ---
  getPaths: (
    token: string,
    params?: { topic_slug?: string; language?: string; audience?: string; page?: number }
  ) => {
    const qs = new URLSearchParams();
    if (params?.topic_slug) qs.set("topic_slug", params.topic_slug);
    if (params?.language) qs.set("language", params.language);
    if (params?.audience) qs.set("audience", params.audience);
    if (params?.page) qs.set("page", String(params.page));
    return request<LearningPathListResponse>(`/learning/paths?${qs.toString()}`, { token });
  },
  getPath: (token: string, slug: string) =>
    request<LearningPath>(`/learning/paths/${slug}`, { token }),
  getPathProgress: (token: string, id: string) =>
    request<LearningPathProgressResponse>(`/learning/paths/${id}/progress`, { token }),

  // --- Admin ---
  admin: {
    list: (
      token: string,
      params?: { status?: string; content_type?: string; category?: string; search?: string; page?: number }
    ) => {
      const qs = new URLSearchParams();
      if (params?.page) qs.set("page", String(params.page));
      if (params?.status) qs.set("status", params.status);
      if (params?.content_type) qs.set("content_type", params.content_type);
      if (params?.category) qs.set("category", params.category);
      if (params?.search) qs.set("search", params.search);
      return request<LearningContentListResponse>(`/admin/learning?${qs.toString()}`, { token });
    },
    get: (token: string, id: string) =>
      request<LearningContent>(`/admin/learning/${id}`, { token }),
    create: (token: string, data: LearningContentCreateInput) =>
      request<LearningContent>(`/admin/learning`, { method: "POST", body: data, token }),
    update: (token: string, id: string, data: Partial<LearningContentCreateInput>) =>
      request<LearningContent>(`/admin/learning/${id}`, { method: "PATCH", body: data, token }),
    publish: (token: string, id: string) =>
      request<LearningContent>(`/admin/learning/${id}/publish`, { method: "POST", token }),
    archive: (token: string, id: string) =>
      request<LearningContent>(`/admin/learning/${id}/archive`, { method: "POST", token }),
    delete: (token: string, id: string) =>
      request<void>(`/admin/learning/${id}`, { method: "DELETE", token }),
      
    // Taxonomy Admin
    createTopic: (token: string, data: any) =>
      request<Topic>(`/admin/learning/topics`, { method: "POST", body: data, token }),
    updateTopic: (token: string, id: string, data: any) =>
      request<Topic>(`/admin/learning/topics/${id}`, { method: "PUT", body: data, token }),
    createSubtopic: (token: string, topicId: string, data: any) =>
      request<any>(`/admin/learning/topics/${topicId}/subtopics`, { method: "POST", body: data, token }),
    updateSubtopic: (token: string, id: string, data: any) =>
      request<any>(`/admin/learning/subtopics/${id}`, { method: "PUT", body: data, token }),
      
    // Research Ingestion Admin (Phase 2)
    ingestResearch: (token: string, url: string) =>
      request<any>(`/admin/research/ingest`, { method: "POST", body: { url }, token }),
    listResearch: (token: string, skip: number = 0, limit: number = 50) =>
      request<any[]>(`/admin/research?skip=${skip}&limit=${limit}`, { token }),
    getResearch: (token: string, id: string) =>
      request<any>(`/admin/research/${id}`, { token }),
      
    // Content Generation & Localization (Phase 3)
    generateFromResearch: (token: string, sourceId: string) =>
      request<any>(`/admin/research/${sourceId}/generate`, { method: "POST", token }),
    localizeContent: (token: string, contentId: string, targetLanguage: string) =>
      request<any>(`/admin/learning/${contentId}/localize`, { method: "POST", body: { target_language: targetLanguage }, token }),
    validateContent: (token: string, contentId: string) =>
      request<any>(`/admin/learning/${contentId}/validate`, { method: "POST", token }),
  },
};

// --- Media API (Phase 6) ---

export interface MediaUploadResponse {
  upload_url: string;
  storage_key: string;
  media: {
    id: string;
    filename: string;
    content_type: string;
    size_bytes: number;
    created_at: string;
  };
}

export const mediaApi = {
  generatePresignedUrl: (token: string, filename: string, content_type: string, size_bytes: number) =>
    request<MediaUploadResponse>("/media/presigned-url", {
      method: "POST",
      body: { filename, content_type, size_bytes },
      token,
    }),
  getMediaUrl: (token: string, id: string) =>
    request<{ url: string }>(`/media/${id}/url`, { token }),
};

export interface ApiNotificationItem {
  id: string;
  user_id: string;
  title: string;
  body: string;
  notification_type:
    | "announcement"
    | "lesson_completed"
    | "reminder"
    | "system"
    | "cycle_alert"
    | "ovulation_alert"
    | "energy_insight"
    | "activity_checkin"
    | "module_published"
    | "learning_tip";
  metadata: Record<string, string>;
  is_read: boolean;
  created_at: string;
  read_at?: string | null;
}

export interface EngineTickResponse {
  triggered: boolean;
  reason: string;
  next_topic: string;
  next_trigger_in_seconds: number;
  notification: ApiNotificationItem | null;
  interval_hours: number;
}

export const notificationApi = {
  list: (token: string, page: number = 1, pageSize: number = 20) =>
    request<ApiNotificationItem[]>(`/notifications?page=${page}&page_size=${pageSize}`, { token }),

  getUnreadCount: (token: string) =>
    request<{ unread_count: number }>("/notifications/unread-count", { token }),

  markRead: (token: string, id: string) =>
    request<ApiNotificationItem>(`/notifications/${id}/read`, {
      method: "PATCH",
      token,
    }),

  markAllRead: (token: string) =>
    request<{ updated_count: number }>("/notifications/read-all", {
      method: "POST",
      token,
    }),

  deleteNotification: (token: string, id: string) =>
    request<void>(`/notifications/${id}`, {
      method: "DELETE",
      token,
    }),

  engineTick: (token: string, topic?: string, force: boolean = false) =>
    request<EngineTickResponse>("/notifications/engine/tick", {
      method: "POST",
      body: { topic, force },
      token,
    }),

  publishModule: (
    token: string,
    data: { module_title: string; module_id: string; category?: string; summary?: string }
  ) =>
    request<ApiNotificationItem[]>("/notifications/engine/publish-module", {
      method: "POST",
      body: data,
      token,
    }),

  getEngineStatus: (token: string) =>
    request<{
      engine_active: boolean;
      cadence_hours: number;
      supported_topics: string[];
      next_scheduled_topic: string;
      last_dispatched_at: string | null;
    }>("/notifications/engine/status", { token }),
};
