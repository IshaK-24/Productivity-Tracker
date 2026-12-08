import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock3,
  CloudDownload,
  Edit3,
  FileUp,
  Flame,
  Flower2,
  FolderOpen,
  Heart,
  Lightbulb,
  ListTodo,
  MoreHorizontal,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Target,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { addDays, formatDate, formatWeekRange, fromDateKey, isMonday, isSunday, mondayOfWeek, toDateKey, weekdayName } from "../lib/dates";
import {
  addSelectedTasksToMonday,
  buildSnapshots,
  catchUpAfterHistoricalChange,
  createTask,
  currentWeekStart,
  dayProgress,
  makeReport,
  pendingTasksForPreviousWeek,
  processCarryOver,
} from "../lib/productivity";
import { createEmptyData, downloadBackup, loadData, loadTheme, parseBackup, saveData, saveTheme } from "../lib/storage";

const CATEGORY_OPTIONS = ["Personal", "Work", "Study", "Health", "Home"];
const DAY_LETTERS = ["M", "T", "W", "T", "F", "S"];

function getInitialState() {
  try {
    return { data: loadData(), error: "" };
  } catch (error) {
    return {
      data: createEmptyData(),
      error: error instanceof Error ? error.message : "Saved data could not be opened.",
    };
  }
}

function getInitialTheme() {
  try {
    return { theme: loadTheme(), error: "" };
  } catch (error) {
    return {
      theme: "light",
      error: error instanceof Error ? error.message : "The appearance preference could not be loaded.",
    };
  }
}

function relativeDay(dateKey, todayKey) {
  if (dateKey === todayKey) return "Today";
  if (dateKey === addDays(todayKey, -1)) return "Yesterday";
  if (dateKey === addDays(todayKey, 1)) return "Tomorrow";
  return weekdayName(dateKey);
}

function initialsForCategory(category) {
  return category.slice(0, 1).toUpperCase();
}

