// @ts-check
import { toDateKey } from "./dates";

const STORAGE_KEY = "daylight-productivity-data";
const THEME_STORAGE_KEY = "daylight-theme";

/**
 * @typedef {object} Task
 * @property {string} id
 * @property {string} title
 * @property {string} category
 * @property {string} taskDate
 * @property {boolean} isDone
 * @property {string | null} completedAt
 * @property {number} carriedOverCount
 * @property {string | null} carriedFromTaskId
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {object} DailyResult
 * @property {string} date
 * @property {number} planned
 * @property {number} completed
 */

/**
 * @typedef {object} WeeklyReport
 * @property {string} weekStart
 * @property {number} planned
 * @property {number} completed
 * @property {number} pending
 * @property {number} completionPercent
 * @property {DailyResult[]} dailyResults
 * @property {string | null} bestDay
 * @property {string | null} worstDay
 * @property {string | null} topCategory
 * @property {string} feedback
 * @property {string} createdAt
 */

/**
 * @typedef {object} AppData
 * @property {1} version
 * @property {Task[]} tasks
 * @property {WeeklyReport[]} snapshots
 * @property {{lastProcessedDate: string | null, lastPlannedWeekStart: string | null, firstUsedDate: string}} meta
 */

/** @param {Date} [today] @returns {AppData} */
export function createEmptyData(today = new Date()) {
  return {
    version: 1,
    tasks: [],
    snapshots: [],
    meta: {
      lastProcessedDate: null,
      lastPlannedWeekStart: null,
      firstUsedDate: toDateKey(today),
    },
  };
}

/** @param {unknown} value */
function isTask(value) {
  if (!value || typeof value !== "object") return false;
  const task = /** @type {Record<string, unknown>} */ (value);
  return (
    typeof task.id === "string" &&
    task.id.length > 0 &&
    typeof task.title === "string" &&
    typeof task.category === "string" &&
    isDateKey(task.taskDate) &&
    typeof task.isDone === "boolean" &&
    (typeof task.completedAt === "string" || task.completedAt === null) &&
    Number.isInteger(task.carriedOverCount) &&
    task.carriedOverCount >= 0 &&
    (typeof task.carriedFromTaskId === "string" || task.carriedFromTaskId === null) &&
    typeof task.createdAt === "string" &&
    typeof task.updatedAt === "string"
  );
}

/** @param {unknown} value */
function isDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/** @param {unknown} value */
function isReport(value) {
  if (!value || typeof value !== "object") return false;
  const report = /** @type {Record<string, unknown>} */ (value);
  return (
    isDateKey(report.weekStart) &&
    Number.isFinite(report.planned) &&
    Number.isFinite(report.completed) &&
    Number.isFinite(report.pending) &&
    Number.isFinite(report.completionPercent) &&
    report.completionPercent >= 0 &&
    report.completionPercent <= 100 &&
    Array.isArray(report.dailyResults) &&
    report.dailyResults.length === 6 &&
    report.dailyResults.every(
      (day) =>
        day &&
        typeof day === "object" &&
        isDateKey(day.date) &&
        Number.isFinite(day.planned) &&
        Number.isFinite(day.completed) &&
        day.planned >= 0 &&
        day.completed >= 0 &&
        day.completed <= day.planned,
    ) &&
    (typeof report.bestDay === "string" || report.bestDay === null) &&
    (typeof report.worstDay === "string" || report.worstDay === null) &&
    (typeof report.topCategory === "string" || report.topCategory === null) &&
    typeof report.feedback === "string" &&
    typeof report.createdAt === "string"
  );
}

/** @param {unknown} value @returns {value is AppData} */
export function validateAppData(value) {
  if (!value || typeof value !== "object") return false;
  const data = /** @type {Record<string, unknown>} */ (value);
  if (data.version !== 1 || !Array.isArray(data.tasks) || !data.tasks.every(isTask)) return false;
  if (!Array.isArray(data.snapshots) || !data.snapshots.every(isReport)) return false;
  if (!data.meta || typeof data.meta !== "object") return false;
  const meta = /** @type {Record<string, unknown>} */ (data.meta);
  return (
    (meta.lastProcessedDate === null || isDateKey(meta.lastProcessedDate)) &&
    (meta.lastPlannedWeekStart === null || isDateKey(meta.lastPlannedWeekStart)) &&
    isDateKey(meta.firstUsedDate)
  );
}

/** @param {Date} [today] @returns {AppData} */
export function loadData(today = new Date()) {
  let serialized;
  try {
    serialized = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    throw new Error("Your browser blocked local storage. Check your browser settings and reload.");
  }
  if (serialized === null) return createEmptyData(today);

  let parsed;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error("Saved data could not be read. Use Settings to restore a backup.");
  }
  if (!validateAppData(parsed)) {
    throw new Error("Saved data has an unsupported format. Import a valid Daylight backup.");
  }
  return parsed;
}

/** @param {AppData} data */
export function saveData(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    throw new Error("Your changes could not be saved. Export a backup or free up browser storage.");
  }
}

export function loadTheme() {
  let theme;
  try {
    theme = window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    throw new Error("Your appearance preference could not be read from browser storage.");
  }
  if (theme === null) return "light";
  if (theme === "light" || theme === "dark") return theme;
  throw new Error("Your saved appearance preference is invalid. Choose a theme again in Settings.");
}

/** @param {"light" | "dark"} theme */
export function saveTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    throw new Error("Your appearance preference could not be saved in browser storage.");
  }
}

/** @param {string} serialized @returns {AppData} */
export function parseBackup(serialized) {
  let parsed;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  if (!validateAppData(parsed)) {
    throw new Error("That file is not a valid Daylight backup.");
  }
  return parsed;
}

/** @param {AppData} data */
export function downloadBackup(data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `daylight-backup-${toDateKey(new Date())}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
