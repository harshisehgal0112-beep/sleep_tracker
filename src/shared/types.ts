export type SleepQuality = 'Excellent' | 'Good' | 'Average' | 'Poor' | 'Very Poor';

export type AgeRange = '18-25' | '26-35' | '36-50' | '51-64' | '65+';

export type ThemeMode = 'dark' | 'light';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
  ageRange: AgeRange;
  timezone: string;
  createdAt: string;
}

export interface UserPreferences {
  uid: string;
  targetMinutes: number;
  preferredBedtime: string;
  preferredWakeTime: string;
  windDownMinutes: number;
  reminderTime: string;
  reminderEnabled: boolean;
  alertsEnabled: boolean;
  theme: ThemeMode;
  aiDataSharingEnabled: boolean;
  journalAiConsent: boolean;
  updatedAt: string;
}

export interface SleepRecord {
  recordId: string;
  uid: string;
  sleepDate: string; // YYYY-MM-DD (morning wake date / primary sleep log date)
  bedAt: string; // HH:MM
  wakeAt: string; // HH:MM
  durationMinutes: number;
  quality: SleepQuality;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type LevelScale = 'None' | 'Low' | 'Moderate' | 'High';

export interface LifestyleRecord {
  recordId: string;
  uid: string;
  date: string; // YYYY-MM-DD
  screenUsage: LevelScale;
  caffeine: LevelScale;
  exercise: LevelScale;
  stressLevel: LevelScale;
  lateNightMeal: boolean;
  meditation: boolean;
  reading: boolean;
  eveningRelaxation: boolean;
  alcohol?: LevelScale;
  dailyActivity: LevelScale;
  updatedAt: string;
}

export type MorningMood = 'Energized' | 'Calm' | 'Neutral' | 'Tired' | 'Stressed';

export interface MoodRecord {
  recordId: string;
  uid: string;
  date: string; // YYYY-MM-DD
  mood: MorningMood;
  energyLevel: number; // 1-10
  refreshedLevel: number; // 1-10
  stressLevel: number; // 1-10
  createdAt: string;
}

export interface RoutineItem {
  id: string;
  label: string;
  active: boolean;
}

export interface RoutineCompletionLog {
  date: string; // YYYY-MM-DD
  completedIds: string[];
}

export interface JournalEntry {
  entryId: string;
  uid: string;
  date: string; // YYYY-MM-DD
  title: string;
  entry: string;
  dreamRecollection: string;
  eveningFeeling: string;
  morningFeeling: string;
  aiSummary?: string;
  aiThemes?: string[];
  createdAt: string;
  updatedAt: string;
}

export type SleepIdentityType =
  | 'The Night Owl'
  | 'The Early Bird'
  | 'The Consistent Sleeper'
  | 'The Flexible Sleeper'
  | 'The Irregular Sleeper'
  | 'The Weekend Catch-up Sleeper';

export interface SleepDNAProfile {
  uid: string;
  insufficientData: boolean;
  recordsCount: number;
  minimumRequired: number;
  sleepType: SleepIdentityType | null;
  averageBedtime: string;
  averageWakeTime: string;
  averageDurationMinutes: number;
  consistencyScore: number;
  weeklyTargetAchievementPct: number;
  qualityDistribution: Record<SleepQuality, number>;
  classificationReasons: string[];
  strengths: string[];
  areasForImprovement: string[];
  fingerprintPalette: string[];
  generatedAt: string;
}

export interface HabitCorrelationItem {
  habitKey: string;
  habitLabel: string;
  positiveGroupLabel: string;
  negativeGroupLabel: string;
  positiveDaysCount: number;
  negativeDaysCount: number;
  positiveAvgMinutes: number;
  negativeAvgMinutes: number;
  positiveAvgQualityScore: number;
  negativeAvgQualityScore: number;
  durationDeltaMinutes: number;
  qualityDelta: number;
  sufficientData: boolean;
  observation: string;
}

export interface SleepChallenge {
  challengeId: string;
  uid: string;
  challengeType:
    | 'seven_day_consistency'
    | 'five_day_goal'
    | 'seven_day_routine'
    | 'monthly_tracking';
  title: string;
  description: string;
  targetCount: number;
  progress: number;
  status: 'active' | 'completed';
  startDate: string;
  endDate: string;
}

export interface UserAchievement {
  achievementId: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedAt?: string;
  progressText: string;
}

export interface CosmicObject {
  id: string;
  name: string;
  kind: 'moon' | 'planet' | 'constellation' | 'nebula';
  unlocked: boolean;
  unlockRequirement: string;
  color: string;
  orbitRadius: number;
  angleDeg: number;
  size: number;
  description: string;
}

export interface GardenPlant {
  id: string;
  name: string;
  species: string;
  stage: 'Seedling' | 'Sprout' | 'Budding' | 'Blooming' | 'Radiant';
  unlocked: boolean;
  requiredEnergy: number;
  color: string;
}

export interface GardenEnvironment {
  id: string;
  name: string;
  description: string;
  unlocked: boolean;
  requiredEnergy: number;
  accentColor: string;
}

export interface SleepUniverseState {
  uid: string;
  galaxyLevel: number;
  starsCount: number;
  gardenEnergy: number;
  activeEnvironmentId: string;
  planets: CosmicObject[];
  constellations: CosmicObject[];
  plants: GardenPlant[];
  environments: GardenEnvironment[];
  achievements: UserAchievement[];
  updatedAt: string;
}

export interface SleepSimulation {
  simulationId: string;
  uid: string;
  proposedBedtime: string;
  proposedWakeTime: string;
  targetMinutes: number;
  daysToSimulate: number;
  plannedDurationMinutes: number;
  targetDifferenceMinutes: number;
  weeklyPlannedMinutes: number;
  createdAt: string;
}

export interface SleepNotification {
  notificationId: string;
  uid: string;
  message: string;
  notificationType: 'duration_drop' | 'bedtime_irregularity' | 'missed_target' | 'quality_shift' | 'info';
  createdAt: string;
  readStatus: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface AnalyticsSummary {
  totalSessions: number;
  averageDurationMinutes: number;
  longestSessionMinutes: number;
  shortestSessionMinutes: number;
  targetAchievementPct: number;
  consistencyScore: number;
  totalSleepDeficitMinutes: number;
  currentStreakDays: number;
  averageBedtime: string;
  averageWakeTime: string;
  qualityDistribution: Record<SleepQuality, number>;
  previousPeriodAvgMinutes: number | null;
  deltaFromPreviousMinutes: number | null;
  dailySeries: Array<{
    date: string;
    label: string;
    durationMinutes: number;
    durationHours: number;
    targetHours: number;
    quality: SleepQuality;
    qualityScore: number;
    bedtimeMinutesFromMidnight: number;
    waketimeMinutesFromMidnight: number;
    targetMet: boolean;
  }>;
}
