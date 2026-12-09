import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { formatDuration, formatTime12h } from '../src/shared/sleepEngine';
import type {
  ChatMessage,
  HabitCorrelationItem,
  JournalEntry,
  LifestyleRecord,
  SleepRecord,
  UserPreferences,
  UserProfile,
} from '../src/shared/types';

export class AiServiceError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    throw new AiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable SOMNIA AI features.',
      503
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractReadableError(err: unknown): { message: string; statusCode: number; transient: boolean } {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown AI service error');
  let parsedMessage = raw;
  let code = 502;
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const obj = JSON.parse(jsonMatch[0]) as { error?: { code?: number; message?: string; status?: string } };
      if (obj?.error?.message) parsedMessage = obj.error.message;
      if (typeof obj?.error?.code === 'number') code = obj.error.code;
    }
  } catch {
    // Keep raw message if not JSON
  }
  const lower = `${raw} ${parsedMessage}`.toLowerCase();
  const transient =
    code === 503 ||
    code === 429 ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('timeout');
  return {
    message: parsedMessage,
    statusCode: code === 503 || code === 429 ? code : 502,
    transient,
  };
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof AiServiceError) throw err;
      lastError = err;
      const info = extractReadableError(err);
      if (!info.transient || attempt === maxRetries) {
        throw new AiServiceError(
          info.transient
            ? 'SOMNIA AI is experiencing temporary high demand. Please try again in a moment.'
            : `SOMNIA AI error: ${info.message}`,
          info.statusCode
        );
      }
      const delayMs = 700 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function buildSafeContextSummary(
  sleepRecords: SleepRecord[],
  lifestyleRecords: LifestyleRecord[],
  preferences: UserPreferences,
  userProfile?: UserProfile
): string {
  const recentSleep = [...sleepRecords]
    .sort((a, b) => b.sleepDate.localeCompare(a.sleepDate))
    .slice(0, 14)
    .map((r) => ({
      date: r.sleepDate,
      bedAt: formatTime12h(r.bedAt),
      wakeAt: formatTime12h(r.wakeAt),
      duration: formatDuration(r.durationMinutes),
      durationMinutes: r.durationMinutes,
      quality: r.quality,
    }));

  const recentLifestyle = [...lifestyleRecords]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 14)
    .map((l) => ({
      date: l.date,
      screenUsage: l.screenUsage,
      caffeine: l.caffeine,
      exercise: l.exercise,
      stressLevel: l.stressLevel,
      lateNightMeal: l.lateNightMeal,
      eveningRelaxation: l.eveningRelaxation || l.meditation || l.reading,
    }));

  return JSON.stringify({
    ageRange: userProfile?.ageRange ?? 'unspecified',
    dailyTargetMinutes: preferences.targetMinutes,
    preferredSchedule: `${formatTime12h(preferences.preferredBedtime)} to ${formatTime12h(preferences.preferredWakeTime)}`,
    totalLoggedNights: sleepRecords.length,
    recentSleepLogs: recentSleep,
    recentLifestyleLogs: recentLifestyle,
  });
}

const SAFETY_POLICY = `
You are SOMNIA AI – Your Personal Sleep Companion.
You perform five roles: Sleep Analyst, Sleep Planner, Sleep Detective, Sleep Companion, and Sleep Progress Advisor.
STRICT SAFETY & ACCURACY RULES:
1. Never diagnose sleep disorders (e.g., insomnia, sleep apnea, restless leg syndrome) or claim to detect medical conditions.
2. Never replace professional medical advice; if the user mentions persistent clinical symptoms, gently suggest speaking with a healthcare professional.
3. Never claim that correlation proves causation. Use cautious phrasing like "was associated with" or "on days you logged...".
4. Never fabricate missing sleep or lifestyle statistics. If there are fewer than 3 records, state clearly that more logs are needed.
5. Keep tone peaceful, supportive, practical, and scientifically grounded. Keep responses clear and concise.
`;

