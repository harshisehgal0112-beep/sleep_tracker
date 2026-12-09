import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlarmClock, CheckCircle2, Compass } from 'lucide-react';
import { api } from '../api/client';
import {
  calculateWakeUpPlan,
  computeAnalytics,
  formatDuration,
  formatTime12h,
  simulateSleepSchedule,
} from '../shared/sleepEngine';
import type { SleepRecord, UserPreferences } from '../shared/types';

interface SleepSimulatorViewProps {
  preferences: UserPreferences;
  sleepRecords: SleepRecord[];
  onPreferencesUpdated: (prefs: UserPreferences) => void;
}

export const SleepSimulatorView: React.FC<SleepSimulatorViewProps> = ({
  preferences,
  sleepRecords,
  onPreferencesUpdated,
}) => {
  const [proposedBedtime, setProposedBedtime] = useState(preferences.preferredBedtime);
  const [proposedWakeTime, setProposedWakeTime] = useState(preferences.preferredWakeTime);
  const [targetMinutes, setTargetMinutes] = useState(preferences.targetMinutes);
  const [daysToSimulate, setDaysToSimulate] = useState(7);

  // Wake-Up Planner state
  const [plannerWakeTime, setPlannerWakeTime] = useState(preferences.preferredWakeTime);
  const [windDownMinutes, setWindDownMinutes] = useState(preferences.windDownMinutes);

  const [savingGoal, setSavingGoal] = useState(false);
  const [goalSavedMsg, setGoalSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const historicalAnalytics = useMemo(
    () => computeAnalytics(sleepRecords, preferences.targetMinutes, 'all'),
    [sleepRecords, preferences.targetMinutes]
  );

  const simResult = useMemo(
    () =>
      simulateSleepSchedule({
        proposedBedtime,
        proposedWakeTime,
        targetMinutes,
        daysToSimulate,
        historicalAvgMinutes:
          historicalAnalytics.totalSessions > 0 ? historicalAnalytics.averageDurationMinutes : null,
      }),
    [proposedBedtime, proposedWakeTime, targetMinutes, daysToSimulate, historicalAnalytics]
  );

  const wakePlan = useMemo(
    () => calculateWakeUpPlan(plannerWakeTime, targetMinutes, windDownMinutes),
    [plannerWakeTime, targetMinutes, windDownMinutes]
  );

  const handleSaveAsGoal = async () => {
    setError(null);
    setGoalSavedMsg(null);
    if (!simResult.valid) {
      setError(simResult.error ?? 'Select a valid schedule first.');
      return;
    }
    setSavingGoal(true);
    try {
      await api.runSimulation({
        proposedBedtime,
        proposedWakeTime,
        targetMinutes,
        daysToSimulate,
      });
      const res = await api.updatePreferences({
        preferredBedtime: proposedBedtime,
        preferredWakeTime: proposedWakeTime,
        targetMinutes,
      });
      onPreferencesUpdated(res.preferences);
      setGoalSavedMsg(
        `Saved ${formatTime12h(proposedBedtime)} – ${formatTime12h(proposedWakeTime)} (${formatDuration(targetMinutes)} goal) as your active sleep goal.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save sleep goal.');
    } finally {
      setSavingGoal(false);
    }
  };

  const handleSaveWakePlan = async () => {
    if (!wakePlan.valid) return;
    setSavingGoal(true);
    setError(null);
    setGoalSavedMsg(null);
    try {
      const res = await api.updatePreferences({
        preferredBedtime: wakePlan.suggestedBedtime,
        preferredWakeTime: plannerWakeTime,
        windDownMinutes,
        targetMinutes,
      });
      onPreferencesUpdated(res.preferences);
      setGoalSavedMsg('Wake-up plan saved to your schedule preferences.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save wake-up plan.');
    } finally {
      setSavingGoal(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Sleep Future Simulator & Wake-Up Planner
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          What sleep schedule would you like to try? Explore hypothetical schedules and plan your evening wind-down.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}
      {goalSavedMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{goalSavedMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Simulator Controls */}
        <section className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-5">
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-300">
            <Compass className="w-5 h-5" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Schedule Simulator
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="sim-bed" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Proposed Bedtime
              </label>
              <input
                id="sim-bed"
                type="time"
                value={proposedBedtime}
                onChange={(e) => setProposedBedtime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="sim-wake" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Proposed Wake-Up
              </label>
              <input
                id="sim-wake"
                type="time"
                value={proposedWakeTime}
                onChange={(e) => setProposedWakeTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="sim-target" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Daily Target (Minutes)
              </label>
              <input
                id="sim-target"
                type="number"
                min={240}
                max={720}
                step={15}
                value={targetMinutes}
                onChange={(e) => setTargetMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="sim-days" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Days to Simulate
              </label>
              <input
                id="sim-days"
                type="number"
                min={1}
                max={30}
                value={daysToSimulate}
                onChange={(e) => setDaysToSimulate(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {simResult.valid ? (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#141D38] border border-slate-200 dark:border-indigo-900/60 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Planned sleep duration</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {formatDuration(simResult.plannedDurationMinutes)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Target difference</span>
                <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-300">
                  {simResult.targetDifferenceMinutes >= 0 ? '+' : ''}
                  {simResult.targetDifferenceMinutes} min
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Weekly planned total</span>
                <span className="font-mono text-slate-900 dark:text-white">
                  {formatDuration(simResult.weeklyPlannedMinutes)}
                </span>
              </div>
              {simResult.deltaVsHistoricalMinutes !== null && (
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Vs historical average</span>
                  <span className="font-mono text-slate-900 dark:text-white">
                    {simResult.deltaVsHistoricalMinutes >= 0 ? '+' : ''}
                    {simResult.deltaVsHistoricalMinutes} min / night
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-xs text-rose-700 dark:text-rose-200">
              {simResult.error}
            </div>
          )}

          <button
            type="button"
            disabled={savingGoal || !simResult.valid}
            onClick={handleSaveAsGoal}
            className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            {savingGoal ? 'Saving...' : 'Save This as My Sleep Goal'}
          </button>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Hypothetical simulation only: results reflect arithmetic schedule planning and are not predictions of actual sleep onset or health outcomes.
          </p>
        </section>

        {/* 7-Day Simulation Chart + Smart Wake-Up Planner */}
        <div className="lg:col-span-7 space-y-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Hypothetical {Math.min(7, daysToSimulate)}-Day Schedule Projection
            </h2>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={simResult.schedulePreview}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                  <XAxis dataKey="day" stroke="#94A3B8" fontSize={12} />
                  <YAxis stroke="#94A3B8" fontSize={12} domain={[0, 12]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0E1528',
                      borderColor: '#312E81',
                      color: '#F8FAFC',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                    }}
                  />
                  <ReferenceLine
                    y={Number((targetMinutes / 60).toFixed(2))}
                    stroke="#FBBF24"
                    strokeDasharray="4 4"
                  />
                  <Bar dataKey="durationHours" name="Planned Hours" fill="#818CF8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Smart Wake-Up Planner */}
          <section className="p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-4">
            <div className="flex items-center gap-2">
              <AlarmClock className="w-5 h-5 text-amber-500" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Smart Wake-Up Planner
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="plan-wake" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Desired Wake-Up Time
                </label>
                <input
                  id="plan-wake"
                  type="time"
                  value={plannerWakeTime}
                  onChange={(e) => setPlannerWakeTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="plan-wind" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Wind-Down Period (Minutes)
                </label>
                <input
                  id="plan-wind"
                  type="number"
                  min={0}
                  max={120}
                  step={5}
                  value={windDownMinutes}
                  onChange={(e) => setWindDownMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {wakePlan.valid && (
              <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-[#141D38] border border-slate-200 dark:border-indigo-900/60">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Suggested Sleep Start</p>
                  <p className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {formatTime12h(wakePlan.suggestedBedtime)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Suggested Wind-Down Start</p>
                  <p className="font-mono text-xl font-bold text-indigo-600 dark:text-indigo-300 mt-0.5">
                    {formatTime12h(wakePlan.suggestedWindDownStart)}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                Planning calculation based on your {formatDuration(targetMinutes)} target, not a prediction of actual sleep onset.
              </p>
              <button
                type="button"
                onClick={handleSaveWakePlan}
                disabled={savingGoal}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium whitespace-nowrap"
              >
                Save Schedule
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