export default function App() {
  const [initial] = useState(getInitialState);
  const [initialTheme] = useState(getInitialTheme);
  const [data, setData] = useState(initial.data);
  const [theme, setTheme] = useState(initialTheme.theme);
  const [storageBlocked, setStorageBlocked] = useState(Boolean(initial.error));
  const [notice, setNotice] = useState(initial.error || initialTheme.error);
  const [todayKey, setTodayKey] = useState(() => toDateKey(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [screen, setScreen] = useState(() => (isSunday(toDateKey(new Date())) ? "report" : "today"));
  const [taskDraft, setTaskDraft] = useState("");
  const [draftCategory, setDraftCategory] = useState("Personal");
  const [editingTask, setEditingTask] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState("Personal");
  const [selectedCarryIds, setSelectedCarryIds] = useState([]);
  const [menuTaskId, setMenuTaskId] = useState(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const fileInputRef = useRef(null);

  const commitData = useCallback(
    (nextData) => {
      if (storageBlocked) {
        setNotice("Your saved data needs attention. Import a valid backup before making changes.");
        return false;
      }
      try {
        saveData(nextData);
        setData(nextData);
        setNotice("");
        return true;
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Your change could not be saved.");
        return false;
      }
    },
    [storageBlocked],
  );

  const runMaintenance = useCallback(
    (dateKey) => {
      if (storageBlocked) return;
      try {
        const carried = processCarryOver(data, dateKey);
        const withSnapshots = buildSnapshots(carried, dateKey);
        if (JSON.stringify(withSnapshots) !== JSON.stringify(data)) {
          saveData(withSnapshots);
          setData(withSnapshots);
        }
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Daily updates could not be saved.");
      }
    },
    [data, storageBlocked],
  );

  useEffect(() => {
    if (!storageBlocked) runMaintenance(todayKey);
  }, []);

  useEffect(() => {
    const refreshForToday = () => {
      const currentDate = toDateKey(new Date());
      setTodayKey(currentDate);
      setSelectedDate((current) => (current === todayKey ? currentDate : current));
      runMaintenance(currentDate);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshForToday();
    };
    window.addEventListener("focus", refreshForToday);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("focus", refreshForToday);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [runMaintenance, todayKey]);

  const todayWeekStart = currentWeekStart(todayKey);
  const currentReportStart = isSunday(todayKey) ? addDays(todayWeekStart, -7) : todayWeekStart;
  const currentReport = useMemo(
    () => makeReport(data.tasks, currentReportStart),
    [data.tasks, currentReportStart],
  );
  const previousWeekTasks = useMemo(
    () => pendingTasksForPreviousWeek(data, todayKey),
    [data, todayKey],
  );
  const isPlanDue =
    isMonday(todayKey) &&
    previousWeekTasks.length > 0 &&
    data.meta.lastPlannedWeekStart !== todayWeekStart;

  useEffect(() => {
    if (isPlanDue && screen === "today") setScreen("plan");
  }, [isPlanDue, screen]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(""), storageBlocked ? 9000 : 4200);
    return () => window.clearTimeout(timeout);
  }, [notice, storageBlocked]);

  const selectedTasks = data.tasks
    .filter((task) => task.taskDate === selectedDate)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const progress = dayProgress(data.tasks, selectedDate);
  const progressPercent = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  const currentDayIndex = Math.max(0, Math.min(5, (fromDateKey(selectedDate).getDay() + 6) % 7));
  const weekStart = mondayOfWeek(selectedDate);
  const activeWeekDays = Array.from({ length: 6 }, (_, index) => addDays(weekStart, index));
  const greetingName = new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(new Date());

  function addTask(event) {
    event.preventDefault();
    const title = taskDraft.trim();
    if (!title) return;
    if (fromDateKey(selectedDate).getDay() === 0) {
      setNotice("Sunday is for your weekly reflection. Planning starts again on Monday.");
      return;
    }
    const created = createTask(title, selectedDate, draftCategory);
    const updated = catchUpAfterHistoricalChange(
      { ...data, tasks: [...data.tasks, created] },
      selectedDate,
      todayKey,
    );
    if (commitData(updated)) {
      setTaskDraft("");
      setDraftCategory("Personal");
    }
  }

  function toggleTask(task) {
    const updatedAt = new Date().toISOString();
    const changed = {
      ...data,
      tasks: data.tasks.map((item) =>
        item.id === task.id
          ? {
              ...item,
              isDone: !item.isDone,
              completedAt: !item.isDone ? updatedAt : null,
              updatedAt,
            }
          : item,
      ),
    };
    commitData(catchUpAfterHistoricalChange(changed, task.taskDate, todayKey));
  }

  function removeTask(taskId) {
    if (!window.confirm("Delete this task? This cannot be undone.")) return;
    commitData({ ...data, tasks: data.tasks.filter((task) => task.id !== taskId) });
    setMenuTaskId(null);
  }

  function startEditing(task) {
    setEditingTask(task.id);
    setEditTitle(task.title);
    setEditCategory(task.category);
    setMenuTaskId(null);
  }

  function saveEdit(event) {
    event.preventDefault();
    const title = editTitle.trim();
    if (!title) return;
    const now = new Date().toISOString();
    const changed = {
      ...data,
      tasks: data.tasks.map((task) =>
        task.id === editingTask ? { ...task, title, category: editCategory, updatedAt: now } : task,
      ),
    };
    const taskDate = data.tasks.find((task) => task.id === editingTask)?.taskDate ?? todayKey;
    if (commitData(catchUpAfterHistoricalChange(changed, taskDate, todayKey))) {
      setEditingTask(null);
    }
  }

  function goToDate(date) {
    setSelectedDate(date);
    setScreen("today");
  }

  function skipPlanning() {
    commitData({ ...data, meta: { ...data.meta, lastPlannedWeekStart: todayWeekStart } });
    setSelectedCarryIds([]);
    setScreen("today");
  }

  function confirmPlanning() {
    if (commitData(addSelectedTasksToMonday(data, selectedCarryIds, todayKey))) {
      setSelectedCarryIds([]);
      setScreen("today");
    }
  }

  function toggleCarrySelection(id) {
    setSelectedCarryIds((selected) =>
      selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id],
    );
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (
      !storageBlocked &&
      (data.tasks.length > 0 || data.snapshots.length > 0) &&
      !window.confirm("Importing this backup replaces the tasks and reports currently saved in this browser. Continue?")
    ) {
      event.target.value = "";
      return;
    }
    setBackupBusy(true);
    try {
      const backupData = parseBackup(await file.text());
      saveData(backupData);
      setData(backupData);
      setStorageBlocked(false);
      setNotice("Your backup has been restored.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "That backup could not be imported.");
    } finally {
      setBackupBusy(false);
      event.target.value = "";
    }
  }

  function exportFile() {
    try {
      downloadBackup(data);
      setNotice("Your backup is ready to save.");
    } catch {
      setNotice("The backup could not be downloaded. Please try again.");
    }
  }

  function resetAllData() {
    if (!window.confirm("Delete all tasks and reports saved on this device? Export a backup first if you may want this data later.")) {
      return;
    }
    const fresh = createEmptyData();
    if (commitData(fresh)) {
      setSelectedDate(todayKey);
      setScreen("today");
    }
  }

  function changeTheme(nextTheme) {
    try {
      saveTheme(nextTheme);
      setTheme(nextTheme);
      setNotice("");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The appearance preference could not be saved.");
    }
  }

  const snapshot = data.snapshots.find((item) => item.weekStart === currentReportStart);
  const report = isSunday(todayKey) && snapshot ? snapshot : currentReport;

  return (
    <div className="app-shell" data-theme={theme}>
      <header className="topbar">
        <button className="brand-lockup" onClick={() => setScreen("today")} aria-label="Daylight home">
          <span className="brand-mark"><CheckCheck size={19} strokeWidth={2.5} /></span>
          <span className="brand-name">daylight<span>.</span></span>
        </button>
        <div className="topbar-right">
          <span className="privacy-chip"><span className="privacy-dot" /> Private on this device</span>
          <button className="icon-button settings-shortcut" onClick={() => setScreen("settings")} aria-label="Open settings">
            <Settings size={19} />
          </button>
          <div className="avatar" aria-label="Your profile">Y</div>
        </div>
      </header>

      <div className="layout">
        <aside className="sidebar">
          <div className="sidebar-section-label">Workspace</div>
          <nav className="side-nav" aria-label="Main navigation">
            <button className={`side-nav-item ${screen === "today" || screen === "plan" ? "active" : ""}`} onClick={() => setScreen(isPlanDue ? "plan" : "today")}>
              <ListTodo size={18} /><span>My day</span><span className="nav-shortcut">1</span>
            </button>
            <button className={`side-nav-item ${screen === "report" ? "active" : ""}`} onClick={() => setScreen("report")}>
              <BarChart3 size={18} /><span>Weekly report</span>
            </button>
            <button className={`side-nav-item ${screen === "history" ? "active" : ""}`} onClick={() => setScreen("history")}>
              <CalendarDays size={18} /><span>Previous reports</span>
            </button>
          </nav>

          <div className="sidebar-divider" />
          <div className="sidebar-section-label">This week</div>
          <div className="sidebar-week">
            <div className="sidebar-week-top"><span>{formatWeekRange(weekStart)}</span><ChevronDown size={15} /></div>
            {activeWeekDays.map((date, index) => {
              const dayProgress = dayProgressForDate(data.tasks, date);
              return (
                <button key={date} className={`sidebar-day ${selectedDate === date && screen === "today" ? "active" : ""}`} onClick={() => goToDate(date)}>
                  <span className={`sidebar-day-dot ${dayProgress.total > 0 && dayProgress.done === dayProgress.total ? "complete" : ""}`} />
                  <span className="sidebar-day-name">{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][index]}</span>
                  {dayProgress.total > 0 && <span className="sidebar-day-count">{dayProgress.done}/{dayProgress.total}</span>}
                </button>
              );
            })}
          </div>

          <div className="sidebar-spacer" />
          <div className="sidebar-quote">
            <span className="quote-icon"><Flower2 size={17} /></span>
            <p>Small steps, taken daily, add up to remarkable things.</p>
            <span className="quote-caption">A little reminder</span>
          </div>
          <button className={`side-nav-item sidebar-settings ${screen === "settings" ? "active" : ""}`} onClick={() => setScreen("settings")}>
            <Settings size={18} /><span>Settings & backup</span>
          </button>
          <div className="sidebar-footer"><span className="footer-sparkle">✳</span> Made for a more mindful week</div>
        </aside>

        <main className="main-content">
          {notice && (
            <div className={`notice ${storageBlocked ? "notice-error" : ""}`} role="status">
              <span>{notice}</span>
              {storageBlocked && <button className="notice-action" onClick={() => { setScreen("settings"); setNotice(""); }}>Restore backup</button>}
              {!storageBlocked && <button onClick={() => setNotice("")} aria-label="Dismiss message"><X size={15} /></button>}
            </div>
          )}

          {screen === "today" && (
            <TodayScreen
              todayKey={todayKey}
              selectedDate={selectedDate}
              selectedTasks={selectedTasks}
              progress={progress}
              progressPercent={progressPercent}
              greetingName={greetingName}
              taskDraft={taskDraft}
              setTaskDraft={setTaskDraft}
              draftCategory={draftCategory}
              setDraftCategory={setDraftCategory}
              addTask={addTask}
              toggleTask={toggleTask}
              startEditing={startEditing}
              removeTask={removeTask}
              menuTaskId={menuTaskId}
              setMenuTaskId={setMenuTaskId}
              changeDay={(amount) => setSelectedDate(addDays(selectedDate, amount))}
              setSelectedDate={setSelectedDate}
              weekStart={weekStart}
              data={data}
              storageBlocked={storageBlocked}
            />
          )}
          {screen === "report" && <ReportScreen report={report} tasks={data.tasks} snapshots={data.snapshots} weekStart={currentReportStart} onHistory={() => setScreen("history")} />}
          {screen === "history" && <HistoryScreen snapshots={data.snapshots} tasks={data.tasks} />}
          {screen === "settings" && (
            <SettingsScreen
              data={data}
              importFile={importFile}
              exportFile={exportFile}
              fileInputRef={fileInputRef}
              backupBusy={backupBusy}
              resetAllData={resetAllData}
              storageBlocked={storageBlocked}
              theme={theme}
              changeTheme={changeTheme}
            />
          )}
          {screen === "plan" && (
            <PlanScreen
              tasks={previousWeekTasks}
              selectedIds={selectedCarryIds}
              toggleSelection={toggleCarrySelection}
              confirmPlanning={confirmPlanning}
              skipPlanning={skipPlanning}
            />
          )}
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        <button className={screen === "today" || screen === "plan" ? "active" : ""} onClick={() => setScreen(isPlanDue ? "plan" : "today")}><ListTodo size={20} /><span>My day</span></button>
        <button className={screen === "report" ? "active" : ""} onClick={() => setScreen("report")}><BarChart3 size={20} /><span>Report</span></button>
        <button className={screen === "history" ? "active" : ""} onClick={() => setScreen("history")}><CalendarDays size={20} /><span>History</span></button>
        <button className={screen === "settings" ? "active" : ""} onClick={() => setScreen("settings")}><Settings size={20} /><span>Settings</span></button>
      </nav>

      {editingTask && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingTask(null); }}>
          <form className="edit-modal" onSubmit={saveEdit}>
            <div className="modal-heading"><div><p className="eyebrow">UPDATE TASK</p><h2>Make it just right.</h2></div><button type="button" className="icon-button" onClick={() => setEditingTask(null)} aria-label="Close edit task"><X size={19} /></button></div>
            <label className="field-label" htmlFor="edit-task-title">Task name</label>
            <input id="edit-task-title" className="text-input" value={editTitle} onChange={(event) => setEditTitle(event.target.value)} autoFocus maxLength={120} />
            <label className="field-label" htmlFor="edit-task-category">Area</label>
            <select id="edit-task-category" className="select-input" value={editCategory} onChange={(event) => setEditCategory(event.target.value)}>
              {CATEGORY_OPTIONS.map((category) => <option key={category}>{category}</option>)}
            </select>
            <div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setEditingTask(null)}>Cancel</button><button type="submit" className="button button-primary">Save changes <Check size={16} /></button></div>
          </form>
        </div>
      )}
    </div>
  );
}

