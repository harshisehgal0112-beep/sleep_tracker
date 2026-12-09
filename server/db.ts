import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { addDaysISO, calculateSleepDurationMinutes } from '../src/shared/sleepEngine';
import type {
  ChatMessage,
  JournalEntry,
  LifestyleRecord,
  MoodRecord,
  RoutineCompletionLog,
  RoutineItem,
  SleepChallenge,
  SleepDNAProfile,
  SleepNotification,
  SleepRecord,
  SleepSimulation,
  UserPreferences,
  UserProfile,
} from '../src/shared/types';

export interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

export interface PasswordResetEntry {
  email: string;
  code: string;
  expiresAt: number;
}

export interface SessionEntry {
  token: string;
  uid: string;
  createdAt: number;
}

export interface SomniaDatabase {
  users: StoredUser[];
  preferences: UserPreferences[];
  sleepRecords: SleepRecord[];
  lifestyleRecords: LifestyleRecord[];
  moodRecords: MoodRecord[];
  routineItems: Array<{ uid: string; items: RoutineItem[] }>;
  routineLogs: Array<{ uid: string; logs: RoutineCompletionLog[] }>;
  journalEntries: JournalEntry[];
  sleepProfiles: SleepDNAProfile[];
  challenges: SleepChallenge[];
  simulations: SleepSimulation[];
  notifications: SleepNotification[];
  chatMessages: Array<{ uid: string; messages: ChatMessage[] }>;
  selectedEnvironments: Array<{ uid: string; environmentId: string }>;
  sessions: SessionEntry[];
  passwordResets: PasswordResetEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'somnia-db.json');

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function defaultRoutineItems(): RoutineItem[] {
  return [
    { id: 'r-phone', label: 'Put mobile phone on silent 30m before bed', active: true },
    { id: 'r-caffeine', label: 'Avoid caffeine after 2:00 PM', active: true },
    { id: 'r-room', label: 'Dim lights and cool the bedroom', active: true },
    { id: 'r-read', label: 'Read a calm book or journal', active: true },
    { id: 'r-breath', label: 'Practice 5 minutes of slow breathing', active: true },
  ];
}

