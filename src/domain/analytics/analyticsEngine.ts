import { addDays, getWeekDates, toISODateString } from '@/domain/dateUtils';
import { IDataStore } from '@/repositories';

export interface DailyCompletionPoint {
  date: string;
  label: string;
  completedCount: number;
}

export interface AnalyticsSnapshot {
  dailyCompletionRatePct: number;
  weeklyCompletionRatePct: number;
  monthlyConsistencyPct: number;
  goalsCompletedPct: number;
  missedTasksCount: number;
  studyMinutesLast7Days: number;
  bestHabitStreak: number;
  activeProjectsCount: number;
  avgProjectProgressPct: number;
  weeklySeries: DailyCompletionPoint[];
  insight: string;
}

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * Computes personal analytics strictly from real stored records.
 * Never fabricates statistics.
 */
export async function computeAnalytics(
  store: IDataStore,
  userId: string,
  todayStr: string = toISODateString()
): Promise<AnalyticsSnapshot> {
  const [tasks, goals, habits, events, projects] = await Promise.all([
    store.tasks.listByUser(userId),
    store.goals.listByUser(userId),
    store.habits.listByUser(userId),
    store.events.listByUser(userId),
    store.projects.listByUser(userId),
  ]);

  // Daily completion rate
  const todayTasks = tasks.filter((t) => t.scheduled_date === todayStr);
  const todayCompleted = todayTasks.filter((t) => t.status === 'completed').length;
  const dailyCompletionRatePct =
    todayTasks.length > 0 ? Math.round((todayCompleted / todayTasks.length) * 100) : 0;

  // Weekly series (Mon..Sun of current week)
  const weekDates = getWeekDates(todayStr);
  const weeklySeries: DailyCompletionPoint[] = weekDates.map((d, idx) => {
    const count = tasks.filter(
      (t) => t.status === 'completed' && (t.completed_at?.slice(0, 10) === d || t.scheduled_date === d)
    ).length;
    return { date: d, label: DAY_LABELS[idx], completedCount: count };
  });

  const weekSet = new Set(weekDates);
  const weekTasks = tasks.filter((t) => t.scheduled_date && weekSet.has(t.scheduled_date));
  const weekCompleted = weekTasks.filter((t) => t.status === 'completed').length;
  const weeklyCompletionRatePct =
    weekTasks.length > 0 ? Math.round((weekCompleted / weekTasks.length) * 100) : 0;

  // Monthly consistency: % of past 30 days with at least 1 completed task or event
  const activeDays = new Set<string>();
  for (let i = 0; i < 30; i++) {
    const d = addDays(todayStr, -i);
    const hadActivity =
      tasks.some((t) => t.status === 'completed' && t.completed_at?.slice(0, 10) === d) ||
      events.some((e) => e.is_completed && e.event_date === d);
    if (hadActivity) activeDays.add(d);
  }
  const monthlyConsistencyPct = Math.round((activeDays.size / 30) * 100);

  // Goals completed %
  const completedGoals = goals.filter((g) => g.is_completed).length;
  const goalsCompletedPct =
    goals.length > 0 ? Math.round((completedGoals / goals.length) * 100) : 0;

  // Missed / overdue tasks
  const missedTasksCount = tasks.filter(
    (t) =>
      t.status !== 'completed' &&
      t.status !== 'skipped' &&
      ((t.scheduled_date && t.scheduled_date < todayStr) ||
        (t.deadline && t.deadline.slice(0, 10) < todayStr))
  ).length;

  // Study time from completed study/academic tasks + events in last 7 days
  const last7Set = new Set(Array.from({ length: 7 }, (_, i) => addDays(todayStr, -i)));
  const studyMinutesLast7Days = tasks
    .filter(
      (t) =>
        t.status === 'completed' &&
        t.completed_at &&
        last7Set.has(t.completed_at.slice(0, 10)) &&
        ['academic', 'study', 'programming', 'dsa', 'college'].includes(t.category.toLowerCase())
    )
    .reduce((sum, t) => sum + t.estimated_minutes, 0);

  const bestHabitStreak = habits.reduce((max, h) => Math.max(max, h.best_streak), 0);

  const activeProjects = projects.filter((p) => p.status === 'active');
  const avgProjectProgressPct =
    activeProjects.length > 0
      ? Math.round(
          activeProjects.reduce((sum, p) => sum + p.progress_pct, 0) / activeProjects.length
        )
      : 0;

  // Actionable explanation based on real numbers
  let insight = 'Start logging tasks and habits to unlock personalized execution insights.';
  if (tasks.length > 0) {
    const lowestDay = [...weeklySeries].sort((a, b) => a.completedCount - b.completedCount)[0];
    if (missedTasksCount > 0) {
      insight = `You have ${missedTasksCount} overdue task${missedTasksCount > 1 ? 's' : ''}. Reschedule or break them into 25-minute blocks.`;
    } else if (lowestDay && lowestDay.completedCount === 0) {
      insight = `${lowestDay.date} has 0 completed tasks this week. Try adding one short focus block there.`;
    } else {
      insight = `Strong momentum: ${weeklyCompletionRatePct}% of this week's planned tasks are complete.`;
    }
  }

  return {
    dailyCompletionRatePct,
    weeklyCompletionRatePct,
    monthlyConsistencyPct,
    goalsCompletedPct,
    missedTasksCount,
    studyMinutesLast7Days,
    bestHabitStreak,
    activeProjectsCount: activeProjects.length,
    avgProjectProgressPct,
    weeklySeries,
    insight,
  };
}
