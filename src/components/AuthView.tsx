import React, { useState } from 'react';
import { ArrowRight, KeyRound, Lock, Mail, Moon, Sparkles, User as UserIcon } from 'lucide-react';
import { api, setAuthToken } from '../api/client';
import type { AgeRange, UserProfile } from '../shared/types';
import { SomniaLogo } from './SomniaLogo';

interface AuthViewProps {
  onAuthenticated: (user: UserProfile, welcomeMessage: string) => void;
}

type AuthMode = 'login' | 'register' | 'forgot';

export const AuthView: React.FC<AuthViewProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [ageRange, setAgeRange] = useState<AgeRange>('26-35');
  const [timezone, setTimezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');

  // Password reset state
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');
  const [previewCodeHint, setPreviewCodeHint] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [transitMessage, setTransitMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const waitPortalBeat = () => new Promise<void>((resolve) => setTimeout(resolve, 950));

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    setTransitMessage('Aligning your constellation and entering your universe...');
    try {
      const res = await api.login({ email, password });
      await waitPortalBeat();
      setAuthToken(res.token);
      onAuthenticated(res.user, res.welcomeMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
      setTransitMessage(null);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    setTransitMessage('Forming your personal sleep galaxy...');
    try {
      const res = await api.register({ displayName, email, password, ageRange, timezone });
      await waitPortalBeat();
      setAuthToken(res.token);
      onAuthenticated(res.user, res.welcomeMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
      setTransitMessage(null);
    }
  };

  const handleDemoExplore = async () => {
    setError(null);
    setInfo(null);
    setLoading(true);
    setTransitMessage('Warping into your 14-day Sleep Universe...');
    try {
      const res = await api.demoLogin();
      await waitPortalBeat();
      setAuthToken(res.token);
      onAuthenticated(res.user, res.welcomeMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open demo universe.');
    } finally {
      setLoading(false);
      setTransitMessage(null);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await api.forgotPassword(email);
      setPreviewCodeHint(res.previewResetCode);
      setInfo(`${res.message} Verification code: ${res.previewResetCode}`);
      setResetStep('confirm');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initiate password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await api.resetPassword({ email, code: resetCode, newPassword });
      setInfo(res.message);
      setMode('login');
      setResetStep('request');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050814] text-slate-100 flex flex-col lg:flex-row relative overflow-hidden">
      {/* Animated Galaxy Portal Overlay while signing in or creating an account */}
      {transitMessage && (
        <div
          role="status"
          aria-live="polite"
          data-testid="galaxy-transit-overlay"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#040714]/90 backdrop-blur-xl px-6 text-center"
        >
          <div className="relative w-64 h-64 flex items-center justify-center">
            {/* Spinning outer galaxy nebula ring */}
            <div className="absolute inset-0 rounded-full overflow-hidden opacity-75">
              <img
                src="/src/assets/images/somnia_galaxy_nebula_1796798051190.jpg"
                alt="Spinning galaxy portal"
                className="w-full h-full object-cover somnia-galaxy-warp"
                referrerPolicy="no-referrer"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle, transparent 28%, rgba(5, 8, 20, 0.55) 62%, rgba(4, 7, 20, 0.98) 76%)',
                }}
              />
            </div>

            {/* Concentric rotating orbital rings with traveling stars */}
            <svg
              className="absolute inset-0 w-64 h-64 somnia-warp-ring"
              viewBox="0 0 256 256"
              aria-hidden="true"
            >
              <circle
                cx="128"
                cy="128"
                r="116"
                fill="none"
                stroke="rgba(165, 180, 252, 0.45)"
                strokeWidth="1.5"
                strokeDasharray="16 10 4 10"
              />
              <circle cx="128" cy="12" r="3.5" fill="#FDE68A" />
              <circle cx="244" cy="128" r="2.5" fill="#C084FC" />
            </svg>
            <svg
              className="absolute inset-4 w-56 h-56 somnia-warp-ring-reverse"
              viewBox="0 0 224 224"
              aria-hidden="true"
            >
              <circle
                cx="112"
                cy="112"
                r="88"
                fill="none"
                stroke="rgba(192, 132, 252, 0.5)"
                strokeWidth="1.5"
                strokeDasharray="24 12"
              />
              <circle cx="24" cy="112" r="3" fill="#7DD3FC" />
              <circle cx="112" cy="200" r="2.5" fill="#A5B4FC" />
            </svg>

            {/* Glowing central moon emblem */}
            <div className="relative z-10 w-24 h-24 rounded-full bg-[#070B1E]/85 border border-indigo-300/40 flex items-center justify-center shadow-[0_0_48px_rgba(129,140,248,0.65)] somnia-warp-core">
              <SomniaLogo size={52} />
            </div>
          </div>

          <h2 className="font-display text-2xl font-bold mt-6 bg-gradient-to-r from-white via-indigo-200 to-violet-200 bg-clip-text text-transparent">
            {transitMessage}
          </h2>
          <p className="text-xs text-indigo-200/80 mt-2">
            Preparing your nightly stars, Sleep DNA, and personal sanctuary
          </p>
        </div>
      )}

      {/* Left Cosmic Observatory Column */}
      <div className="relative lg:w-1/2 flex flex-col justify-between p-8 lg:p-14 border-b lg:border-b-0 lg:border-r border-indigo-400/15 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none opacity-65 overflow-hidden">
          <img
            src="/src/assets/images/somnia_galaxy_nebula_1796798051190.jpg"
            alt="Deep indigo cosmic nebula backdrop"
            className={`w-full h-full object-cover ${transitMessage ? 'somnia-galaxy-warp' : 'somnia-galaxy-move'}`}
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050814] via-[#070B1E]/65 to-[#140F2D]/45" />
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 somnia-starfield somnia-starfield-moving opacity-80" />
        {/* Subtle rotating cosmic orbital lines across observatory sky */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 600"
          className="pointer-events-none absolute -right-32 top-1/2 -translate-y-1/2 w-[36rem] h-[36rem] opacity-30 somnia-orbit"
        >
          <circle cx="300" cy="300" r="240" fill="none" stroke="#818CF8" strokeWidth="1" strokeDasharray="4 10" />
          <circle cx="300" cy="300" r="165" fill="none" stroke="#C084FC" strokeWidth="1" strokeDasharray="2 8" />
          <circle cx="300" cy="60" r="4" fill="#FDE68A" />
          <circle cx="465" cy="300" r="3" fill="#7DD3FC" />
        </svg>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full blur-3xl somnia-aurora"
          style={{
            background:
              'radial-gradient(circle, rgba(139, 92, 246, 0.35) 0%, rgba(99, 102, 241, 0.14) 50%, transparent 72%)',
          }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="relative flex items-center justify-center">
            <div aria-hidden="true" className="absolute -inset-2 rounded-full bg-indigo-500/25 blur-md" />
            <SomniaLogo size={40} className="relative z-10" />
          </div>
          <div>
            <span className="font-display text-xl font-bold tracking-tight bg-gradient-to-r from-white via-indigo-100 to-violet-200 bg-clip-text text-transparent">
              SOMNIA
            </span>
          </div>
        </div>

        <div className="relative z-10 my-12 lg:my-0 max-w-xl">
          <p className="text-xs font-medium tracking-wider text-indigo-300 mb-3">
            Your Sleep · Your Universe · Your Evolution
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
            Understand the{' '}
            <span className="bg-gradient-to-r from-indigo-200 via-violet-200 to-amber-200 bg-clip-text text-transparent">
              architecture of your nights.
            </span>
          </h1>
          <p className="mt-5 text-base text-slate-300 leading-relaxed max-w-lg">
            Track your sleep schedule, uncover lifestyle associations, explore your Sleep DNA identity, and watch a calm personal galaxy evolve with every night you record.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-4 border-t border-indigo-400/20 pt-6">
            <div>
              <p className="font-mono text-lg font-semibold text-indigo-100">Sleep DNA</p>
              <p className="text-xs text-slate-400 mt-1">Transparent pattern profiling</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-violet-100">Detective</p>
              <p className="text-xs text-slate-400 mt-1">Habit correlation insights</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-amber-100">SOMNIA AI</p>
              <p className="text-xs text-slate-400 mt-1">Personal sleep companion</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400">
          Private per-user records · Server-verified accounts · Wellness reflection tool
        </div>
      </div>

      {/* Right Auth Form Column */}
      <div className="relative lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-[#070B1A]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/4 right-1/4 w-80 h-80 rounded-full blur-3xl opacity-35"
          style={{
            background:
              'radial-gradient(circle, rgba(99, 102, 241, 0.3) 0%, rgba(168, 85, 247, 0.14) 55%, transparent 74%)',
          }}
        />
        <div className="relative z-10 w-full max-w-md space-y-6 p-6 sm:p-8 rounded-2xl bg-[#0B1228]/80 backdrop-blur-xl border border-indigo-400/20 shadow-[0_24px_64px_-20px_rgba(30,27,75,0.8)]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white">
                {mode === 'login' && 'Sign in to your universe'}
                {mode === 'register' && 'Create your universe'}
                {mode === 'forgot' && 'Reset your password'}
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                {mode === 'login' && 'Access your saved sleep logs, analytics, and Sleep Universe.'}
                {mode === 'register' && 'Set up your private profile and daily sleep target.'}
                {mode === 'forgot' && 'Recover access using a server-issued verification code.'}
              </p>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="flex gap-1 p-1 rounded-lg bg-[#111933] border border-indigo-950/80">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('forgot');
                setResetStep('request');
                setError(null);
              }}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'forgot'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Reset
            </button>
          </div>

          {error && (
            <div role="alert" className="p-3.5 rounded-lg bg-rose-950/60 border border-rose-800/70 text-sm text-rose-200">
              {error}
            </div>
          )}

          {info && (
            <div className="p-3.5 rounded-lg bg-emerald-950/60 border border-emerald-800/70 text-sm text-emerald-200">
              {info}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#070B16] border border-indigo-900/70 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#070B16] border border-indigo-900/70 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 hover:brightness-110 disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 shadow-[0_8px_24px_-4px_rgba(99,102,241,0.55)] transition-all"
              >
                <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Display name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-name"
                    type="text"
                    required
                    minLength={2}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Aria Vance"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#070B16] border border-indigo-900/70 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#070B16] border border-indigo-900/70 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Password (minimum 6 characters)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a secure password"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#070B16] border border-indigo-900/70 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-age" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Age range
                  </label>
                  <select
                    id="reg-age"
                    value={ageRange}
                    onChange={(e) => setAgeRange(e.target.value as AgeRange)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#070B16] border border-indigo-900/70 text-sm text-white focus:outline-none focus:border-indigo-400"
                  >
                    <option value="18-25">18–25</option>
                    <option value="26-35">26–35</option>
                    <option value="36-50">36–50</option>
                    <option value="51-64">51–64</option>
                    <option value="65+">65+</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-tz" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Preferred timezone
                  </label>
                  <input
                    id="reg-tz"
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#070B16] border border-indigo-900/70 text-sm text-white focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <span>{loading ? 'Creating universe...' : 'Create Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form
              onSubmit={resetStep === 'request' ? handleRequestReset : handleConfirmReset}
              className="space-y-4"
            >
              <div>
                <label htmlFor="reset-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Account email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B16] border border-indigo-900/70 text-sm text-white focus:outline-none focus:border-indigo-400"
                />
              </div>

              {resetStep === 'confirm' && (
                <>
                  <div>
                    <label htmlFor="reset-code" className="block text-xs font-medium text-slate-300 mb-1.5">
                      6-digit verification code {previewCodeHint ? `(Code: ${previewCodeHint})` : ''}
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="reset-code"
                        type="text"
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        placeholder="123456"
                        className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#070B16] border border-indigo-900/70 text-sm font-mono text-white focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reset-new-pw" className="block text-xs font-medium text-slate-300 mb-1.5">
                      New password
                    </label>
                    <input
                      id="reset-new-pw"
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B16] border border-indigo-900/70 text-sm text-white focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-colors"
              >
                {resetStep === 'request' ? 'Generate Reset Code' : 'Update Password'}
              </button>
            </form>
          )}

          {/* Demo Explorer Action */}
          <div className="pt-5 border-t border-indigo-400/15 space-y-3">
            <button
              type="button"
              onClick={handleDemoExplore}
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#141D3C]/90 hover:bg-[#1B2750] border border-indigo-400/25 text-indigo-100 text-sm font-medium flex items-center justify-center gap-2 transition-all"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>Explore Demo Universe (14-Day Sample Profile)</span>
            </button>
            <p className="text-xs text-slate-400 text-center flex items-center justify-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-indigo-400" />
              <span>Pre-loaded with 14 sleep logs, habit tracking, and evolving galaxy</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
