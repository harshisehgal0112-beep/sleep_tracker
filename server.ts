import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  analyzeLifestyleCorrelations,
  calculateSleepDurationMinutes,
  classifySleepDNA,
  computeAnalytics,
  computeUniverseAndGardenState,
  evaluateSleepWarnings,
  isValidDateFormat,
  isValidTimeFormat,
  simulateSleepSchedule,
} from './src/shared/sleepEngine';
import type {
  AgeRange,
  ChatMessage,
  JournalEntry,
  LevelScale,
  LifestyleRecord,
  MoodRecord,
  MorningMood,
  SleepChallenge,
  SleepQuality,
  SleepRecord,
  SleepSimulation,
  UserPreferences,
} from './src/shared/types';
import {
  defaultRoutineItems,
  hashPassword,
  loadDb,
  saveDb,
  type StoredUser,
  verifyPassword,
} from './server/db';
import {
  AiServiceError,
  analyzeDetectiveWithAI,
  analyzeJournalWithAI,
  generateDailyInsight,
  generateSleepCoachReply,
  generateWeeklySummary,
} from './server/gemini';

interface AuthedRequest extends Request {
  user?: StoredUser;
  authToken?: string;
}

const VALID_QUALITIES: SleepQuality[] = ['Excellent', 'Good', 'Average', 'Poor', 'Very Poor'];
const VALID_AGE_RANGES: AgeRange[] = ['18-25', '26-35', '36-50', '51-64', '65+'];
const VALID_LEVELS: LevelScale[] = ['None', 'Low', 'Moderate', 'High'];
const VALID_MOODS: MorningMood[] = ['Energized', 'Calm', 'Neutral', 'Tired', 'Stressed'];

function sanitizeUser(u: StoredUser) {
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    avatarUrl: u.avatarUrl,
    ageRange: u.ageRange,
    timezone: u.timezone,
    createdAt: u.createdAt,
  };
}

