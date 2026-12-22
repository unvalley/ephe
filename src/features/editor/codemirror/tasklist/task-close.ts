import { EditorView, ViewPlugin, type ViewUpdate, Decoration, type DecorationSet } from "@codemirror/view";
import { StateEffect, StateField, RangeSetBuilder, type Line } from "@codemirror/state";
import { findTaskSection } from "./task-section-utils";
import type { OnTaskClosed } from ".";

export type TaskHandler = {
  onTaskClosed: (closed: OnTaskClosed) => void;
  onTaskOpen: (taskContent: string) => void;
};

// Differs from TASK_LINE_REGEX in task-list-utils on purpose: no padding inside the brackets, any spacing after the bullet
const taskItemRegex = /^(\s*[-*]\s+)\[([ xX])\]/;

type TaskInfo = {
  from: number; // start position of the task (')
  to: number; // end position of the task (']' next)
  contentPos: number; // position of the task content ('[' next)
  checked: boolean; // task state
};

// Effect to track the task being hovered over
const hoverTask = StateEffect.define<TaskInfo | null>();

// Decoration for the pointer style applied to all tasks
const taskBaseStyle = Decoration.mark({
  class: "cursor-pointer",
  inclusive: false,
});

// Decoration for the additional highlight when hovering over a task
const taskHoverStyle = Decoration.mark({
  class: "cm-task-hover",
  inclusive: false,
});

// Single global task handler instance
let globalTaskHandler: TaskHandler | undefined;

export const registerTaskHandler = (handler: TaskHandler | undefined): void => {
  globalTaskHandler = handler;
};

const parseTaskInfo = (line: Line): TaskInfo | null => {
  const match = line.text.match(taskItemRegex);
  if (!match) return null;

  const from = line.from + match[1].length; // Position of '['
  return {
    from,
    to: from + 3, // '[' + content + ']' = 3 chars
    contentPos: from + 1, // next of '['
    checked: match[2] !== " ",
  };
};

// Pointer style for the tasks in the visible portion of the document only
const createTaskDecorations = (view: EditorView): DecorationSet => {
  const builder = new RangeSetBuilder<Decoration>();
  const { doc } = view.state;

  for (const { from, to } of view.visibleRanges) {
    for (let pos = from; pos <= to; ) {
      const line = doc.lineAt(pos);
      const task = parseTaskInfo(line);
      if (task) builder.add(task.from, task.to, taskBaseStyle);

      pos = line.to + 1;
    }
  }
  return builder.finish();
};

export const taskDecoration = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = createTaskDecorations(view);
    }

    // Keep task decorations in sync with document edits and scrolling
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = createTaskDecorations(update.view);
      }
    }
  },
  {
    decorations: (v) => v.decorations,
  },
);

export const taskHoverField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    decorations = decorations.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(hoverTask)) {
        return e.value ? Decoration.set(taskHoverStyle.range(e.value.from, e.value.to)) : Decoration.none;
      }
    }

    return decorations;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export const taskMouseInteraction = (taskHandler?: TaskHandler) => {
  return ViewPlugin.fromClass(
    class {
      constructor(readonly view: EditorView) {
        this.view.dom.addEventListener("mousemove", this.handleMouseMove);
        this.view.dom.addEventListener("mouseleave", this.handleMouseLeave);
        this.view.dom.addEventListener("mousedown", this.handleMouseDown);
      }

      destroy() {
        this.view.dom.removeEventListener("mousemove", this.handleMouseMove);
        this.view.dom.removeEventListener("mouseleave", this.handleMouseLeave);
        this.view.dom.removeEventListener("mousedown", this.handleMouseDown);
      }

      getTaskAt(pos: number): TaskInfo | null {
        const task = parseTaskInfo(this.view.state.doc.lineAt(pos));
        return task && pos >= task.from && pos < task.to ? task : null;
      }

      handleMouseMove = (event: MouseEvent) => {
        const pos = this.view.posAtCoords({ x: event.clientX, y: event.clientY });
        if (pos === null) return;

        this.view.dispatch({
          effects: hoverTask.of(this.getTaskAt(pos)),
        });
      };

      handleMouseLeave = () => {
        this.view.dispatch({
          effects: hoverTask.of(null),
        });
      };

      handleMouseDown = (event: MouseEvent) => {
        // only left click
        if (event.button !== 0) return;

        const pos = this.view.posAtCoords({ x: event.clientX, y: event.clientY });
        if (pos == null) return;

        const task = this.getTaskAt(pos);
        if (!task) return;

        event.preventDefault();
        const newChar = task.checked ? " " : "x";

        this.view.dispatch({
          changes: {
            from: task.contentPos,
            to: task.contentPos + 1,
            insert: newChar,
          },
          userEvent: "input.toggleTask",
        });

        // Prefer the registered handler so a flush mode change applies without rebuilding the editor
        const handler = globalTaskHandler ?? taskHandler;
        if (!handler) return;

        const line = this.view.state.doc.lineAt(task.from);
        const taskContent = line.text.substring(task.to - line.from).trim();

        if (task.checked) {
          handler.onTaskOpen(taskContent);
          return;
        }

        handler.onTaskClosed({
          taskContent,
          originalLine: line.text,
          section: findTaskSection(this.view, line.number),
          pos: task.from,
          view: this.view,
        });
      };
    },
  );
};
