import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Edit3,
  List,
  Moon,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import { formatDuration, formatTime12h } from '../shared/sleepEngine';
import type { SleepQuality, SleepRecord, UserPreferences } from '../shared/types';

interface SleepHistoryViewProps {
  records: SleepRecord[];
  preferences: UserPreferences;
  onEditRecord: (record: SleepRecord) => void;
  onRecordDeleted: (recordId: string) => void;
  onLogNew: () => void;
}

export const SleepHistoryView: React.FC<SleepHistoryViewProps> = ({
  records,
  preferences,
  onEditRecord,
  onRecordDeleted,
  onLogNew,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [qualityFilter, setQualityFilter] = useState<SleepQuality | 'All'>('All');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Calendar state
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth()); // 0-indexed
  const [selectedCalDate, setSelectedCalDate] = useState<string | null>(null);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...records]
      .filter((r) => (qualityFilter === 'All' ? true : r.quality === qualityFilter))
      .filter((r) =>
        q === '' ? true : r.sleepDate.includes(q) || r.notes.toLowerCase().includes(q)
      )
      .sort((a, b) =>
        sortOrder === 'newest'
          ? b.sleepDate.localeCompare(a.sleepDate)
          : a.sleepDate.localeCompare(b.sleepDate)
      );
  }, [records, qualityFilter, searchQuery, sortOrder]);

  const recordsByDate = useMemo(() => {
    const map = new Map<string, SleepRecord>();
    for (const r of records) {
      map.set(r.sleepDate, r);
    }
    return map;
  }, [records]);

  const handleDelete = async (recordId: string) => {
    setDeleting(true);
    setError(null);
    try {
      await api.deleteSleepRecord(recordId);
      setConfirmDeleteId(null);
      onRecordDeleted(recordId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete record.');
    } finally {
      setDeleting(false);
    }
  };

  // Calendar grid days
  const firstDayOfMonth = new Date(Date.UTC(calYear, calMonth, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
  const monthLabel = new Date(Date.UTC(calYear, calMonth, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const stepMonth = (delta: number) => {
    const next = new Date(Date.UTC(calYear, calMonth + delta, 1));
    setCalYear(next.getUTCFullYear());
    setCalMonth(next.getUTCMonth());
    setSelectedCalDate(null);
  };

  const selectedCalRecord = selectedCalDate ? recordsByDate.get(selectedCalDate) ?? null : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Sleep History & Calendar
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            <span className="font-mono font-semibold text-slate-900 dark:text-white">
              {records.length}
            </span>{' '}
            total recorded sessions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex p-1 rounded-lg bg-slate-100 dark:bg-[#111933] border border-slate-200 dark:border-indigo-950/80">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Records</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'calendar'
                  ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Calendar</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onLogNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Sleep</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {records.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 text-center space-y-4">
          <Moon className="w-10 h-10 text-indigo-400 mx-auto" />
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              No sleep records yet
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Start recording your bedtime and wake-up time to build your personal Sleep History, calendar, and analytics.
            </p>
          </div>
          <button
            type="button"
            onClick={onLogNew}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>Log Your First Night</span>
          </button>
        </div>
      ) : viewMode === 'list' ? (
        <>
          {/* Filter Controls */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search sleep records by date or notes"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by date (YYYY-MM-DD) or notes..."
                className="w-full pl-10 pr-4 py-2 rounded-lg bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <select
              aria-label="Filter by sleep quality"
              value={qualityFilter}
              onChange={(e) => setQualityFilter(e.target.value as SleepQuality | 'All')}
              className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="All">All Qualities</option>
              <option value="Excellent">Excellent</option>
              <option value="Good">Good</option>
              <option value="Average">Average</option>
              <option value="Poor">Poor</option>
              <option value="Very Poor">Very Poor</option>
            </select>

            <select
              aria-label="Sort order"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
              className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="p-8 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 text-center text-sm text-slate-500 dark:text-slate-400">
              No records match your search or filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRecords.map((rec) => {
                const metGoal = rec.durationMinutes >= preferences.targetMinutes;
                return (
                  <article
                    key={rec.recordId}
                    className="p-5 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-semibold text-sm text-slate-900 dark:text-white">
                          {rec.sleepDate}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Quality: {rec.quality}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            metGoal
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : 'text-amber-600 dark:text-amber-300 font-medium'
                          }
                        >
                          {metGoal ? 'Goal Met' : 'Under Goal'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
                        <span className="font-mono text-lg font-bold text-indigo-600 dark:text-indigo-300">
                          {formatDuration(rec.durationMinutes)}
                        </span>
                        <span className="text-sm font-mono text-slate-700 dark:text-slate-300">
                          Bed {formatTime12h(rec.bedAt)} → Wake {formatTime12h(rec.wakeAt)}
                        </span>
                      </div>

                      {rec.notes && (
                        <p className="text-sm text-slate-600 dark:text-slate-400 pt-0.5">
                          {rec.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditRecord(rec)}
                        aria-label={`Edit sleep record for ${rec.sleepDate}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-indigo-900/70 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141D38]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {confirmDeleteId === rec.recordId ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={() => handleDelete(rec.recordId)}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium"
                          >
                            {deleting ? 'Deleting...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-indigo-900/70 text-xs text-slate-600 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rec.recordId)}
                          aria-label={`Delete sleep record for ${rec.sleepDate}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-indigo-900/70 text-xs font-medium text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Monthly Sleep Calendar View */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {monthLabel}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepMonth(-1)}
                  aria-label="Previous month"
                  className="p-2 rounded-lg border border-slate-200 dark:border-indigo-900/70 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141D38]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => stepMonth(1)}
                  aria-label="Next month"
                  className="p-2 rounded-lg border border-slate-200 dark:border-indigo-900/70 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141D38]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
                <div key={`empty-${idx}`} className="h-16" />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((dayNum) => {
                const dateISO = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                const rec = recordsByDate.get(dateISO);
                const isSelected = selectedCalDate === dateISO;
                const met = rec ? rec.durationMinutes >= preferences.targetMinutes : false;
                const isExcellent = rec?.quality === 'Excellent';

                let cellStyle =
                  'bg-slate-50 dark:bg-[#070B16] border-slate-200 dark:border-indigo-950/70 text-slate-600 dark:text-slate-400';
                if (rec) {
                  if (isExcellent) {
                    cellStyle =
                      'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-500/70 text-indigo-950 dark:text-white';
                  } else if (met) {
                    cellStyle =
                      'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700/70 text-emerald-950 dark:text-emerald-100';
                  } else {
                    cellStyle =
                      'bg-amber-50 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700/60 text-amber-950 dark:text-amber-100';
                  }
                }

                return (
                  <button
                    key={dateISO}
                    type="button"
                    onClick={() => setSelectedCalDate(dateISO)}
                    className={`h-16 p-2 rounded-lg border text-left flex flex-col justify-between transition-colors ${cellStyle} ${
                      isSelected ? 'ring-2 ring-indigo-500' : ''
                    }`}
                  >
                    <span className="font-mono text-xs font-semibold">{dayNum}</span>
                    <span className="font-mono text-[11px] truncate">
                      {rec ? formatDuration(rec.durationMinutes) : '—'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-3 border-t border-slate-200 dark:border-indigo-950/80 text-xs text-slate-600 dark:text-slate-400">
              <span>Excellent Quality: Indigo highlight</span>
              <span>Target Achieved: Emerald highlight</span>
              <span>Target Missed: Amber highlight</span>
              <span>No Record: Neutral</span>
            </div>
          </div>

          {/* Selected Day Detail */}
          <div className="lg:col-span-4 p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 flex flex-col justify-between">
            {selectedCalDate ? (
              selectedCalRecord ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Selected Night</p>
                    <h3 className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1">
                      {selectedCalRecord.sleepDate}
                    </h3>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between py-2 border-b border-slate-100 dark:border-indigo-950/70">
                      <span className="text-slate-500 dark:text-slate-400">Duration</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {formatDuration(selectedCalRecord.durationMinutes)}
                      </span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-slate-100 dark:border-indigo-950/70">
                      <span className="text-slate-500 dark:text-slate-400">Schedule</span>
                      <span className="font-mono text-slate-900 dark:text-white">
                        {formatTime12h(selectedCalRecord.bedAt)} – {formatTime12h(selectedCalRecord.wakeAt)}
                      </span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-slate-100 dark:border-indigo-950/70">
                      <span className="text-slate-500 dark:text-slate-400">Quality</span>
                      <span className="font-medium text-slate-900 dark:text-white">
                        {selectedCalRecord.quality}
                      </span>
                    </div>
                  </div>
                  {selectedCalRecord.notes && (
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {selectedCalRecord.notes}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditRecord(selectedCalRecord)}
                    className="w-full py-2 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
                  >
                    Edit This Record
                  </button>
                </div>
              ) : (
                <div className="space-y-3 text-center my-auto py-8">
                  <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedCalDate}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No sleep record logged for this date.
                  </p>
                  <button
                    type="button"
                    onClick={onLogNew}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
                  >
                    Log Sleep Session
                  </button>
                </div>
              )
            ) : (
              <div className="text-center my-auto py-8 text-sm text-slate-500 dark:text-slate-400">
                Select any date on the calendar to inspect its recorded sleep details.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
