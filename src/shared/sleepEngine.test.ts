import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeLifestyleCorrelations,
  calculateSleepDurationMinutes,
  calculateWakeUpPlan,
  classifySleepDNA,
  computeAnalytics,
  computeUniverseAndGardenState,
  evaluateSleepWarnings,
  simulateSleepSchedule,
} from './sleepEngine';
import type { LifestyleRecord, SleepRecord } from './types';

function makeRecord(
  id: string,
  sleepDate: string,
  bedAt: string,
  wakeAt: string,
  quality: SleepRecord['quality'] = 'Good'
): SleepRecord {
  const calc = calculateSleepDurationMinutes(bedAt, wakeAt);
  return {
    recordId: id,
    uid: 'u1',
    sleepDate,
    bedAt,
    wakeAt,
    durationMinutes: calc.durationMinutes,
    quality,
    notes: '',
    createdAt: `${sleepDate}T08:00:00Z`,
    updatedAt: `${sleepDate}T08:00:00Z`,
  };
}

test('calculateSleepDurationMinutes handles midnight crossing and rejects invalid inputs', () => {
  const cross = calculateSleepDurationMinutes('23:15', '07:00');
  assert.equal(cross.valid, true);
  assert.equal(cross.crossedMidnight, true);
  assert.equal(cross.durationMinutes, 465);

  const sameDay = calculateSleepDurationMinutes('01:00', '08:30');
  assert.equal(sameDay.valid, true);
  assert.equal(sameDay.crossedMidnight, false);
  assert.equal(sameDay.durationMinutes, 450);

  const identical = calculateSleepDurationMinutes('22:30', '22:30');
  assert.equal(identical.valid, false);
  assert.match(identical.error ?? '', /identical/i);

  const badFormat = calculateSleepDurationMinutes('25:00', '07:00');
  assert.equal(badFormat.valid, false);
});

test('computeAnalytics never treats missing days as zero sleep', () => {
  const records = [
    makeRecord('1', '2026-12-01', '22:30', '06:30', 'Excellent'), // 480m
    // 2026-12-02..04 missing
    makeRecord('2', '2026-12-05', '23:00', '07:00', 'Good'), // 480m
  ];
  const analytics = computeAnalytics(records, 480, 7, '2026-12-05');
  assert.equal(analytics.totalSessions, 2);
  assert.equal(analytics.averageDurationMinutes, 480);
  assert.equal(analytics.targetAchievementPct, 100);
  assert.equal(analytics.totalSleepDeficitMinutes, 0);
});

test('classifySleepDNA requires minimum 5 records and detects Consistent vs Night Owl', () => {
  const few = [makeRecord('1', '2026-12-01', '22:30', '06:30')];
  const insufficient = classifySleepDNA('u1', few, 480);
  assert.equal(insufficient.insufficientData, true);
  assert.equal(insufficient.sleepType, null);

  const consistent = [
    makeRecord('1', '2026-12-01', '22:30', '06:30', 'Good'),
    makeRecord('2', '2026-12-02', '22:35', '06:30', 'Excellent'),
    makeRecord('3', '2026-12-03', '22:25', '06:20', 'Good'),
    makeRecord('4', '2026-12-04', '22:30', '06:35', 'Good'),
    makeRecord('5', '2026-12-05', '22:40', '06:30', 'Excellent'),
  ];
  const dnaConsistent = classifySleepDNA('u1', consistent, 480);
  assert.equal(dnaConsistent.insufficientData, false);
  assert.equal(dnaConsistent.sleepType, 'The Consistent Sleeper');

  const nightOwl = [
    makeRecord('1', '2026-12-01', '01:00', '08:30', 'Good'),
    makeRecord('2', '2026-12-02', '02:15', '09:30', 'Average'),
    makeRecord('3', '2026-12-03', '00:45', '07:45', 'Good'),
    makeRecord('4', '2026-12-04', '01:45', '09:00', 'Good'),
    makeRecord('5', '2026-12-05', '02:30', '10:30', 'Average'),
  ];
  const dnaOwl = classifySleepDNA('u1', nightOwl, 480);
  assert.equal(dnaOwl.insufficientData, false);
  assert.equal(dnaOwl.sleepType, 'The Night Owl');
});

