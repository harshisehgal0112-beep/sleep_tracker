import type {
  AnalyticsSummary,
  ChatMessage,
  JournalEntry,
  LifestyleRecord,
  MoodRecord,
  RoutineCompletionLog,
  RoutineItem,
  SleepChallenge,
  SleepDNAProfile,
  SleepNotification,
  SleepRecord,
  SleepSimulation,
  SleepUniverseState,
  UserPreferences,
  UserProfile,
} from '../shared/types';

// Session token lives strictly in JS memory (never localStorage/sessionStorage).
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  let parsedOk = true;
  if (text) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') {
        data = parsed as Record<string, unknown>;
      } else {
        parsedOk = false;
      }
    } catch {
      parsedOk = false;
    }
  }
  if (!res.ok) {
    const msg =
      typeof data.error === 'string'
        ? data.error
        : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  if (!parsedOk) {
    throw new Error('Unexpected non-JSON response from server.');
  }
  return data as T;
}

export const api = {
  // Auth
  register: (payload: {
    displayName: string;
    email: string;
    password: string;
    ageRange: string;
    timezone: string;
  }) =>
    apiFetch<{ token: string; user: UserProfile; welcomeMessage: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    apiFetch<{ token: string; user: UserProfile; welcomeMessage: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  demoLogin: () =>
    apiFetch<{ token: string; user: UserProfile; welcomeMessage: string }>('/api/auth/demo', {
      method: 'POST',
    }),

  forgotPassword: (email: string) =>
    apiFetch<{ message: string; previewResetCode: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (payload: { email: string; code: string; newPassword: string }) =>
    apiFetch<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  updateProfile: (payload: Partial<UserProfile>) =>
    apiFetch<{ user: UserProfile }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Sleep Records
  getSleepRecords: () => apiFetch<{ records: SleepRecord[] }>('/api/sleep'),
  createSleepRecord: (payload: {
    sleepDate: string;
    bedAt: string;
    wakeAt: string;
    quality: string;
    notes: string;
  }) =>
    apiFetch<{ record: SleepRecord }>('/api/sleep', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSleepRecord: (
    recordId: string,
    payload: Partial<{
      sleepDate: string;
      bedAt: string;
      wakeAt: string;
      quality: string;
      notes: string;
    }>
  ) =>
    apiFetch<{ record: SleepRecord }>(`/api/sleep/${recordId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteSleepRecord: (recordId: string) =>
    apiFetch<{ ok: boolean }>(`/api/sleep/${recordId}`, { method: 'DELETE' }),

  // Analytics
  getWeeklyAnalytics: () => apiFetch<{ analytics: AnalyticsSummary }>('/api/analytics/weekly'),
  getMonthlyAnalytics: () => apiFetch<{ analytics: AnalyticsSummary }>('/api/analytics/monthly'),

  // Sleep DNA
  getSleepDNA: () => apiFetch<{ profile: SleepDNAProfile }>('/api/sleep-dna'),
  generateSleepDNA: () =>
    apiFetch<{ profile: SleepDNAProfile }>('/api/sleep-dna/generate', { method: 'POST' }),

  // Lifestyle & Sleep Detective
  getLifestyle: () =>
    apiFetch<{
      records: LifestyleRecord[];
      analysis: { pairedDaysCount: number; correlations: import('../shared/types').HabitCorrelationItem[] };
    }>('/api/lifestyle'),
  saveLifestyle: (payload: Omit<LifestyleRecord, 'recordId' | 'uid' | 'updatedAt'>) =>
    apiFetch<{ record: LifestyleRecord }>('/api/lifestyle', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteLifestyle: (recordId: string) =>
    apiFetch<{ ok: boolean }>(`/api/lifestyle/${recordId}`, { method: 'DELETE' }),
  analyzeDetectiveAI: () =>
    apiFetch<{
      analysis: { pairedDaysCount: number; correlations: import('../shared/types').HabitCorrelationItem[] };
      aiInsights: { overview: string; experiments: string[]; cautionNote: string };
    }>('/api/sleep-detective/analyze', { method: 'POST' }),

  // Mood
  getMoods: () => apiFetch<{ records: MoodRecord[] }>('/api/mood'),
  saveMood: (payload: {
    date: string;
    mood: string;
    energyLevel: number;
    refreshedLevel: number;
    stressLevel: number;
  }) =>
    apiFetch<{ record: MoodRecord }>('/api/mood', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Routines
  getRoutines: () => apiFetch<{ items: RoutineItem[]; logs: RoutineCompletionLog[] }>('/api/routines'),
  addRoutineItem: (label: string) =>
    apiFetch<{ items: RoutineItem[] }>('/api/routines', {
      method: 'POST',
      body: JSON.stringify({ label }),
    }),
  toggleRoutineItem: (date: string, routineId: string) =>
    apiFetch<{ logs: RoutineCompletionLog[] }>('/api/routines/toggle', {
      method: 'POST',
      body: JSON.stringify({ date, routineId }),
    }),

  // Journal
  getJournal: () => apiFetch<{ entries: JournalEntry[] }>('/api/journal'),
  createJournal: (payload: {
    date: string;
    title: string;
    entry: string;
    dreamRecollection: string;
    eveningFeeling: string;
    morningFeeling: string;
  }) =>
    apiFetch<{ entry: JournalEntry }>('/api/journal', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateJournal: (
    entryId: string,
    payload: Partial<{
      title: string;
      entry: string;
      dreamRecollection: string;
      eveningFeeling: string;
      morningFeeling: string;
    }>
  ) =>
    apiFetch<{ entry: JournalEntry }>(`/api/journal/${entryId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteJournal: (entryId: string) =>
    apiFetch<{ ok: boolean }>(`/api/journal/${entryId}`, { method: 'DELETE' }),
  analyzeJournalAI: (explicitConsent: boolean) =>
    apiFetch<{
      analysis: {
        weeklySummary: string;
        recurringThemes: string[];
        relaxingRoutines: string[];
      };
    }>('/api/journal/analyze', {
      method: 'POST',
      body: JSON.stringify({ explicitConsent }),
    }),

  // Universe & Challenges
  getUniverse: () =>
    apiFetch<{ universe: SleepUniverseState; challenges: SleepChallenge[] }>('/api/universe'),
  selectUniverseEnvironment: (environmentId: string) =>
    apiFetch<{ universe: SleepUniverseState }>('/api/universe/environment', {
      method: 'POST',
      body: JSON.stringify({ environmentId }),
    }),
  joinChallenge: (challengeType: SleepChallenge['challengeType']) =>
    apiFetch<{ challenges: SleepChallenge[] }>('/api/challenges/join', {
      method: 'POST',
      body: JSON.stringify({ challengeType }),
    }),

  // Simulator
  getSimulations: () => apiFetch<{ simulations: SleepSimulation[] }>('/api/simulations'),
  runSimulation: (payload: {
    proposedBedtime: string;
    proposedWakeTime: string;
    targetMinutes: number;
    daysToSimulate: number;
  }) =>
    apiFetch<{
      simulation: SleepSimulation;
      result: {
        plannedDurationMinutes: number;
        targetDifferenceMinutes: number;
        weeklyPlannedMinutes: number;
        totalSimulatedMinutes: number;
        deltaVsHistoricalMinutes: number | null;
        schedulePreview: Array<{
          day: string;
          bedtime: string;
          wakeTime: string;
          durationHours: number;
          targetHours: number;
        }>;
      };
    }>('/api/simulator', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Notifications
  getNotifications: () => apiFetch<{ notifications: SleepNotification[] }>('/api/notifications'),
  dismissNotification: (notificationId: string) =>
    apiFetch<{ notifications: SleepNotification[] }>('/api/notifications/dismiss', {
      method: 'POST',
      body: JSON.stringify({ notificationId }),
    }),

  // Preferences
  getPreferences: () => apiFetch<{ preferences: UserPreferences }>('/api/preferences'),
  updatePreferences: (payload: Partial<UserPreferences>) =>
    apiFetch<{ preferences: UserPreferences }>('/api/preferences', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // AI Coach
  getChatHistory: () => apiFetch<{ messages: ChatMessage[] }>('/api/ai/chat'),
  clearChatHistory: () => apiFetch<{ ok: boolean }>('/api/ai/chat', { method: 'DELETE' }),
  sendChatMessage: (message: string) =>
    apiFetch<{ reply: ChatMessage; messages: ChatMessage[] }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  getDailyInsight: () =>
    apiFetch<{
      insight: {
        headline: string;
        observation: string;
        suggestion: string;
        roleFocus: string;
      };
    }>('/api/ai/daily-insight', { method: 'POST' }),
  getWeeklyAISummary: () =>
    apiFetch<{
      summary: {
        summary: string;
        highlights: string[];
        focusAreas: string[];
        suggestedExperiment: string;
      };
    }>('/api/ai/weekly-summary', { method: 'POST' }),
};