function getOrCreatePreferences(uid: string): UserPreferences {
  const db = loadDb();
  let prefs = db.preferences.find((p) => p.uid === uid);
  if (!prefs) {
    prefs = {
      uid,
      targetMinutes: 480,
      preferredBedtime: '23:00',
      preferredWakeTime: '07:00',
      windDownMinutes: 30,
      reminderTime: '22:30',
      reminderEnabled: true,
      alertsEnabled: true,
      theme: 'dark',
      aiDataSharingEnabled: true,
      journalAiConsent: false,
      updatedAt: new Date().toISOString(),
    };
    db.preferences.push(prefs);
    saveDb(db);
  }
  return prefs;
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function createSessionToken(db: ReturnType<typeof loadDb>, uid: string): string {
  const cutoff = Date.now() - SESSION_TTL_MS;
  db.sessions = db.sessions.filter((s) => s.createdAt > cutoff).slice(-50);
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions.push({ token, uid, createdAt: Date.now() });
  return token;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const db = loadDb();
  const session = db.sessions.find((s) => s.token === token);
  if (!session || Date.now() - session.createdAt > SESSION_TTL_MS) {
    if (session) {
      db.sessions = db.sessions.filter((s) => s.token !== token);
      saveDb(db);
    }
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const user = db.users.find((u) => u.uid === session.uid);
  if (!user) {
    res.status(401).json({ error: 'User account not found.' });
    return;
  }
  req.user = user;
  req.authToken = token;
  next();
}

function syncChallengesAndNotifications(uid: string): void {
  const db = loadDb();
  const prefs = getOrCreatePreferences(uid);
  const records = db.sleepRecords.filter((r) => r.uid === uid);
  const analytics = computeAnalytics(records, prefs.targetMinutes, 'all');
  const routineLogs = db.routineLogs.find((r) => r.uid === uid)?.logs ?? [];

  const userChallenges = db.challenges.filter((c) => c.uid === uid);
  for (const ch of userChallenges) {
    if (ch.challengeType === 'seven_day_consistency') {
      ch.progress = Math.min(ch.targetCount, analytics.currentStreakDays);
    } else if (ch.challengeType === 'five_day_goal') {
      const metCount = records.filter((r) => r.durationMinutes >= prefs.targetMinutes).length;
      ch.progress = Math.min(ch.targetCount, metCount);
    } else if (ch.challengeType === 'seven_day_routine') {
      const days = routineLogs.filter((l) => l.completedIds.length > 0).length;
      ch.progress = Math.min(ch.targetCount, days);
    } else if (ch.challengeType === 'monthly_tracking') {
      ch.progress = Math.min(ch.targetCount, records.length);
    }
    if (ch.progress >= ch.targetCount) {
      ch.status = 'completed';
    }
  }

  if (prefs.alertsEnabled) {
    const warnings = evaluateSleepWarnings(uid, records, prefs.targetMinutes);
    const existingMessages = new Set(
      db.notifications.filter((n) => n.uid === uid).map((n) => n.notificationType + ':' + n.message.slice(0, 40))
    );
    for (const w of warnings) {
      const key = w.notificationType + ':' + w.message.slice(0, 40);
      if (!existingMessages.has(key)) {
        db.notifications.unshift({
          notificationId: `notif_${crypto.randomUUID()}`,
          uid,
          message: w.message,
          notificationType: w.notificationType,
          createdAt: new Date().toISOString(),
          readStatus: false,
        });
      }
    }
  }

  saveDb(db);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'somnia-api' });
  });

  // --- AUTHENTICATION ---
  app.post('/api/auth/register', (req, res) => {
    const { displayName, email, password, ageRange, timezone } = req.body ?? {};
    if (typeof displayName !== 'string' || displayName.trim().length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const db = loadDb();
    const normalizedEmail = email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const uid = `user_${crypto.randomUUID()}`;
    const { hash, salt } = hashPassword(password);
    const newUser: StoredUser = {
      uid,
      displayName: displayName.trim().slice(0, 60),
      email: normalizedEmail,
      ageRange: VALID_AGE_RANGES.includes(ageRange) ? ageRange : '26-35',
      timezone: typeof timezone === 'string' && timezone.trim() ? timezone.trim() : 'UTC',
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      passwordSalt: salt,
    };

    const token = createSessionToken(db, uid);
    db.users.push(newUser);
    db.preferences.push({
      uid,
      targetMinutes: 480,
      preferredBedtime: '23:00',
      preferredWakeTime: '07:00',
      windDownMinutes: 30,
      reminderTime: '22:30',
      reminderEnabled: true,
      alertsEnabled: true,
      theme: 'dark',
      aiDataSharingEnabled: true,
      journalAiConsent: false,
      updatedAt: new Date().toISOString(),
    });
    db.routineItems.push({ uid, items: defaultRoutineItems() });
    db.routineLogs.push({ uid, logs: [] });
    db.chatMessages.push({ uid, messages: [] });
    saveDb(db);

    res.status(201).json({
      token,
      user: sanitizeUser(newUser),
      welcomeMessage: 'Welcome to your universe.',
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const db = loadDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = createSessionToken(db, user.uid);
    saveDb(db);

    res.json({
      token,
      user: sanitizeUser(user),
      welcomeMessage: 'Welcome to your universe.',
    });
  });

  app.post('/api/auth/demo', (_req, res) => {
    const db = loadDb();
    const demoUser = db.users.find((u) => u.uid === 'user_demo_explorer');
    if (!demoUser) {
      res.status(500).json({ error: 'Demo explorer account is unavailable.' });
      return;
    }
    const token = createSessionToken(db, demoUser.uid);
    saveDb(db);
    res.json({
      token,
      user: sanitizeUser(demoUser),
      welcomeMessage: 'Welcome to your universe.',
    });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !email.trim()) {
      res.status(400).json({ error: 'Please provide your registered email address.' });
      return;
    }
    const db = loadDb();
    const normalizedEmail = email.trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user) {
      res.status(404).json({ error: 'No account found with that email address.' });
      return;
    }
    const code = String(crypto.randomInt(100000, 999999));
    db.passwordResets = db.passwordResets.filter((r) => r.email !== normalizedEmail);
    db.passwordResets.push({
      email: normalizedEmail,
      code,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });
    saveDb(db);
    res.json({
      message: 'A 6-digit reset verification code has been generated.',
      previewResetCode: code,
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const { email, code, newPassword } = req.body ?? {};
    if (typeof email !== 'string' || typeof code !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: 'Email, verification code, and new password are required.' });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const db = loadDb();
    const normalizedEmail = email.trim().toLowerCase();
    const reset = db.passwordResets.find(
      (r) => r.email === normalizedEmail && r.code === code.trim() && r.expiresAt > Date.now()
    );
    if (!reset) {
      res.status(400).json({ error: 'Invalid or expired reset code.' });
      return;
    }
    const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    const { hash, salt } = hashPassword(newPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    db.passwordResets = db.passwordResets.filter((r) => r.email !== normalizedEmail);
    saveDb(db);
    res.json({ message: 'Password updated successfully. You may now sign in.' });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    db.sessions = db.sessions.filter((s) => s.token !== req.authToken);
    saveDb(db);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: sanitizeUser(req.user!) });
  });

  app.put('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const { displayName, ageRange, timezone, avatarUrl } = req.body ?? {};
    const db = loadDb();
    const user = db.users.find((u) => u.uid === req.user!.uid);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (typeof displayName === 'string' && displayName.trim().length >= 2) {
      user.displayName = displayName.trim().slice(0, 60);
    }
    if (VALID_AGE_RANGES.includes(ageRange)) {
      user.ageRange = ageRange;
    }
    if (typeof timezone === 'string' && timezone.trim()) {
      user.timezone = timezone.trim().slice(0, 60);
    }
    if (typeof avatarUrl === 'string') {
      const trimmed = avatarUrl.trim();
      if (trimmed === '' || trimmed.startsWith('/src/assets/') || /^https?:\/\//.test(trimmed)) {
        user.avatarUrl = trimmed || undefined;
      }
    }
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });

  // --- SLEEP RECORDS ---
  app.get('/api/sleep', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const records = db.sleepRecords
      .filter((r) => r.uid === req.user!.uid)
      .sort((a, b) => b.sleepDate.localeCompare(a.sleepDate));
    res.json({ records });
  });

  app.post('/api/sleep', requireAuth, (req: AuthedRequest, res) => {
    const { sleepDate, bedAt, wakeAt, quality, notes } = req.body ?? {};
    if (typeof sleepDate !== 'string' || !isValidDateFormat(sleepDate)) {
      res.status(400).json({ error: 'Please select a valid sleep date (YYYY-MM-DD).' });
      return;
    }
    if (typeof bedAt !== 'string' || typeof wakeAt !== 'string') {
      res.status(400).json({ error: 'Bedtime and wake-up time are required.' });
      return;
    }
    if (!VALID_QUALITIES.includes(quality)) {
      res.status(400).json({ error: 'Please select a valid sleep quality.' });
      return;
    }

    const durationCheck = calculateSleepDurationMinutes(bedAt, wakeAt);
    if (!durationCheck.valid) {
      res.status(400).json({ error: durationCheck.error });
      return;
    }

    const db = loadDb();
    const duplicate = db.sleepRecords.find(
      (r) => r.uid === req.user!.uid && r.sleepDate === sleepDate
    );
    if (duplicate) {
      res.status(409).json({
        error: `A sleep record already exists for ${sleepDate}. Edit the existing entry in Sleep History instead.`,
      });
      return;
    }

    const now = new Date().toISOString();
    const record: SleepRecord = {
      recordId: `sr_${crypto.randomUUID()}`,
      uid: req.user!.uid,
      sleepDate,
      bedAt,
      wakeAt,
      durationMinutes: durationCheck.durationMinutes,
      quality,
      notes: typeof notes === 'string' ? notes.trim().slice(0, 600) : '',
      createdAt: now,
      updatedAt: now,
    };

    db.sleepRecords.push(record);
    db.sleepProfiles = db.sleepProfiles.filter((p) => p.uid !== req.user!.uid);
    saveDb(db);
    syncChallengesAndNotifications(req.user!.uid);

    res.status(201).json({ record });
  });

  app.put('/api/sleep/:recordId', requireAuth, (req: AuthedRequest, res) => {
    const { recordId } = req.params;
    const { sleepDate, bedAt, wakeAt, quality, notes } = req.body ?? {};
    const db = loadDb();
    const record = db.sleepRecords.find(
      (r) => r.recordId === recordId && r.uid === req.user!.uid
    );
    if (!record) {
      res.status(404).json({ error: 'Sleep record not found.' });
      return;
    }

    const nextDate = typeof sleepDate === 'string' ? sleepDate : record.sleepDate;
    const nextBed = typeof bedAt === 'string' ? bedAt : record.bedAt;
    const nextWake = typeof wakeAt === 'string' ? wakeAt : record.wakeAt;
    const nextQuality = quality ?? record.quality;

    if (!isValidDateFormat(nextDate)) {
      res.status(400).json({ error: 'Invalid sleep date.' });
      return;
    }
    if (!VALID_QUALITIES.includes(nextQuality)) {
      res.status(400).json({ error: 'Invalid sleep quality.' });
      return;
    }

    const durationCheck = calculateSleepDurationMinutes(nextBed, nextWake);
    if (!durationCheck.valid) {
      res.status(400).json({ error: durationCheck.error });
      return;
    }

    const duplicate = db.sleepRecords.find(
      (r) =>
        r.uid === req.user!.uid &&
        r.sleepDate === nextDate &&
        r.recordId !== recordId
    );
    if (duplicate) {
      res.status(409).json({ error: `Another record already exists for ${nextDate}.` });
      return;
    }

    record.sleepDate = nextDate;
    record.bedAt = nextBed;
    record.wakeAt = nextWake;
    record.durationMinutes = durationCheck.durationMinutes;
    record.quality = nextQuality;
    if (typeof notes === 'string') {
      record.notes = notes.trim().slice(0, 600);
    }
    record.updatedAt = new Date().toISOString();

    db.sleepProfiles = db.sleepProfiles.filter((p) => p.uid !== req.user!.uid);
    saveDb(db);
    syncChallengesAndNotifications(req.user!.uid);
    res.json({ record });
  });

  app.delete('/api/sleep/:recordId', requireAuth, (req: AuthedRequest, res) => {
    const { recordId } = req.params;
    const db = loadDb();
    const idx = db.sleepRecords.findIndex(
      (r) => r.recordId === recordId && r.uid === req.user!.uid
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Sleep record not found.' });
      return;
    }
    db.sleepRecords.splice(idx, 1);
    db.sleepProfiles = db.sleepProfiles.filter((p) => p.uid !== req.user!.uid);
    saveDb(db);
    syncChallengesAndNotifications(req.user!.uid);
    res.json({ ok: true });
  });

  // --- ANALYTICS ---
  app.get('/api/analytics/weekly', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const prefs = getOrCreatePreferences(req.user!.uid);
    const records = db.sleepRecords.filter((r) => r.uid === req.user!.uid);
    const analytics = computeAnalytics(records, prefs.targetMinutes, 7);
    res.json({ analytics });
  });

  app.get('/api/analytics/monthly', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const prefs = getOrCreatePreferences(req.user!.uid);
    const records = db.sleepRecords.filter((r) => r.uid === req.user!.uid);
    const analytics = computeAnalytics(records, prefs.targetMinutes, 30);
    res.json({ analytics });
  });

  // --- SLEEP DNA ---
  app.get('/api/sleep-dna', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const prefs = getOrCreatePreferences(req.user!.uid);
    const records = db.sleepRecords.filter((r) => r.uid === req.user!.uid);
    const existing = db.sleepProfiles.find((p) => p.uid === req.user!.uid);
    if (existing && !existing.insufficientData && records.length === existing.recordsCount) {
      res.json({ profile: existing });
      return;
    }
    const profile = classifySleepDNA(req.user!.uid, records, prefs.targetMinutes);
    res.json({ profile });
  });

  app.post('/api/sleep-dna/generate', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const prefs = getOrCreatePreferences(req.user!.uid);
    const records = db.sleepRecords.filter((r) => r.uid === req.user!.uid);
    const profile = classifySleepDNA(req.user!.uid, records, prefs.targetMinutes);
    db.sleepProfiles = db.sleepProfiles.filter((p) => p.uid !== req.user!.uid);
    db.sleepProfiles.push(profile);
    saveDb(db);
    res.json({ profile });
  });

  // --- LIFESTYLE & SLEEP DETECTIVE ---
  app.get('/api/lifestyle', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const records = db.lifestyleRecords
      .filter((r) => r.uid === req.user!.uid)
      .sort((a, b) => b.date.localeCompare(a.date));
    const sleepRecords = db.sleepRecords.filter((r) => r.uid === req.user!.uid);
    const analysis = analyzeLifestyleCorrelations(sleepRecords, records);
    res.json({ records, analysis });
  });

  app.post('/api/lifestyle', requireAuth, (req: AuthedRequest, res) => {
    const {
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
    } = req.body ?? {};

    if (typeof date !== 'string' || !isValidDateFormat(date)) {
      res.status(400).json({ error: 'Please provide a valid date (YYYY-MM-DD).' });
      return;
    }

    const db = loadDb();
    const existing = db.lifestyleRecords.find(
      (r) => r.uid === req.user!.uid && r.date === date
    );

    const payload: LifestyleRecord = {
      recordId: existing?.recordId ?? `lr_${crypto.randomUUID()}`,
      uid: req.user!.uid,
      date,
      screenUsage: VALID_LEVELS.includes(screenUsage) ? screenUsage : 'Low',
      caffeine: VALID_LEVELS.includes(caffeine) ? caffeine : 'Low',
      exercise: VALID_LEVELS.includes(exercise) ? exercise : 'Low',
      stressLevel: VALID_LEVELS.includes(stressLevel) ? stressLevel : 'Low',
      lateNightMeal: Boolean(lateNightMeal),
      meditation: Boolean(meditation),
      reading: Boolean(reading),
      eveningRelaxation: Boolean(eveningRelaxation),
      alcohol: VALID_LEVELS.includes(alcohol) ? alcohol : 'None',
      dailyActivity: VALID_LEVELS.includes(dailyActivity) ? dailyActivity : 'Moderate',
      updatedAt: new Date().toISOString(),
    };

    if (existing) {
      Object.assign(existing, payload);
    } else {
      db.lifestyleRecords.push(payload);
    }
    saveDb(db);
    res.status(existing ? 200 : 201).json({ record: payload });
  });

  app.delete('/api/lifestyle/:recordId', requireAuth, (req: AuthedRequest, res) => {
    const { recordId } = req.params;
    const db = loadDb();
    const idx = db.lifestyleRecords.findIndex(
      (r) => r.recordId === recordId && r.uid === req.user!.uid
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Lifestyle record not found.' });
      return;
    }
    db.lifestyleRecords.splice(idx, 1);
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/sleep-detective/analyze', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const db = loadDb();
      const prefs = getOrCreatePreferences(req.user!.uid);
      const sleepRecords = db.sleepRecords.filter((r) => r.uid === req.user!.uid);
      const lifestyleRecords = db.lifestyleRecords.filter((r) => r.uid === req.user!.uid);
      const analysis = analyzeLifestyleCorrelations(sleepRecords, lifestyleRecords);
      const aiInsights = await analyzeDetectiveWithAI({
        pairedDaysCount: analysis.pairedDaysCount,
        correlations: analysis.correlations,
        preferences: prefs,
      });
      res.json({ analysis, aiInsights });
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Unable to run Sleep Detective AI analysis.' });
    }
  });

  // --- MORNING MOOD CHECK-IN ---
  app.get('/api/mood', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const records = db.moodRecords
      .filter((r) => r.uid === req.user!.uid)
      .sort((a, b) => b.date.localeCompare(a.date));
    res.json({ records });
  });

  app.post('/api/mood', requireAuth, (req: AuthedRequest, res) => {
    const { date, mood, energyLevel, refreshedLevel, stressLevel } = req.body ?? {};
    if (typeof date !== 'string' || !isValidDateFormat(date)) {
      res.status(400).json({ error: 'Valid date is required.' });
      return;
    }
    if (!VALID_MOODS.includes(mood)) {
      res.status(400).json({ error: 'Select a valid morning mood.' });
      return;
    }
    const clamp10 = (v: unknown) => Math.max(1, Math.min(10, Math.round(Number(v) || 5)));

    const db = loadDb();
    const existing = db.moodRecords.find((r) => r.uid === req.user!.uid && r.date === date);
    const payload: MoodRecord = {
      recordId: existing?.recordId ?? `mr_${crypto.randomUUID()}`,
      uid: req.user!.uid,
      date,
      mood,
      energyLevel: clamp10(energyLevel),
      refreshedLevel: clamp10(refreshedLevel),
      stressLevel: clamp10(stressLevel),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    if (existing) {
      Object.assign(existing, payload);
    } else {
      db.moodRecords.push(payload);
    }
    saveDb(db);
    res.status(existing ? 200 : 201).json({ record: payload });
  });

  // --- BEDTIME ROUTINES ---
  app.get('/api/routines', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    let itemsEntry = db.routineItems.find((r) => r.uid === req.user!.uid);
    if (!itemsEntry) {
      itemsEntry = { uid: req.user!.uid, items: defaultRoutineItems() };
      db.routineItems.push(itemsEntry);
      saveDb(db);
    }
    const logsEntry = db.routineLogs.find((r) => r.uid === req.user!.uid);
    res.json({
      items: itemsEntry.items,
      logs: logsEntry?.logs ?? [],
    });
  });

  app.post('/api/routines', requireAuth, (req: AuthedRequest, res) => {
    const { label } = req.body ?? {};
    if (typeof label !== 'string' || label.trim().length < 2) {
      res.status(400).json({ error: 'Routine label must be at least 2 characters.' });
      return;
    }
    const db = loadDb();
    let itemsEntry = db.routineItems.find((r) => r.uid === req.user!.uid);
    if (!itemsEntry) {
      itemsEntry = { uid: req.user!.uid, items: defaultRoutineItems() };
      db.routineItems.push(itemsEntry);
    }
    const newItem = {
      id: `r_${crypto.randomUUID().slice(0, 8)}`,
      label: label.trim().slice(0, 120),
      active: true,
    };
    itemsEntry.items.push(newItem);
    saveDb(db);
    res.status(201).json({ items: itemsEntry.items });
  });

  app.post('/api/routines/toggle', requireAuth, (req: AuthedRequest, res) => {
    const { date, routineId } = req.body ?? {};
    if (typeof date !== 'string' || !isValidDateFormat(date) || typeof routineId !== 'string') {
      res.status(400).json({ error: 'Valid date and routine ID are required.' });
      return;
    }
    const db = loadDb();
    let logsEntry = db.routineLogs.find((r) => r.uid === req.user!.uid);
    if (!logsEntry) {
      logsEntry = { uid: req.user!.uid, logs: [] };
      db.routineLogs.push(logsEntry);
    }
    let dayLog = logsEntry.logs.find((l) => l.date === date);
    if (!dayLog) {
      dayLog = { date, completedIds: [] };
      logsEntry.logs.push(dayLog);
    }
    if (dayLog.completedIds.includes(routineId)) {
      dayLog.completedIds = dayLog.completedIds.filter((id) => id !== routineId);
    } else {
      dayLog.completedIds.push(routineId);
    }
    saveDb(db);
    syncChallengesAndNotifications(req.user!.uid);
    res.json({ logs: logsEntry.logs });
  });

  // --- SLEEP JOURNAL ---
  app.get('/api/journal', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const entries = db.journalEntries
      .filter((e) => e.uid === req.user!.uid)
      .sort((a, b) => b.date.localeCompare(a.date));
    res.json({ entries });
  });

  app.post('/api/journal', requireAuth, (req: AuthedRequest, res) => {
    const { date, title, entry, dreamRecollection, eveningFeeling, morningFeeling } = req.body ?? {};
    if (typeof date !== 'string' || !isValidDateFormat(date)) {
      res.status(400).json({ error: 'Valid date is required.' });
      return;
    }
    if (typeof entry !== 'string' || entry.trim().length < 3) {
      res.status(400).json({ error: 'Journal text cannot be empty.' });
      return;
    }
    const db = loadDb();
    const now = new Date().toISOString();
    const created: JournalEntry = {
      entryId: `je_${crypto.randomUUID()}`,
      uid: req.user!.uid,
      date,
      title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 120) : `Sleep Note · ${date}`,
      entry: entry.trim().slice(0, 3000),
      dreamRecollection: typeof dreamRecollection === 'string' ? dreamRecollection.trim().slice(0, 1500) : '',
      eveningFeeling: typeof eveningFeeling === 'string' ? eveningFeeling.trim().slice(0, 200) : '',
      morningFeeling: typeof morningFeeling === 'string' ? morningFeeling.trim().slice(0, 200) : '',
      createdAt: now,
      updatedAt: now,
    };
    db.journalEntries.push(created);
    saveDb(db);
    res.status(201).json({ entry: created });
  });

  app.put('/api/journal/:entryId', requireAuth, (req: AuthedRequest, res) => {
    const { entryId } = req.params;
    const { title, entry, dreamRecollection, eveningFeeling, morningFeeling } = req.body ?? {};
    const db = loadDb();
    const item = db.journalEntries.find(
      (e) => e.entryId === entryId && e.uid === req.user!.uid
    );
    if (!item) {
      res.status(404).json({ error: 'Journal entry not found.' });
      return;
    }
    if (typeof title === 'string' && title.trim()) item.title = title.trim().slice(0, 120);
    if (typeof entry === 'string' && entry.trim()) item.entry = entry.trim().slice(0, 3000);
    if (typeof dreamRecollection === 'string') item.dreamRecollection = dreamRecollection.trim().slice(0, 1500);
    if (typeof eveningFeeling === 'string') item.eveningFeeling = eveningFeeling.trim().slice(0, 200);
    if (typeof morningFeeling === 'string') item.morningFeeling = morningFeeling.trim().slice(0, 200);
    item.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ entry: item });
  });

  app.delete('/api/journal/:entryId', requireAuth, (req: AuthedRequest, res) => {
    const { entryId } = req.params;
    const db = loadDb();
    const idx = db.journalEntries.findIndex(
      (e) => e.entryId === entryId && e.uid === req.user!.uid
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Journal entry not found.' });
      return;
    }
    db.journalEntries.splice(idx, 1);
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/journal/analyze', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { explicitConsent } = req.body ?? {};
      const db = loadDb();
      const prefs = getOrCreatePreferences(req.user!.uid);
      const hasConsent = Boolean(explicitConsent) || prefs.journalAiConsent;
      const entries = db.journalEntries
        .filter((e) => e.uid === req.user!.uid)
        .sort((a, b) => b.date.localeCompare(a.date));

      const result = await analyzeJournalWithAI({
        entries,
        hasExplicitConsent: hasConsent,
      });
      res.json({ analysis: result });
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Unable to analyze sleep journal.' });
    }
  });

  // --- UNIVERSE, GARDEN, CHALLENGES ---
  app.get('/api/universe', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const prefs = getOrCreatePreferences(req.user!.uid);
    const records = db.sleepRecords.filter((r) => r.uid === req.user!.uid);
    const challenges = db.challenges.filter((c) => c.uid === req.user!.uid);
    const routineLogs = db.routineLogs.find((r) => r.uid === req.user!.uid)?.logs ?? [];
    const envSelection = db.selectedEnvironments.find((s) => s.uid === req.user!.uid)?.environmentId;

    const universe = computeUniverseAndGardenState(
      req.user!.uid,
      records,
      challenges,
      routineLogs,
      prefs.targetMinutes,
      envSelection
    );
    res.json({ universe, challenges });
  });

  app.post('/api/universe/environment', requireAuth, (req: AuthedRequest, res) => {
    const { environmentId } = req.body ?? {};
    if (typeof environmentId !== 'string') {
      res.status(400).json({ error: 'Environment ID is required.' });
      return;
    }
    const db = loadDb();
    const prefs = getOrCreatePreferences(req.user!.uid);
    const records = db.sleepRecords.filter((r) => r.uid === req.user!.uid);
    const challenges = db.challenges.filter((c) => c.uid === req.user!.uid);
    const routineLogs = db.routineLogs.find((r) => r.uid === req.user!.uid)?.logs ?? [];
    const universe = computeUniverseAndGardenState(
      req.user!.uid,
      records,
      challenges,
      routineLogs,
      prefs.targetMinutes,
      environmentId
    );
    const targetEnv = universe.environments.find((e) => e.id === environmentId);
    if (!targetEnv || !targetEnv.unlocked) {
      res.status(403).json({ error: 'This environment is not unlocked yet.' });
      return;
    }
    const existing = db.selectedEnvironments.find((s) => s.uid === req.user!.uid);
    if (existing) {
      existing.environmentId = environmentId;
    } else {
      db.selectedEnvironments.push({ uid: req.user!.uid, environmentId });
    }
    saveDb(db);
    res.json({ universe });
  });

  app.post('/api/challenges/join', requireAuth, (req: AuthedRequest, res) => {
    const { challengeType } = req.body ?? {};
    const catalog: Record<
      SleepChallenge['challengeType'],
      { title: string; description: string; targetCount: number; days: number }
    > = {
      seven_day_consistency: {
        title: 'Seven-Day Bedtime Consistency',
        description: 'Build a steady 7-day sleep logging rhythm.',
        targetCount: 7,
        days: 7,
      },
      five_day_goal: {
        title: 'Five-Day Sleep Goal',
        description: 'Meet your daily sleep target on 5 nights.',
        targetCount: 5,
        days: 10,
      },
      seven_day_routine: {
        title: 'Seven-Day Bedtime Routine',
        description: 'Complete at least one wind-down activity on 7 evenings.',
        targetCount: 7,
        days: 10,
      },
      monthly_tracking: {
        title: 'Monthly Sleep Explorer',
        description: 'Log 20 sleep sessions over the month.',
        targetCount: 20,
        days: 30,
      },
    };
    const spec = catalog[challengeType as SleepChallenge['challengeType']];
    if (!spec) {
      res.status(400).json({ error: 'Invalid challenge type.' });
      return;
    }

    const db = loadDb();
    const alreadyActive = db.challenges.find(
      (c) => c.uid === req.user!.uid && c.challengeType === challengeType && c.status === 'active'
    );
    if (alreadyActive) {
      res.status(409).json({ error: 'You are already enrolled in this challenge.' });
      return;
    }

    const startDate = new Date().toISOString().slice(0, 10);
    const endD = new Date();
    endD.setUTCDate(endD.getUTCDate() + spec.days);
    const newChallenge: SleepChallenge = {
      challengeId: `ch_${crypto.randomUUID()}`,
      uid: req.user!.uid,
      challengeType,
      title: spec.title,
      description: spec.description,
      targetCount: spec.targetCount,
      progress: 0,
      status: 'active',
      startDate,
      endDate: endD.toISOString().slice(0, 10),
    };
    db.challenges.push(newChallenge);
    saveDb(db);
    syncChallengesAndNotifications(req.user!.uid);
    res.status(201).json({ challenges: db.challenges.filter((c) => c.uid === req.user!.uid) });
  });

  // --- SIMULATOR ---
  app.get('/api/simulations', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const simulations = db.simulations
      .filter((s) => s.uid === req.user!.uid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 10);
    res.json({ simulations });
  });

  app.post('/api/simulator', requireAuth, (req: AuthedRequest, res) => {
    const { proposedBedtime, proposedWakeTime, targetMinutes, daysToSimulate } = req.body ?? {};
    const db = loadDb();
    const prefs = getOrCreatePreferences(req.user!.uid);
    const records = db.sleepRecords.filter((r) => r.uid === req.user!.uid);
    const analytics = computeAnalytics(records, prefs.targetMinutes, 'all');

    const safeTarget = Math.max(240, Math.min(720, Number(targetMinutes) || prefs.targetMinutes));
    const safeDays = Math.max(1, Math.min(30, Number(daysToSimulate) || 7));

    const sim = simulateSleepSchedule({
      proposedBedtime,
      proposedWakeTime,
      targetMinutes: safeTarget,
      daysToSimulate: safeDays,
      historicalAvgMinutes: analytics.totalSessions > 0 ? analytics.averageDurationMinutes : null,
    });
    if (!sim.valid) {
      res.status(400).json({ error: sim.error });
      return;
    }

    const saved: SleepSimulation = {
      simulationId: `sim_${crypto.randomUUID()}`,
      uid: req.user!.uid,
      proposedBedtime,
      proposedWakeTime,
      targetMinutes: safeTarget,
      daysToSimulate: safeDays,
      plannedDurationMinutes: sim.plannedDurationMinutes,
      targetDifferenceMinutes: sim.targetDifferenceMinutes,
      weeklyPlannedMinutes: sim.weeklyPlannedMinutes,
      createdAt: new Date().toISOString(),
    };
    db.simulations.push(saved);
    saveDb(db);
    res.json({ simulation: saved, result: sim });
  });

  // --- NOTIFICATIONS ---
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const notifications = db.notifications
      .filter((n) => n.uid === req.user!.uid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ notifications });
  });

  app.post('/api/notifications/dismiss', requireAuth, (req: AuthedRequest, res) => {
    const { notificationId } = req.body ?? {};
    const db = loadDb();
    if (notificationId === 'all') {
      db.notifications.forEach((n) => {
        if (n.uid === req.user!.uid) n.readStatus = true;
      });
    } else {
      const target = db.notifications.find(
        (n) => n.notificationId === notificationId && n.uid === req.user!.uid
      );
      if (target) target.readStatus = true;
    }
    saveDb(db);
    res.json({
      notifications: db.notifications.filter((n) => n.uid === req.user!.uid),
    });
  });

  // --- PREFERENCES ---
  app.get('/api/preferences', requireAuth, (req: AuthedRequest, res) => {
    const prefs = getOrCreatePreferences(req.user!.uid);
    res.json({ preferences: prefs });
  });

  app.post('/api/preferences', requireAuth, (req: AuthedRequest, res) => {
    const body = req.body ?? {};
    const db = loadDb();
    const prefs = getOrCreatePreferences(req.user!.uid);

    if (body.targetMinutes !== undefined) {
      const val = Math.round(Number(body.targetMinutes));
      if (Number.isNaN(val) || val < 240 || val > 720) {
        res.status(400).json({ error: 'Daily sleep target must be between 240 and 720 minutes (4 to 12 hours).' });
        return;
      }
      prefs.targetMinutes = val;
    }
    if (body.preferredBedtime !== undefined) {
      if (!isValidTimeFormat(body.preferredBedtime)) {
        res.status(400).json({ error: 'Invalid preferred bedtime format.' });
        return;
      }
      prefs.preferredBedtime = body.preferredBedtime;
    }
    if (body.preferredWakeTime !== undefined) {
      if (!isValidTimeFormat(body.preferredWakeTime)) {
        res.status(400).json({ error: 'Invalid preferred wake time format.' });
        return;
      }
      prefs.preferredWakeTime = body.preferredWakeTime;
    }
    if (body.windDownMinutes !== undefined) {
      const wd = Math.round(Number(body.windDownMinutes));
      if (!Number.isNaN(wd) && wd >= 0 && wd <= 120) {
        prefs.windDownMinutes = wd;
      }
    }
    if (body.reminderTime !== undefined && isValidTimeFormat(body.reminderTime)) {
      prefs.reminderTime = body.reminderTime;
    }
    if (typeof body.reminderEnabled === 'boolean') prefs.reminderEnabled = body.reminderEnabled;
    if (typeof body.alertsEnabled === 'boolean') prefs.alertsEnabled = body.alertsEnabled;
    if (body.theme === 'dark' || body.theme === 'light') prefs.theme = body.theme;
    if (typeof body.aiDataSharingEnabled === 'boolean') prefs.aiDataSharingEnabled = body.aiDataSharingEnabled;
    if (typeof body.journalAiConsent === 'boolean') prefs.journalAiConsent = body.journalAiConsent;
    prefs.updatedAt = new Date().toISOString();

    if (body.targetMinutes !== undefined) {
      db.sleepProfiles = db.sleepProfiles.filter((p) => p.uid !== req.user!.uid);
    }
    saveDb(db);
    syncChallengesAndNotifications(req.user!.uid);
    res.json({ preferences: prefs });
  });

  // --- GEMINI AI COACH & INSIGHTS ---
  app.get('/api/ai/chat', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const entry = db.chatMessages.find((c) => c.uid === req.user!.uid);
    const messages = Array.isArray(entry?.messages) ? entry.messages : [];
    res.json({ messages });
  });

  app.delete('/api/ai/chat', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const entry = db.chatMessages.find((c) => c.uid === req.user!.uid);
    if (entry) entry.messages = [];
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/ai/chat', requireAuth, async (req: AuthedRequest, res) => {
    const { message } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Please enter a message for SOMNIA AI.' });
      return;
    }
    try {
      const db = loadDb();
      const prefs = getOrCreatePreferences(req.user!.uid);
      const sleepRecords = db.sleepRecords.filter((r) => r.uid === req.user!.uid);
      const lifestyleRecords = db.lifestyleRecords.filter((r) => r.uid === req.user!.uid);
      let chatStore = db.chatMessages.find((c) => c.uid === req.user!.uid);
      if (!chatStore) {
        chatStore = { uid: req.user!.uid, messages: [] };
        db.chatMessages.push(chatStore);
      }
      if (!Array.isArray(chatStore.messages)) {
        chatStore.messages = [];
      }

      const replyText = await generateSleepCoachReply({
        userProfile: req.user!,
        preferences: prefs,
        sleepRecords,
        lifestyleRecords,
        chatHistory: chatStore.messages,
        userMessage: message.trim().slice(0, 1500),
      });

      const userMsg: ChatMessage = {
        id: `msg_${crypto.randomUUID()}`,
        role: 'user',
        content: message.trim().slice(0, 1500),
        createdAt: new Date().toISOString(),
      };
      const aiMsg: ChatMessage = {
        id: `msg_${crypto.randomUUID()}`,
        role: 'assistant',
        content: replyText,
        createdAt: new Date().toISOString(),
      };

      chatStore.messages.push(userMsg, aiMsg);
      if (chatStore.messages.length > 40) {
        chatStore.messages = chatStore.messages.slice(-40);
      }
      saveDb(db);
      res.json({ reply: aiMsg, messages: chatStore.messages });
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'SOMNIA AI encountered an unexpected error.' });
    }
  });

  app.post('/api/ai/daily-insight', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const db = loadDb();
      const prefs = getOrCreatePreferences(req.user!.uid);
      const sleepRecords = db.sleepRecords.filter((r) => r.uid === req.user!.uid);
      const lifestyleRecords = db.lifestyleRecords.filter((r) => r.uid === req.user!.uid);
      const insight = await generateDailyInsight({
        userProfile: req.user!,
        preferences: prefs,
        sleepRecords,
        lifestyleRecords,
      });
      res.json({ insight });
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Unable to generate daily insight.' });
    }
  });

  app.post('/api/ai/weekly-summary', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const db = loadDb();
      const prefs = getOrCreatePreferences(req.user!.uid);
      const sleepRecords = db.sleepRecords.filter((r) => r.uid === req.user!.uid);
      const lifestyleRecords = db.lifestyleRecords.filter((r) => r.uid === req.user!.uid);
      const summary = await generateWeeklySummary({
        userProfile: req.user!,
        preferences: prefs,
        sleepRecords,
        lifestyleRecords,
      });
      res.json({ summary });
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Unable to generate weekly summary.' });
    }
  });

  // Prevent unmatched /api/* requests from falling through to HTML SPA fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite / static serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`SOMNIA server running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