function dayProgressForDate(tasks, date) {
  const daily = dayProgress(tasks, date);
  return { done: daily.done, total: daily.total };
}

function TodayScreen({
  todayKey,
  selectedDate,
  selectedTasks,
  progress,
  progressPercent,
  greetingName,
  taskDraft,
  setTaskDraft,
  draftCategory,
  setDraftCategory,
  addTask,
  toggleTask,
  startEditing,
  removeTask,
  menuTaskId,
  setMenuTaskId,
  changeDay,
  setSelectedDate,
  weekStart,
  data,
  storageBlocked,
}) {
  const isToday = selectedDate === todayKey;
  const completedTasks = selectedTasks.filter((task) => task.isDone);
  const pendingTasks = selectedTasks.filter((task) => !task.isDone);
  const welcome = isToday ? `Happy ${greetingName.toLowerCase()}.` : `A little focus for ${relativeDay(selectedDate, todayKey).toLowerCase()}.`;

  return (
    <div className="page-wrap">
      <div className="page-kicker"><span className="kicker-line" /> YOUR PERSONAL SPACE <span className="kicker-line" /></div>
      <section className="hero-card">
        <div className="hero-content">
          <div className="hero-greeting"><span className="wave-emoji">✳</span> {welcome}</div>
          <h1>Make today<br /><span>count.</span></h1>
          <p className="hero-copy">{progress.total === 0 ? "A clear mind starts with a simple plan. What's one thing you'd like to do?" : progress.done === progress.total ? "Beautiful work. You showed up for yourself today." : "One thing at a time. You're making progress."}</p>
          <button className="hero-cta" onClick={() => document.getElementById("new-task-input")?.focus()}><Plus size={17} /> Add a task</button>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="sun-halo" />
          <div className="sun" />
          <div className="hill hill-back" />
          <div className="hill hill-front" />
          <div className="hero-flower flower-one">✳</div>
          <div className="hero-flower flower-two">✳</div>
          <div className="hero-cloud cloud-one" />
          <div className="hero-cloud cloud-two" />
          <div className="hero-art-label"><Sparkles size={14} /> A fresh start, every day</div>
        </div>
        <div className="hero-decoration deco-one">✦</div><div className="hero-decoration deco-two">✦</div>
      </section>

      <div className="day-section-header">
        <div>
          <div className="section-eyebrow"><span className="tiny-sun">✹</span> YOUR DAILY RHYTHM</div>
          <h2>Today's focus</h2>
        </div>
        <div className="week-controls">
          <button className="week-arrow" onClick={() => changeDay(-1)} aria-label="Previous day"><ChevronLeft size={18} /></button>
          <button className="date-range-button" onClick={() => {
            const picker = document.getElementById("date-picker");
            if (picker?.showPicker) picker.showPicker();
            else picker?.click();
          }} aria-label="Choose a date">
            <CalendarDays size={16} /> {formatDate(selectedDate, { weekday: "short", month: "short", day: "numeric" })}
          </button>
          <input id="date-picker" className="visually-hidden-date" type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} aria-label="Choose date" />
          <button className="week-arrow" onClick={() => changeDay(1)} aria-label="Next day"><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="week-strip" aria-label="Select a day this week">
        {Array.from({ length: 6 }, (_, index) => {
          const date = addDays(weekStart, index);
          const daily = dayProgress(data.tasks, date);
          const active = selectedDate === date;
          return (
            <button key={date} className={`week-day ${active ? "selected" : ""} ${date === todayKey ? "is-today" : ""}`} onClick={() => setSelectedDate(date)} aria-pressed={active}>
              <span className="week-day-name">{DAY_LETTERS[index]}</span>
              <span className="week-day-date">{fromDateKey(date).getDate()}</span>
              <span className={`week-day-status ${daily.total && daily.done === daily.total ? "done" : ""}`}>{daily.total ? `${daily.done}/${daily.total}` : "—"}</span>
            </button>
          );
        })}
        <div className="week-strip-note"><span className="note-dot" /> {formatWeekRange(weekStart)}</div>
      </div>

      <section className="task-panel">
        <div className="task-panel-head">
          <div>
            <div className="panel-title-row"><h3>Your list</h3><span className="task-count">{progress.total}</span></div>
            <p className="panel-subtitle">{progress.total === 0 ? "A little intention goes a long way." : `${progress.done} of ${progress.total} tasks complete`}</p>
          </div>
          {progress.total > 0 && <div className="progress-ring-wrap"><svg className="progress-ring" viewBox="0 0 42 42" aria-label={`${progressPercent}% complete`}><circle className="progress-ring-bg" cx="21" cy="21" r="17" /><circle className="progress-ring-value" cx="21" cy="21" r="17" style={{ strokeDasharray: `${progressPercent} 100` }} /></svg><span>{progressPercent}%</span></div>}
        </div>

        {selectedTasks.length === 0 ? (
          <div className="empty-state">
            <div className="empty-illustration"><div className="empty-sun" /><div className="empty-page"><span /><span /><span /></div><div className="empty-star">✦</div></div>
            <h4>A little room to breathe.</h4>
            <p>Nothing on your list yet. Add something small you’d like to get done.</p>
          </div>
        ) : (
          <div className="task-list">
            {pendingTasks.map((task, index) => (
              <TaskRow key={task.id} task={task} index={index} menuTaskId={menuTaskId} setMenuTaskId={setMenuTaskId} toggleTask={toggleTask} startEditing={startEditing} removeTask={removeTask} todayKey={todayKey} />
            ))}
            {completedTasks.length > 0 && (
              <>
                <div className="completed-divider"><span>Done for today</span><span className="completed-divider-count">{completedTasks.length}</span></div>
                {completedTasks.map((task, index) => (
                  <TaskRow key={task.id} task={task} index={index} menuTaskId={menuTaskId} setMenuTaskId={setMenuTaskId} toggleTask={toggleTask} startEditing={startEditing} removeTask={removeTask} todayKey={todayKey} />
                ))}
              </>
            )}
          </div>
        )}

        {fromDateKey(selectedDate).getDay() === 0 ? (
          <div className="sunday-hint"><Sparkles size={15} /><span>Sunday is your day to reflect. Start planning again on Monday.</span></div>
        ) : <form className="quick-add" onSubmit={addTask}>
          <span className="quick-add-icon"><Plus size={19} /></span>
          <input id="new-task-input" value={taskDraft} onChange={(event) => setTaskDraft(event.target.value)} placeholder="Add a task to your day..." maxLength={120} aria-label="New task title" disabled={storageBlocked} />
          <select aria-label="Task category" value={draftCategory} onChange={(event) => setDraftCategory(event.target.value)}>
            {CATEGORY_OPTIONS.map((category) => <option key={category}>{category}</option>)}
          </select>
          <button className="quick-add-submit" type="submit" disabled={!taskDraft.trim()}><Plus size={17} /><span>Add</span></button>
        </form>}
      </section>

      <div className="day-footer-note"><Heart size={14} fill="currentColor" /> Progress, not perfection. Be kind to yourself.</div>
    </div>
  );
}