test('analyzeLifestyleCorrelations pairs records strictly by date without inventing missing data', () => {
  const sleeps = [
    makeRecord('1', '2026-12-01', '23:30', '05:30', 'Poor'), // 360m
    makeRecord('2', '2026-12-02', '23:45', '06:00', 'Average'), // 375m
    makeRecord('3', '2026-12-03', '22:00', '06:30', 'Excellent'), // 510m
    makeRecord('4', '2026-12-04', '22:15', '06:30', 'Good'), // 495m
  ];
  const lifestyles: LifestyleRecord[] = [
    {
      recordId: 'l1',
      uid: 'u1',
      date: '2026-12-01',
      screenUsage: 'High',
      caffeine: 'Moderate',
      exercise: 'None',
      stressLevel: 'High',
      lateNightMeal: true,
      meditation: false,
      reading: false,
      eveningRelaxation: false,
      dailyActivity: 'Low',
      updatedAt: '2026-12-01T22:00:00Z',
    },
    {
      recordId: 'l2',
      uid: 'u1',
      date: '2026-12-02',
      screenUsage: 'High',
      caffeine: 'Low',
      exercise: 'None',
      stressLevel: 'Moderate',
      lateNightMeal: false,
      meditation: false,
      reading: false,
      eveningRelaxation: false,
      dailyActivity: 'Low',
      updatedAt: '2026-12-02T22:00:00Z',
    },
    {
      recordId: 'l3',
      uid: 'u1',
      date: '2026-12-03',
      screenUsage: 'Low',
      caffeine: 'None',
      exercise: 'Moderate',
      stressLevel: 'Low',
      lateNightMeal: false,
      meditation: true,
      reading: true,
      eveningRelaxation: true,
      dailyActivity: 'High',
      updatedAt: '2026-12-03T22:00:00Z',
    },
    {
      recordId: 'l4',
      uid: 'u1',
      date: '2026-12-04',
      screenUsage: 'None',
      caffeine: 'None',
      exercise: 'High',
      stressLevel: 'Low',
      lateNightMeal: false,
      meditation: true,
      reading: false,
      eveningRelaxation: true,
      dailyActivity: 'High',
      updatedAt: '2026-12-04T22:00:00Z',
    },
  ];
  const result = analyzeLifestyleCorrelations(sleeps, lifestyles);
  assert.equal(result.pairedDaysCount, 4);
  const screenCorr = result.correlations.find((c) => c.habitKey === 'screenUsage');
  assert.ok(screenCorr);
  assert.equal(screenCorr.sufficientData, true);
  assert.ok(screenCorr.durationDeltaMinutes < 0);
});

test('simulateSleepSchedule, calculateWakeUpPlan, and universe state are deterministic', () => {
  const sim = simulateSleepSchedule({
    proposedBedtime: '22:30',
    proposedWakeTime: '06:30',
    targetMinutes: 480,
    daysToSimulate: 7,
    historicalAvgMinutes: 420,
  });
  assert.equal(sim.valid, true);
  assert.equal(sim.plannedDurationMinutes, 480);
  assert.equal(sim.targetDifferenceMinutes, 0);
  assert.equal(sim.deltaVsHistoricalMinutes, 60);

  const wakePlan = calculateWakeUpPlan('06:00', 480, 30);
  assert.equal(wakePlan.valid, true);
  assert.equal(wakePlan.suggestedBedtime, '22:00');
  assert.equal(wakePlan.suggestedWindDownStart, '21:30');

  const records = [
    makeRecord('1', '2026-12-01', '22:30', '06:30', 'Good'),
    makeRecord('2', '2026-12-02', '22:30', '06:30', 'Good'),
    makeRecord('3', '2026-12-03', '22:30', '06:30', 'Good'),
  ];
  const u1 = computeUniverseAndGardenState('u1', records, [], [], 480);
  const u2 = computeUniverseAndGardenState('u1', records, [], [], 480);
  assert.deepEqual(u1.gardenEnergy, u2.gardenEnergy);
  assert.equal(u1.starsCount, 4);

  const dropRecords = [
    makeRecord('1', '2026-12-01', '22:00', '06:30', 'Good'),
    makeRecord('2', '2026-12-02', '22:00', '06:30', 'Good'),
    makeRecord('3', '2026-12-05', '01:00', '06:00', 'Poor'),
    makeRecord('4', '2026-12-06', '01:15', '06:00', 'Poor'),
    makeRecord('5', '2026-12-07', '01:30', '06:15', 'Average'),
  ];
  const warnings = evaluateSleepWarnings('u1', dropRecords, 480);
  assert.ok(warnings.some((w) => w.notificationType === 'duration_drop'));
  assert.ok(warnings.some((w) => w.notificationType === 'missed_target'));
});
