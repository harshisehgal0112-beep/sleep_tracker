import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Moon, Sun } from 'lucide-react';
import { api } from '../api/client';
import {
  calculateSleepDurationMinutes,
  formatDuration,
  formatTime12h,
} from '../shared/sleepEngine';
import type { SleepQuality, SleepRecord, UserPreferences } from '../shared/types';

interface LogSleepViewProps {
  preferences: UserPreferences;
  editingRecord: SleepRecord | null;
  onCancelEdit: () => void;
  onSaved: (record: SleepRecord, isEdit: boolean) => void;
}

const QUALITY_OPTIONS: SleepQuality[] = ['Excellent', 'Good', 'Average', 'Poor', 'Very Poor'];

export const LogSleepView: React.FC<LogSleepViewProps> = ({
  preferences,
  editingRecord,
  onCancelEdit,
  onSaved,
}) => {
  const todayISO = new Date().toISOString().slice(0, 10);
  const [sleepDate, setSleepDate] = useState(editingRecord?.sleepDate ?? todayISO);
  const [bedAt, setBedAt] = useState(editingRecord?.bedAt ?? preferences.preferredBedtime);
  const [wakeAt, setWakeAt] = useState(editingRecord?.wakeAt ?? preferences.preferredWakeTime);
  const [quality, setQuality] = useState<SleepQuality>(editingRecord?.quality ?? 'Good');
  const [notes, setNotes] = useState(editingRecord?.notes ?? '');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedSummary, setSavedSummary] = useState<SleepRecord | null>(null);

  const durationPreview = useMemo(
    () => calculateSleepDurationMinutes(bedAt, wakeAt),
    [bedAt, wakeAt]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!durationPreview.valid) {
      setError(durationPreview.error ?? 'Invalid sleep duration.');
      return;
    }

    setSubmitting(true);
    try {
      let record: SleepRecord;
      if (editingRecord) {
        const res = await api.updateSleepRecord(editingRecord.recordId, {
          sleepDate,
          bedAt,
          wakeAt,
          quality,
          notes,
        });
        record = res.record;
        onSaved(record, true);
      } else {
        const res = await api.createSleepRecord({
          sleepDate,
          bedAt,
          wakeAt,
          quality,
          notes,
        });
        record = res.record;
        setSavedSummary(record);
        onSaved(record, false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save sleep record.');
    } finally {
      setSubmitting(false);
    }
  };

  const summaryPct = savedSummary
    ? Math.min(100, Math.round((savedSummary.durationMinutes / preferences.targetMinutes) * 100))
    : 0;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          {editingRecord ? 'Edit Sleep Record' : 'Log Sleep Session'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Record your bedtime, wake-up time, and quality. Overnight sessions crossing midnight are calculated automatically.
        </p>
      </div>

      {savedSummary && !editingRecord && (
        <div
          role="status"
          className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 space-y-4"
        >
          <div className="flex items-center gap-2.5 text-emerald-900 dark:text-emerald-200">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <h2 className="font-display text-lg font-semibold">
              Sleep session saved for {savedSummary.sleepDate}
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <div>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">Total Duration</p>
              <p className="font-mono text-xl font-bold text-emerald-950 dark:text-white mt-0.5">
                {formatDuration(savedSummary.durationMinutes)}
              </p>
            </div>
            <div>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">Bedtime</p>
              <p className="font-mono text-xl font-bold text-emerald-950 dark:text-white mt-0.5">
                {formatTime12h(savedSummary.bedAt)}
              </p>
            </div>
            <div>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">Wake-up Time</p>
              <p className="font-mono text-xl font-bold text-emerald-950 dark:text-white mt-0.5">
                {formatTime12h(savedSummary.wakeAt)}
              </p>
            </div>
            <div>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">Daily Target</p>
              <p className="font-mono text-xl font-bold text-emerald-950 dark:text-white mt-0.5">
                {summaryPct}% ({savedSummary.quality})
              </p>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-6"
      >
        {error && (
          <div role="alert" className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/70 text-sm text-rose-800 dark:text-rose-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <label htmlFor="sleep-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Sleep Date (Wake Morning)
            </label>
            <input
              id="sleep-date"
              type="date"
              required
              value={sleepDate}
              onChange={(e) => setSleepDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="bed-at" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Bed At (Sleeping Time)
            </label>
            <div className="relative">
              <Moon className="w-4 h-4 text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="bed-at"
                type="time"
                required
                value={bedAt}
                onChange={(e) => setBedAt(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="wake-at" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Wake At (Waking Time)
            </label>
            <div className="relative">
              <Sun className="w-4 h-4 text-amber-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="wake-at"
                type="time"
                required
                value={wakeAt}
                onChange={(e) => setWakeAt(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Live Calculated Duration Preview */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#141D38] border border-slate-200 dark:border-indigo-900/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-indigo-500 dark:text-indigo-300" />
            <span className="text-sm text-slate-700 dark:text-slate-200">
              Calculated Duration:
            </span>
          </div>
          <div className="flex items-center gap-3">
            {durationPreview.valid ? (
              <>
                <span className="font-mono text-lg font-bold text-slate-900 dark:text-white">
                  {formatDuration(durationPreview.durationMinutes)}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {durationPreview.crossedMidnight ? 'Crosses midnight' : 'Same calendar day'} · Goal{' '}
                  {formatDuration(preferences.targetMinutes)}
                </span>
              </>
            ) : (
              <span className="text-xs font-medium text-rose-600 dark:text-rose-300">
                {durationPreview.error}
              </span>
            )}
          </div>
        </div>

        {/* Sleep Quality Selector */}
        <div>
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Sleep Quality
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {QUALITY_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setQuality(option)}
                className={`py-2.5 px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  quality === option
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'bg-slate-50 dark:bg-[#070B16] border-slate-200 dark:border-indigo-900/70 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {/* Additional Notes */}
        <div>
          <label htmlFor="sleep-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Additional Notes (Optional)
          </label>
          <textarea
            id="sleep-notes"
            rows={3}
            maxLength={600}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="How did you fall asleep, wake up, or notice anything about your environment?"
            className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {editingRecord && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-indigo-900/70 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#141D38]"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-colors"
          >
            {submitting
              ? 'Saving...'
              : editingRecord
              ? 'Save Changes'
              : 'Save Sleep Session'}
          </button>
        </div>
      </form>
    </div>
  );
};