export async function generateSleepCoachReply(params: {
  userProfile: UserProfile;
  preferences: UserPreferences;
  sleepRecords: SleepRecord[];
  lifestyleRecords: LifestyleRecord[];
  chatHistory: ChatMessage[];
  userMessage: string;
}): Promise<string> {
  if (!params.preferences.aiDataSharingEnabled) {
    throw new AiServiceError(
      'AI data sharing is currently disabled in your Preferences. Enable "AI Sleep Insights" in Preferences to chat with SOMNIA AI.',
      403
    );
  }

  const ai = getGeminiClient();
  const contextJson = buildSafeContextSummary(
    params.sleepRecords,
    params.lifestyleRecords,
    params.preferences,
    params.userProfile
  );

  const historyLines = params.chatHistory
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'SOMNIA AI'}: ${m.content}`)
    .join('\n');

  const prompt = `
USER SLEEP & HABIT DATA (REAL DATABASE RECORDS):
${contextJson}

RECENT CONVERSATION:
${historyLines || '(none)'}

USER QUESTION:
${params.userMessage}
`;

  return callWithRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: SAFETY_POLICY,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    const text = response.text?.trim();
    if (!text) {
      throw new AiServiceError('SOMNIA AI returned an empty response. Please try again.', 502);
    }
    return text;
  });
}

export async function generateDailyInsight(params: {
  userProfile: UserProfile;
  preferences: UserPreferences;
  sleepRecords: SleepRecord[];
  lifestyleRecords: LifestyleRecord[];
}): Promise<{
  headline: string;
  observation: string;
  suggestion: string;
  roleFocus: string;
}> {
  if (!params.preferences.aiDataSharingEnabled) {
    throw new AiServiceError('AI data sharing is disabled in Preferences.', 403);
  }
  if (params.sleepRecords.length < 3) {
    throw new AiServiceError(
      `At least 3 logged sleep sessions are required to generate an AI daily insight (currently ${params.sleepRecords.length}).`,
      400
    );
  }

  const ai = getGeminiClient();
  const contextJson = buildSafeContextSummary(
    params.sleepRecords,
    params.lifestyleRecords,
    params.preferences,
    params.userProfile
  );

  return callWithRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Analyze this user's recent sleep and lifestyle logs and produce a concise daily insight:\n${contextJson}`,
      config: {
        systemInstruction: SAFETY_POLICY,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING, description: 'Short calm headline under 10 words.' },
            observation: { type: Type.STRING, description: 'Data-grounded observation citing actual patterns.' },
            suggestion: { type: Type.STRING, description: 'One gentle, practical experiment for tonight.' },
            roleFocus: { type: Type.STRING, description: 'One of: Sleep Analyst, Sleep Planner, Sleep Detective, Sleep Progress Advisor.' },
          },
          required: ['headline', 'observation', 'suggestion', 'roleFocus'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
    return {
      headline: typeof parsed.headline === 'string' ? parsed.headline : 'Nightly Sleep Reflection',
      observation: typeof parsed.observation === 'string' ? parsed.observation : '',
      suggestion: typeof parsed.suggestion === 'string' ? parsed.suggestion : '',
      roleFocus: typeof parsed.roleFocus === 'string' ? parsed.roleFocus : 'Sleep Analyst',
    };
  });
}

