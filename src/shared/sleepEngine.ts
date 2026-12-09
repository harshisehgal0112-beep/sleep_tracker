import type {
  AnalyticsSummary,
  CosmicObject,
  GardenEnvironment,
  GardenPlant,
  HabitCorrelationItem,
  LifestyleRecord,
  RoutineCompletionLog,
  SleepChallenge,
  SleepDNAProfile,
  SleepIdentityType,
  SleepNotification,
  SleepQuality,
  SleepRecord,
  SleepUniverseState,
  UserAchievement,
} from './types';

export const QUALITY_SCORES: Record<SleepQuality, number> = {
  Excellent: 5,
  Good: 4,
  Average: 3,
  Poor: 2,
  'Very Poor': 1,
};

export function isValidTimeFormat(value: string): boolean {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value);
}

export function isValidDateFormat(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function timeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h 0m`;
  return `${h}h ${m}m`;
}

export function formatTime12h(hhmm: string): string {
  if (!isValidTimeFormat(hhmm)) return hhmm;
  const [hStr, mStr] = hhmm.split(':');
  const h24 = Number(hStr);
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mStr} ${suffix}`;
}

/**
 * Calculates sleep duration in minutes from Bed At (HH:MM) and Wake At (HH:MM).
 * Automatically handles midnight crossing (e.g., 23:15 -> 07:00 = 465m).
 * Rejects identical times (0m) and durations outside (1..1440].
 */
export function calculateSleepDurationMinutes(bedAt: string, wakeAt: string): {
  valid: boolean;
  durationMinutes: number;
  crossedMidnight: boolean;
  error?: string;
} {
  if (!isValidTimeFormat(bedAt) || !isValidTimeFormat(wakeAt)) {
    return { valid: false, durationMinutes: 0, crossedMidnight: false, error: 'Please enter valid 24-hour times (HH:MM).' };
  }
  if (bedAt === wakeAt) {
    return {
      valid: false,
      durationMinutes: 0,
      crossedMidnight: false,
      error: 'Bedtime and wake-up time cannot be identical.',
    };
  }
  const bedMins = timeToMinutes(bedAt);
  const wakeMins = timeToMinutes(wakeAt);
  const crossedMidnight = wakeMins < bedMins;
  const durationMinutes = crossedMidnight ? 1440 - bedMins + wakeMins : wakeMins - bedMins;

  if (durationMinutes <= 0 || durationMinutes > 1440) {
    return {
      valid: false,
      durationMinutes: 0,
      crossedMidnight,
      error: 'Sleep duration must be greater than 0 minutes and cannot exceed 24 hours.',
    };
  }

  return { valid: true, durationMinutes, crossedMidnight };
}

/**
 * Converts bedtime HH:MM into continuous evening-centered minutes from midnight:
 * e.g. 22:00 -> -120, 23:30 -> -30, 00:30 -> +30, 02:00 -> +120.
 * Allows accurate circular averaging around midnight.
 */
export function bedtimeToCenteredMinutes(hhmm: string): number {
  const mins = timeToMinutes(hhmm);
  return mins >= 12 * 60 ? mins - 1440 : mins;
}

export function centeredMinutesToBedtime(centered: number): string {
  return minutesToTime(centered);
}

