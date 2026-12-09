import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  Compass,
  Dna,
  Flower2,
  History,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Stars,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import {
  computeAnalytics,
  formatDuration,
  formatTime12h,
} from '../shared/sleepEngine';
import type {
  SleepNotification,
  SleepRecord,
  SleepUniverseState,
  UserPreferences,
  UserProfile,
} from '../shared/types';

export type NavSection =
  | 'dashboard'
  | 'log'
  | 'history'
  | 'analytics'
  | 'dna'
  | 'detective'
  | 'coach'
  | 'universe'
  | 'journal'
  | 'simulator'
  | 'preferences';

interface CosmicDashboardProps {
  user: UserProfile;
  preferences: UserPreferences;
  sleepRecords: SleepRecord[];
  universe: SleepUniverseState | null;
  notifications: SleepNotification[];
  welcomeBanner: string | null;
  onDismissWelcome: () => void;
  onDismissNotification: (id: string) => void;
  onNavigate: (section: NavSection) => void;
}

export const CosmicDashboard: React.FC<CosmicDashboardProps> = ({
  user,
  preferences,
  sleepRecords,
  universe,
  notifications,
  welcomeBanner,
  onDismissWelcome,
  onDismissNotification,
  onNavigate,
}) => {
  const [aiInsight, setAiInsight] = useState<{
    headline: string;
    observation: string;
    suggestion: string;
    roleFocus: string;
  } | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);

  const sortedRecords = [...sleepRecords].sort((a, b) => b.sleepDate.localeCompare(a.sleepDate));
  const latestSleep = sortedRecords[0] ?? null;
  const weekly = computeAnalytics(sleepRecords, preferences.targetMinutes, 7);

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const targetProgressPct = latestSleep
    ? Math.min(100, Math.round((latestSleep.durationMinutes / preferences.targetMinutes) * 100))
    : 0;
  const ringRadius = 74;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (targetProgressPct / 100) * ringCircumference;

  const unreadAlerts = notifications.filter((n) => !n.readStatus);

  const handleLoadInsight = async () => {
    setInsightLoading(true);
    setInsightError(null);
    try {
      const res = await api.getDailyInsight();
      setAiInsight(res.insight);
    } catch (err) {
      setInsightError(err instanceof Error ? err.message : 'Unable to generate AI insight.');
    } finally {
      setInsightLoading(false);
    }
  };

  const unlockedPlanetsCount = universe?.planets.filter((p) => p.unlocked).length ?? 0;
  const unlockedPlantsCount = universe?.plants.filter((p) => p.unlocked).length ?? 0;
  const activeEnv = universe?.environments.find((e) => e.id === universe.activeEnvironmentId);

  const wellnessSuggestion =
    sleepRecords.length === 0
      ? 'Log your first sleep session to calibrate your Nightly Universe and daily target ring.'
      : weekly.consistencyScore < 70
      ? 'Aim to keep tonight’s bedtime within 30 minutes of your preferred schedule to strengthen rhythm.'
      : weekly.averageDurationMinutes < preferences.targetMinutes
      ? `Your weekly average is ${Math.round(preferences.targetMinutes - weekly.averageDurationMinutes)} minutes under goal—try starting wind-down 20 minutes earlier.`
      : 'Your weekly rhythm is well aligned with your target. Keep nurturing your evening relaxation routine.';

  return (
    <div className="space-y-6">
      {welcomeBanner && (
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/70">
          <div className="flex items-center gap-3">
            <Sparkles className="w-4 h-4 text-indigo-600 dark:text-amber-300 shrink-0" />
            <p className="text-sm font-medium text-indigo-950 dark:text-indigo-100">
              {welcomeBanner} Good to see you, {user.displayName}.
            </p>
          </div>
          <button
            type="button"
            onClick={onDismissWelcome}
            aria-label="Dismiss welcome message"
            className="p-1.5 rounded-lg text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-violet-600 dark:text-pink-200/90">
            {todayFormatted}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight mt-1 [text-wrap:balance] bg-gradient-to-r from-indigo-900 via-violet-700 to-rose-500 dark:from-white dark:via-pink-200 dark:to-emerald-200 bg-clip-text text-transparent">
            Welcome to your universe, {user.displayName.split(' ')[0]}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('log')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-pink-400 hover:brightness-110 text-white text-sm font-medium shadow-[0_8px_24px_-4px_rgba(167,139,250,0.55)] transition-all whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Log Sleep</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('coach')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 dark:bg-[#0E1630]/85 backdrop-blur-md hover:bg-violet-50 dark:hover:bg-[#162146] border border-violet-200/80 dark:border-pink-200/20 text-slate-800 dark:text-slate-100 text-sm font-medium shadow-sm transition-all whitespace-nowrap"
          >
            <Brain className="w-4 h-4 text-violet-500 dark:text-pink-200" />
            <span>Ask Sleep AI</span>
          </button>
        </div>
      </div>

      {/* Gentle Smart Warnings */}
      {unreadAlerts.length > 0 && (
        <div className="space-y-2">
          {unreadAlerts.slice(0, 2).map((alert) => (
            <div
              key={alert.notificationId}
              className="flex items-start justify-between gap-3 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 mt-0.5 shrink-0" />
                <p className="text-sm text-amber-950 dark:text-amber-100">{alert.message}</p>
              </div>
              <button
                type="button"
                onClick={() => onDismissNotification(alert.notificationId)}
                aria-label="Dismiss sleep notice"
                className="p-1 text-amber-700 dark:text-amber-300 hover:opacity-80 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Central Visualization: Your Nightly Universe + Key Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Hero Card: Your Nightly Universe */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          aria-label="Your Nightly Universe"
          className="lg:col-span-7 relative overflow-hidden rounded-2xl bg-[#070B1A] border border-violet-300/25 text-white p-6 sm:p-8 flex flex-col justify-between min-h-[360px] shadow-[0_24px_64px_-20px_rgba(139,92,246,0.45)]"
        >
          <div className="absolute inset-0 pointer-events-none opacity-60 overflow-hidden">
            <img
              src="/src/assets/images/somnia_galaxy_nebula_1796798051190.jpg"
              alt="Your Nightly Universe galaxy visualization"
              className="w-full h-full object-cover somnia-galaxy-move"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-[#070B1A]/90 via-[#111234]/68 to-[#25133B]/42" />
          </div>
          {/* Pastel top rim highlight & floating cosmic sparkles */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-pink-200/70 to-transparent"
          />
          <div aria-hidden="true" className="pointer-events-none absolute top-7 right-24 w-2 h-2 rounded-full bg-pink-200/90 somnia-twinkle" />
          <div aria-hidden="true" className="pointer-events-none absolute top-24 right-12 w-1.5 h-1.5 rounded-full bg-emerald-200/90 somnia-float" />
          <div aria-hidden="true" className="pointer-events-none absolute bottom-16 right-16 w-1.5 h-1.5 rounded-full bg-amber-200/90 somnia-twinkle" style={{ animationDelay: '-2s' }} />

          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-pink-200/90">Your Nightly Universe</p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-white mt-1">
                {latestSleep ? 'Last Night Summary' : 'Awaiting Your First Night'}
              </h2>
              <p className="text-sm text-indigo-100/80 mt-1">
                {latestSleep
                  ? `${latestSleep.sleepDate} · ${formatTime12h(latestSleep.bedAt)} to ${formatTime12h(latestSleep.wakeAt)}`
                  : 'Record a sleep session to illuminate your personal galaxy.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('universe')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-pink-200/25 text-xs font-medium text-white transition-all whitespace-nowrap shrink-0 shadow-sm"
            >
              <span>Open Universe</span>
              <ArrowRight className="w-3.5 h-3.5 text-pink-200" />
            </button>
          </div>

          {/* Center Moon + Dynamic Sleep Goal Progress Ring */}
          <div className="relative z-10 my-6 flex flex-col sm:flex-row items-center gap-6 sm:gap-10">
            <div className="relative w-48 h-48 shrink-0 flex items-center justify-center somnia-float-slow">
              {/* Outer atmospheric pulsing pastel glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-7 rounded-full blur-md somnia-moon-glow"
                style={{
                  background:
                    'radial-gradient(circle, rgba(221, 214, 254, 0.44) 0%, rgba(249, 168, 212, 0.24) 38%, rgba(167, 243, 208, 0.08) 58%, transparent 72%)',
                }}
              />
              {/* Secondary soft pastel moonlight rim halo */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-1 rounded-full blur-[2px] somnia-moon-halo"
                style={{
                  background:
                    'radial-gradient(circle, rgba(252, 231, 243, 0.34) 36%, rgba(196, 181, 253, 0.24) 60%, transparent 74%)',
                }}
              />
              {/* Outer rotating celestial meridian orbit ring */}
              <svg
                className="pointer-events-none absolute inset-0 w-48 h-48 somnia-orbit opacity-70"
                viewBox="0 0 192 192"
                aria-hidden="true"
              >
                <circle
                  cx="96"
                  cy="96"
                  r="91"
                  fill="none"
                  stroke="rgba(251, 207, 232, 0.38)"
                  strokeWidth="1"
                  strokeDasharray="3 7"
                />
                <circle cx="96" cy="5" r="2.5" fill="#FDE68A" />
                <circle cx="187" cy="96" r="2" fill="#A7F3D0" />
              </svg>
              {/* Inner counter-rotating pastel ring */}
              <svg
                className="pointer-events-none absolute inset-2 w-44 h-44 somnia-orbit-reverse opacity-60"
                viewBox="0 0 176 176"
                aria-hidden="true"
              >
                <circle
                  cx="88"
                  cy="88"
                  r="82"
                  fill="none"
                  stroke="rgba(186, 230, 253, 0.35)"
                  strokeWidth="1"
                  strokeDasharray="2 9"
                />
                <circle cx="88" cy="6" r="2" fill="#FBCFE8" />
              </svg>

              <svg className="relative z-10 w-44 h-44 -rotate-90" viewBox="0 0 180 180" aria-hidden="true">
                <defs>
                  <filter id="somnia-moon-arc-glow" x="-25%" y="-25%" width="150%" height="150%">
                    <feGaussianBlur stdDeviation="2.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <linearGradient id="somnia-arc-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FBCFE8" />
                    <stop offset="50%" stopColor="#C4B5FD" />
                    <stop offset="100%" stopColor="#A7F3D0" />
                  </linearGradient>
                </defs>
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(221, 214, 254, 0.2)"
                  strokeWidth="8"
                />
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#somnia-arc-grad)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  filter="url(#somnia-moon-arc-glow)"
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-6 z-10 rounded-full overflow-hidden border border-pink-200/45 shadow-[0_0_32px_rgba(196,181,253,0.45)]">
                <img
                  src="/src/assets/images/somnia_nightly_moon_1796798050471.jpg"
                  alt="Glowing nightly moon"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-[#070B16]/45 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-2xl font-bold text-white drop-shadow-sm">
                    {latestSleep ? formatDuration(latestSleep.durationMinutes) : '0h 0m'}
                  </span>
                  <span className="text-xs text-pink-100 mt-0.5 drop-shadow-sm">
                    {targetProgressPct}% of goal
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-8 gap-y-5 w-full">
              <div>
                <p className="text-xs text-indigo-200/80">Daily Target</p>
                <p className="font-mono text-xl font-semibold text-sky-100 mt-0.5">
                  {formatDuration(preferences.targetMinutes)}
                </p>
              </div>
              <div>
                <p className="text-xs text-indigo-200/80">Last Quality</p>
                <p className="font-mono text-xl font-semibold text-emerald-200 mt-0.5">
                  {latestSleep ? latestSleep.quality : 'No data'}
                </p>
              </div>
              <div>
                <p className="text-xs text-indigo-200/80">Galaxy Level</p>
                <p className="font-mono text-xl font-bold bg-gradient-to-r from-amber-200 via-pink-200 to-violet-200 bg-clip-text text-transparent mt-0.5">
                  Level {universe?.galaxyLevel ?? 1}
                </p>
              </div>
              <div>
                <p className="text-xs text-indigo-200/80">Stars & Planets</p>
                <p className="font-mono text-xl font-semibold text-pink-100 mt-0.5">
                  {universe?.starsCount ?? 0} · {unlockedPlanetsCount}
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-100/90">
            <span>
              Daily Wellness Suggestion: {wellnessSuggestion}
            </span>
          </div>
        </motion.section>

        {/* Right Column: 4 Pastel-Accented Key Metrics + Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.06 }}
          className="lg:col-span-5 flex flex-col justify-between gap-5"
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="relative overflow-hidden p-5 rounded-2xl bg-white/85 dark:bg-[#0B1228]/80 backdrop-blur-xl border border-sky-200/80 dark:border-sky-200/15 shadow-sm hover:-translate-y-0.5 hover:border-sky-300/60 transition-all">
              <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-300 via-indigo-300 to-transparent" />
              <p className="text-xs font-medium text-slate-600 dark:text-sky-200/80">Weekly Average</p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-sky-50 mt-2">
                {weekly.totalSessions > 0 ? formatDuration(weekly.averageDurationMinutes) : '--'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {weekly.totalSessions} logged nights
              </p>
            </div>

            <div className="relative overflow-hidden p-5 rounded-2xl bg-white/85 dark:bg-[#0B1228]/80 backdrop-blur-xl border border-pink-200/80 dark:border-pink-200/15 shadow-sm hover:-translate-y-0.5 hover:border-pink-300/60 transition-all">
              <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pink-300 via-violet-300 to-transparent" />
              <p className="text-xs font-medium text-slate-600 dark:text-pink-200/80">Consistency Score</p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-pink-50 mt-2">
                {weekly.totalSessions > 0 ? `${weekly.consistencyScore}%` : '--'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Bedtime & wake stability
              </p>
            </div>

            <div className="relative overflow-hidden p-5 rounded-2xl bg-white/85 dark:bg-[#0B1228]/80 backdrop-blur-xl border border-amber-200/80 dark:border-amber-200/15 shadow-sm hover:-translate-y-0.5 hover:border-amber-300/60 transition-all">
              <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-200 via-rose-200 to-transparent" />
              <p className="text-xs font-medium text-slate-600 dark:text-amber-200/85">Sleep Streak</p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-amber-50 mt-2">
                {weekly.currentStreakDays}d
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Consecutive days logged
              </p>
            </div>

            <div className="relative overflow-hidden p-5 rounded-2xl bg-white/85 dark:bg-[#0B1228]/80 backdrop-blur-xl border border-emerald-200/80 dark:border-emerald-200/15 shadow-sm hover:-translate-y-0.5 hover:border-emerald-300/60 transition-all">
              <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-300 via-teal-200 to-transparent" />
              <p className="text-xs font-medium text-slate-600 dark:text-emerald-200/85">Target Hit Rate</p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-emerald-50 mt-2">
                {weekly.totalSessions > 0 ? `${weekly.targetAchievementPct}%` : '--'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Last 7 days
              </p>
            </div>
          </div>

          {/* Quick Actions: All Dashboard Options */}
          <div className="p-5 rounded-2xl bg-white/85 dark:bg-[#0B1228]/80 backdrop-blur-xl border border-violet-200/70 dark:border-violet-300/15 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Explore Your Universe
              </h3>
              <span className="text-[11px] text-violet-600 dark:text-pink-200/80">
                All tools
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'log' as const, label: 'Log Sleep', icon: Moon, accent: 'text-indigo-500 dark:text-indigo-200', bg: 'bg-indigo-100/80 dark:bg-indigo-300/15' },
                { id: 'history' as const, label: 'Sleep History', icon: History, accent: 'text-sky-600 dark:text-sky-200', bg: 'bg-sky-100/80 dark:bg-sky-300/15' },
                { id: 'analytics' as const, label: 'Sleep Analytics', icon: BarChart3, accent: 'text-violet-600 dark:text-violet-200', bg: 'bg-violet-100/80 dark:bg-violet-300/15' },
                { id: 'dna' as const, label: 'Sleep DNA', icon: Dna, accent: 'text-pink-600 dark:text-pink-200', bg: 'bg-pink-100/80 dark:bg-pink-300/15' },
                { id: 'detective' as const, label: 'Sleep Detective', icon: Search, accent: 'text-teal-600 dark:text-teal-200', bg: 'bg-teal-100/80 dark:bg-teal-300/15' },
                { id: 'coach' as const, label: 'AI Sleep Coach', icon: Brain, accent: 'text-purple-600 dark:text-purple-200', bg: 'bg-purple-100/80 dark:bg-purple-300/15' },
                { id: 'universe' as const, label: 'Sleep Universe', icon: Stars, accent: 'text-amber-600 dark:text-amber-200', bg: 'bg-amber-100/80 dark:bg-amber-300/15' },
                { id: 'journal' as const, label: 'Sleep Journal', icon: BookOpen, accent: 'text-emerald-600 dark:text-emerald-200', bg: 'bg-emerald-100/80 dark:bg-emerald-300/15' },
                { id: 'simulator' as const, label: 'Sleep Simulator', icon: Compass, accent: 'text-rose-600 dark:text-rose-200', bg: 'bg-rose-100/80 dark:bg-rose-300/15' },
                { id: 'preferences' as const, label: 'Preferences', icon: Settings, accent: 'text-slate-600 dark:text-slate-200', bg: 'bg-slate-200/70 dark:bg-slate-300/15' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className="group flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-violet-50/60 dark:bg-[#121C3A]/85 hover:bg-violet-100/80 dark:hover:bg-[#1B274F] border border-violet-200/60 dark:border-violet-300/15 hover:border-pink-300/50 text-left text-xs font-medium text-slate-800 dark:text-slate-100 hover:-translate-y-0.5 transition-all min-w-0"
                  >
                    <span className={`w-6 h-6 rounded-lg ${item.bg} flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform`}>
                      <Icon className={`w-3.5 h-3.5 ${item.accent}`} />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Bottom Previews: Latest AI Insight + Sleep Garden Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Latest AI Insight */}
        <section className="relative overflow-hidden p-6 rounded-2xl bg-white/85 dark:bg-[#0B1228]/80 backdrop-blur-xl border border-slate-200/90 dark:border-indigo-400/15 shadow-sm flex flex-col justify-between gap-4">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/50 to-transparent" />
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Latest AI Sleep Insight
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Powered by SOMNIA AI on your actual saved records
              </p>
            </div>
            <button
              type="button"
              onClick={handleLoadInsight}
              disabled={insightLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:brightness-110 disabled:opacity-60 text-white text-xs font-medium shadow-md shadow-indigo-500/25 transition-all whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${insightLoading ? 'animate-spin' : ''}`} />
              <span>{aiInsight ? 'Refresh Insight' : 'Generate Daily Insight'}</span>
            </button>
          </div>

          {insightError && (
            <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">
              {insightError}
            </div>
          )}

          {aiInsight ? (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-300">
                {aiInsight.roleFocus}
              </p>
              <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {aiInsight.headline}
              </h4>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {aiInsight.observation}
              </p>
              <p className="text-sm text-indigo-700 dark:text-indigo-200 font-medium">
                Tonight’s gentle experiment: {aiInsight.suggestion}
              </p>
            </div>
          ) : (
            <div className="py-4 text-sm text-slate-600 dark:text-slate-300">
              Click "Generate Daily Insight" to ask SOMNIA AI to summarize recent patterns across your sleep and habit logs, or open the full AI Sleep Coach for a conversation.
            </div>
          )}
        </section>

        {/* Sleep Garden Preview */}
        <section className="relative overflow-hidden rounded-2xl bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 text-white min-h-[210px] flex flex-col justify-between p-6">
          <div className="absolute inset-0 pointer-events-none opacity-60 overflow-hidden">
            <img
              src="/src/assets/images/somnia_garden_moonlight_1796798051228.jpg"
              alt="Moonlight Sleep Garden preview"
              className="w-full h-full object-cover scale-105"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070B16]/95 via-[#101432]/60 to-[#1D1539]/35" />
          </div>
          {/* Floating pastel garden fireflies */}
          <div aria-hidden="true" className="pointer-events-none absolute top-14 right-20 w-2 h-2 rounded-full bg-emerald-200/85 somnia-float" />
          <div aria-hidden="true" className="pointer-events-none absolute bottom-20 right-32 w-1.5 h-1.5 rounded-full bg-pink-200/85 somnia-twinkle" />

          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-200">Sleep Garden Preview</p>
              <h3 className="font-display text-lg font-semibold text-white mt-1">
                {activeEnv?.name ?? 'Moonlight Garden'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('universe')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-emerald-200/25 text-xs font-medium text-white transition-all whitespace-nowrap"
            >
              <Flower2 className="w-3.5 h-3.5 text-emerald-200" />
              <span>Visit Garden</span>
            </button>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-6 pt-4 border-t border-white/15">
            <div>
              <p className="text-xs text-slate-300">Garden Energy</p>
              <p className="font-mono text-xl font-bold text-white mt-0.5">
                {universe?.gardenEnergy ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-300">Plants Growing</p>
              <p className="font-mono text-xl font-bold text-emerald-300 mt-0.5">
                {unlockedPlantsCount} / {universe?.plants.length ?? 5}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-300">Achievements</p>
              <p className="font-mono text-xl font-bold text-amber-300 mt-0.5">
                {universe?.achievements.filter((a) => a.unlocked).length ?? 0} /{' '}
                {universe?.achievements.length ?? 6}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