export async function generateWeeklySummary(params: {
  userProfile: UserProfile;
  preferences: UserPreferences;
  sleepRecords: SleepRecord[];
  lifestyleRecords: LifestyleRecord[];
}): Promise<{
  summary: string;
  highlights: string[];
  focusAreas: string[];
  suggestedExperiment: string;
}> {
  if (!params.preferences.aiDataSharingEnabled) {
    throw new AiServiceError('AI data sharing is disabled in Preferences.', 403);
  }
  if (params.sleepRecords.length < 3) {
    throw new AiServiceError('Log at least 3 sleep sessions to generate a weekly AI summary.', 400);
  }

  const ai = getGeminiClient();
  const contextJson = buildSafeContextSummary(
    params.sleepRecords,
    params.lifestyleRecords,
    params.preferences,
    params.userProfile
  );

  return callWithRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate a weekly sleep progress summary and actionable wellness review from:\n${contextJson}`,
      config: {
        systemInstruction: SAFETY_POLICY,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
            focusAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestedExperiment: { type: Type.STRING },
          },
          required: ['summary', 'highlights', 'focusAreas', 'suggestedExperiment'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
    return {
      summary: typeof parsed.summary === 'string' ? parsed.summary : '',
      highlights: Array.isArray(parsed.highlights)
        ? parsed.highlights.filter((item): item is string => typeof item === 'string')
        : [],
      focusAreas: Array.isArray(parsed.focusAreas)
        ? parsed.focusAreas.filter((item): item is string => typeof item === 'string')
        : [],
      suggestedExperiment:
        typeof parsed.suggestedExperiment === 'string' ? parsed.suggestedExperiment : '',
    };
  });
}

export async function analyzeDetectiveWithAI(params: {
  pairedDaysCount: number;
  correlations: HabitCorrelationItem[];
  preferences: UserPreferences;
}): Promise<{
  overview: string;
  experiments: string[];
  cautionNote: string;
}> {
  if (!params.preferences.aiDataSharingEnabled) {
    throw new AiServiceError('AI data sharing is disabled in Preferences.', 403);
  }
  if (params.pairedDaysCount < 4) {
    throw new AiServiceError(
      `Sleep Detective AI needs at least 4 days with both sleep and lifestyle logs (currently ${params.pairedDaysCount}).`,
      400
    );
  }

  const ai = getGeminiClient();
  return callWithRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Synthesize these paired lifestyle-to-sleep observations carefully without claiming causation:\n${JSON.stringify(
        params.correlations
      )}`,
      config: {
        systemInstruction: SAFETY_POLICY,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overview: { type: Type.STRING },
            experiments: { type: Type.ARRAY, items: { type: Type.STRING } },
            cautionNote: { type: Type.STRING },
          },
          required: ['overview', 'experiments', 'cautionNote'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
    return {
      overview: typeof parsed.overview === 'string' ? parsed.overview : '',
      experiments: Array.isArray(parsed.experiments)
        ? parsed.experiments.filter((item): item is string => typeof item === 'string')
        : [],
      cautionNote:
        typeof parsed.cautionNote === 'string'
          ? parsed.cautionNote
          : 'Observed patterns reflect associations in your logs rather than direct causation.',
    };
  });
}

export async function analyzeJournalWithAI(params: {
  entries: JournalEntry[];
  hasExplicitConsent: boolean;
}): Promise<{
  weeklySummary: string;
  recurringThemes: string[];
  relaxingRoutines: string[];
}> {
  if (!params.hasExplicitConsent) {
    throw new AiServiceError(
      'Explicit permission is required before sending private journal entries to SOMNIA AI.',
      403
    );
  }
  if (params.entries.length === 0) {
    throw new AiServiceError('Add at least one journal entry before requesting an AI summary.', 400);
  }

  const ai = getGeminiClient();
  const payload = params.entries.slice(0, 10).map((e) => ({
    date: e.date,
    title: e.title,
    eveningFeeling: e.eveningFeeling,
    morningFeeling: e.morningFeeling,
    entry: e.entry,
    dreamRecollection: e.dreamRecollection,
  }));

  return callWithRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Summarize sleep-related themes and suggest gentle relaxing evening routines based on these private journal entries. Do NOT make psychological or medical diagnoses:\n${JSON.stringify(
        payload
      )}`,
      config: {
        systemInstruction: SAFETY_POLICY,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            weeklySummary: { type: Type.STRING },
            recurringThemes: { type: Type.ARRAY, items: { type: Type.STRING } },
            relaxingRoutines: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['weeklySummary', 'recurringThemes', 'relaxingRoutines'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
    return {
      weeklySummary: typeof parsed.weeklySummary === 'string' ? parsed.weeklySummary : '',
      recurringThemes: Array.isArray(parsed.recurringThemes)
        ? parsed.recurringThemes.filter((item): item is string => typeof item === 'string')
        : [],
      relaxingRoutines: Array.isArray(parsed.relaxingRoutines)
        ? parsed.relaxingRoutines.filter((item): item is string => typeof item === 'string')
        : [],
    };
  });
}
