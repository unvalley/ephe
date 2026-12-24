import { XIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { CompletedTask } from "../editor/tasks/task-storage";
import { PanelFooter, PanelMessage } from "./history-ui";
import { closedTime, groupByDay } from "./task-days";

type TasksPanelProps = {
  tasks: CompletedTask[];
  isLoading: boolean;
  /** Both return whether it succeeded. */
  onDelete: (id: string) => boolean;
  onRestore: (task: CompletedTask) => boolean;
  onDeleteAll: () => void;
};

type TaskRowProps = { task: CompletedTask; onDelete: () => void };

const TaskRow = ({ task, onDelete }: TaskRowProps) => (
  <li className="group flex items-baseline gap-4 rounded py-1.5 pr-1 pl-3 hover:bg-neutral-50 dark:hover:bg-white/[0.06]">
    <time dateTime={task.completedAt} className="shrink-0 text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
      {closedTime(task)}
    </time>
    {/* The section is at the end of the row, or under the task where the row is narrow */}
    <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
      <span className="block min-w-0 flex-1 text-sm leading-6 wrap-anywhere">{task.content}</span>
      {task.section && (
        <span className="block shrink-0 truncate text-xs text-neutral-500 sm:max-w-32 dark:text-neutral-400">
          {task.section}
        </span>
      )}
    </div>
    {/* Out of the way until the row is pointed at or focused; always there on touch, which cannot point */}
    <button
      type="button"
      onClick={onDelete}
      aria-label={`Delete "${task.content}"`}
      className="flex size-7 shrink-0 items-center justify-center self-start rounded-full text-neutral-500 transition-[opacity,color] duration-150 ease-out group-hover:opacity-100 hover:text-red-700 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-neutral-300 focus-visible:outline-none dark:text-neutral-400 dark:hover:text-red-300 dark:focus-visible:ring-neutral-600 [@media(hover:hover)]:opacity-0"
    >
      <XIcon className="size-3.5" />
    </button>
  </li>
);

export const TasksPanel = ({ tasks, isLoading, onDelete, onRestore, onDeleteAll }: TasksPanelProps) => {
  // One task goes at once and can be put back, rather than asking about it first. The way back is in the
  // dialog and not in a toast, since a click outside the dialog closes it
  const [deletedTask, setDeletedTask] = useState<CompletedTask | null>(null);

  const handleDelete = (task: CompletedTask) => {
    if (onDelete(task.id)) setDeletedTask(task);
  };

  const handleUndo = (task: CompletedTask) => {
    if (onRestore(task)) setDeletedTask(null);
  };

  const handleDeleteAll = () => {
    if (confirm("Are you sure you want to delete all tasks? This action cannot be undone.")) {
      onDeleteAll();
      setDeletedTask(null);
    }
  };

  return (
    <>
      <div className="h-[60vh] overflow-y-auto">
        {isLoading ? (
          <PanelMessage>Loading tasks…</PanelMessage>
        ) : tasks.length > 0 ? (
          groupByDay(tasks, new Date()).map((day) => (
            <section key={day.key} aria-label={day.label} className="pb-5">
              <h3 className="sticky top-0 z-10 flex items-baseline gap-2 bg-surface py-1.5 pl-3 text-xs font-medium text-neutral-900 dark:text-neutral-50">
                {day.label}
                <span className="font-normal text-neutral-500 tabular-nums dark:text-neutral-400">
                  {day.tasks.length}
                </span>
              </h3>
              <ul>
                {day.tasks.map((task) => (
                  <TaskRow key={task.id} task={task} onDelete={() => handleDelete(task)} />
                ))}
              </ul>
            </section>
          ))
        ) : (
          <PanelMessage>
            No closed tasks yet.
            <br />
            Open a task with `- [ ]` and close it with `- [x]`.
          </PanelMessage>
        )}
      </div>
      <PanelFooter
        count={tasks.length}
        noun="task"
        onDeleteAll={handleDeleteAll}
        notice={
          deletedTask && (
            <>
              <span className="truncate">Deleted “{deletedTask.content}”</span>
              <button
                type="button"
                onClick={() => handleUndo(deletedTask)}
                className="ml-2 shrink-0 rounded px-1 font-medium text-neutral-900 hover:underline focus-visible:ring-2 focus-visible:ring-neutral-300 focus-visible:outline-none dark:text-neutral-50 dark:focus-visible:ring-neutral-600"
              >
                Undo
              </button>
            </>
          )
        }
      />
    </>
  );
};
