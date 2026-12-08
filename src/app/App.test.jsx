import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

describe("daily task flow", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("adds a task, saves it across reloads, and lets the user complete it", () => {
    vi.spyOn(crypto, "randomUUID").mockReturnValue("task-1");
    const firstRender = render(<App />);
    const titleInput = screen.getByRole("textbox", { name: "New task title" });

    fireEvent.change(titleInput, { target: { value: "Read a chapter" } });
    fireEvent.submit(titleInput.closest("form"));

    expect(screen.getByRole("button", { name: "Read a chapter" })).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem("daylight-productivity-data")).tasks).toHaveLength(1);

    firstRender.unmount();
    render(<App />);

    expect(screen.getByRole("button", { name: "Read a chapter" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Complete Read a chapter" }));
    expect(screen.getByRole("button", { name: "Mark incomplete Read a chapter" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "More options for Read a chapter" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit task" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Task name" }), { target: { value: "Read two chapters" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Area" }), { target: { value: "Study" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByRole("button", { name: "Read two chapters" })).toBeInTheDocument();
    expect(screen.getByText("Study", { selector: ".category-pill" })).toBeInTheDocument();

    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "More options for Read two chapters" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete task" }));
    expect(screen.queryByRole("button", { name: "Read two chapters" })).not.toBeInTheDocument();
  });

  it("does not overwrite unreadable saved data and offers recovery", () => {
    window.localStorage.setItem("daylight-productivity-data", "{bad json");
    render(<App />);

    expect(screen.getByText(/Saved data could not be read/)).toBeInTheDocument();
    expect(window.localStorage.getItem("daylight-productivity-data")).toBe("{bad json");
    fireEvent.click(screen.getByRole("button", { name: "Restore backup" }));
    expect(screen.getByText("Backup & restore")).toBeInTheDocument();
  });

  it("switches themes and restores the selected theme after reload", () => {
    const firstRender = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Open settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Dark" }));

    expect(document.querySelector(".app-shell")).toHaveAttribute("data-theme", "dark");
    expect(window.localStorage.getItem("daylight-theme")).toBe("dark");

    firstRender.unmount();
    render(<App />);
    expect(document.querySelector(".app-shell")).toHaveAttribute("data-theme", "dark");

    fireEvent.click(screen.getByRole("button", { name: "Open settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Light" }));
    expect(document.querySelector(".app-shell")).toHaveAttribute("data-theme", "light");
  });
});
