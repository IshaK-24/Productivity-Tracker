// @ts-check
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** @param {Date} date */
export function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** @param {string} key */
export function fromDateKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

/** @param {string} key @param {number} amount */
export function addDays(key, amount) {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
}

/** @param {string} key */
export function mondayOfWeek(key) {
  const date = fromDateKey(key);
  const daysSinceMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysSinceMonday);
  return toDateKey(date);
}

/** @param {string} key */
export function isWeekdayCarrySource(key) {
  const day = fromDateKey(key).getDay();
  return day >= 1 && day <= 5;
}

/** @param {string} key */
export function weekdayName(key) {
  return WEEKDAY_NAMES[fromDateKey(key).getDay()];
}

/** @param {string} key @param {Intl.DateTimeFormatOptions} [options] */
export function formatDate(key, options = {}) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    ...options,
  }).format(fromDateKey(key));
}

/** @param {string} weekStart */
export function formatWeekRange(weekStart) {
  const weekEnd = addDays(weekStart, 5);
  const start = fromDateKey(weekStart);
  const end = fromDateKey(weekEnd);
  const startMonth = new Intl.DateTimeFormat(undefined, { month: "short" }).format(start);
  const endMonth = new Intl.DateTimeFormat(undefined, { month: "short" }).format(end);
  const year = end.getFullYear();
  return startMonth === endMonth
    ? `${startMonth} ${start.getDate()} – ${end.getDate()}, ${year}`
    : `${startMonth} ${start.getDate()} – ${endMonth} ${end.getDate()}, ${year}`;
}

/** @param {string} key */
export function isSunday(key) {
  return fromDateKey(key).getDay() === 0;
}

/** @param {string} key */
export function isMonday(key) {
  return fromDateKey(key).getDay() === 1;
}
