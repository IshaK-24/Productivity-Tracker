import { describe, expect, it } from "vitest";
import { addDays, mondayOfWeek, toDateKey } from "./dates";
import { addSelectedTasksToMonday, buildSnapshots, catchUpAfterHistoricalChange, makeReport, processCarryOver } from "./productivity";
import { createEmptyData } from "./storage";

function task(id, taskDate, isDone = false) {
  return {
    id,
    title: `Task ${id}`,
    category: "Focus",
    taskDate,
    isDone,
    completedAt: isDone ? "2026-03-02T10:00:00.000Z" : null,
    carriedOverCount: 0,
    carriedFromTaskId: null,
    createdAt: "2026-03-02T09:00:00.000Z",
    updatedAt: "2026-03-02T09:00:00.000Z",
  };
}

describe("date helpers", () => {
  it("uses local dates and finds Monday across week boundaries", () => {
    expect(mondayOfWeek("2026-03-08")).toBe("2026-03-02");
    expect(addDays("2026-03-07", 1)).toBe("2026-03-08");
    expect(toDateKey(new Date(2026, 2, 8, 12))).toBe("2026-03-08");
  });
});

describe("carry-over", () => {
  it("copies unfinished weekday tasks once and leaves Saturday tasks alone", () => {
    const data = createEmptyData(new Date(2026, 2, 9));
    data.tasks = [
      task("monday", "2026-03-02"),
      task("done", "2026-03-03", true),
      task("friday", "2026-03-06"),
      task("saturday", "2026-03-07"),
    ];
    data.meta.lastProcessedDate = "2026-03-01";

    const result = processCarryOver(data, "2026-03-09");

    expect(result.tasks.find((item) => item.carriedFromTaskId === "monday")?.taskDate).toBe("2026-03-03");
    expect(result.tasks.some((item) => item.carriedFromTaskId === "done")).toBe(false);
    expect(result.tasks.find((item) => item.carriedFromTaskId === "friday")?.taskDate).toBe("2026-03-07");
    expect(result.tasks.some((item) => item.carriedFromTaskId === "saturday")).toBe(false);
    expect(processCarryOver(result, "2026-03-09").tasks).toHaveLength(result.tasks.length);
  });

  it("catches up carry-over when a task is added to a previously processed day", () => {
    const data = createEmptyData(new Date(2026, 2, 5));
    data.meta.lastProcessedDate = "2026-03-04";
    data.tasks = [task("late-add", "2026-03-02")];

    const result = catchUpAfterHistoricalChange(data, "2026-03-02", "2026-03-05");

    expect(result.tasks.some((item) => item.taskDate === "2026-03-03" && item.carriedFromTaskId === "late-add")).toBe(true);
    expect(result.tasks.some((item) => item.taskDate === "2026-03-05" && item.carriedOverCount === 3)).toBe(true);
  });
});

describe("reports and snapshots", () => {
  it("calculates a six-day report and handles an empty week", () => {
    const report = makeReport(
      [task("one", "2026-03-02", true), task("two", "2026-03-03")],
      "2026-03-02",
      new Date("2026-03-09T12:00:00.000Z"),
    );
    expect(report.planned).toBe(2);
    expect(report.completed).toBe(1);
    expect(report.pending).toBe(1);
    expect(report.completionPercent).toBe(50);
    expect(report.dailyResults).toHaveLength(6);
    expect(makeReport([], "2026-03-02").completionPercent).toBe(0);
  });

  it("creates each finished snapshot once and keeps only four", () => {
    const data = createEmptyData(new Date(2026, 2, 2));
    data.meta.firstUsedDate = "2026-03-02";
    const first = buildSnapshots(data, "2026-04-06");
    expect(first.snapshots).toHaveLength(4);
    expect(buildSnapshots(first, "2026-04-06").snapshots).toHaveLength(4);
  });

  it("brings selected previous-week tasks to Monday only once", () => {
    const data = createEmptyData(new Date(2026, 2, 9));
    data.tasks = [task("carry-me", "2026-03-07")];

    const first = addSelectedTasksToMonday(data, ["carry-me"], "2026-03-09");
    const retried = addSelectedTasksToMonday(first, ["carry-me"], "2026-03-09");

    expect(first.tasks).toHaveLength(2);
    expect(first.tasks[1].taskDate).toBe("2026-03-09");
    expect(first.tasks[1].carriedFromTaskId).toBe("carry-me");
    expect(retried.tasks).toHaveLength(2);
  });
});
