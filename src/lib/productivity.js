// @ts-check
import { addDays, fromDateKey, isWeekdayCarrySource, mondayOfWeek, weekdayName } from "./dates";

/**
 * @typedef {import("./storage").Task} Task
 * @typedef {import("./storage").AppData} AppData
 * @typedef {import("./storage").WeeklyReport} WeeklyReport
 */

/** @param {string} title @param {string} taskDate @param {string} [category] @param {Date} [now] @returns {Task} */
export function createTask(title, taskDate, category = "Personal", now = new Date()) {
  const timestamp = now.toISOString();
  return {
    id: crypto.randomUUID(),
    title: title.trim(),
    category,
    taskDate,
    isDone: false,
    completedAt: null,
    carriedOverCount: 0,
    carriedFromTaskId: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

/** @param {AppData} data @param {string} today @returns {AppData} */
export function processCarryOver(data, today) {
  const lastProcessed = data.meta.lastProcessedDate ?? addDays(today, -2);
  const tasks = [...data.tasks];
  let sourceDate = addDays(lastProcessed, 1);
  const yesterday = addDays(today, -1);

  while (sourceDate <= yesterday) {
    if (isWeekdayCarrySource(sourceDate)) {
      const sourceTasks = tasks.filter((task) => task.taskDate === sourceDate && !task.isDone);
      for (const task of sourceTasks) {
        const nextDate = addDays(sourceDate, 1);
        const alreadyCopied = tasks.some(
          (candidate) =>
            candidate.carriedFromTaskId === task.id && candidate.taskDate === nextDate,
        );
        if (!alreadyCopied) {
          const timestamp = new Date().toISOString();
          tasks.push({
            ...task,
            id: crypto.randomUUID(),
            taskDate: nextDate,
            carriedOverCount: task.carriedOverCount + 1,
            carriedFromTaskId: task.id,
            createdAt: timestamp,
            updatedAt: timestamp,
          });
        }
      }
    }
    sourceDate = addDays(sourceDate, 1);
  }

  return {
    ...data,
    tasks,
    meta: { ...data.meta, lastProcessedDate: yesterday },
  };
}

/** @param {AppData} data @param {string} taskDate @param {string} today @returns {AppData} */
export function catchUpAfterHistoricalChange(data, taskDate, today) {
  if (taskDate >= today) return data;
  const rewindTo = addDays(taskDate, -1);
  const lastProcessed = data.meta.lastProcessedDate;
  const replayFrom = lastProcessed === null || lastProcessed > rewindTo ? rewindTo : lastProcessed;
  const rewound = { ...data, meta: { ...data.meta, lastProcessedDate: replayFrom } };
  return buildSnapshots(processCarryOver(rewound, today), today);
}

/** @param {Task[]} tasks @param {string} weekStart @param {Date} [now] @returns {WeeklyReport} */
export function makeReport(tasks, weekStart, now = new Date()) {
  const days = Array.from({ length: 6 }, (_, index) => addDays(weekStart, index));
  const dailyResults = days.map((date) => {
    const dayTasks = tasks.filter((task) => task.taskDate === date);
    return {
      date,
      planned: dayTasks.length,
      completed: dayTasks.filter((task) => task.isDone).length,
    };
  });
  const planned = dailyResults.reduce((sum, day) => sum + day.planned, 0);
  const completed = dailyResults.reduce((sum, day) => sum + day.completed, 0);
  const completionPercent = planned === 0 ? 0 : Math.round((completed / planned) * 100);
  const activeDays = dailyResults.filter((day) => day.planned > 0);
  const best = activeDays.reduce((winner, day) => {
    if (!winner) return day;
    return day.completed / day.planned > winner.completed / winner.planned ? day : winner;
  }, null);
  const worst = activeDays.reduce((winner, day) => {
    if (!winner) return day;
    return day.completed / day.planned < winner.completed / winner.planned ? day : winner;
  }, null);
  const categoryCounts = new Map();
  for (const task of tasks) {
    if (task.taskDate >= weekStart && task.taskDate <= addDays(weekStart, 5) && task.isDone) {
      categoryCounts.set(task.category, (categoryCounts.get(task.category) ?? 0) + 1);
    }
  }
  const topCategory = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  return {
    weekStart,
    planned,
    completed,
    pending: planned - completed,
    completionPercent,
    dailyResults,
    bestDay: best ? weekdayName(best.date) : null,
    worstDay: worst ? weekdayName(worst.date) : null,
    topCategory,
    feedback: createFeedback(planned, completed, completionPercent, best?.date ?? null, tasks, weekStart),
    createdAt: now.toISOString(),
  };
}

/** @param {number} planned @param {number} completed @param {number} completionPercent @param {string | null} bestDate @param {Task[]} tasks @param {string} weekStart */
function createFeedback(planned, completed, completionPercent, bestDate, tasks, weekStart) {
  if (planned === 0) return "A fresh week is a fresh start. Add a few small priorities when you're ready.";
  if (completionPercent >= 85) {
    return `You followed through on ${completionPercent}% of your plan. Take a moment to notice what helped you stay consistent.`;
  }
  const repeated = tasks.find(
    (task) =>
      task.taskDate >= weekStart &&
      task.taskDate <= addDays(weekStart, 5) &&
      task.carriedOverCount >= 3 &&
      !task.isDone,
  );
  if (repeated) return `“${repeated.title}” has moved a few times. Try making it smaller or choosing a more realistic day for it.`;
  if (bestDate) {
    return `${completed} of ${planned} tasks are done. ${weekdayName(bestDate)} was a strong day—what made it work well?`;
  }
  return "Try choosing fewer, clearer priorities next week. Small, realistic plans are easier to finish.";
}

/** @param {AppData} data @param {string} today @returns {AppData} */
export function buildSnapshots(data, today) {
  const firstUsed = data.meta.firstUsedDate;
  const currentWeek = mondayOfWeek(today);
  const snapshots = [...data.snapshots];
  let weekStart = mondayOfWeek(firstUsed);

  while (addDays(weekStart, 5) < today && weekStart <= currentWeek) {
    const alreadySaved = snapshots.some((snapshot) => snapshot.weekStart === weekStart);
    if (addDays(weekStart, 5) >= firstUsed && !alreadySaved) {
      snapshots.push(makeReport(data.tasks, weekStart));
    }
    weekStart = addDays(weekStart, 7);
  }

  snapshots.sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  return { ...data, snapshots: snapshots.slice(-4) };
}

/** @param {string} today */
export function currentWeekStart(today) {
  return mondayOfWeek(today);
}

/** @param {AppData} data @param {string} today @returns {Task[]} */
export function pendingTasksForPreviousWeek(data, today) {
  const previousWeekStart = addDays(mondayOfWeek(today), -7);
  const previousWeekEnd = addDays(previousWeekStart, 5);
  return data.tasks.filter(
    (task) => task.taskDate >= previousWeekStart && task.taskDate <= previousWeekEnd && !task.isDone,
  );
}

/** @param {AppData} data @param {string[]} selectedIds @param {string} today @returns {AppData} */
export function addSelectedTasksToMonday(data, selectedIds, today) {
  const monday = mondayOfWeek(today);
  const selectedTasks = data.tasks.filter((task) => selectedIds.includes(task.id) && !task.isDone);
  const newTasks = selectedTasks
    .filter((task) => !data.tasks.some((candidate) => candidate.carriedFromTaskId === task.id && candidate.taskDate === monday))
    .map((task) => ({
      ...task,
      id: crypto.randomUUID(),
      taskDate: monday,
      carriedOverCount: task.carriedOverCount + 1,
      carriedFromTaskId: task.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
  return {
    ...data,
    tasks: [...data.tasks, ...newTasks],
    meta: { ...data.meta, lastPlannedWeekStart: monday },
  };
}

/** @param {Task[]} tasks @param {string} date */
export function dayProgress(tasks, date) {
  const dayTasks = tasks.filter((task) => task.taskDate === date);
  return { done: dayTasks.filter((task) => task.isDone).length, total: dayTasks.length };
}

/** @param {string} key */
export function currentDayOfWeek(key) {
  return fromDateKey(key).getDay();
}
