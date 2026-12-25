import { useState, useEffect } from "react";
import { type Snapshot, snapshotStorage } from "../snapshots/snapshot-storage";
import { type CompletedTask, taskStorage } from "../editor/tasks/task-storage";
import { LOCAL_STORAGE_KEYS } from "../../utils/constants";
import { showToast } from "../../utils/components/toast";

/**
 * Runs `action` and reports how it went with a toast; leave out `successMessage` when the dialog itself
 * shows that it worked. Returns whether it succeeded.
 */
const runWithToast = (action: () => void, successMessage: string | undefined, failureMessage: string): boolean => {
  try {
    action();
    if (successMessage) showToast(successMessage, "success");
    return true;
  } catch (error) {
    console.error(`${failureMessage}:`, error);
    showToast(failureMessage, "error");
    return false;
  }
};

const loadNewestFirst = <T>(getAll: () => T[], getDate: (item: T) => string): T[] => {
  try {
    return getAll().sort((a, b) => new Date(getDate(b)).getTime() - new Date(getDate(a)).getTime());
  } catch (error) {
    console.error("Error loading history:", error);
    return [];
  }
};

export const useHistoryData = (isOpen: boolean) => {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [tasks, setTasks] = useState<CompletedTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = () => {
    setSnapshots(loadNewestFirst(snapshotStorage.getAll, (snapshot) => snapshot.timestamp));
    setTasks(loadNewestFirst(taskStorage.getAll, (task) => task.completedAt));
    setIsLoading(false);
  };

  // Initialize data
  useEffect(() => {
    loadData();

    // Listen for storage changes
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key?.includes("snapshot") || e.key?.includes("task")) {
        loadData();
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  // The modal stays mounted while closed, so reload whenever it opens.
  // Keyed on isOpen only: loadData is recreated each render, and depending on it loops forever.
  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen]);

  const handleRestoreSnapshot = (snapshot: Snapshot) => {
    runWithToast(
      () => {
        localStorage.setItem(LOCAL_STORAGE_KEYS.EDITOR_CONTENT, snapshot.content);
        // Dispatch a custom event instead of reloading
        window.dispatchEvent(new CustomEvent("ephe:content-restored", { detail: { content: snapshot.content } }));
      },
      "Snapshot restored to editor",
      "Failed to restore snapshot",
    );
  };

  const handleDeleteSnapshot = (id: string) => {
    return runWithToast(
      () => {
        snapshotStorage.deleteById(id);
        setSnapshots(snapshots.filter((snapshot) => snapshot.id !== id));
      },
      "Snapshot deleted",
      "Failed to delete snapshot",
    );
  };

  const handleDeleteTask = (id: string) => {
    return runWithToast(
      () => {
        taskStorage.deleteById(id);
        setTasks(tasks.filter((task) => task.id !== id));
      },
      undefined,
      "Failed to delete task",
    );
  };

  const handleRestoreTask = (task: CompletedTask) => {
    return runWithToast(
      () => {
        taskStorage.save(task);
        // Saving a task never throws, as the editor must go on without it, so see whether it is back
        if (!taskStorage.getAll().some(({ id }) => id === task.id)) throw new Error("The task was not saved");
        loadData();
      },
      undefined,
      "Failed to restore task",
    );
  };

  const handleDeleteAllSnapshots = () => {
    return runWithToast(
      () => {
        snapshotStorage.deleteAll();
        setSnapshots([]);
      },
      "All snapshots deleted",
      "Failed to delete all snapshots",
    );
  };

  const handleDeleteAllTasks = () => {
    runWithToast(
      () => {
        taskStorage.deleteAll();
        setTasks([]);
      },
      "All tasks deleted",
      "Failed to delete all tasks",
    );
  };

  return {
    snapshots,
    tasks,
    isLoading,
    handleRestoreSnapshot,
    handleDeleteSnapshot,
    handleDeleteAllSnapshots,
    handleDeleteTask,
    handleRestoreTask,
    handleDeleteAllTasks,
  };
};
