import React, { useState } from 'react';
import { Dna, Download, RefreshCw } from 'lucide-react';
import { api } from '../api/client';
import { formatDuration, formatTime12h } from '../shared/sleepEngine';
import type { SleepDNAProfile } from '../shared/types';

interface SleepDnaViewProps {
  profile: SleepDNAProfile | null;
  onProfileUpdated: (profile: SleepDNAProfile) => void;
  onLogSleep: () => void;
}

export const SleepDnaView: React.FC<SleepDnaViewProps> = ({
  profile,
  onProfileUpdated,
  onLogSleep,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRegenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.generateSleepDNA();
      onProfileUpdated(res.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to regenerate Sleep DNA.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadCard = () => {
    if (!profile || profile.insufficientData || !profile.sleepType) return;
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 960, 540);
    grad.addColorStop(0, '#070B16');
    grad.addColorStop(1, '#1A1F44');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 540);

    // Orbital rings for Sleep DNA visual
    const colors = profile.fingerprintPalette;
    [110, 145, 180].forEach((radius, idx) => {
      ctx.strokeStyle = colors[idx % colors.length];
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(730, 270, radius, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#A5B4FC';
    ctx.font = '600 16px sans-serif';
    ctx.fillText('SOMNIA · PERSONAL SLEEP DNA', 56, 72);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 42px sans-serif';
    ctx.fillText(profile.sleepType, 56, 134);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '400 18px sans-serif';
    ctx.fillText(`Avg Bedtime: ${formatTime12h(profile.averageBedtime)}   ·   Avg Wake: ${formatTime12h(profile.averageWakeTime)}`, 56, 200);
    ctx.fillText(`Avg Duration: ${formatDuration(profile.averageDurationMinutes)}   ·   Consistency: ${profile.consistencyScore}%`, 56, 236);
    ctx.fillText(`Weekly Goal Hit Rate: ${profile.weeklyTargetAchievementPct}%`, 56, 272);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '400 14px sans-serif';
    ctx.fillText('Descriptive wellness pattern card (non-medical). Private details omitted.', 56, 480);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `somnia-sleep-dna-${profile.sleepType.toLowerCase().replace(/\s+/g, '-')}.png`;
    a.click();
  };

  if (!profile) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 text-sm text-slate-500">
        Loading Sleep DNA profile...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Sleep DNA – Personal Identity
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Transparent classification derived from your historical bedtime, wake-up, and consistency patterns.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Regenerate Profile</span>
          </button>
          {!profile.insufficientData && (
            <button
              type="button"
              onClick={handleDownloadCard}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#111933] border border-slate-200 dark:border-indigo-900/70 text-slate-800 dark:text-white text-xs font-medium whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Card</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {profile.insufficientData ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 text-center space-y-4">
          <Dna className="w-10 h-10 text-indigo-400 mx-auto" />
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            More Sleep Records Needed ({profile.recordsCount} / {profile.minimumRequired})
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
            {profile.classificationReasons[0]} SOMNIA never fabricates a Sleep DNA profile from insufficient data.
          </p>
          <button
            type="button"
            onClick={onLogSleep}
            className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
          >
            Log Another Sleep Session
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Signature Sleep DNA Card + Visual Fingerprint */}
          <section className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-[#0B1124] border border-indigo-900/70 text-white flex flex-col justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div>
                <p className="text-xs font-medium text-indigo-300">
                  Your Sleep Identity · {profile.recordsCount} nights analyzed
                </p>
                <h2 className="font-display text-3xl font-bold text-white mt-1.5">
                  {profile.sleepType}
                </h2>
              </div>

              {/* Unique SVG Sleep DNA Fingerprint */}
              <svg
                width="132"
                height="132"
                viewBox="0 0 140 140"
                className="shrink-0"
                aria-label="Visual Sleep DNA fingerprint"
              >
                <circle cx="70" cy="70" r="62" fill="none" stroke={profile.fingerprintPalette[0]} strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 4" />
                <circle cx="70" cy="70" r="46" fill="none" stroke={profile.fingerprintPalette[1]} strokeOpacity="0.7" strokeWidth="2" />
                <circle cx="70" cy="70" r="30" fill="none" stroke={profile.fingerprintPalette[2]} strokeOpacity="0.85" strokeWidth="2.5" />
                <circle cx="70" cy="70" r="12" fill={profile.fingerprintPalette[0]} fillOpacity="0.85" />
                {/* Deterministic orbital star nodes */}
                <circle cx="70" cy="8" r="3" fill="#FDE68A" />
                <circle cx="116" cy="70" r="3.5" fill={profile.fingerprintPalette[1]} />
                <circle cx="32" cy="106" r="2.5" fill={profile.fingerprintPalette[2]} />
                <circle cx="102" cy="36" r="2" fill="#FFFFFF" />
              </svg>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-indigo-900/70">
              <div>
                <p className="text-xs text-slate-400">Avg Bedtime</p>
                <p className="font-mono text-lg font-bold text-white mt-0.5">
                  {formatTime12h(profile.averageBedtime)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Avg Wake</p>
                <p className="font-mono text-lg font-bold text-white mt-0.5">
                  {formatTime12h(profile.averageWakeTime)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Avg Duration</p>
                <p className="font-mono text-lg font-bold text-white mt-0.5">
                  {formatDuration(profile.averageDurationMinutes)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Consistency</p>
                <p className="font-mono text-lg font-bold text-indigo-300 mt-0.5">
                  {profile.consistencyScore}%
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-indigo-200">
                How This Profile Was Determined
              </h3>
              {profile.classificationReasons.map((reason, idx) => (
                <p key={idx} className="text-sm text-slate-300 leading-relaxed">
                  {reason}
                </p>
              ))}
            </div>
          </section>

          {/* Strengths, Improvements & Quality */}
          <div className="lg:col-span-5 space-y-5">
            <div className="p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-3">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Personal Strengths
              </h3>
              {profile.strengths.length > 0 ? (
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                  {profile.strengths.map((s, i) => (
                    <li key={i} className="leading-relaxed">
                      · {s}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Continue logging consistently to surface your strongest habits.
                </p>
              )}
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-3">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Areas for Improvement
              </h3>
              {profile.areasForImprovement.length > 0 ? (
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                  {profile.areasForImprovement.map((a, i) => (
                    <li key={i} className="leading-relaxed">
                      · {a}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Your recent pattern aligns well with your personal targets.
                </p>
              )}
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Weekly Target Achievement
                </span>
                <span className="font-mono text-base font-bold text-indigo-600 dark:text-indigo-300">
                  {profile.weeklyTargetAchievementPct}%
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Note: Sleep DNA profiles are descriptive wellness summaries of your logged timing and are not medical or clinical classifications.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
