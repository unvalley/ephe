import type { CompletedTask } from "../editor/tasks/task-storage";
import { BUTTON_STYLES, formatDate, PanelMessage } from "./history-ui";

type TasksPanelProps = {
  tasks: CompletedTask[];
  isLoading: boolean;
  onDelete: (id: string) => void;
  onDeleteAll: () => void;
};

export const TasksPanel = ({ tasks, isLoading, onDelete, onDeleteAll }: TasksPanelProps) => {
  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this task?")) {
      onDelete(id);
    }
  };

  const handleDeleteAll = () => {
    if (confirm("Are you sure you want to delete all tasks? This action cannot be undone.")) {
      onDeleteAll();
    }
  };

  return (
    <>
      {tasks.length > 0 && (
        <div className="mb-4 flex items-center justify-end">
          <button type="button" onClick={handleDeleteAll} className={BUTTON_STYLES.danger}>
            Delete All
          </button>
        </div>
      )}
      <div className="h-[60vh] overflow-y-auto">
        {isLoading ? (
          <PanelMessage>Loading tasks…</PanelMessage>
        ) : tasks.length > 0 ? (
          <div className="divide-y divide-neutral-200 dark:divide-neutral-600">
            {tasks.map((task) => (
              <div key={task.id} className="flex items-center justify-between py-3">
                <div className="flex items-center">
                  <span className="mr-1">{task.content}</span>
                  {task.section && (
                    <span className="text-sm text-neutral-500 dark:text-neutral-400">{task.section}</span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-neutral-500 dark:text-neutral-400">{formatDate(task.completedAt)}</span>
                  <button type="button" onClick={() => handleDelete(task.id)} className={BUTTON_STYLES.danger}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <PanelMessage>
            No tasks found.
            <p>You can open tasks by `- [ ]`, and can close them by `- [x]`.</p>
          </PanelMessage>
        )}
      </div>
    </>
  );
};