function TaskRow({ task, index, menuTaskId, setMenuTaskId, toggleTask, startEditing, removeTask, todayKey }) {
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(menuTaskId === task.id), [menuTaskId, task.id]);
  const carriedFrom = task.carriedFromTaskId
    ? `From ${weekdayName(addDays(task.taskDate, -1)).slice(0, 3)} · ${task.carriedOverCount}×`
    : null;
  const accent = ["lavender", "peach", "mint", "blue", "rose"][index % 5];

  return (
    <div className={`task-row ${task.isDone ? "task-complete" : ""}`}>
      <button className={`task-check ${task.isDone ? "checked" : ""}`} onClick={() => toggleTask(task)} aria-label={`${task.isDone ? "Mark incomplete" : "Complete"} ${task.title}`}>
        {task.isDone && <Check size={14} strokeWidth={3} />}
      </button>
      <div className={`task-category-mark ${accent}`}>{initialsForCategory(task.category)}</div>
      <div className="task-main">
        <button className="task-title-button" onClick={() => toggleTask(task)}>{task.title}</button>
        <div className="task-meta">
          <span className={`category-pill category-${task.category.toLowerCase()}`}>{task.category}</span>
          {carriedFrom && <span className="carry-tag"><ArrowRight size={11} /> {carriedFrom}</span>}
        </div>
      </div>
      {task.isDone && <span className="task-done-label"><Check size={13} /> Done</span>}
      <div className="task-menu-wrap">
        <button className="task-menu-button" onClick={() => setMenuTaskId(menuTaskId === task.id ? null : task.id)} aria-label={`More options for ${task.title}`}><MoreHorizontal size={19} /></button>
        {menuOpen && <div className="task-menu">
          <button onClick={() => startEditing(task)}><Edit3 size={14} /> Edit task</button>
          <button className="menu-delete" onClick={() => removeTask(task.id)}><Trash2 size={14} /> Delete task</button>
        </div>}
      </div>
    </div>
  );
}

