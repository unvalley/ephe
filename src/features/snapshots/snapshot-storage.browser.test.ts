import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { showToast } from "../../utils/components/toast";
import { taskStorage } from "../editor/tasks/task-storage";
import { saveSnapshotWithToast, snapshotStorage } from "./snapshot-storage";

vi.mock("../../utils/components/toast", () => ({ showToast: vi.fn() }));

const fillStorage = () =>
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Quota exceeded", "QuotaExceededError");
  });

beforeEach(() => {
  localStorage.clear();
  vi.mocked(showToast).mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("saveSnapshotWithToast", () => {
  test("saves the snapshot and says so", () => {
    expect(saveSnapshotWithToast("hello")).toBe(true);
    expect(snapshotStorage.getAll().map(({ content }) => content)).toEqual(["hello"]);
    expect(showToast).toHaveBeenCalledExactlyOnceWith("Snapshot saved", "default");
  });

  test("reports an error when storage is full", () => {
    fillStorage();
    expect(saveSnapshotWithToast("hello")).toBe(false);
    expect(showToast).toHaveBeenCalledExactlyOnceWith("Error saving snapshot: Quota exceeded", "error");
  });
});

describe("when storage cannot be written", () => {
  test("deleting from the history throws, so the modal can report it", () => {
    fillStorage();
    expect(() => snapshotStorage.deleteById("a")).toThrow("Quota exceeded");
    expect(() => snapshotStorage.deleteAll()).toThrow("Quota exceeded");
    expect(() => taskStorage.deleteById("a")).toThrow("Quota exceeded");
    expect(() => taskStorage.deleteAll()).toThrow("Quota exceeded");
  });

  test("toggling a task still goes through, with the failure logged", () => {
    fillStorage();
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const task = { id: "a", content: "a", completedAt: "", originalLine: "", taskIdentifier: "a", section: undefined };
    expect(() => taskStorage.save(task)).not.toThrow();
    expect(() => taskStorage.deleteByIdentifier("a")).not.toThrow();
    expect(logged).toHaveBeenCalledTimes(2);
  });
});