function createDemoSeedData(): SomniaDatabase {
  const demoUid = 'user_demo_explorer';
  const todayISO = new Date().toISOString().slice(0, 10);
  const { hash, salt } = hashPassword('somnia-demo-2026');

  const demoUser: StoredUser = {
    uid: demoUid,
    displayName: 'Aria Vance',
    email: 'explorer@somnia.app',
    avatarUrl: '/src/assets/images/somnia_avatar_explorer_1796798053008.jpg',
    ageRange: '26-35',
    timezone: 'America/Los_Angeles',
    createdAt: addDaysISO(todayISO, -21) + 'T08:00:00.000Z',
    passwordHash: hash,
    passwordSalt: salt,
  };

  const demoPrefs: UserPreferences = {
    uid: demoUid,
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

  const scheduleTemplate: Array<{
    offset: number;
    bed: string;
    wake: string;
    quality: SleepRecord['quality'];
    notes: string;
    screen: LifestyleRecord['screenUsage'];
    caffeine: LifestyleRecord['caffeine'];
    exercise: LifestyleRecord['exercise'];
    stress: LifestyleRecord['stressLevel'];
    relax: boolean;
    lateMeal: boolean;
  }> = [
    { offset: -13, bed: '23:30', wake: '06:45', quality: 'Average', notes: 'Watched a late film before bed.', screen: 'High', caffeine: 'Moderate', exercise: 'Low', stress: 'Moderate', relax: false, lateMeal: true },
    { offset: -12, bed: '23:05', wake: '07:00', quality: 'Good', notes: 'Calm evening walk helped wind down.', screen: 'Low', caffeine: 'Low', exercise: 'Moderate', stress: 'Low', relax: true, lateMeal: false },
    { offset: -11, bed: '22:50', wake: '07:05', quality: 'Excellent', notes: 'Deep uninterrupted rest.', screen: 'None', caffeine: 'None', exercise: 'High', stress: 'Low', relax: true, lateMeal: false },
    { offset: -10, bed: '23:45', wake: '06:30', quality: 'Poor', notes: 'Finished work emails late.', screen: 'High', caffeine: 'High', exercise: 'None', stress: 'High', relax: false, lateMeal: true },
    { offset: -9, bed: '23:10', wake: '07:10', quality: 'Good', notes: 'Steady recovery night.', screen: 'Low', caffeine: 'Low', exercise: 'Moderate', stress: 'Low', relax: true, lateMeal: false },
    { offset: -8, bed: '22:45', wake: '07:00', quality: 'Excellent', notes: 'Read fiction for 25 minutes.', screen: 'None', caffeine: 'Low', exercise: 'Moderate', stress: 'Low', relax: true, lateMeal: false },
    { offset: -7, bed: '23:20', wake: '07:15', quality: 'Good', notes: 'Weekend rest felt restorative.', screen: 'Low', caffeine: 'None', exercise: 'Low', stress: 'Low', relax: true, lateMeal: false },
    { offset: -6, bed: '23:55', wake: '07:10', quality: 'Average', notes: 'Slightly later bedtime.', screen: 'Moderate', caffeine: 'Moderate', exercise: 'None', stress: 'Moderate', relax: false, lateMeal: false },
    { offset: -5, bed: '23:00', wake: '07:00', quality: 'Good', notes: 'Right on target schedule.', screen: 'Low', caffeine: 'Low', exercise: 'High', stress: 'Low', relax: true, lateMeal: false },
    { offset: -4, bed: '22:55', wake: '07:05', quality: 'Excellent', notes: 'Guided breathing before lights out.', screen: 'None', caffeine: 'None', exercise: 'Moderate', stress: 'Low', relax: true, lateMeal: false },
    { offset: -3, bed: '23:40', wake: '06:50', quality: 'Average', notes: 'Late dinner slowed wind-down.', screen: 'Moderate', caffeine: 'Low', exercise: 'Low', stress: 'Moderate', relax: false, lateMeal: true },
    { offset: -2, bed: '23:05', wake: '07:05', quality: 'Good', notes: 'Peaceful night.', screen: 'Low', caffeine: 'None', exercise: 'Moderate', stress: 'Low', relax: true, lateMeal: false },
    { offset: -1, bed: '22:50', wake: '07:00', quality: 'Excellent', notes: 'Woke up before alarm feeling refreshed.', screen: 'None', caffeine: 'Low', exercise: 'High', stress: 'Low', relax: true, lateMeal: false },
    { offset: 0, bed: '23:05', wake: '07:10', quality: 'Good', notes: 'Consistent morning wake time.', screen: 'Low', caffeine: 'Low', exercise: 'Moderate', stress: 'Low', relax: true, lateMeal: false },
  ];

  const sleepRecords: SleepRecord[] = scheduleTemplate.map((item, idx) => {
    const date = addDaysISO(todayISO, item.offset);
    const calc = calculateSleepDurationMinutes(item.bed, item.wake);
    return {
      recordId: `sr_demo_${idx + 1}`,
      uid: demoUid,
      sleepDate: date,
      bedAt: item.bed,
      wakeAt: item.wake,
      durationMinutes: calc.durationMinutes,
      quality: item.quality,
      notes: item.notes,
      createdAt: `${date}T08:00:00.000Z`,
      updatedAt: `${date}T08:00:00.000Z`,
    };
  });

  const lifestyleRecords: LifestyleRecord[] = scheduleTemplate.map((item, idx) => {
    const date = addDaysISO(todayISO, item.offset);
    return {
      recordId: `lr_demo_${idx + 1}`,
      uid: demoUid,
      date,
      screenUsage: item.screen,
      caffeine: item.caffeine,
      exercise: item.exercise,
      stressLevel: item.stress,
      lateNightMeal: item.lateMeal,
      meditation: item.relax,
      reading: item.relax,
      eveningRelaxation: item.relax,
      alcohol: 'None',
      dailyActivity: item.exercise,
      updatedAt: `${date}T21:30:00.000Z`,
    };
  });

  const moodRecords: MoodRecord[] = scheduleTemplate.slice(-7).map((item, idx) => {
    const date = addDaysISO(todayISO, item.offset);
    const moodMap: Record<SleepRecord['quality'], MoodRecord['mood']> = {
      Excellent: 'Energized',
      Good: 'Calm',
      Average: 'Neutral',
      Poor: 'Tired',
      'Very Poor': 'Stressed',
    };
    return {
      recordId: `mr_demo_${idx + 1}`,
      uid: demoUid,
      date,
      mood: moodMap[item.quality],
      energyLevel: item.quality === 'Excellent' ? 9 : item.quality === 'Good' ? 8 : 6,
      refreshedLevel: item.quality === 'Excellent' ? 9 : item.quality === 'Good' ? 8 : 5,
      stressLevel: item.stress === 'High' ? 8 : item.stress === 'Moderate' ? 5 : 2,
      createdAt: `${date}T08:15:00.000Z`,
    };
  });

  const routineLogs: Array<{ uid: string; logs: RoutineCompletionLog[] }> = [
    {
      uid: demoUid,
      logs: scheduleTemplate.slice(-6).map((item) => ({
        date: addDaysISO(todayISO, item.offset),
        completedIds: item.relax
          ? ['r-phone', 'r-caffeine', 'r-room', 'r-read', 'r-breath']
          : ['r-caffeine', 'r-room'],
      })),
    },
  ];

  const journalEntries: JournalEntry[] = [
    {
      entryId: 'je_demo_1',
      uid: demoUid,
      date: addDaysISO(todayISO, -5),
      title: 'Starlit Observatory Dream',
      entry: 'Felt very calm after reading before bed. Slept soundly through the night without waking.',
      dreamRecollection: 'Dreamed of walking along a quiet glass pier under purple aurora waves.',
      eveningFeeling: 'Peaceful and unhurried',
      morningFeeling: 'Clear-headed and rested',
      createdAt: `${addDaysISO(todayISO, -5)}T08:30:00.000Z`,
      updatedAt: `${addDaysISO(todayISO, -5)}T08:30:00.000Z`,
    },
    {
      entryId: 'je_demo_2',
      uid: demoUid,
      date: addDaysISO(todayISO, -2),
      title: 'Evening Wind-Down Shift',
      entry: 'Putting my phone on another desk at 10:15 PM made falling asleep feel noticeably easier.',
      dreamRecollection: 'Brief hazy dream about sailing over calm dark water.',
      eveningFeeling: 'Slightly tired after exercise',
      morningFeeling: 'Refreshed and steady',
      createdAt: `${addDaysISO(todayISO, -2)}T08:20:00.000Z`,
      updatedAt: `${addDaysISO(todayISO, -2)}T08:20:00.000Z`,
    },
  ];

  const challenges: SleepChallenge[] = [
    {
      challengeId: 'ch_demo_1',
      uid: demoUid,
      challengeType: 'seven_day_consistency',
      title: 'Seven-Day Bedtime Consistency',
      description: 'Log sleep within ±30 minutes of your preferred bedtime for 7 days.',
      targetCount: 7,
      progress: 6,
      status: 'active',
      startDate: addDaysISO(todayISO, -6),
      endDate: todayISO,
    },
    {
      challengeId: 'ch_demo_2',
      uid: demoUid,
      challengeType: 'five_day_goal',
      title: 'Five-Day Sleep Goal',
      description: 'Meet your daily sleep target on 5 nights.',
      targetCount: 5,
      progress: 5,
      status: 'completed',
      startDate: addDaysISO(todayISO, -10),
      endDate: addDaysISO(todayISO, -1),
    },
  ];

  const notifications: SleepNotification[] = [
    {
      notificationId: 'notif_demo_1',
      uid: demoUid,
      message: 'You met your 8-hour sleep target on 5 of your last 7 nights. Your Starlight Forest environment is ready to explore.',
      notificationType: 'info',
      createdAt: new Date().toISOString(),
      readStatus: false,
    },
  ];

  return {
    users: [demoUser],
    preferences: [demoPrefs],
    sleepRecords,
    lifestyleRecords,
    moodRecords,
    routineItems: [{ uid: demoUid, items: defaultRoutineItems() }],
    routineLogs,
    journalEntries,
    sleepProfiles: [],
    challenges,
    simulations: [],
    notifications,
    chatMessages: [{ uid: demoUid, messages: [] }],
    selectedEnvironments: [{ uid: demoUid, environmentId: 'moonlight-garden' }],
    sessions: [],
    passwordResets: [],
  };
}

let cachedDb: SomniaDatabase | null = null;

export function loadDb(): SomniaDatabase {
  if (cachedDb) return cachedDb;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const seed = createDemoSeedData();
      saveDb(seed);
      cachedDb = seed;
      return seed;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    cachedDb = JSON.parse(raw) as SomniaDatabase;
    return cachedDb;
  } catch (err) {
    console.error('Failed to load somnia-db.json, initializing clean seed:', err);
    const seed = createDemoSeedData();
    saveDb(seed);
    cachedDb = seed;
    return seed;
  }
}

export function saveDb(db: SomniaDatabase): void {
  cachedDb = db;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_FILE);
}
