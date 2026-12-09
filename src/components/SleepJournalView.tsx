import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookOpen, Brain, CheckSquare, Plus, Search, Smile, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import type {
  JournalEntry,
  MoodRecord,
  MorningMood,
  RoutineCompletionLog,
  RoutineItem,
  SleepRecord,
} from '../shared/types';

interface SleepJournalViewProps {
  journalEntries: JournalEntry[];
  moodRecords: MoodRecord[];
  sleepRecords: SleepRecord[];
  routineItems: RoutineItem[];
  routineLogs: RoutineCompletionLog[];
  onRefresh: () => Promise<void>;
}

const MOODS: Array<{ value: MorningMood; label: string; emoji: string }> = [
  { value: 'Energized', label: 'Energized', emoji: '✨' },
  { value: 'Calm', label: 'Calm', emoji: '🌙' },
  { value: 'Neutral', label: 'Neutral', emoji: '☁️' },
  { value: 'Tired', label: 'Tired', emoji: '😴' },
  { value: 'Stressed', label: 'Stressed', emoji: '🌊' },
];

export const SleepJournalView: React.FC<SleepJournalViewProps> = ({
  journalEntries,
  moodRecords,
  sleepRecords,
  routineItems,
  routineLogs,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'journal' | 'checkin' | 'routine'>('journal');
  const todayISO = new Date().toISOString().slice(0, 10);

  // Journal state
  const [searchQuery, setSearchQuery] = useState('');
  const [jDate, setJDate] = useState(todayISO);
  const [jTitle, setJTitle] = useState('');
  const [jEntry, setJEntry] = useState('');
  const [jDream, setJDream] = useState('');
  const [jEvening, setJEvening] = useState('');
  const [jMorning, setJMorning] = useState('');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [savingJournal, setSavingJournal] = useState(false);

  // Explicit AI consent for journal
  const [journalAiConsent, setJournalAiConsent] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<{
    weeklySummary: string;
    recurringThemes: string[];
    relaxingRoutines: string[];
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // Check-in state
  const [mDate, setMDate] = useState(todayISO);
  const [mood, setMood] = useState<MorningMood>('Calm');
  const [energyLevel, setEnergyLevel] = useState(7);
  const [refreshedLevel, setRefreshedLevel] = useState(7);
  const [stressLevel, setStressLevel] = useState(3);
  const [savingMood, setSavingMood] = useState(false);

  // Routine state
  const [routineDate, setRoutineDate] = useState(todayISO);
  const [newRoutineLabel, setNewRoutineLabel] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const filteredJournal = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return journalEntries.filter(
      (e) =>
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.entry.toLowerCase().includes(q) ||
        e.dreamRecollection.toLowerCase().includes(q) ||
        e.date.includes(q)
    );
  }, [journalEntries, searchQuery]);

  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingJournal(true);
    setError(null);
    setStatusMsg(null);
    try {
      if (editingEntryId) {
        await api.updateJournal(editingEntryId, {
          title: jTitle,
          entry: jEntry,
          dreamRecollection: jDream,
          eveningFeeling: jEvening,
          morningFeeling: jMorning,
        });
        setEditingEntryId(null);
        setStatusMsg('Journal entry updated.');
      } else {
        await api.createJournal({
          date: jDate,
          title: jTitle,
          entry: jEntry,
          dreamRecollection: jDream,
          eveningFeeling: jEvening,
          morningFeeling: jMorning,
        });
        setStatusMsg('Private journal entry saved.');
      }
      setJTitle('');
      setJEntry('');
      setJDream('');
      setJEvening('');
      setJMorning('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save journal entry.');
    } finally {
      setSavingJournal(false);
    }
  };

  const handleDeleteJournal = async (id: string) => {
    setError(null);
    try {
      await api.deleteJournal(id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete entry.');
    }
  };

  const handleAnalyzeJournal = async () => {
    setError(null);
    if (!journalAiConsent) {
      setError('Please check the explicit permission box before sending private journal text to SOMNIA AI.');
      return;
    }
    setAiLoading(true);
    try {
      const res = await api.analyzeJournalAI(true);
      setAiAnalysis(res.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to summarize journal.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveMood = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMood(true);
    setError(null);
    setStatusMsg(null);
    try {
      await api.saveMood({
        date: mDate,
        mood,
        energyLevel,
        refreshedLevel,
        stressLevel,
      });
      await onRefresh();
      setStatusMsg(`Morning check-in saved for ${mDate}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save morning check-in.');
    } finally {
      setSavingMood(false);
    }
  };

  const handleToggleRoutine = async (routineId: string) => {
    setError(null);
    try {
      await api.toggleRoutineItem(routineDate, routineId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update routine.');
    }
  };

  const handleAddRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoutineLabel.trim()) return;
    try {
      await api.addRoutineItem(newRoutineLabel.trim());
      setNewRoutineLabel('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add routine step.');
    }
  };

  const moodChartData = useMemo(() => {
    const sleepMap = new Map(sleepRecords.map((s) => [s.sleepDate, s]));
    return [...moodRecords]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7)
      .map((m) => {
        const s = sleepMap.get(m.date);
        return {
          date: m.date.slice(5),
          energy: m.energyLevel,
          refreshed: m.refreshedLevel,
          sleepHours: s ? Number((s.durationMinutes / 60).toFixed(1)) : 0,
        };
      });
  }, [moodRecords, sleepRecords]);

  const activeRoutineCompleted =
    routineLogs.find((l) => l.date === routineDate)?.completedIds ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Sleep Journal, Check-In & Routines
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Private reflections, morning energy tracking, and customizable evening wind-down habits.
          </p>
        </div>

        <div className="flex p-1 rounded-lg bg-slate-100 dark:bg-[#111933] border border-slate-200 dark:border-indigo-950/80">
          {[
            { id: 'journal' as const, label: 'Sleep Journal', icon: BookOpen },
            { id: 'checkin' as const, label: 'Morning Check-In', icon: Smile },
            { id: 'routine' as const, label: 'Bedtime Routine', icon: CheckSquare },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-sm text-emerald-800 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}

      {activeTab === 'journal' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Entry Form */}
          <form
            onSubmit={handleSaveJournal}
            className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {editingEntryId ? 'Edit Journal Entry' : 'New Private Entry'}
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="j-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Date
                </label>
                <input
                  id="j-date"
                  type="date"
                  value={jDate}
                  disabled={Boolean(editingEntryId)}
                  onChange={(e) => setJDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="j-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Entry Title
                </label>
                <input
                  id="j-title"
                  type="text"
                  value={jTitle}
                  onChange={(e) => setJTitle(e.target.value)}
                  placeholder="Evening reflection"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="j-entry" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Sleep Observations & Thoughts
              </label>
              <textarea
                id="j-entry"
                required
                rows={3}
                value={jEntry}
                onChange={(e) => setJEntry(e.target.value)}
                placeholder="Write freely about how you felt before sleeping or upon waking..."
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="j-dream" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Dream Recollection (Optional)
              </label>
              <textarea
                id="j-dream"
                rows={2}
                value={jDream}
                onChange={(e) => setJDream(e.target.value)}
                placeholder="Any dream imagery you remember..."
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="j-eve" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Before Sleeping
                </label>
                <input
                  id="j-eve"
                  type="text"
                  value={jEvening}
                  onChange={(e) => setJEvening(e.target.value)}
                  placeholder="Calm / restless"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="j-morn" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Morning Feeling
                </label>
                <input
                  id="j-morn"
                  type="text"
                  value={jMorning}
                  onChange={(e) => setJMorning(e.target.value)}
                  placeholder="Clear / groggy"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingJournal}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
            >
              {savingJournal ? 'Saving...' : editingEntryId ? 'Update Entry' : 'Save Private Entry'}
            </button>
          </form>

          {/* Journal History & Opt-In AI Theme Summary */}
          <div className="lg:col-span-7 space-y-5">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    AI Theme Reflection (Opt-In Only)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Your journal stays private unless you grant permission below to summarize sleep themes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAnalyzeJournal}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-medium whitespace-nowrap"
                >
                  <Brain className="w-3.5 h-3.5" />
                  <span>{aiLoading ? 'Summarizing...' : 'Summarize Themes'}</span>
                </button>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={journalAiConsent}
                  onChange={(e) => setJournalAiConsent(e.target.checked)}
                />
                <span>I grant permission to send my recent journal entries to SOMNIA AI for non-medical theme reflection.</span>
              </label>

              {aiAnalysis && (
                <div className="p-4 rounded-xl bg-indigo-50 dark:bg-[#141D38] border border-indigo-200 dark:border-indigo-900/60 space-y-2 text-xs">
                  <p className="text-sm text-slate-800 dark:text-slate-100">{aiAnalysis.weeklySummary}</p>
                  <p className="font-semibold text-indigo-700 dark:text-indigo-300">
                    Recurring Themes: {(aiAnalysis.recurringThemes ?? []).join(', ')}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    Relaxing Ideas: {(aiAnalysis.relaxingRoutines ?? []).join(' · ')}
                  </p>
                </div>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search sleep journal"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search journal entries or dream notes..."
                className="w-full pl-10 pr-4 py-2 rounded-lg bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-3">
              {filteredJournal.map((entry) => (
                <article
                  key={entry.entryId}
                  className="p-5 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs text-slate-500 dark:text-slate-400">{entry.date}</p>
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {entry.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEntryId(entry.entryId);
                          setJDate(entry.date);
                          setJTitle(entry.title);
                          setJEntry(entry.entry);
                          setJDream(entry.dreamRecollection);
                          setJEvening(entry.eveningFeeling);
                          setJMorning(entry.morningFeeling);
                        }}
                        className="text-xs text-indigo-600 dark:text-indigo-300 hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteJournal(entry.entryId)}
                        aria-label={`Delete journal entry ${entry.title}`}
                        className="p-1 text-rose-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{entry.entry}</p>
                  {entry.dreamRecollection && (
                    <p className="text-xs text-indigo-700 dark:text-indigo-200">
                      Dream note: {entry.dreamRecollection}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'checkin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveMood}
            className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-5"
          >
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Daily Morning Check-In
            </h2>

            <div>
              <label htmlFor="m-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date
              </label>
              <input
                id="m-date"
                type="date"
                value={mDate}
                onChange={(e) => setMDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                How do you feel this morning?
              </span>
              <div className="grid grid-cols-5 gap-2">
                {MOODS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setMood(m.value)}
                    className={`p-2.5 rounded-lg border text-center text-xs transition-colors ${
                      mood === m.value
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-slate-50 dark:bg-[#070B16] border-slate-200 dark:border-indigo-900/70 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span className="block text-lg">{m.emoji}</span>
                    <span className="block mt-1">{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {[
              { id: 'sl-energy', label: 'Energy Level', val: energyLevel, set: setEnergyLevel },
              { id: 'sl-refreshed', label: 'Refreshed Level', val: refreshedLevel, set: setRefreshedLevel },
              { id: 'sl-stress', label: 'Stress Level', val: stressLevel, set: setStressLevel },
            ].map((s) => (
              <div key={s.id}>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor={s.id} className="font-medium text-slate-700 dark:text-slate-300">
                    {s.label}
                  </label>
                  <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-300">
                    {s.val} / 10
                  </span>
                </div>
                <input
                  id={s.id}
                  type="range"
                  min={1}
                  max={10}
                  value={s.val}
                  onChange={(e) => s.set(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            ))}

            <button
              type="submit"
              disabled={savingMood}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
            >
              {savingMood ? 'Saving Check-In...' : 'Save Morning Check-In'}
            </button>
          </form>

          <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Morning Energy vs Sleep Duration
            </h2>
            {moodChartData.length > 0 ? (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={moodChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="date" stroke="#94A3B8" fontSize={12} />
                    <YAxis stroke="#94A3B8" fontSize={12} domain={[0, 10]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0E1528',
                        borderColor: '#312E81',
                        color: '#F8FAFC',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="energy" name="Energy (1-10)" fill="#818CF8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="refreshed" name="Refreshed (1-10)" fill="#34D399" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="sleepHours" name="Sleep Hours" fill="#FBBF24" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-10 text-center">
                Complete morning check-ins to visualize how your energy and refreshed ratings align with your sleep duration.
              </p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'routine' && (
        <div className="max-w-2xl p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Bedtime Routine Checklist
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Complete whichever wind-down steps serve you tonight—no strict all-or-nothing requirement.
              </p>
            </div>
            <input
              type="date"
              aria-label="Routine date"
              value={routineDate}
              onChange={(e) => setRoutineDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-xs font-mono text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-2.5">
            {routineItems.map((item) => {
              const checked = activeRoutineCompleted.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-600/70'
                      : 'bg-slate-50 dark:bg-[#070B16] border-slate-200 dark:border-indigo-950/70'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleRoutine(item.id)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span className="text-sm text-slate-800 dark:text-slate-100">{item.label}</span>
                </label>
              );
            })}
          </div>

          <form onSubmit={handleAddRoutine} className="flex gap-2.5 pt-2">
            <input
              type="text"
              aria-label="New bedtime routine step"
              value={newRoutineLabel}
              onChange={(e) => setNewRoutineLabel(e.target.value)}
              placeholder="Add custom evening step (e.g., Herbal tea at 9:30 PM)..."
              className="flex-1 px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Step</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
