import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  Brain,
  Compass,
  Dna,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { api, setAuthToken } from './api/client';
import { AiCoachView } from './components/AiCoachView';
import { AuthView } from './components/AuthView';
import { CosmicDashboard, type NavSection } from './components/CosmicDashboard';
import { LogSleepView } from './components/LogSleepView';
import { PreferencesView } from './components/PreferencesView';
import { SleepAnalyticsView } from './components/SleepAnalyticsView';
import { SleepDetectiveView } from './components/SleepDetectiveView';
import { SleepDnaView } from './components/SleepDnaView';
import { SleepHistoryView } from './components/SleepHistoryView';
import { SleepJournalView } from './components/SleepJournalView';
import { SleepSimulatorView } from './components/SleepSimulatorView';
import { SleepUniverseView } from './components/SleepUniverseView';
import { SomniaLogo } from './components/SomniaLogo';
import type {
  HabitCorrelationItem,
  JournalEntry,
  LifestyleRecord,
  MoodRecord,
  RoutineCompletionLog,
  RoutineItem,
  SleepChallenge,
  SleepDNAProfile,
  SleepNotification,
  SleepRecord,
  SleepUniverseState,
  UserPreferences,
  UserProfile,
} from './shared/types';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Cosmic Dashboard', icon: LayoutDashboard },
  { id: 'log', label: 'Log Sleep', icon: PlusCircle },
  { id: 'history', label: 'Sleep History', icon: History },
  { id: 'analytics', label: 'Sleep Analytics', icon: BarChart3 },
  { id: 'dna', label: 'Sleep DNA', icon: Dna },
  { id: 'detective', label: 'Sleep Detective', icon: Search },
  { id: 'coach', label: 'AI Sleep Coach', icon: Brain },
  { id: 'universe', label: 'Sleep Universe', icon: Sparkles },
  { id: 'journal', label: 'Sleep Journal', icon: BookOpen },
  { id: 'simulator', label: 'Sleep Simulator', icon: Compass },
  { id: 'preferences', label: 'Preferences', icon: Settings },
];

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [welcomeBanner, setWelcomeBanner] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [sleepRecords, setSleepRecords] = useState<SleepRecord[]>([]);
  const [sleepDna, setSleepDna] = useState<SleepDNAProfile | null>(null);
  const [lifestyleRecords, setLifestyleRecords] = useState<LifestyleRecord[]>([]);
  const [lifestylePairedCount, setLifestylePairedCount] = useState(0);
  const [correlations, setCorrelations] = useState<HabitCorrelationItem[]>([]);
  const [moodRecords, setMoodRecords] = useState<MoodRecord[]>([]);
  const [routineItems, setRoutineItems] = useState<RoutineItem[]>([]);
  const [routineLogs, setRoutineLogs] = useState<RoutineCompletionLog[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [universe, setUniverse] = useState<SleepUniverseState | null>(null);
  const [challenges, setChallenges] = useState<SleepChallenge[]>([]);
  const [notifications, setNotifications] = useState<SleepNotification[]>([]);

  const [editingSleepRecord, setEditingSleepRecord] = useState<SleepRecord | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAllUserData = useCallback(async () => {
    setLoadingWorkspace(true);
    setLoadError(null);
    try {
      const [
        prefRes,
        sleepRes,
        dnaRes,
        lifeRes,
        moodRes,
        routineRes,
        journalRes,
        uniRes,
        notifRes,
      ] = await Promise.all([
        api.getPreferences(),
        api.getSleepRecords(),
        api.getSleepDNA(),
        api.getLifestyle(),
        api.getMoods(),
        api.getRoutines(),
        api.getJournal(),
        api.getUniverse(),
        api.getNotifications(),
      ]);

      setPreferences(prefRes.preferences);
      setSleepRecords(Array.isArray(sleepRes?.records) ? sleepRes.records : []);
      setSleepDna(dnaRes.profile ?? null);
      setLifestyleRecords(Array.isArray(lifeRes?.records) ? lifeRes.records : []);
      setLifestylePairedCount(lifeRes?.analysis?.pairedDaysCount ?? 0);
      setCorrelations(Array.isArray(lifeRes?.analysis?.correlations) ? lifeRes.analysis.correlations : []);
      setMoodRecords(Array.isArray(moodRes?.records) ? moodRes.records : []);
      setRoutineItems(Array.isArray(routineRes?.items) ? routineRes.items : []);
      setRoutineLogs(Array.isArray(routineRes?.logs) ? routineRes.logs : []);
      setJournalEntries(Array.isArray(journalRes?.entries) ? journalRes.entries : []);
      setUniverse(uniRes.universe ?? null);
      setChallenges(Array.isArray(uniRes?.challenges) ? uniRes.challenges : []);
      setNotifications(Array.isArray(notifRes?.notifications) ? notifRes.notifications : []);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load your sleep workspace.');
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  // Support ?autostart=1 for immediate Demo Explorer session
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !user) {
      api
        .demoLogin()
        .then((res) => {
          setAuthToken(res.token);
          setUser(res.user);
          setWelcomeBanner(res.welcomeMessage);
        })
        .catch(() => {
          // Leave AuthView visible if demo login fails
        });
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void loadAllUserData();
    }
  }, [user, loadAllUserData]);

  // Sync Tailwind dark class with user theme preference
  useEffect(() => {
    const isDark = (preferences?.theme ?? 'dark') === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
  }, [preferences?.theme]);

  const handleToggleTheme = async () => {
    if (!preferences) return;
    const nextTheme = preferences.theme === 'dark' ? 'light' : 'dark';
    setPreferences({ ...preferences, theme: nextTheme });
    try {
      const res = await api.updatePreferences({ theme: nextTheme });
      setPreferences(res.preferences);
    } catch {
      // Revert if save fails
      setPreferences(preferences);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Proceed with local sign out
    }
    setAuthToken(null);
    setUser(null);
    setPreferences(null);
    setSleepRecords([]);
    setActiveSection('dashboard');
  };

  const handleNavigate = (section: NavSection) => {
    if (section !== 'log') {
      setEditingSleepRecord(null);
    }
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const handleDismissNotification = async (notificationId: string) => {
    try {
      const res = await api.dismissNotification(notificationId);
      setNotifications(res.notifications);
    } catch {
      // Ignore transient dismiss error
    }
  };

  if (!user) {
    return (
      <AuthView
        onAuthenticated={(loggedInUser, msg) => {
          setUser(loggedInUser);
          setWelcomeBanner(msg);
          setActiveSection('dashboard');
        }}
      />
    );
  }

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-[#FBF6FF] via-[#F4F2FF] to-[#EEF9F7] dark:bg-none dark:bg-[#040713] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row transition-colors overflow-x-hidden">
      {/* Ambient Animated Pastel Aurora, Moving Starfield & Shooting Star Layer */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="hidden dark:block absolute inset-0 somnia-starfield somnia-starfield-moving opacity-75" />
        {/* Pastel Lavender + Blush Aurora Orb */}
        <div
          className="absolute -top-36 left-1/4 w-[40rem] h-[40rem] rounded-full blur-3xl somnia-aurora opacity-75 dark:opacity-50"
          style={{
            background:
              'radial-gradient(circle, rgba(221, 214, 254, 0.42) 0%, rgba(251, 207, 232, 0.25) 45%, transparent 72%)',
          }}
        />
        {/* Pastel Mint + Sky Aurora Orb */}
        <div
          className="absolute -bottom-44 right-1/6 w-[36rem] h-[36rem] rounded-full blur-3xl somnia-aurora opacity-70 dark:opacity-45"
          style={{
            background:
              'radial-gradient(circle, rgba(167, 243, 208, 0.34) 0%, rgba(186, 230, 253, 0.22) 48%, transparent 74%)',
            animationDelay: '-7s',
          }}
        />
        {/* Pastel Peach Floating Nebula Glow */}
        <div
          className="hidden sm:block absolute top-1/2 left-12 w-72 h-72 rounded-full blur-3xl somnia-float-slow opacity-45 dark:opacity-25"
          style={{
            background:
              'radial-gradient(circle, rgba(253, 230, 138, 0.28) 0%, rgba(249, 168, 212, 0.16) 55%, transparent 75%)',
          }}
        />
        {/* Occasional Subtle Shooting Star Streak */}
        <div
          className="hidden dark:block absolute top-16 left-1/4 w-28 h-[1.5px] rounded-full somnia-shooting-star"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(221, 214, 254, 0.7) 55%, rgba(253, 230, 138, 0.95) 100%)',
          }}
        />
      </div>

      {/* Mobile Compact Header (< 15% height) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between bg-white/85 dark:bg-[#080E20]/85 backdrop-blur-xl border-b border-violet-200/70 dark:border-indigo-300/15">
        <div className="flex items-center gap-2.5">
          <SomniaLogo size={26} className="somnia-float-slow" />
          <span className="font-display text-base font-bold tracking-tight bg-gradient-to-r from-indigo-700 via-violet-600 to-rose-500 dark:from-indigo-100 dark:via-pink-200 dark:to-emerald-200 bg-clip-text text-transparent">
            SOMNIA
          </span>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          className="p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-violet-50 dark:hover:bg-indigo-500/15"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Horizontal Quick-Switch Bar (shows all options at a glance on smaller screens) */}
      <nav
        aria-label="Quick section navigation"
        className="lg:hidden relative z-20 flex items-center gap-1.5 px-3 py-2 bg-white/80 dark:bg-[#080E20]/80 backdrop-blur-lg border-b border-violet-200/70 dark:border-indigo-300/15 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-indigo-500 via-violet-500 to-pink-400 text-white shadow-md shadow-violet-500/25'
                  : 'bg-violet-50/90 dark:bg-[#111936]/90 text-slate-700 dark:text-slate-300 hover:bg-violet-100 dark:hover:bg-[#192347]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Sidebar Navigation (Desktop persistent + Mobile overlay drawer) */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 top-14 z-20 flex' : 'hidden'
        } lg:sticky lg:top-0 lg:h-screen lg:flex lg:w-64 lg:shrink-0 relative z-10 flex-col justify-between bg-white/80 dark:bg-[#080D1F]/80 backdrop-blur-xl border-r border-violet-200/70 dark:border-indigo-300/15 p-4 overflow-y-auto`}
      >
        <div className="space-y-6">
          {/* Desktop Brand Header */}
          <div className="hidden lg:flex items-center gap-3 px-2 pt-1.5">
            <div className="relative flex items-center justify-center somnia-float-slow">
              <div
                aria-hidden="true"
                className="absolute -inset-2 rounded-full bg-gradient-to-tr from-violet-300/40 via-pink-200/30 to-emerald-200/30 blur-md"
              />
              <SomniaLogo size={34} className="relative z-10" />
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-tight bg-gradient-to-r from-indigo-700 via-violet-600 to-rose-500 dark:from-white dark:via-pink-200 dark:to-emerald-200 bg-clip-text text-transparent block leading-none">
                SOMNIA
              </span>
              <span className="text-[11px] text-slate-500 dark:text-violet-200/80 block mt-1">
                Personal Sleep Universe
              </span>
            </div>
          </div>

          <nav aria-label="Main navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-500 via-violet-500 to-pink-400/90 text-white shadow-[0_6px_22px_-4px_rgba(167,139,250,0.55)]'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-violet-50/90 dark:hover:bg-violet-400/10 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-indigo-400 dark:text-violet-300/80'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Profile & Footer Controls */}
        <div className="pt-4 mt-6 border-t border-slate-200 dark:border-indigo-950/80 space-y-3">
          <div className="flex items-center gap-3 px-2">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.displayName}
                className="w-9 h-9 rounded-full object-cover border border-indigo-400/40 shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {user.displayName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                {user.displayName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle light or dark theme"
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-slate-100 dark:bg-[#141D38] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#1B2648] transition-colors"
            >
              {(preferences?.theme ?? 'dark') === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Dark</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-200 dark:border-indigo-900/70 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#141D38] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 min-w-0 p-5 sm:p-8 lg:p-10 max-w-7xl mx-auto w-full">
        {loadingWorkspace && !preferences ? (
          <div className="py-24 text-center space-y-3">
            <SomniaLogo size={42} className="mx-auto somnia-twinkle" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Calibrating your Personal Sleep Universe...
            </p>
          </div>
        ) : loadError ? (
          <div role="alert" className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 space-y-3">
            <p className="text-sm text-rose-800 dark:text-rose-200">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadAllUserData()}
              className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-medium"
            >
              Retry
            </button>
          </div>
        ) : (
          preferences && (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSection}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              >
                {activeSection === 'dashboard' && (
                  <CosmicDashboard
                    user={user}
                    preferences={preferences}
                    sleepRecords={sleepRecords}
                    universe={universe}
                    notifications={notifications}
                    welcomeBanner={welcomeBanner}
                    onDismissWelcome={() => setWelcomeBanner(null)}
                    onDismissNotification={handleDismissNotification}
                    onNavigate={handleNavigate}
                  />
                )}

                {activeSection === 'log' && (
                  <LogSleepView
                    preferences={preferences}
                    editingRecord={editingSleepRecord}
                    onCancelEdit={() => {
                      setEditingSleepRecord(null);
                      setActiveSection('history');
                    }}
                    onSaved={async (_record, isEdit) => {
                      await loadAllUserData();
                      if (isEdit) {
                        setEditingSleepRecord(null);
                        setActiveSection('history');
                      }
                    }}
                  />
                )}

                {activeSection === 'history' && (
                  <SleepHistoryView
                    records={sleepRecords}
                    preferences={preferences}
                    onEditRecord={(rec) => {
                      setEditingSleepRecord(rec);
                      setActiveSection('log');
                    }}
                    onRecordDeleted={async () => {
                      await loadAllUserData();
                    }}
                    onLogNew={() => handleNavigate('log')}
                  />
                )}

                {activeSection === 'analytics' && (
                  <SleepAnalyticsView records={sleepRecords} preferences={preferences} />
                )}

                {activeSection === 'dna' && (
                  <SleepDnaView
                    profile={sleepDna}
                    onProfileUpdated={(p) => setSleepDna(p)}
                    onLogSleep={() => handleNavigate('log')}
                  />
                )}

                {activeSection === 'detective' && (
                  <SleepDetectiveView
                    records={lifestyleRecords}
                    pairedDaysCount={lifestylePairedCount}
                    correlations={correlations}
                    onRefresh={loadAllUserData}
                  />
                )}

                {activeSection === 'coach' && <AiCoachView />}

                {activeSection === 'universe' && (
                  <SleepUniverseView
                    universe={universe}
                    challenges={challenges}
                    onRefresh={loadAllUserData}
                  />
                )}

                {activeSection === 'journal' && (
                  <SleepJournalView
                    journalEntries={journalEntries}
                    moodRecords={moodRecords}
                    sleepRecords={sleepRecords}
                    routineItems={routineItems}
                    routineLogs={routineLogs}
                    onRefresh={loadAllUserData}
                  />
                )}

                {activeSection === 'simulator' && (
                  <SleepSimulatorView
                    preferences={preferences}
                    sleepRecords={sleepRecords}
                    onPreferencesUpdated={(p) => setPreferences(p)}
                  />
                )}

                {activeSection === 'preferences' && (
                  <PreferencesView
                    user={user}
                    preferences={preferences}
                    sleepRecords={sleepRecords}
                    sleepDna={sleepDna}
                    correlations={correlations}
                    notifications={notifications}
                    onUserUpdated={(u) => setUser(u)}
                    onPreferencesUpdated={(p) => setPreferences(p)}
                    onDismissNotification={handleDismissNotification}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )
        )}
      </main>
    </div>
  );
}