function ReportScreen({ report, tasks, snapshots, weekStart, onHistory }) {
  const previousSnapshot = snapshots.find((item) => item.weekStart === addDays(weekStart, -7));
  const weekTasks = tasks.filter((task) => task.taskDate >= weekStart && task.taskDate <= addDays(weekStart, 5));
  const pending = weekTasks.filter((task) => !task.isDone);
  const dailyMax = Math.max(1, ...report.dailyResults.map((day) => day.planned));
  const completedPercent = report.planned ? Math.round((report.completed / report.planned) * 100) : 0;
  const weekTitle = formatWeekRange(weekStart);
  return (
    <div className="page-wrap inner-page">
      <div className="page-kicker"><span className="kicker-line" /> A MOMENT TO REFLECT <span className="kicker-line" /></div>
      <div className="report-heading">
        <div><div className="section-eyebrow"><span className="tiny-sun">✹</span> YOUR WEEKLY REFLECTION</div><h1>A week well <em>lived.</em></h1><p className="report-date">{weekTitle}</p></div>
        <div className="report-heading-actions">
          {previousSnapshot && <span className={`week-change ${report.completionPercent >= previousSnapshot.completionPercent ? "improved" : "declined"}`}>
            {report.completionPercent >= previousSnapshot.completionPercent ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
            {Math.abs(report.completionPercent - previousSnapshot.completionPercent)}% {report.completionPercent >= previousSnapshot.completionPercent ? "up" : "down"} vs last week
          </span>}
          <button className="button button-outline" onClick={onHistory}><CalendarDays size={16} /> Previous weeks</button>
        </div>
      </div>

      <div className="report-hero">
        <div className="report-hero-orb"><div className="report-progress-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="51" /><circle className="report-progress" cx="60" cy="60" r="51" style={{ strokeDasharray: `${completedPercent * 3.2} 320` }} /></svg><div className="report-percent">{completedPercent}<span>%</span></div></div></div>
        <div className="report-hero-copy"><span className="report-overline"><Sparkles size={14} /> YOUR WEEK AT A GLANCE</span><h2>{report.planned === 0 ? "Space for what matters." : `${report.completed} meaningful ${report.completed === 1 ? "step" : "steps"}.`}</h2><p>{report.planned === 0 ? "A quiet week is still part of your story. Start fresh whenever you're ready." : `You completed ${report.completed} out of ${report.planned} planned tasks this week. Keep noticing the small wins.`}</p><div className="report-hero-stats"><span><strong>{report.completed}</strong> completed</span><i /><span><strong>{report.pending}</strong> still open</span><i /><span><strong>{report.planned}</strong> planned</span></div></div>
        <div className="report-hero-flower">✿</div>
      </div>

      <div className="report-stat-grid">
        <StatCard icon={<CheckCheck size={17} />} label="Completed" value={report.completed} color="green" foot="little wins add up" />
        <StatCard icon={<Clock3 size={17} />} label="Still pending" value={report.pending} color="orange" foot="for another day" />
        <StatCard icon={<Target size={17} />} label="Follow-through" value={`${completedPercent}%`} color="purple" foot="of your weekly plan" />
        <StatCard icon={<Flame size={17} />} label="Top category" value={report.topCategory || "—"} color="blue" foot={report.topCategory ? "where you showed up" : "add categories to see"} />
      </div>

      <div className="report-columns">
        <section className="surface-card chart-card">
          <div className="card-heading"><div><p className="eyebrow">THE RHYTHM OF YOUR WEEK</p><h3>Daily progress</h3></div><span className="chart-legend"><i /> Completed</span></div>
          <div className="bar-chart">
            {report.dailyResults.map((day, index) => {
              const completedHeight = day.planned ? Math.max(6, (day.completed / dailyMax) * 100) : 0;
              const pendingHeight = day.planned ? Math.max(0, ((day.planned - day.completed) / dailyMax) * 100) : 0;
              return <div className="chart-day" key={day.date}>
                <div className="chart-value">{day.planned ? `${day.completed}/${day.planned}` : "—"}</div>
                <div className="bar-track">
                  {day.planned > 0 ? <div className="bar-stack"><div className={`bar-done ${index === 0 ? "bar-highlight" : ""}`} style={{ height: `${completedHeight}%` }} /><div className="bar-pending" style={{ height: `${pendingHeight}%` }} /></div> : <div className="bar-empty-dot" />}
                </div>
                <span className="chart-day-label">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][index]}</span>
              </div>;
            })}
          </div>
          <div className="chart-note"><span className="chart-note-icon"><Lightbulb size={15} /></span> Showing up consistently matters more than a perfect week.</div>
        </section>

        <section className="surface-card reflection-card">
          <div className="reflection-flower">✿</div>
          <div className="section-eyebrow"><Sparkles size={13} /> A THOUGHT FOR YOU</div>
          <h3>A gentle reminder</h3>
          <p className="reflection-quote">“{report.feedback}”</p>
          <div className="reflection-attribution"><span className="tiny-avatar">d</span><span>Daylight, with care</span></div>
        </section>
      </div>

      <div className="report-columns report-lower">
        <section className="surface-card">
          <div className="card-heading"><div><p className="eyebrow">YOUR LITTLE HIGHLIGHTS</p><h3>What went well</h3></div><span className="highlight-icon"><Sparkles size={18} /></span></div>
          <div className="highlight-row"><span className="highlight-badge badge-best"><ArrowUpRight size={16} /></span><div><strong>Your strongest day</strong><span>{report.bestDay ? `${report.bestDay} was your brightest day.` : "Your week is ready for its first task."}</span></div></div>
          <div className="highlight-row"><span className="highlight-badge badge-category"><FolderOpen size={16} /></span><div><strong>Where you focused</strong><span>{report.topCategory ? `${report.topCategory} brought out your best.` : "Add a category to see your focus areas."}</span></div></div>
        </section>
        <section className="surface-card pending-card">
          <div className="card-heading"><div><p className="eyebrow">NO RUSH, JUST A PLAN</p><h3>Still on your mind <span className="task-count">{pending.length}</span></h3></div><span className="pending-icon"><ArrowDownRight size={18} /></span></div>
          {pending.length === 0 ? <div className="pending-empty"><span className="pending-empty-icon"><Check size={17} /></span><p>All clear. You made room for what mattered.</p></div> : <div className="pending-list">{pending.slice(0, 4).map((task) => <div className="pending-item" key={task.id}><Circle size={14} /><span>{task.title}</span>{task.carriedOverCount > 0 && <small>{task.carriedOverCount}× moved</small>}</div>)}{pending.length > 4 && <span className="pending-more">+{pending.length - 4} more</span>}</div>}
        </section>
      </div>
      <div className="report-privacy-note"><Heart size={13} fill="currentColor" /> This reflection is yours alone. Your data stays on this device.</div>
    </div>
  );
}

