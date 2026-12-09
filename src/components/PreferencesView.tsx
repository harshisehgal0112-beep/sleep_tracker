import React, { useState } from 'react';
import { Bell, CheckCircle2, FileDown, Moon, Shield, Sun, User as UserIcon } from 'lucide-react';
import { api } from '../api/client';
import { formatDuration } from '../shared/sleepEngine';
import type {
  AgeRange,
  HabitCorrelationItem,
  SleepDNAProfile,
  SleepNotification,
  SleepRecord,
  ThemeMode,
  UserPreferences,
  UserProfile,
} from '../shared/types';
import { downloadSleepPdfReport, type ReportType } from '../utils/pdfReport';

interface PreferencesViewProps {
  user: UserProfile;
  preferences: UserPreferences;
  sleepRecords: SleepRecord[];
  sleepDna: SleepDNAProfile | null;
  correlations: HabitCorrelationItem[];
  notifications: SleepNotification[];
  onUserUpdated: (user: UserProfile) => void;
  onPreferencesUpdated: (prefs: UserPreferences) => void;
  onDismissNotification: (id: string) => void;
}

const AGE_GUIDANCE: Record<AgeRange, string> = {
  '18-25': 'General wellness reference for young adults often falls around 7–9 hours (420–540m); individual needs vary.',
  '26-35': 'Many adults in this range aim for 7–9 hours (420–540m); adjust based on how refreshed you feel.',
  '36-50': 'Common adult wellness targets range from 7–9 hours (420–540m), with consistency supporting steady energy.',
  '51-64': 'Typical adult guidance spans 7–8.5 hours (420–510m), tailored to your personal comfort.',
  '65+': 'Many older adults feel rested with 7–8 hours (420–480m); consult a clinician for personalized guidance.',
};

