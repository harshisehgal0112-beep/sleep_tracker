import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingDown, TrendingUp } from 'lucide-react';
import {
  computeAnalytics,
  formatDuration,
  formatTime12h,
  minutesToTime,
} from '../shared/sleepEngine';
import type { SleepRecord, UserPreferences } from '../shared/types';

interface SleepAnalyticsViewProps {
  records: SleepRecord[];
  preferences: UserPreferences;
}

const QUALITY_COLORS = ['#818CF8', '#34D399', '#FBBF24', '#FB7185', '#F43F5E'];

export const SleepAnalyticsView: React.FC<SleepAnalyticsViewProps> = ({
  records,
  preferences,
}) => {
  const [windowMode, setWindowMode] = useState<'7d' | '30d' | 'custom'>('7d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const filteredRecords = useMemo(() => {
    if (windowMode !== 'custom') return records;
    return records.filter((r) => {
      if (customStart && r.sleepDate < customStart) return false;
      if (customEnd && r.sleepDate > customEnd) return false;
      return true;
    });
  }, [records, windowMode, customStart, customEnd]);

  const analytics = useMemo(() => {
    if (windowMode === '7d') return computeAnalytics(records, preferences.targetMinutes, 7);
    if (windowMode === '30d') return computeAnalytics(records, preferences.targetMinutes, 30);
    return computeAnalytics(filteredRecords, preferences.targetMinutes, 'all');
  }, [records, filteredRecords, preferences.targetMinutes, windowMode]);

  const monthlyComparison = useMemo(
    () => computeAnalytics(records, preferences.targetMinutes, 30),
    [records, preferences.targetMinutes]
  );

  const qualityChartData = useMemo(() => {
    return Object.entries(analytics.qualityDistribution)
      .map(([name, value]) => ({ name, value }))
      .filter((d) => d.value > 0);
  }, [analytics.qualityDistribution]);

  const consistencyChartData = useMemo(() => {
    return analytics.dailySeries.map((d) => ({
      label: d.label,
      bedHour: Number(((d.bedtimeMinutesFromMidnight + 1440) / 60).toFixed(2)),
      wakeHour: Number((d.waketimeMinutesFromMidnight / 60).toFixed(2)),
      bedFormatted: formatTime12h(minutesToTime(d.bedtimeMinutesFromMidnight)),
      wakeFormatted: formatTime12h(minutesToTime(d.waketimeMinutesFromMidnight)),
    }));
  }, [analytics.dailySeries]);

  const evolutionTimeline = useMemo(() => {
    const byMonth = new Map<string, SleepRecord[]>();
    for (const r of records) {
      const m = r.sleepDate.slice(0, 7);
      const list = byMonth.get(m) ?? [];
      list.push(r);
      byMonth.set(m, list);
    }
    return Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, list]) => {
        const stats = computeAnalytics(list, preferences.targetMinutes, 'all');
        return {
          month,
          sessions: list.length,
          avgHours: Number((stats.averageDurationMinutes / 60).toFixed(2)),
          consistency: stats.consistencyScore,
          targetPct: stats.targetAchievementPct,
          avgBed: formatTime12h(stats.averageBedtime),
          avgWake: formatTime12h(stats.averageWakeTime),
        };
      });
  }, [records, preferences.targetMinutes]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Sleep Analytics & Evolution
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Calculated strictly from your saved sleep sessions—missing dates are never counted as zero hours.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex p-1 rounded-lg bg-slate-100 dark:bg-[#111933] border border-slate-200 dark:border-indigo-950/80">
            {(['7d', '30d', 'custom'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setWindowMode(mode)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  windowMode === mode
                    ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {mode === '7d' ? '7 Days' : mode === '30d' ? '30 Days' : 'Custom Range'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {windowMode === 'custom' && (
        <div className="flex flex-wrap items-end gap-4 p-4 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80">
          <div>
            <label htmlFor="analytics-start" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              From Date
            </label>
            <input
              id="analytics-start"
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="analytics-end" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              To Date
            </label>
            <input
              id="analytics-end"
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>
        </div>
      )}

      {analytics.totalSessions === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No sleep records exist in this timeframe yet. Log sleep sessions to view charts and comparisons.
          </p>
        </div>
      ) : (
        <>
          {/* Summary KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80">
              <p className="text-xs text-slate-500 dark:text-slate-400">Avg Duration</p>
              <p className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1.5">
                {formatDuration(analytics.averageDurationMinutes)}
              </p>
              {analytics.deltaFromPreviousMinutes !== null && (
                <p
                  className={`text-xs mt-1 inline-flex items-center gap-1 ${
                    analytics.deltaFromPreviousMinutes >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {analytics.deltaFromPreviousMinutes >= 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  <span>
                    {analytics.deltaFromPreviousMinutes >= 0 ? '+' : ''}
                    {analytics.deltaFromPreviousMinutes}m vs prior
                  </span>
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80">
              <p className="text-xs text-slate-500 dark:text-slate-400">Longest</p>
              <p className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1.5">
                {formatDuration(analytics.longestSessionMinutes)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Peak session</p>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80">
              <p className="text-xs text-slate-500 dark:text-slate-400">Shortest</p>
              <p className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1.5">
                {formatDuration(analytics.shortestSessionMinutes)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Minimum night</p>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80">
              <p className="text-xs text-slate-500 dark:text-slate-400">Target Hit</p>
              <p className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1.5">
                {analytics.targetAchievementPct}%
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Goal {formatDuration(preferences.targetMinutes)}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80">
              <p className="text-xs text-slate-500 dark:text-slate-400">Consistency</p>
              <p className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1.5">
                {analytics.consistencyScore}%
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Bed {formatTime12h(analytics.averageBedtime)}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80">
              <p className="text-xs text-slate-500 dark:text-slate-400">Deficit Est.</p>
              <p className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1.5">
                {formatDuration(analytics.totalSleepDeficitMinutes)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Across {analytics.totalSessions} nights
              </p>
            </div>
          </div>

          {/* Primary Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Sleep Duration Bar Chart */}
            <div className="lg:col-span-8 p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Sleep Duration vs Daily Target (Hours)
                </h2>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  Target: {(preferences.targetMinutes / 60).toFixed(1)}h
                </span>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} />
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
                      y={Number((preferences.targetMinutes / 60).toFixed(2))}
                      stroke="#FBBF24"
                      strokeDasharray="4 4"
                    />
                    <Bar dataKey="durationHours" name="Hours Slept" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                      {analytics.dailySeries.map((entry) => (
                        <Cell
                          key={entry.date}
                          fill={entry.targetMet ? '#818CF8' : '#F59E0B'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Quality Distribution Pie */}
            <div className="lg:col-span-4 p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 flex flex-col">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
                Sleep Quality Distribution
              </h2>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={qualityChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={3}
                      isAnimationActive={false}
                    >
                      {qualityChartData.map((_, idx) => (
                        <Cell key={idx} fill={QUALITY_COLORS[idx % QUALITY_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0E1528',
                        borderColor: '#312E81',
                        color: '#F8FAFC',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1.5 text-xs">
                {qualityChartData.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <span
                        className="w-2.5 h-2.5 rounded-sm"
                        style={{ backgroundColor: QUALITY_COLORS[idx % QUALITY_COLORS.length] }}
                      />
                      {item.name}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bedtime & Waking Consistency + Duration Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
                Duration Over Time
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} />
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
                    <Area
                      type="monotone"
                      dataKey="durationHours"
                      name="Hours"
                      stroke="#6366F1"
                      fill="#6366F1"
                      fillOpacity={0.2}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
                Bedtime & Wake-Up Rhythm
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={consistencyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} />
                    <YAxis stroke="#94A3B8" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0E1528',
                        borderColor: '#312E81',
                        color: '#F8FAFC',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="bedHour"
                      name="Bedtime (24h scale)"
                      stroke="#A855F7"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="wakeHour"
                      name="Wake Hour"
                      stroke="#38BDF8"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Sleep Personality Evolution / Monthly Progress */}
          <section className="p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Monthly Sleep Evolution Timeline
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  30-day average: {formatDuration(monthlyComparison.averageDurationMinutes)} ·
                  Bedtime {formatTime12h(monthlyComparison.averageBedtime)} · Wake{' '}
                  {formatTime12h(monthlyComparison.averageWakeTime)}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-indigo-950/80 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-medium">Month</th>
                    <th className="py-2.5 px-4 font-medium text-right">Sessions</th>
                    <th className="py-2.5 px-4 font-medium text-right">Avg Sleep</th>
                    <th className="py-2.5 px-4 font-medium text-right">Avg Bedtime</th>
                    <th className="py-2.5 px-4 font-medium text-right">Avg Wake</th>
                    <th className="py-2.5 px-4 font-medium text-right">Consistency</th>
                    <th className="py-2.5 pl-4 font-medium text-right">Goal Hit</th>
                  </tr>
                </thead>
                <tbody>
                  {evolutionTimeline.map((row) => (
                    <tr
                      key={row.month}
                      className="border-b border-slate-100 dark:border-indigo-950/50 hover:bg-slate-50 dark:hover:bg-[#141D38]/50"
                    >
                      <td className="py-3 pr-4 font-mono font-semibold text-slate-900 dark:text-white">
                        {row.month}
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-slate-700 dark:text-slate-300">
                        {row.sessions}
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-slate-900 dark:text-white">
                        {row.avgHours}h
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-slate-700 dark:text-slate-300">
                        {row.avgBed}
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-slate-700 dark:text-slate-300">
                        {row.avgWake}
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-indigo-600 dark:text-indigo-300">
                        {row.consistency}%
                      </td>
                      <td className="py-3 pl-4 font-mono text-right text-emerald-600 dark:text-emerald-400">
                        {row.targetPct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