function StatCard({ icon, label, value, color, foot }) {
  return <div className="stat-card"><span className={`stat-icon ${color}`}>{icon}</span><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-foot">{foot}</span></div>;
}

function HistoryScreen({ snapshots, tasks }) {
  const reports = [...snapshots].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  const average = reports.length ? Math.round(reports.reduce((sum, item) => sum + item.completionPercent, 0) / reports.length) : 0;
  const latest = reports.at(-1);
  const trend = latest ? latest.completionPercent - average : 0;
  const averageLabel = reports.length === 4 ? "your 4-week average" : `your ${reports.length}-week average`;
  const max = Math.max(1, ...reports.map((item) => item.completionPercent));
  return (
    <div className="page-wrap inner-page">
      <div className="page-kicker"><span className="kicker-line" /> YOUR STORY, WEEK BY WEEK <span className="kicker-line" /></div>
      <div className="report-heading history-heading"><div><div className="section-eyebrow"><span className="tiny-sun">✹</span> THE BIGGER PICTURE</div><h1>Look how far <em>you've come.</em></h1><p className="report-date">A little progress, week after week.</p></div>{reports.length > 0 && <div className="average-wrap">{latest && reports.length > 1 && <span className={`history-trend ${trend > 0 ? "positive" : trend < 0 ? "negative" : ""}`}>{trend > 0 ? `Up ${trend} pts` : trend < 0 ? `Down ${Math.abs(trend)} pts` : `Right on`} vs {averageLabel}</span>}<div className="average-chip"><TrendingUp size={16} /><span><strong>{average}%</strong> recent average</span></div></div>}</div>

      {reports.length === 0 ? <div className="surface-card history-empty"><div className="empty-illustration"><div className="empty-sun" /><div className="empty-page"><span /><span /><span /></div><div className="empty-star">✦</div></div><h3>Your story starts here.</h3><p>Once a week wraps up, your reflection will be saved here. Keep showing up, one small step at a time.</p></div> :
        <div className="history-layout">
          <section className="surface-card history-chart-card"><div className="card-heading"><div><p className="eyebrow">YOUR CONSISTENCY</p><h3>Four weeks of growth</h3></div><span className="chart-legend"><i /> Completion</span></div>
            <div className="history-bars">{reports.map((item) => <div className="history-bar-column" key={item.weekStart}><span className="history-percent">{item.completionPercent}%</span><div className="history-bar-track"><div className="history-bar-fill" style={{ height: `${Math.max(4, (item.completionPercent / max) * 100)}%` }} /></div><span className="history-week">{formatDate(item.weekStart, { month: "short", day: "numeric" })}</span></div>)}</div>
            <div className="average-line-label"><span /> Your average: {average}%</div>
          </section>
          <section className="history-list">{reports.slice().reverse().map((item) => {
            const weekTasks = tasks.filter((task) => task.taskDate >= item.weekStart && task.taskDate <= addDays(item.weekStart, 5));
            const progress = item.planned ? Math.round((item.completed / item.planned) * 100) : 0;
            return <article className="surface-card history-week-card" key={item.weekStart}><div className="history-card-top"><div><span className="history-week-label">{formatWeekRange(item.weekStart)}</span><span className="history-week-sub">Monday – Saturday</span></div><span className={`history-percent-pill ${progress >= average ? "above-average" : ""}`}>{progress}%</span></div><div className="history-card-progress"><span style={{ width: `${progress}%` }} /></div><div className="history-card-bottom"><span><strong>{item.completed}</strong> done</span><span><strong>{item.pending}</strong> pending</span><span>{weekTasks.length} planned</span></div></article>;
          })}</section>
        </div>
      }
      <div className="report-privacy-note"><Heart size={13} fill="currentColor" /> Only the most recent four weeks are kept as snapshots.</div>
    </div>
  );
}