export const PreferencesView: React.FC<PreferencesViewProps> = ({
  user,
  preferences,
  sleepRecords,
  sleepDna,
  correlations,
  notifications,
  onUserUpdated,
  onPreferencesUpdated,
  onDismissNotification,
}) => {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [ageRange, setAgeRange] = useState<AgeRange>(user.ageRange);
  const [timezone, setTimezone] = useState(user.timezone);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? '');

  const [targetMinutes, setTargetMinutes] = useState(preferences.targetMinutes);
  const [preferredBedtime, setPreferredBedtime] = useState(preferences.preferredBedtime);
  const [preferredWakeTime, setPreferredWakeTime] = useState(preferences.preferredWakeTime);
  const [reminderTime, setReminderTime] = useState(preferences.reminderTime);
  const [reminderEnabled, setReminderEnabled] = useState(preferences.reminderEnabled);
  const [alertsEnabled, setAlertsEnabled] = useState(preferences.alertsEnabled);
  const [theme, setTheme] = useState<ThemeMode>(preferences.theme);
  const [aiDataSharingEnabled, setAiDataSharingEnabled] = useState(preferences.aiDataSharingEnabled);
  const [journalAiConsent, setJournalAiConsent] = useState(preferences.journalAiConsent);

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const [userRes, prefRes] = await Promise.all([
        api.updateProfile({ displayName, ageRange, timezone, avatarUrl }),
        api.updatePreferences({
          targetMinutes,
          preferredBedtime,
          preferredWakeTime,
          reminderTime,
          reminderEnabled,
          alertsEnabled,
          theme,
          aiDataSharingEnabled,
          journalAiConsent,
        }),
      ]);
      onUserUpdated(userRes.user);
      onPreferencesUpdated(prefRes.preferences);
      setSavedMsg('Profile and preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setNotifPermission('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      new Notification('SOMNIA Reminders Active', {
        body: `Evening wind-down reminder configured for ${reminderTime}.`,
      });
    }
  };

  const handleDownloadPdf = (reportType: ReportType) => {
    downloadSleepPdfReport({
      reportType,
      user,
      preferences,
      sleepRecords,
      sleepDna,
      correlations,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Preferences, Reports & Alerts
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Personalize your sleep target, theme, notifications, AI privacy settings, and export PDF reports.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveAll}
          className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-6"
        >
          {/* Account & Profile */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-indigo-500" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                User Profile
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pref-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Display Name
                </label>
                <input
                  id="pref-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="pref-age" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Age Range
                </label>
                <select
                  id="pref-age"
                  value={ageRange}
                  onChange={(e) => setAgeRange(e.target.value as AgeRange)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm text-slate-900 dark:text-white"
                >
                  <option value="18-25">18–25</option>
                  <option value="26-35">26–35</option>
                  <option value="36-50">36–50</option>
                  <option value="51-64">51–64</option>
                  <option value="65+">65+</option>
                </select>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {AGE_GUIDANCE[ageRange]}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pref-tz" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Timezone
                </label>
                <input
                  id="pref-tz"
                  type="text"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="pref-avatar" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Avatar Preset
                </label>
                <select
                  id="pref-avatar"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm text-slate-900 dark:text-white"
                >
                  <option value="/src/assets/images/somnia_avatar_explorer_1796798053008.jpg">Stargazer Portrait</option>
                  <option value="/src/assets/images/somnia_nightly_moon_1796798050471.jpg">Lunar Emblem</option>
                  <option value="">Initials Only</option>
                </select>
              </div>
            </div>
          </div>

          {/* Sleep Targets & Schedule */}
          <div className="pt-5 border-t border-slate-200 dark:border-indigo-950/80 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Sleep Targets & Schedule
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="pref-target" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Daily Target ({formatDuration(targetMinutes)})
                </label>
                <input
                  id="pref-target"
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
                <label htmlFor="pref-bed" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Preferred Bedtime
                </label>
                <input
                  id="pref-bed"
                  type="time"
                  value={preferredBedtime}
                  onChange={(e) => setPreferredBedtime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="pref-wake" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Preferred Wake Time
                </label>
                <input
                  id="pref-wake"
                  type="time"
                  value={preferredWakeTime}
                  onChange={(e) => setPreferredWakeTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Theme & Notifications */}
          <div className="pt-5 border-t border-slate-200 dark:border-indigo-950/80 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Appearance, Reminders & Privacy
            </h2>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Interface Theme</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Switch between Midnight Dark and Moonlit Light.</p>
              </div>
              <div className="flex p-1 rounded-lg bg-slate-100 dark:bg-[#111933] border border-slate-200 dark:border-indigo-900/60">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                    theme === 'dark' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                    theme === 'light' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label htmlFor="pref-rem" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Bedtime Reminder Time
                </label>
                <input
                  id="pref-rem"
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={handleRequestNotifications}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-indigo-900/70 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141D38]"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Browser Notifications: {notifPermission}</span>
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                />
                <span>Enable evening bedtime reminder</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertsEnabled}
                  onChange={(e) => setAlertsEnabled(e.target.checked)}
                />
                <span>Enable gentle Smart Sleep Warning alerts when consistency or duration shifts</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiDataSharingEnabled}
                  onChange={(e) => setAiDataSharingEnabled(e.target.checked)}
                />
                <span>Allow AI Sleep Coach & Sleep Detective to analyze my sleep & habit summaries</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={journalAiConsent}
                  onChange={(e) => setJournalAiConsent(e.target.checked)}
                />
                <span>Allow AI theme summarization for Sleep Journal entries by default</span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-colors"
          >
            {saving ? 'Saving Preferences...' : 'Save Preferences'}
          </button>
        </form>

        {/* Right Column: PDF Reports & Smart Sleep Warning History */}
        <div className="lg:col-span-5 space-y-6">
          <section className="p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-4">
            <div className="flex items-center gap-2">
              <FileDown className="w-4 h-4 text-indigo-500" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Downloadable Sleep PDF Reports
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Export formatted PDF reports containing only your authenticated records.
            </p>
            <div className="space-y-2">
              {(
                [
                  { type: 'weekly' as const, label: 'Weekly Sleep Report' },
                  { type: 'monthly' as const, label: 'Monthly Sleep Report' },
                  { type: 'sleep_dna' as const, label: 'Sleep DNA Report' },
                  { type: 'lifestyle' as const, label: 'Lifestyle Analysis Report' },
                  { type: 'evolution' as const, label: 'Personal Sleep Evolution Report' },
                ]
              ).map((rep) => (
                <button
                  key={rep.type}
                  type="button"
                  onClick={() => handleDownloadPdf(rep.type)}
                  className="w-full flex items-center justify-between px-4 py-2.5 rounded-lg bg-slate-50 dark:bg-[#141D38] hover:bg-indigo-50 dark:hover:bg-indigo-950/60 border border-slate-200 dark:border-indigo-900/60 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors"
                >
                  <span>{rep.label}</span>
                  <FileDown className="w-3.5 h-3.5 text-indigo-500" />
                </button>
              ))}
            </div>
          </section>

          <section className="p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-indigo-500" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Smart Sleep Notifications
                </h2>
              </div>
              {notifications.some((n) => !n.readStatus) && (
                <button
                  type="button"
                  onClick={() => onDismissNotification('all')}
                  className="text-xs text-indigo-600 dark:text-indigo-300 hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No sleep pattern alerts generated yet.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-60 overflow-y-auto">
                {notifications.map((n) => (
                  <div
                    key={n.notificationId}
                    className={`p-3 rounded-lg border text-xs ${
                      n.readStatus
                        ? 'bg-slate-50 dark:bg-[#070B16] border-slate-200 dark:border-indigo-950/60 text-slate-500 dark:text-slate-400'
                        : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/50 text-amber-950 dark:text-amber-100'
                    }`}
                  >
                    <p>{n.message}</p>
                    {!n.readStatus && (
                      <button
                        type="button"
                        onClick={() => onDismissNotification(n.notificationId)}
                        className="mt-1.5 font-medium underline"
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
