import { jsPDF } from 'jspdf';
import { computeAnalytics, formatDuration, formatTime12h } from '../shared/sleepEngine';
import type {
  HabitCorrelationItem,
  SleepDNAProfile,
  SleepRecord,
  UserPreferences,
  UserProfile,
} from '../shared/types';

export type ReportType =
  | 'weekly'
  | 'monthly'
  | 'sleep_dna'
  | 'lifestyle'
  | 'evolution';

export function downloadSleepPdfReport(params: {
  reportType: ReportType;
  user: UserProfile;
  preferences: UserPreferences;
  sleepRecords: SleepRecord[];
  sleepDna?: SleepDNAProfile | null;
  correlations?: HabitCorrelationItem[];
}): void {
  const { reportType, user, preferences, sleepRecords, sleepDna, correlations } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 48;

  const titles: Record<ReportType, string> = {
    weekly: 'Weekly Sleep Report',
    monthly: 'Monthly Sleep Report',
    sleep_dna: 'Personal Sleep DNA Report',
    lifestyle: 'Lifestyle & Sleep Detective Report',
    evolution: 'Personal Sleep Evolution Report',
  };

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 96, 'F');
  doc.setTextColor(244, 246, 251);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('SOMNIA · Personal Sleep Universe', 42, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(165, 180, 252);
  doc.text(`${titles[reportType]} · Prepared for ${user.displayName}`, 42, 64);
  doc.text(`Generated ${new Date().toISOString().slice(0, 10)} · Target ${formatDuration(preferences.targetMinutes)}`, 42, 80);

  y = 128;
  doc.setTextColor(15, 23, 42);

  const addSectionTitle = (label: string) => {
    if (y > 740) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(49, 46, 129);
    doc.text(label, 42, y);
    y += 18;
    doc.setDrawColor(226, 232, 240);
    doc.line(42, y - 10, pageWidth - 42, y - 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
  };

  const addLine = (text: string) => {
    const wrapped = doc.splitTextToSize(text, pageWidth - 84);
    for (const line of wrapped) {
      if (y > 770) {
        doc.addPage();
        y = 48;
      }
      doc.text(line, 42, y);
      y += 15;
    }
  };

  const windowDays = reportType === 'weekly' ? 7 : 30;
  const summary = computeAnalytics(sleepRecords, preferences.targetMinutes, windowDays);

  addSectionTitle('Core Sleep Metrics');
  addLine(`Total Sessions Evaluated: ${summary.totalSessions}`);
  addLine(`Average Sleep Duration: ${formatDuration(summary.averageDurationMinutes)}`);
  addLine(`Longest / Shortest Session: ${formatDuration(summary.longestSessionMinutes)} / ${formatDuration(summary.shortestSessionMinutes)}`);
  addLine(`Average Bedtime / Wake Time: ${formatTime12h(summary.averageBedtime)} / ${formatTime12h(summary.averageWakeTime)}`);
  addLine(`Consistency Score: ${summary.consistencyScore}% · Target Achievement: ${summary.targetAchievementPct}%`);
  addLine(`Current Logging Streak: ${summary.currentStreakDays} days`);
  y += 10;

  if (reportType === 'sleep_dna' && sleepDna) {
    addSectionTitle('Sleep DNA Identity');
    if (sleepDna.insufficientData) {
      addLine(`Insufficient data (${sleepDna.recordsCount}/${sleepDna.minimumRequired} records logged).`);
    } else {
      addLine(`Sleep Identity: ${sleepDna.sleepType}`);
      sleepDna.classificationReasons.forEach((r) => addLine(`- ${r}`));
      sleepDna.strengths.forEach((s) => addLine(`Strength: ${s}`));
      sleepDna.areasForImprovement.forEach((a) => addLine(`Focus Area: ${a}`));
    }
    y += 10;
  }

  if (reportType === 'lifestyle' && correlations) {
    addSectionTitle('Lifestyle Habit Observations');
    correlations.forEach((c) => {
      addLine(`${c.habitLabel}: ${c.observation}`);
    });
    y += 10;
  }

  addSectionTitle('Recent Sleep Log History');
  const recent = [...sleepRecords]
    .sort((a, b) => b.sleepDate.localeCompare(a.sleepDate))
    .slice(0, 14);
  if (recent.length === 0) {
    addLine('No sleep records logged yet.');
  } else {
    recent.forEach((r) => {
      addLine(
        `${r.sleepDate}  |  Bed ${formatTime12h(r.bedAt)} -> Wake ${formatTime12h(r.wakeAt)}  |  ${formatDuration(r.durationMinutes)}  |  Quality: ${r.quality}${r.notes ? `  |  ${r.notes}` : ''}`
      );
    });
  }

  y += 12;
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  addLine(
    'Note: SOMNIA reports summarize self-logged personal sleep and habit patterns for wellness reflection only and do not constitute medical diagnosis or clinical advice.'
  );

  doc.save(`somnia-${reportType}-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}