function SettingsScreen({ data, importFile, exportFile, fileInputRef, backupBusy, resetAllData, storageBlocked, theme, changeTheme }) {
  const taskCount = data.tasks.length;
  const snapshotCount = data.snapshots.length;
  const storageSize = new Blob([JSON.stringify(data)]).size;
  const formattedSize = storageSize < 1024 ? `${storageSize} B` : `${(storageSize / 1024).toFixed(1)} KB`;
  return (
    <div className="page-wrap inner-page settings-page">
      <div className="page-kicker"><span className="kicker-line" /> YOUR APP, YOUR WAY <span className="kicker-line" /></div>
      <div className="report-heading"><div><div className="section-eyebrow"><span className="tiny-sun">✹</span> SETTINGS & BACKUP</div><h1>Your space, <em>your rules.</em></h1><p className="report-date">Everything you need to keep your data safe.</p></div></div>

      <section className="surface-card storage-card">
        <div className="storage-card-head"><div className="storage-icon"><CloudDownload size={21} /></div><div><p className="eyebrow">YOUR DEVICE STORAGE</p><h3>Your data stays with you.</h3><p>Daylight saves everything privately in this browser. Nothing is sent to a server.</p></div><span className="local-badge"><span /> On this device</span></div>
        <div className="storage-stats"><div><strong>{taskCount}</strong><span>tasks saved</span></div><i /><div><strong>{snapshotCount}</strong><span>weekly snapshots</span></div><i /><div><strong>{formattedSize}</strong><span>space used</span></div></div>
      </section>

      <section className="surface-card appearance-section">
        <div className="settings-section-head">
          <div className="settings-section-icon lavender">{theme === "dark" ? <Moon size={18} /> : <Sun size={18} />}</div>
          <div><h3>Appearance</h3><p>Choose the look that feels right for you.</p></div>
        </div>
        <div className="theme-options" role="group" aria-label="Color theme">
          <button className={`theme-option ${theme === "light" ? "selected" : ""}`} onClick={() => changeTheme("light")} aria-pressed={theme === "light"}><Sun size={16} /> Light</button>
          <button className={`theme-option ${theme === "dark" ? "selected" : ""}`} onClick={() => changeTheme("dark")} aria-pressed={theme === "dark"}><Moon size={16} /> Dark</button>
        </div>
      </section>

      <section className="surface-card backup-section"><div className="settings-section-head"><div className="settings-section-icon lavender"><CloudDownload size={18} /></div><div><h3>Backup & restore</h3><p>Keep a copy safe, or bring your data to another browser.</p></div></div>      <div className="backup-actions"><button className="backup-action" onClick={exportFile} disabled={storageBlocked}><span className="backup-action-icon export"><CloudDownload size={19} /></span><span><strong>Export a backup</strong><small>Download your tasks as a JSON file</small></span><ArrowRight size={17} /></button><button className="backup-action" onClick={() => fileInputRef.current?.click()} disabled={backupBusy}><span className="backup-action-icon import"><FileUp size={19} /></span><span><strong>{backupBusy ? "Restoring backup…" : "Import a backup"}</strong><small>Restore a previously saved JSON file</small></span><ArrowRight size={17} /></button><input ref={fileInputRef} className="visually-hidden" type="file" accept="application/json,.json" onChange={importFile} aria-hidden="true" tabIndex={-1} /></div><p className="backup-tip"><Lightbulb size={14} /> Your backup includes task history and your four latest report snapshots.</p></section>

      <section className="surface-card settings-about"><div className="settings-section-head"><div className="settings-section-icon mint"><Sparkles size={18} /></div><div><h3>A little about Daylight</h3><p>A calmer way to plan, made just for you.</p></div></div><div className="about-row"><span>Version</span><strong>1.0.0 · Personal edition</strong></div><div className="about-row"><span>Privacy</span><strong><span className="privacy-dot" /> Local-only storage</strong></div><div className="about-row"><span>Offline ready</span><strong>Installable web app</strong></div></section>

      <section className="surface-card danger-section"><div className="settings-section-head"><div className="settings-section-icon rose"><Trash2 size={18} /></div><div><h3>Start fresh</h3><p>Permanently clear tasks and reports saved on this device.</p></div></div><button className="button button-danger" onClick={resetAllData} disabled={storageBlocked}>Clear all my data <Trash2 size={15} /></button></section>
      <div className="settings-footnote"><Heart size={13} fill="currentColor" /> Your plans are personal. Your data stays yours.</div>
    </div>
  );
}

