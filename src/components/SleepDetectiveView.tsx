import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Brain, CheckCircle2, Search, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import type {
  HabitCorrelationItem,
  LevelScale,
  LifestyleRecord,
} from '../shared/types';

interface SleepDetectiveViewProps {
  records: LifestyleRecord[];
  pairedDaysCount: number;
  correlations: HabitCorrelationItem[];
  onRefresh: () => Promise<void>;
}

const LEVELS: LevelScale[] = ['None', 'Low', 'Moderate', 'High'];

export const SleepDetectiveView: React.FC<SleepDetectiveViewProps> = ({
  records,
  pairedDaysCount,
  correlations,
  onRefresh,
}) => {
  const todayISO = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(todayISO);
  const [screenUsage, setScreenUsage] = useState<LevelScale>('Low');
  const [caffeine, setCaffeine] = useState<LevelScale>('Low');
  const [exercise, setExercise] = useState<LevelScale>('Moderate');
  const [stressLevel, setStressLevel] = useState<LevelScale>('Low');
  const [dailyActivity, setDailyActivity] = useState<LevelScale>('Moderate');
  const [alcohol, setAlcohol] = useState<LevelScale>('None');
  const [lateNightMeal, setLateNightMeal] = useState(false);
  const [meditation, setMeditation] = useState(false);
  const [reading, setReading] = useState(false);
  const [eveningRelaxation, setEveningRelaxation] = useState(true);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<{
    overview: string;
    experiments: string[];
    cautionNote: string;
  } | null>(null);

  const loadForEdit = (rec: LifestyleRecord) => {
    setDate(rec.date);
    setScreenUsage(rec.screenUsage);
    setCaffeine(rec.caffeine);
    setExercise(rec.exercise);
    setStressLevel(rec.stressLevel);
    setDailyActivity(rec.dailyActivity);
    setAlcohol(rec.alcohol ?? 'None');
    setLateNightMeal(rec.lateNightMeal);
    setMeditation(rec.meditation);
    setReading(rec.reading);
    setEveningRelaxation(rec.eveningRelaxation);
    setSaveMessage(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      await api.saveLifestyle({
        date,
        screenUsage,
        caffeine,
        exercise,
        stressLevel,
        lateNightMeal,
        meditation,
        reading,
        eveningRelaxation,
        alcohol,
        dailyActivity,
      });
      await onRefresh();
      setSaveMessage(`Daily habits saved for ${date}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save lifestyle log.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (recordId: string) => {
    try {
      await api.deleteLifestyle(recordId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete record.');
    }
  };

  const handleAnalyzeAI = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await api.analyzeDetectiveAI();
      setAiResult(res.aiInsights);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to run Sleep Detective AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const chartData = correlations
    .filter((c) => c.sufficientData)
    .map((c) => ({
      name: c.habitLabel.replace('Evening ', '').replace(' Consumption', ''),
      withHabitHours: Number((c.positiveAvgMinutes / 60).toFixed(2)),
      withoutHabitHours: Number((c.negativeAvgMinutes / 60).toFixed(2)),
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Sleep Detective – Lifestyle Intelligence
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Track daily habits and compare them against your recorded sleep duration and quality. Correlation never proves causation.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAnalyzeAI}
          disabled={aiLoading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-medium whitespace-nowrap"
        >
          <Brain className="w-4 h-4" />
          <span>{aiLoading ? 'Analyzing...' : 'Generate AI Habit Synthesis'}</span>
        </button>
      </div>

      {aiError && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {aiError}
        </div>
      )}

      {aiResult && (
        <section className="p-6 rounded-2xl bg-indigo-50 dark:bg-[#111933] border border-indigo-200 dark:border-indigo-800/70 space-y-3">
          <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
            <Search className="w-4 h-4" />
            <span>SOMNIA Sleep Detective Synthesis</span>
          </div>
          <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
            {aiResult.overview}
          </p>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Suggested Behavioral Experiments:
            </p>
            <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-200">
              {(aiResult.experiments ?? []).map((exp, i) => (
                <li key={i}>· {exp}</li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{aiResult.cautionNote}</p>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Habit Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Record Daily Habits
          </h2>

          {error && (
            <div role="alert" className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-xs text-rose-700 dark:text-rose-200">
              {error}
            </div>
          )}
          {saveMessage && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{saveMessage}</span>
            </div>
          )}

          <div>
            <label htmlFor="habit-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Date
            </label>
            <input
              id="habit-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { id: 'hab-screen', label: 'Screen Before Bed', value: screenUsage, set: setScreenUsage },
              { id: 'hab-caff', label: 'Caffeine Intake', value: caffeine, set: setCaffeine },
              { id: 'hab-exer', label: 'Exercise', value: exercise, set: setExercise },
              { id: 'hab-stress', label: 'Stress Level', value: stressLevel, set: setStressLevel },
              { id: 'hab-act', label: 'Daily Activity', value: dailyActivity, set: setDailyActivity },
              { id: 'hab-alc', label: 'Alcohol (Optional)', value: alcohol, set: setAlcohol },
            ].map((field) => (
              <div key={field.id}>
                <label htmlFor={field.id} className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {field.label}
                </label>
                <select
                  id={field.id}
                  value={field.value}
                  onChange={(e) => field.set(e.target.value as LevelScale)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-xs text-slate-900 dark:text-white"
                >
                  {LEVELS.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            {[
              { id: 'chk-meal', label: 'Late-night meal', val: lateNightMeal, set: setLateNightMeal },
              { id: 'chk-med', label: 'Meditation', val: meditation, set: setMeditation },
              { id: 'chk-read', label: 'Reading before bed', val: reading, set: setReading },
              { id: 'chk-relax', label: 'Evening relaxation', val: eveningRelaxation, set: setEveningRelaxation },
            ].map((chk) => (
              <label
                key={chk.id}
                htmlFor={chk.id}
                className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <input
                  id={chk.id}
                  type="checkbox"
                  checked={chk.val}
                  onChange={(e) => chk.set(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>{chk.label}</span>
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-colors"
          >
            {saving ? 'Saving Habits...' : 'Save Lifestyle Record'}
          </button>
        </form>

        {/* Correlation Charts & Observations */}
        <div className="lg:col-span-7 space-y-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Habit Comparison (Paired Days: {pairedDaysCount})
              </h2>
            </div>

            {chartData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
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
                    <Legend />
                    <Bar dataKey="withHabitHours" name="Higher/Present (hrs)" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="withoutHabitHours" name="Lower/Absent (hrs)" fill="#818CF8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                Log at least 4 paired days with both sleep and lifestyle data across varied habits to unlock comparison charts.
              </p>
            )}
          </div>

          <div className="space-y-3">
            {correlations.map((c) => (
              <div
                key={c.habitKey}
                className="p-4 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {c.habitLabel}
                  </h3>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {c.positiveDaysCount} vs {c.negativeDaysCount} nights
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {c.observation}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Saved Lifestyle Logs for Editing / Deleting */}
      {records.length > 0 && (
        <section className="p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Saved Daily Habit Logs (Click Edit to Correct)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {records.slice(0, 8).map((rec) => (
              <div
                key={rec.recordId}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-950/70 flex items-center justify-between gap-3"
              >
                <div className="text-xs space-y-0.5">
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">{rec.date}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Screen: {rec.screenUsage} · Caffeine: {rec.caffeine} · Exercise: {rec.exercise} · Relax:{' '}
                    {rec.eveningRelaxation ? 'Yes' : 'No'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => loadForEdit(rec)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-indigo-900/70 text-xs text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#141D38]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(rec.recordId)}
                    aria-label={`Delete habit log for ${rec.date}`}
                    className="p-1.5 rounded-md text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
