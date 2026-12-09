import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Flower2, Lock, Sparkles, Stars, Trophy } from 'lucide-react';
import { api } from '../api/client';
import type { CosmicObject, SleepChallenge, SleepUniverseState } from '../shared/types';

interface SleepUniverseViewProps {
  universe: SleepUniverseState | null;
  challenges: SleepChallenge[];
  onRefresh: () => Promise<void>;
}

export const SleepUniverseView: React.FC<SleepUniverseViewProps> = ({
  universe,
  challenges,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'galaxy' | 'garden' | 'challenges'>('galaxy');
  const [selectedObject, setSelectedObject] = useState<CosmicObject | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Deterministic background stars seeded cleanly from starsCount
  const starPositions = useMemo(() => {
    const count = Math.min(80, Math.max(12, (universe?.starsCount ?? 5) * 4));
    return Array.from({ length: count }, (_, i) => {
      const x = ((i * 137.5) % 580) + 10;
      const y = ((i * 93.7) % 380) + 10;
      const r = (i % 3) * 0.6 + 0.8;
      return { x, y, r, bright: i < (universe?.starsCount ?? 0) };
    });
  }, [universe?.starsCount]);

  if (!universe) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 text-sm text-slate-500">
        Loading your Sleep Universe...
      </div>
    );
  }

  const handleSelectEnv = async (envId: string) => {
    setBusyAction(envId);
    setError(null);
    try {
      await api.selectUniverseEnvironment(envId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch environment.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoinChallenge = async (challengeType: SleepChallenge['challengeType']) => {
    setBusyAction(challengeType);
    setError(null);
    try {
      await api.joinChallenge(challengeType);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start challenge.');
    } finally {
      setBusyAction(null);
    }
  };

  const activeEnv = universe.environments.find((e) => e.id === universe.activeEnvironmentId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Sleep Universe & Garden
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            A calm visual reflection of your saved sleep journey—deterministic, persistent, and never penalizing missed logs.
          </p>
        </div>

        <div className="flex p-1 rounded-lg bg-slate-100 dark:bg-[#111933] border border-slate-200 dark:border-indigo-950/80">
          {[
            { id: 'galaxy' as const, label: 'Personal Galaxy', icon: Stars },
            { id: 'garden' as const, label: 'Sleep Garden', icon: Flower2 },
            { id: 'challenges' as const, label: 'Challenges & Badges', icon: Trophy },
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

      {activeTab === 'galaxy' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Interactive Personal Galaxy Stage */}
          <div className="lg:col-span-8 relative rounded-2xl bg-[#070B16] border border-indigo-900/70 overflow-hidden p-4 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs text-indigo-200">
                Level <span className="font-mono font-bold text-white">{universe.galaxyLevel}</span> ·{' '}
                <span className="font-mono font-bold text-amber-300">{universe.starsCount}</span> Stars ·{' '}
                <span className="font-mono font-bold text-indigo-300">
                  {universe.planets.filter((p) => p.unlocked).length}/{universe.planets.length}
                </span>{' '}
                Planets
              </div>
              <span className="text-xs text-slate-400">Click any planet or constellation to inspect</span>
            </div>

            <svg
              viewBox="0 0 600 400"
              className="w-full h-auto rounded-xl bg-[#050811] border border-indigo-950/80"
              data-testid="sleep-universe-canvas"
              role="img"
              aria-label="Interactive Personal Sleep Galaxy"
            >
              <defs>
                <radialGradient id="galaxyCoreGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FBCFE8" stopOpacity="0.32" />
                  <stop offset="45%" stopColor="#C4B5FD" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#050811" stopOpacity="0" />
                </radialGradient>
              </defs>

              <rect width="600" height="400" fill="#050811" />
              <circle cx="300" cy="200" r="195" fill="url(#galaxyCoreGlow)" className="somnia-moon-glow" style={{ transformOrigin: '300px 200px' }} />

              {/* Deterministic starfield */}
              {starPositions.map((st, idx) => (
                <circle
                  key={idx}
                  cx={st.x}
                  cy={st.y}
                  r={st.r}
                  fill={st.bright ? (idx % 2 === 0 ? '#FDE68A' : '#FBCFE8') : '#94A3B8'}
                  fillOpacity={st.bright ? 0.92 : 0.45}
                  className={st.bright && idx % 2 === 0 ? 'somnia-twinkle' : undefined}
                />
              ))}

              {/* Animated Orbital Rings */}
              {universe.planets.map((p, idx) => (
                <circle
                  key={`orbit-${p.id}`}
                  cx="300"
                  cy="200"
                  r={p.orbitRadius * 0.56}
                  fill="none"
                  stroke={p.unlocked ? (idx % 2 === 0 ? '#C4B5FD' : '#A7F3D0') : '#1E293B'}
                  strokeOpacity={p.unlocked ? 0.36 : 0.25}
                  strokeDasharray={p.unlocked ? '3 6' : '4 4'}
                  className={p.unlocked ? (idx % 2 === 0 ? 'somnia-orbit' : 'somnia-orbit-reverse') : undefined}
                  style={p.unlocked ? { transformOrigin: '300px 200px' } : undefined}
                />
              ))}

              {/* Central Glowing Pastel Moon */}
              <g>
                <circle cx="300" cy="200" r="46" fill="#FBCFE8" fillOpacity="0.14" className="somnia-moon-glow" style={{ transformOrigin: '300px 200px' }} />
                <circle cx="300" cy="200" r="32" fill="#DDD6FE" fillOpacity="0.24" />
                <circle cx="300" cy="200" r="24" fill="#F5F3FF" />
                <circle cx="292" cy="194" r="4" fill="#DDD6FE" />
                <circle cx="308" cy="206" r="5" fill="#DDD6FE" />
                <text x="300" y="242" textAnchor="middle" fill="#FBCFE8" fontSize="11" fontWeight="600">
                  Lunar Core
                </text>
              </g>

              {/* Clickable Planets */}
              {universe.planets.map((planet) => {
                const rad = (planet.angleDeg * Math.PI) / 180;
                const rOrbit = planet.orbitRadius * 0.56;
                const cx = 300 + Math.cos(rad) * rOrbit;
                const cy = 200 + Math.sin(rad) * rOrbit;
                return (
                  <g
                    key={planet.id}
                    onClick={() => setSelectedObject(planet)}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label={`${planet.name} (${planet.unlocked ? 'Unlocked' : 'Locked'})`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedObject(planet);
                    }}
                  >
                    {planet.unlocked && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={planet.size * 1.15}
                        fill={planet.color}
                        fillOpacity="0.18"
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={planet.size * 0.72}
                      fill={planet.unlocked ? planet.color : '#1E293B'}
                      stroke={selectedObject?.id === planet.id ? '#FFFFFF' : 'rgba(255,255,255,0.3)'}
                      strokeWidth={selectedObject?.id === planet.id ? 2.5 : 1}
                    />
                    <text
                      x={cx}
                      y={cy + planet.size * 0.72 + 13}
                      textAnchor="middle"
                      fill={planet.unlocked ? '#E2E8F0' : '#64748B'}
                      fontSize="10"
                    >
                      {planet.name}
                    </text>
                  </g>
                );
              })}

              {/* Constellations */}
              {universe.constellations.map((c, idx) => {
                const baseX = 78 + idx * 205;
                const baseY = idx === 1 ? 65 : 328;
                return (
                  <g
                    key={c.id}
                    onClick={() => setSelectedObject(c)}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label={`${c.name} constellation`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedObject(c);
                    }}
                  >
                    <polyline
                      points={`${baseX},${baseY} ${baseX + 24},${baseY - 14} ${baseX + 48},${baseY + 4} ${baseX + 68},${baseY - 10}`}
                      fill="none"
                      stroke={c.unlocked ? c.color : '#334155'}
                      strokeWidth="1.5"
                      strokeDasharray={c.unlocked ? undefined : '3 3'}
                    />
                    {[
                      [baseX, baseY],
                      [baseX + 24, baseY - 14],
                      [baseX + 48, baseY + 4],
                      [baseX + 68, baseY - 10],
                    ].map(([sx, sy], si) => (
                      <circle key={si} cx={sx} cy={sy} r="3" fill={c.unlocked ? '#FDE68A' : '#475569'} />
                    ))}
                    <text
                      x={baseX + 34}
                      y={baseY + 22}
                      textAnchor="middle"
                      fill={c.unlocked ? '#CBD5E1' : '#64748B'}
                      fontSize="9.5"
                    >
                      {c.name}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Celestial Object Inspector */}
          <div className="lg:col-span-4 p-6 rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 flex flex-col justify-between space-y-5">
            {selectedObject ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-indigo-600 dark:text-indigo-300 capitalize">
                    {selectedObject.kind}
                  </span>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {selectedObject.unlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className="w-8 h-8 rounded-full shrink-0 border border-white/20"
                    style={{ backgroundColor: selectedObject.unlocked ? selectedObject.color : '#334155' }}
                  />
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    {selectedObject.name}
                  </h2>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {selectedObject.description}
                </p>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#141D38] border border-slate-200 dark:border-indigo-900/60 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 block">Unlock Milestone</span>
                  <span className="font-medium text-slate-900 dark:text-white mt-0.5 block">
                    {selectedObject.unlockRequirement}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-3 my-auto text-center py-6">
                <Sparkles className="w-8 h-8 text-indigo-400 mx-auto" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Explore Your Celestial Map
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any planet or constellation in your galaxy to inspect how your sleep milestones unlocked it.
                </p>
              </div>
            )}

            <div className="pt-4 border-t border-slate-200 dark:border-indigo-950/80 space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <p>· Logging sessions adds stars</p>
              <p>· Reaching targets illuminates planets</p>
              <p>· Completing challenges unlocks constellations</p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'garden' && (
        <div className="space-y-6">
          {/* Active Garden Hero */}
          <section className="relative overflow-hidden rounded-2xl bg-[#0B1124] border border-indigo-900/70 text-white p-6 sm:p-8 min-h-[240px] flex flex-col justify-between">
            <div className="absolute inset-0 pointer-events-none opacity-55">
              <img
                src="/src/assets/images/somnia_garden_moonlight_1796798051228.jpg"
                alt="Sleep Garden environment"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#070B16]/95 via-[#070B16]/70 to-[#070B16]/40" />
            </div>

            <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-emerald-300">Active Garden Environment</p>
                <h2 className="font-display text-2xl font-bold text-white mt-1">
                  {activeEnv?.name ?? 'Moonlight Garden'}
                </h2>
                <p className="text-sm text-slate-300 mt-1 max-w-xl">
                  {activeEnv?.description}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-300">Garden Energy</p>
                <p className="font-mono text-3xl font-bold text-amber-300">
                  {universe.gardenEnergy}
                </p>
              </div>
            </div>

            <p className="relative z-10 text-xs text-slate-300 pt-4">
              Earn energy by logging sleep sessions (+15), meeting healthy goals (+20), completing evening routines (+10), and finishing challenges (+50).
            </p>
          </section>

          {/* Plant Collection */}
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Plant Collection & Growth Stages
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {universe.plants.map((plant) => (
                <div
                  key={plant.id}
                  className="p-5 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <Flower2
                      className="w-6 h-6"
                      style={{ color: plant.unlocked ? plant.color : '#64748B' }}
                    />
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {plant.unlocked ? plant.stage : `${plant.requiredEnergy} energy`}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {plant.name}
                  </h3>
                  <p className="text-xs italic text-slate-500 dark:text-slate-400">{plant.species}</p>
                  <p className="text-xs font-medium text-indigo-600 dark:text-indigo-300">
                    {plant.unlocked ? `Stage: ${plant.stage}` : 'Locked'}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Unlockable Environments */}
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Unlockable Environments
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {universe.environments.map((env) => {
                const isActive = env.id === universe.activeEnvironmentId;
                return (
                  <div
                    key={env.id}
                    className={`p-5 rounded-xl border space-y-3 ${
                      isActive
                        ? 'bg-indigo-50 dark:bg-[#141D38] border-indigo-400 dark:border-indigo-500'
                        : 'bg-white dark:bg-[#0E1528] border-slate-200 dark:border-indigo-950/80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {env.name}
                      </h3>
                      {!env.unlocked && <Lock className="w-4 h-4 text-slate-400" />}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {env.description}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {env.requiredEnergy} energy
                      </span>
                      {env.unlocked ? (
                        <button
                          type="button"
                          disabled={isActive || busyAction === env.id}
                          onClick={() => handleSelectEnv(env.id)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium"
                        >
                          {isActive ? 'Active' : 'Activate'}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Locked</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'challenges' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Challenges */}
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Sleep Challenges
            </h2>
            <div className="space-y-3">
              {(
                [
                  {
                    type: 'seven_day_consistency',
                    title: 'Seven-Day Bedtime Consistency',
                    desc: 'Build a steady 7-day sleep logging rhythm.',
                  },
                  {
                    type: 'five_day_goal',
                    title: 'Five-Day Sleep Goal',
                    desc: 'Meet your daily sleep target on 5 nights.',
                  },
                  {
                    type: 'seven_day_routine',
                    title: 'Seven-Day Bedtime Routine',
                    desc: 'Complete wind-down steps on 7 evenings.',
                  },
                  {
                    type: 'monthly_tracking',
                    title: 'Monthly Sleep Explorer',
                    desc: 'Log 20 sleep sessions over the month.',
                  },
                ] as const
              ).map((spec) => {
                const active = challenges.find((c) => c.challengeType === spec.type);
                const pct = active
                  ? Math.min(100, Math.round((active.progress / active.targetCount) * 100))
                  : 0;
                return (
                  <div
                    key={spec.type}
                    className="p-5 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                          {spec.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          {spec.desc}
                        </p>
                      </div>
                      {active ? (
                        <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-300 whitespace-nowrap">
                          {active.progress} / {active.targetCount} ({active.status})
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyAction === spec.type}
                          onClick={() => handleJoinChallenge(spec.type)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium whitespace-nowrap"
                        >
                          Start Challenge
                        </button>
                      )}
                    </div>
                    {active && (
                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-[#141D38] overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Achievements */}
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Achievement Badges
            </h2>
            <div className="space-y-3">
              {universe.achievements.map((ach) => (
                <div
                  key={ach.achievementId}
                  className="p-4 rounded-xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    {ach.unlocked ? (
                      <Award className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {ach.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        {ach.description}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {ach.unlocked ? 'Unlocked' : ach.progressText}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