function PlanScreen({ tasks, selectedIds, toggleSelection, confirmPlanning, skipPlanning }) {
  return (
    <div className="page-wrap plan-page">
      <div className="page-kicker"><span className="kicker-line" /> A FRESH WEEK IS WAITING <span className="kicker-line" /></div>
      <section className="plan-hero">
        <div className="plan-art"><div className="plan-sun" /><div className="plan-hill" /><span>✦</span></div>
        <div className="section-eyebrow"><Sparkles size={13} /> MONDAY RESET</div>
        <h1>Carry forward<br />what <em>matters.</em></h1>
        <p>Last week left a few things open. Choose what still feels important—or let it go and begin again.</p>
      </section>
      <section className="surface-card plan-list-card"><div className="card-heading"><div><p className="eyebrow">YOUR OPEN LOOPS</p><h3>{tasks.length ? "What would you like to bring along?" : "All clear for a fresh start."}</h3></div><span className="task-count">{tasks.length}</span></div>
        {tasks.length > 0 && <div className="plan-task-list">{tasks.map((task) => <button key={task.id} className={`plan-task ${selectedIds.includes(task.id) ? "selected" : ""}`} onClick={() => toggleSelection(task.id)} aria-pressed={selectedIds.includes(task.id)}><span className="plan-checkbox">{selectedIds.includes(task.id) && <Check size={14} />}</span><span className="plan-task-copy"><strong>{task.title}</strong><small>{task.category} · from {formatDate(task.taskDate, { weekday: "short" })}{task.carriedOverCount > 0 ? ` · moved ${task.carriedOverCount}×` : ""}</small></span><ArrowRight size={15} /></button>)}</div>}
        <div className="plan-actions"><button className="button button-quiet" onClick={skipPlanning}>Start fresh</button><button className="button button-primary" onClick={confirmPlanning}>{selectedIds.length ? `Bring ${selectedIds.length} ${selectedIds.length === 1 ? "task" : "tasks"} to Monday` : "Continue with none"} <ArrowRight size={16} /></button></div>
      </section>
      <p className="plan-note"><Heart size={13} fill="currentColor" /> No guilt, no pressure. Your previous week stays safely in your history.</p>
    </div>
  );
}