export function standardDeviation(values: number[]): number {
  if (values.length <= 1) return 0;
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export function addDaysISO(dateISO: string, deltaDays: number): string {
  const d = new Date(`${dateISO}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function calculateStreakDays(records: SleepRecord[]): number {
  if (records.length === 0) return 0;
  const uniqueDates = Array.from(new Set(records.map((r) => r.sleepDate))).sort((a, b) =>
    b.localeCompare(a)
  );
  let streak = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const expectedPrev = addDaysISO(uniqueDates[i - 1], -1);
    if (uniqueDates[i] === expectedPrev) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export function computeAnalytics(
  allRecords: SleepRecord[],
  targetMinutes: number,
  windowDays: 7 | 30 | 'all' = 7,
  referenceDate?: string
): AnalyticsSummary {
  const sortedAsc = [...allRecords].sort((a, b) => a.sleepDate.localeCompare(b.sleepDate));
  const emptyQuality: Record<SleepQuality, number> = {
    Excellent: 0,
    Good: 0,
    Average: 0,
    Poor: 0,
    'Very Poor': 0,
  };

  if (sortedAsc.length === 0) {
    return {
      totalSessions: 0,
      averageDurationMinutes: 0,
      longestSessionMinutes: 0,
      shortestSessionMinutes: 0,
      targetAchievementPct: 0,
      consistencyScore: 0,
      totalSleepDeficitMinutes: 0,
      currentStreakDays: 0,
      averageBedtime: '--:--',
      averageWakeTime: '--:--',
      qualityDistribution: emptyQuality,
      previousPeriodAvgMinutes: null,
      deltaFromPreviousMinutes: null,
      dailySeries: [],
    };
  }

  const latestRecordDate = sortedAsc[sortedAsc.length - 1].sleepDate;
  const anchorDate = referenceDate ?? latestRecordDate;

  let filtered = sortedAsc;
  let previousPeriodRecords: SleepRecord[] = [];

  if (windowDays !== 'all') {
    const startDate = addDaysISO(anchorDate, -(windowDays - 1));
    const prevEnd = addDaysISO(startDate, -1);
    const prevStart = addDaysISO(prevEnd, -(windowDays - 1));
    filtered = sortedAsc.filter((r) => r.sleepDate >= startDate && r.sleepDate <= anchorDate);
    previousPeriodRecords = sortedAsc.filter((r) => r.sleepDate >= prevStart && r.sleepDate <= prevEnd);
  }

  if (filtered.length === 0) {
    return {
      totalSessions: 0,
      averageDurationMinutes: 0,
      longestSessionMinutes: 0,
      shortestSessionMinutes: 0,
      targetAchievementPct: 0,
      consistencyScore: 0,
      totalSleepDeficitMinutes: 0,
      currentStreakDays: calculateStreakDays(sortedAsc),
      averageBedtime: '--:--',
      averageWakeTime: '--:--',
      qualityDistribution: emptyQuality,
      previousPeriodAvgMinutes:
        previousPeriodRecords.length > 0
          ? Math.round(
              previousPeriodRecords.reduce((s, r) => s + r.durationMinutes, 0) /
                previousPeriodRecords.length
            )
          : null,
      deltaFromPreviousMinutes: null,
      dailySeries: [],
    };
  }

  const durations = filtered.map((r) => r.durationMinutes);
  const totalMinutes = durations.reduce((s, d) => s + d, 0);
  const averageDurationMinutes = Math.round(totalMinutes / filtered.length);
  const longestSessionMinutes = Math.max(...durations);
  const shortestSessionMinutes = Math.min(...durations);

  const targetMetCount = filtered.filter((r) => r.durationMinutes >= targetMinutes).length;
  const targetAchievementPct = Math.round((targetMetCount / filtered.length) * 100);

  const centeredBeds = filtered.map((r) => bedtimeToCenteredMinutes(r.bedAt));
  const wakeMins = filtered.map((r) => timeToMinutes(r.wakeAt));

  const avgBedCentered = centeredBeds.reduce((s, v) => s + v, 0) / centeredBeds.length;
  const avgWake = wakeMins.reduce((s, v) => s + v, 0) / wakeMins.length;

  const bedStd = standardDeviation(centeredBeds);
  const wakeStd = standardDeviation(wakeMins);
  // Consistency score 0-100: 100 if std <= 10m, decays smoothly to 0 around 120m avg std
  const avgStd = (bedStd + wakeStd) / 2;
  const consistencyScore =
    filtered.length < 2 ? 100 : Math.max(0, Math.min(100, Math.round(100 - Math.max(0, avgStd - 10) * 0.9)));

  const totalSleepDeficitMinutes = filtered.reduce(
    (sum, r) => sum + Math.max(0, targetMinutes - r.durationMinutes),
    0
  );

  const qualityDistribution: Record<SleepQuality, number> = { ...emptyQuality };
  for (const r of filtered) {
    qualityDistribution[r.quality] = (qualityDistribution[r.quality] || 0) + 1;
  }

  const previousPeriodAvgMinutes =
    previousPeriodRecords.length > 0
      ? Math.round(
          previousPeriodRecords.reduce((s, r) => s + r.durationMinutes, 0) / previousPeriodRecords.length
        )
      : null;

  const deltaFromPreviousMinutes =
    previousPeriodAvgMinutes !== null ? averageDurationMinutes - previousPeriodAvgMinutes : null;

  const dailySeries = filtered.map((r) => ({
    date: r.sleepDate,
    label: r.sleepDate.slice(5),
    durationMinutes: r.durationMinutes,
    durationHours: Number((r.durationMinutes / 60).toFixed(2)),
    targetHours: Number((targetMinutes / 60).toFixed(2)),
    quality: r.quality,
    qualityScore: QUALITY_SCORES[r.quality],
    bedtimeMinutesFromMidnight: bedtimeToCenteredMinutes(r.bedAt),
    waketimeMinutesFromMidnight: timeToMinutes(r.wakeAt),
    targetMet: r.durationMinutes >= targetMinutes,
  }));

  return {
    totalSessions: filtered.length,
    averageDurationMinutes,
    longestSessionMinutes,
    shortestSessionMinutes,
    targetAchievementPct,
    consistencyScore,
    totalSleepDeficitMinutes,
    currentStreakDays: calculateStreakDays(sortedAsc),
    averageBedtime: centeredMinutesToBedtime(avgBedCentered),
    averageWakeTime: minutesToTime(avgWake),
    qualityDistribution,
    previousPeriodAvgMinutes,
    deltaFromPreviousMinutes,
    dailySeries,
  };
}

export function classifySleepDNA(
  uid: string,
  records: SleepRecord[],
  targetMinutes: number
): SleepDNAProfile {
  const minimumRequired = 5;
  const nowIso = new Date().toISOString();
  const analytics = computeAnalytics(records, targetMinutes, 'all');

  if (records.length < minimumRequired) {
    return {
      uid,
      insufficientData: true,
      recordsCount: records.length,
      minimumRequired,
      sleepType: null,
      averageBedtime: analytics.averageBedtime,
      averageWakeTime: analytics.averageWakeTime,
      averageDurationMinutes: analytics.averageDurationMinutes,
      consistencyScore: analytics.consistencyScore,
      weeklyTargetAchievementPct: analytics.targetAchievementPct,
      qualityDistribution: analytics.qualityDistribution,
      classificationReasons: [
        `At least ${minimumRequired} sleep records are needed to compute a reliable Sleep DNA profile (${records.length} logged so far).`,
      ],
      strengths: [],
      areasForImprovement: [],
      fingerprintPalette: ['#4F46E5', '#818CF8', '#C7D2FE'],
      generatedAt: nowIso,
    };
  }

  const centeredBeds = records.map((r) => bedtimeToCenteredMinutes(r.bedAt));
  const wakeMins = records.map((r) => timeToMinutes(r.wakeAt));
  const avgBedCentered = centeredBeds.reduce((s, v) => s + v, 0) / centeredBeds.length;
  const avgWake = wakeMins.reduce((s, v) => s + v, 0) / wakeMins.length;
  const bedStd = standardDeviation(centeredBeds);
  const wakeStd = standardDeviation(wakeMins);

  const weekendRecords = records.filter((r) => {
    const day = new Date(`${r.sleepDate}T12:00:00Z`).getUTCDay();
    return day === 0 || day === 6;
  });
  const weekdayRecords = records.filter((r) => {
    const day = new Date(`${r.sleepDate}T12:00:00Z`).getUTCDay();
    return day >= 1 && day <= 5;
  });

  const weekendAvg =
    weekendRecords.length > 0
      ? weekendRecords.reduce((s, r) => s + r.durationMinutes, 0) / weekendRecords.length
      : null;
  const weekdayAvg =
    weekdayRecords.length > 0
      ? weekdayRecords.reduce((s, r) => s + r.durationMinutes, 0) / weekdayRecords.length
      : null;

  let sleepType: SleepIdentityType = 'The Flexible Sleeper';
  const reasons: string[] = [];

  if (weekendAvg !== null && weekdayAvg !== null && weekendAvg - weekdayAvg >= 60) {
    sleepType = 'The Weekend Catch-up Sleeper';
    reasons.push(
      `Weekend sleep averages ${formatDuration(weekendAvg)} vs ${formatDuration(weekdayAvg)} on weekdays (+${Math.round(weekendAvg - weekdayAvg)} min).`
    );
  } else if (bedStd <= 35 && wakeStd <= 35) {
    sleepType = 'The Consistent Sleeper';
    reasons.push(
      `Bedtime varies by only ±${Math.round(bedStd)} min and wake time by ±${Math.round(wakeStd)} min across ${records.length} sessions.`
    );
  } else if (avgBedCentered >= 30) {
    sleepType = 'The Night Owl';
    reasons.push(
      `Average bedtime (${formatTime12h(analytics.averageBedtime)}) falls after 12:30 AM.`
    );
  } else if (avgBedCentered <= -135 && avgWake <= 6 * 60 + 30) {
    sleepType = 'The Early Bird';
    reasons.push(
      `Average bedtime (${formatTime12h(analytics.averageBedtime)}) is before 9:45 PM with an average wake time of ${formatTime12h(analytics.averageWakeTime)}.`
    );
  } else if (bedStd >= 75 || wakeStd >= 75) {
    sleepType = 'The Irregular Sleeper';
    reasons.push(
      `Bedtime variation (±${Math.round(bedStd)} min) or wake-time variation (±${Math.round(wakeStd)} min) exceeds 75 minutes.`
    );
  } else {
    sleepType = 'The Flexible Sleeper';
    reasons.push(
      `Moderate schedule variation (±${Math.round(bedStd)} min bedtime) with an average bedtime of ${formatTime12h(analytics.averageBedtime)}.`
    );
  }

  reasons.push(
    `Classification uses transparent descriptive thresholds on your ${records.length} recorded nights and is not a medical or clinical sleep assessment.`
  );

  const strengths: string[] = [];
  const areasForImprovement: string[] = [];

  if (analytics.consistencyScore >= 75) {
    strengths.push(`Strong schedule rhythm (${analytics.consistencyScore}% consistency score).`);
  } else {
    areasForImprovement.push(
      `Narrow bedtime shifts (currently ±${Math.round(bedStd)} min) toward a steadier wind-down window.`
    );
  }

  if (analytics.averageDurationMinutes >= targetMinutes) {
    strengths.push(
      `Meeting your daily target on average (${formatDuration(analytics.averageDurationMinutes)} vs ${formatDuration(targetMinutes)} goal).`
    );
  } else {
    areasForImprovement.push(
      `Average duration is ${Math.round(targetMinutes - analytics.averageDurationMinutes)} min below your ${formatDuration(targetMinutes)} daily goal.`
    );
  }

  const goodOrExcellent =
    (analytics.qualityDistribution.Excellent || 0) + (analytics.qualityDistribution.Good || 0);
  if (goodOrExcellent / records.length >= 0.6) {
    strengths.push(`${Math.round((goodOrExcellent / records.length) * 100)}% of logged nights rated Good or Excellent.`);
  } else {
    areasForImprovement.push('Pair Sleep Detective habit tracking with evening logs to explore what improves perceived sleep quality.');
  }

  const paletteMap: Record<SleepIdentityType, string[]> = {
    'The Night Owl': ['#6366F1', '#A855F7', '#38BDF8'],
    'The Early Bird': ['#F59E0B', '#38BDF8', '#A5B4FC'],
    'The Consistent Sleeper': ['#34D399', '#818CF8', '#E0E7FF'],
    'The Flexible Sleeper': ['#818CF8', '#F472B6', '#C7D2FE'],
    'The Irregular Sleeper': ['#FB7185', '#FBBF24', '#818CF8'],
    'The Weekend Catch-up Sleeper': ['#38BDF8', '#C084FC', '#FDE68A'],
  };

  return {
    uid,
    insufficientData: false,
    recordsCount: records.length,
    minimumRequired,
    sleepType,
    averageBedtime: analytics.averageBedtime,
    averageWakeTime: analytics.averageWakeTime,
    averageDurationMinutes: analytics.averageDurationMinutes,
    consistencyScore: analytics.consistencyScore,
    weeklyTargetAchievementPct: computeAnalytics(records, targetMinutes, 7).targetAchievementPct,
    qualityDistribution: analytics.qualityDistribution,
    classificationReasons: reasons,
    strengths,
    areasForImprovement,
    fingerprintPalette: paletteMap[sleepType],
    generatedAt: nowIso,
  };
}

export function analyzeLifestyleCorrelations(
  sleepRecords: SleepRecord[],
  lifestyleRecords: LifestyleRecord[]
): {
  pairedDaysCount: number;
  correlations: HabitCorrelationItem[];
} {
  const sleepByDate = new Map<string, SleepRecord>();
  for (const s of sleepRecords) {
    sleepByDate.set(s.sleepDate, s);
  }

  const pairs = lifestyleRecords
    .map((l) => ({ lifestyle: l, sleep: sleepByDate.get(l.date) }))
    .filter((p): p is { lifestyle: LifestyleRecord; sleep: SleepRecord } => Boolean(p.sleep));

  const buildComparison = (
    habitKey: string,
    habitLabel: string,
    positiveGroupLabel: string,
    negativeGroupLabel: string,
    predicate: (l: LifestyleRecord) => boolean
  ): HabitCorrelationItem => {
    const pos = pairs.filter((p) => predicate(p.lifestyle));
    const neg = pairs.filter((p) => !predicate(p.lifestyle));
    const sufficientData = pos.length >= 2 && neg.length >= 2;

    const posAvgMin = pos.length
      ? Math.round(pos.reduce((s, p) => s + p.sleep.durationMinutes, 0) / pos.length)
      : 0;
    const negAvgMin = neg.length
      ? Math.round(neg.reduce((s, p) => s + p.sleep.durationMinutes, 0) / neg.length)
      : 0;
    const posAvgQ = pos.length
      ? Number((pos.reduce((s, p) => s + QUALITY_SCORES[p.sleep.quality], 0) / pos.length).toFixed(2))
      : 0;
    const negAvgQ = neg.length
      ? Number((neg.reduce((s, p) => s + QUALITY_SCORES[p.sleep.quality], 0) / neg.length).toFixed(2))
      : 0;

    const durationDeltaMinutes = sufficientData ? posAvgMin - negAvgMin : 0;
    const qualityDelta = sufficientData ? Number((posAvgQ - negAvgQ).toFixed(2)) : 0;

    let observation = `Insufficient paired records yet (${pos.length} ${positiveGroupLabel.toLowerCase()} vs ${neg.length} ${negativeGroupLabel.toLowerCase()} nights). Log at least 2 days in each group to observe a comparison.`;
    if (sufficientData) {
      const dir = durationDeltaMinutes >= 0 ? 'longer' : 'shorter';
      const qDir = qualityDelta >= 0 ? 'higher' : 'lower';
      observation = `On days recorded as "${positiveGroupLabel}", average sleep duration was ${Math.abs(durationDeltaMinutes)} min ${dir} (${formatDuration(posAvgMin)} vs ${formatDuration(negAvgMin)}) and average quality rating was ${Math.abs(qualityDelta)} pts ${qDir} (association only, not proof of causation).`;
    }

    return {
      habitKey,
      habitLabel,
      positiveGroupLabel,
      negativeGroupLabel,
      positiveDaysCount: pos.length,
      negativeDaysCount: neg.length,
      positiveAvgMinutes: posAvgMin,
      negativeAvgMinutes: negAvgMin,
      positiveAvgQualityScore: posAvgQ,
      negativeAvgQualityScore: negAvgQ,
      durationDeltaMinutes,
      qualityDelta,
      sufficientData,
      observation,
    };
  };

  const correlations: HabitCorrelationItem[] = [
    buildComparison(
      'screenUsage',
      'Evening Screen Usage',
      'Moderate/High Screen Use',
      'None/Low Screen Use',
      (l) => l.screenUsage === 'Moderate' || l.screenUsage === 'High'
    ),
    buildComparison(
      'caffeine',
      'Caffeine Consumption',
      'Moderate/High Caffeine',
      'None/Low Caffeine',
      (l) => l.caffeine === 'Moderate' || l.caffeine === 'High'
    ),
    buildComparison(
      'exercise',
      'Daily Exercise',
      'Moderate/High Exercise',
      'None/Low Exercise',
      (l) => l.exercise === 'Moderate' || l.exercise === 'High'
    ),
    buildComparison(
      'stressLevel',
      'Stress Level',
      'Moderate/High Stress',
      'None/Low Stress',
      (l) => l.stressLevel === 'Moderate' || l.stressLevel === 'High'
    ),
    buildComparison(
      'eveningRelaxation',
      'Evening Relaxation / Meditation',
      'Relaxation Practiced',
      'No Relaxation Logged',
      (l) => l.eveningRelaxation || l.meditation || l.reading
    ),
    buildComparison(
      'lateNightMeal',
      'Late-Night Meals',
      'Late Meal Logged',
      'No Late Meal',
      (l) => l.lateNightMeal
    ),
  ];

  return {
    pairedDaysCount: pairs.length,
    correlations,
  };
}

export function simulateSleepSchedule(params: {
  proposedBedtime: string;
  proposedWakeTime: string;
  targetMinutes: number;
  daysToSimulate: number;
  historicalAvgMinutes: number | null;
}): {
  valid: boolean;
  error?: string;
  plannedDurationMinutes: number;
  targetDifferenceMinutes: number;
  weeklyPlannedMinutes: number;
  totalSimulatedMinutes: number;
  deltaVsHistoricalMinutes: number | null;
  schedulePreview: Array<{ day: string; bedtime: string; wakeTime: string; durationHours: number; targetHours: number }>;
} {
  const calc = calculateSleepDurationMinutes(params.proposedBedtime, params.proposedWakeTime);
  if (!calc.valid) {
    return {
      valid: false,
      error: calc.error,
      plannedDurationMinutes: 0,
      targetDifferenceMinutes: 0,
      weeklyPlannedMinutes: 0,
      totalSimulatedMinutes: 0,
      deltaVsHistoricalMinutes: null,
      schedulePreview: [],
    };
  }
  const days = Math.max(1, Math.min(30, Math.round(params.daysToSimulate)));
  const targetDifferenceMinutes = calc.durationMinutes - params.targetMinutes;
  const weeklyPlannedMinutes = calc.durationMinutes * 7;
  const totalSimulatedMinutes = calc.durationMinutes * days;
  const deltaVsHistoricalMinutes =
    params.historicalAvgMinutes !== null ? calc.durationMinutes - params.historicalAvgMinutes : null;

  const dayNames = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'];
  const schedulePreview = Array.from({ length: Math.min(7, days) }, (_, i) => ({
    day: dayNames[i],
    bedtime: params.proposedBedtime,
    wakeTime: params.proposedWakeTime,
    durationHours: Number((calc.durationMinutes / 60).toFixed(2)),
    targetHours: Number((params.targetMinutes / 60).toFixed(2)),
  }));

  return {
    valid: true,
    plannedDurationMinutes: calc.durationMinutes,
    targetDifferenceMinutes,
    weeklyPlannedMinutes,
    totalSimulatedMinutes,
    deltaVsHistoricalMinutes,
    schedulePreview,
  };
}

export function calculateWakeUpPlan(
  desiredWakeTime: string,
  targetMinutes: number,
  windDownMinutes: number
): { valid: boolean; suggestedBedtime: string; suggestedWindDownStart: string; error?: string } {
  if (!isValidTimeFormat(desiredWakeTime)) {
    return {
      valid: false,
      suggestedBedtime: '--:--',
      suggestedWindDownStart: '--:--',
      error: 'Invalid wake-up time format.',
    };
  }
  const wakeMins = timeToMinutes(desiredWakeTime);
  const bedMins = wakeMins - targetMinutes;
  const windDownMins = bedMins - Math.max(0, windDownMinutes);
  return {
    valid: true,
    suggestedBedtime: minutesToTime(bedMins),
    suggestedWindDownStart: minutesToTime(windDownMins),
  };
}

export function computeUniverseAndGardenState(
  uid: string,
  sleepRecords: SleepRecord[],
  challenges: SleepChallenge[],
  routineLogs: RoutineCompletionLog[],
  targetMinutes: number,
  selectedEnvironmentId?: string
): SleepUniverseState {
  const totalSessions = sleepRecords.length;
  const targetMetSessions = sleepRecords.filter((r) => r.durationMinutes >= targetMinutes).length;
  const streak = calculateStreakDays(sleepRecords);
  const completedChallenges = challenges.filter((c) => c.status === 'completed').length;
  const routineCompletedDays = routineLogs.filter((l) => l.completedIds.length > 0).length;

  // Fair reward system: logging sessions earns energy, completing targets helps plants grow,
  // never penalizes missing records or rewards excessive (>12h) oversleeping
  const healthyTargetMetSessions = sleepRecords.filter(
    (r) => r.durationMinutes >= targetMinutes && r.durationMinutes <= 720
  ).length;

  const gardenEnergy =
    totalSessions * 15 +
    healthyTargetMetSessions * 20 +
    routineCompletedDays * 10 +
    completedChallenges * 50;

  const starsCount = totalSessions + Math.floor(streak / 2);
  const galaxyLevel = Math.max(1, 1 + Math.floor(gardenEnergy / 120));

  const planets: CosmicObject[] = [
    {
      id: 'planet-selene',
      name: 'Selene Minor',
      kind: 'planet',
      unlocked: totalSessions >= 1,
      unlockRequirement: 'Log 1 sleep session',
      color: '#93C5FD',
      orbitRadius: 95,
      angleDeg: 35,
      size: 16,
      description: 'First orbital world illuminated by your initial recorded night.',
    },
    {
      id: 'planet-nyx',
      name: 'Nyx Lavender',
      kind: 'planet',
      unlocked: totalSessions >= 3,
      unlockRequirement: 'Log 3 sleep sessions',
      color: '#C4B5FD',
      orbitRadius: 138,
      angleDeg: 145,
      size: 20,
      description: 'A quiet violet gas orb reflecting steady sleep logging.',
    },
    {
      id: 'planet-aether',
      name: 'Aether Prime',
      kind: 'planet',
      unlocked: healthyTargetMetSessions >= 5,
      unlockRequirement: 'Reach daily sleep target 5 times',
      color: '#FCD34D',
      orbitRadius: 185,
      angleDeg: 255,
      size: 24,
      description: 'Amber-ringed planet awakened by consistent goal fulfillment.',
    },
    {
      id: 'planet-lyra',
      name: 'Lyra Azure',
      kind: 'planet',
      unlocked: streak >= 7,
      unlockRequirement: 'Maintain a 7-day logging streak',
      color: '#38BDF8',
      orbitRadius: 230,
      angleDeg: 320,
      size: 22,
      description: 'Deep sapphire world charting a full week of uninterrupted rhythm.',
    },
    {
      id: 'planet-velora',
      name: 'Velora Crown',
      kind: 'planet',
      unlocked: totalSessions >= 14,
      unlockRequirement: 'Log 14 sleep sessions',
      color: '#F472B6',
      orbitRadius: 270,
      angleDeg: 75,
      size: 26,
      description: 'Rose-indigo outer planet honoring two weeks of sleep awareness.',
    },
  ];

  const constellations: CosmicObject[] = [
    {
      id: 'const-orion-rest',
      name: 'Constellation of Rest',
      kind: 'constellation',
      unlocked: totalSessions >= 5,
      unlockRequirement: 'Log 5 sleep sessions',
      color: '#A5B4FC',
      orbitRadius: 165,
      angleDeg: 20,
      size: 18,
      description: 'A five-star alignment representing foundational sleep tracking.',
    },
    {
      id: 'const-equinox',
      name: 'Equinox Arc',
      kind: 'constellation',
      unlocked: healthyTargetMetSessions >= 7,
      unlockRequirement: 'Meet daily sleep target 7 times',
      color: '#FDE68A',
      orbitRadius: 210,
      angleDeg: 195,
      size: 18,
      description: 'Seven balanced stars reflecting restorative target alignment.',
    },
    {
      id: 'const-aurora',
      name: 'Aurora Borealis',
      kind: 'constellation',
      unlocked: completedChallenges >= 1 || routineCompletedDays >= 5,
      unlockRequirement: 'Complete a challenge or 5 routine evenings',
      color: '#6EE7B7',
      orbitRadius: 255,
      angleDeg: 110,
      size: 18,
      description: 'Formed through mindful evening wind-down and weekly challenges.',
    },
  ];

  const stageFor = (reqEnergy: number): GardenPlant['stage'] => {
    const ratio = gardenEnergy / Math.max(1, reqEnergy + 120);
    if (gardenEnergy < reqEnergy) return 'Seedling';
    if (ratio < 1.2) return 'Sprout';
    if (ratio < 1.6) return 'Budding';
    if (ratio < 2.2) return 'Blooming';
    return 'Radiant';
  };

  const plants: GardenPlant[] = [
    {
      id: 'plant-moonflower',
      name: 'Moonflower',
      species: 'Ipomoea noctis',
      stage: stageFor(0),
      unlocked: totalSessions >= 1,
      requiredEnergy: 0,
      color: '#E0E7FF',
    },
    {
      id: 'plant-lavender',
      name: 'Starlight Lavender',
      species: 'Lavandula astralis',
      stage: stageFor(75),
      unlocked: gardenEnergy >= 75,
      requiredEnergy: 75,
      color: '#A78BFA',
    },
    {
      id: 'plant-lotus',
      name: 'Dream Lotus',
      species: 'Nelumbo somnia',
      stage: stageFor(160),
      unlocked: gardenEnergy >= 160,
      requiredEnergy: 160,
      color: '#38BDF8',
    },
    {
      id: 'plant-fern',
      name: 'Silver Cloud Fern',
      species: 'Nephrolepis luna',
      stage: stageFor(260),
      unlocked: gardenEnergy >= 260,
      requiredEnergy: 260,
      color: '#6EE7B7',
    },
    {
      id: 'plant-orchid',
      name: 'Nebula Orchid',
      species: 'Orchis caelestis',
      stage: stageFor(420),
      unlocked: gardenEnergy >= 420,
      requiredEnergy: 420,
      color: '#F472B6',
    },
  ];

  const environments: GardenEnvironment[] = [
    {
      id: 'moonlight-garden',
      name: 'Moonlight Garden',
      description: 'Silver ferns and nocturnal lavender bathed in tranquil moonlight.',
      unlocked: true,
      requiredEnergy: 0,
      accentColor: '#818CF8',
    },
    {
      id: 'starlight-forest',
      name: 'Starlight Forest',
      description: 'Tall whispering pines beneath a crystal-clear astronomical canopy.',
      unlocked: gardenEnergy >= 120,
      requiredEnergy: 120,
      accentColor: '#38BDF8',
    },
    {
      id: 'lavender-valley',
      name: 'Lavender Valley',
      description: 'Rolling aromatic terraces illuminated by twilight mist.',
      unlocked: gardenEnergy >= 280,
      requiredEnergy: 280,
      accentColor: '#A855F7',
    },
    {
      id: 'dream-ocean',
      name: 'Dream Ocean',
      description: 'Bioluminescent tides mirroring constellations across calm water.',
      unlocked: gardenEnergy >= 500,
      requiredEnergy: 500,
      accentColor: '#2DD4BF',
    },
    {
      id: 'cosmic-garden',
      name: 'Cosmic Garden',
      description: 'Orbital conservatory floating peacefully inside a violet nebula.',
      unlocked: gardenEnergy >= 800,
      requiredEnergy: 800,
      accentColor: '#FBBF24',
    },
  ];

  const chosenEnv = environments.find((e) => e.id === selectedEnvironmentId && e.unlocked);

  const achievements: UserAchievement[] = [
    {
      achievementId: 'first-sleep-log',
      title: 'First Sleep Log',
      description: 'Record your very first night in SOMNIA.',
      unlocked: totalSessions >= 1,
      progressText: `${Math.min(1, totalSessions)} / 1 session`,
    },
    {
      achievementId: 'seven-day-tracker',
      title: 'Seven-Day Tracker',
      description: 'Build a continuous 7-day sleep logging streak.',
      unlocked: streak >= 7,
      progressText: `${Math.min(7, streak)} / 7 day streak`,
    },
    {
      achievementId: 'consistency-champion',
      title: 'Consistency Champion',
      description: 'Reach a sleep consistency score of 80% or higher with at least 5 logs.',
      unlocked:
        totalSessions >= 5 && computeAnalytics(sleepRecords, targetMinutes, 'all').consistencyScore >= 80,
      progressText:
        totalSessions >= 5
          ? `${computeAnalytics(sleepRecords, targetMinutes, 'all').consistencyScore}% consistency`
          : `${totalSessions} / 5 logs`,
    },
    {
      achievementId: 'sleep-goal-achiever',
      title: 'Sleep Goal Achiever',
      description: 'Meet your daily sleep target on 5 different nights.',
      unlocked: healthyTargetMetSessions >= 5,
      progressText: `${Math.min(5, healthyTargetMetSessions)} / 5 nights`,
    },
    {
      achievementId: 'monthly-explorer',
      title: 'Monthly Explorer',
      description: 'Log at least 14 sleep sessions across your calendar.',
      unlocked: totalSessions >= 14,
      progressText: `${Math.min(14, totalSessions)} / 14 sessions`,
    },
    {
      achievementId: 'galaxy-builder',
      title: 'Galaxy Builder',
      description: 'Unlock 4 planets and accumulate 300 garden energy.',
      unlocked: planets.filter((p) => p.unlocked).length >= 4 && gardenEnergy >= 300,
      progressText: `${gardenEnergy} / 300 energy`,
    },
  ];

  return {
    uid,
    galaxyLevel,
    starsCount,
    gardenEnergy,
    activeEnvironmentId: chosenEnv ? chosenEnv.id : 'moonlight-garden',
    planets,
    constellations,
    plants,
    environments,
    achievements,
    updatedAt: new Date().toISOString(),
  };
}

export function evaluateSleepWarnings(
  uid: string,
  records: SleepRecord[],
  targetMinutes: number
): Omit<SleepNotification, 'notificationId' | 'createdAt' | 'readStatus'>[] {
  if (records.length < 4) return [];
  const sortedDesc = [...records].sort((a, b) => b.sleepDate.localeCompare(a.sleepDate));
  const recent3 = sortedDesc.slice(0, 3);
  const older = sortedDesc.slice(3, 10);
  const alerts: Omit<SleepNotification, 'notificationId' | 'createdAt' | 'readStatus'>[] = [];

  if (older.length >= 2) {
    const recentAvg = recent3.reduce((s, r) => s + r.durationMinutes, 0) / recent3.length;
    const olderAvg = older.reduce((s, r) => s + r.durationMinutes, 0) / older.length;
    if (olderAvg - recentAvg >= 45) {
      alerts.push({
        uid,
        notificationType: 'duration_drop',
        message: `Your recent average sleep (${formatDuration(recentAvg)}) is ${Math.round(olderAvg - recentAvg)} minutes lower than your earlier average (${formatDuration(olderAvg)}). Would you like to review your bedtime routine?`,
      });
    }
  }

  const missed3 = recent3.every((r) => r.durationMinutes < targetMinutes);
  if (missed3) {
    alerts.push({
      uid,
      notificationType: 'missed_target',
      message: `Your last 3 logged nights were below your ${formatDuration(targetMinutes)} target. Adjusting your wind-down start by 20–30 minutes may help.`,
    });
  }

  const bedStd = standardDeviation(sortedDesc.slice(0, 7).map((r) => bedtimeToCenteredMinutes(r.bedAt)));
  if (bedStd >= 75) {
    alerts.push({
      uid,
      notificationType: 'bedtime_irregularity',
      message: `Your bedtime varied by ±${Math.round(bedStd)} minutes across your recent logs. Exploring a steadier evening cue could support your rhythm.`,
    });
  }

  const poorRecent = recent3.filter((r) => r.quality === 'Poor' || r.quality === 'Very Poor').length;
  if (poorRecent >= 2) {
    alerts.push({
      uid,
      notificationType: 'quality_shift',
      message: `You rated ${poorRecent} of your last 3 nights as Poor or Very Poor. Sleep Detective can help review any evening habit patterns.`,
    });
  }

  return alerts;
}
