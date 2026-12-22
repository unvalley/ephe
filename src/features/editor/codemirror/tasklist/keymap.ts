import { indentMore, indentLess } from "@codemirror/commands";
import { type KeyBinding, type EditorView, keymap } from "@codemirror/view";
import { type Line, Prec } from "@codemirror/state";
import {
  isTaskLine,
  isTaskLineEndsWithSpace,
  isRegularListLine,
  parseTaskLine,
  parseEmptyListLine,
} from "./task-list-utils";
import { moveTaskUp, moveTaskDown } from "./task-reorder";

const INDENT_SPACE = "  ";
const TASK_WITH_WHITESPACE = 4; // "[ ] " is 4 characters

// Regular expression to get leading whitespace
const leadingWhitespaceRegex = /^(\s*)/;

// Calculate just number of spaces
const getIndentLength = (lineText: string): number => {
  const match = lineText.match(leadingWhitespaceRegex);
  return match ? match[1].length : 0;
};

/** Replaces a line with `prefix + rest`, leaving the cursor between the two. */
const replaceLine = (view: EditorView, line: Line, prefix: string, rest: string, userEvent: string): void => {
  view.dispatch({
    changes: { from: line.from, to: line.to, insert: prefix + rest },
    selection: { anchor: line.from + prefix.length },
    userEvent,
  });
};

export const taskKeyBindings: readonly KeyBinding[] = [
  {
    key: "Mod-ArrowUp",
    run: moveTaskUp,
  },
  {
    key: "Mod-ArrowDown",
    run: moveTaskDown,
  },
  {
    key: "Tab",
    run: (view: EditorView): boolean => {
      const { state } = view;
      if (state.readOnly || state.selection.ranges.length > 1) return false;
      if (!state.selection.main.empty) {
        return indentMore(view);
      }

      const line = state.doc.lineAt(state.selection.main.head);
      const isTask = isTaskLine(line.text);
      if (!isTask && !isRegularListLine(line.text)) {
        return indentMore(view);
      }

      if (line.number > 1) {
        // An item nests at most one level below a previous line of its own kind (task or
        // regular list), and does not nest further below anything else
        const prevText = state.doc.line(line.number - 1).text;
        const isSameKind = isTask ? isTaskLine(prevText) : isRegularListLine(prevText);
        const parentIndent = isSameKind ? getIndentLength(prevText) : 0;
        if (getIndentLength(line.text) > parentIndent) return true;
      }

      return indentMore(view);
    },
  },
  {
    key: "Shift-Tab",
    run: (view: EditorView): boolean => {
      const { state } = view;
      if (state.readOnly) return false;
      const { head, empty } = state.selection.main;
      // For range selection or single cursor with indent unit at line start
      const line = state.doc.lineAt(head);
      if (empty && line.text.startsWith(INDENT_SPACE)) {
        view.dispatch({
          changes: { from: line.from, to: line.from + INDENT_SPACE.length, insert: "" },
          userEvent: "delete.dedent",
        });
        return true;
      }
      return indentLess(view);
    },
  },
  {
    key: "Delete",
    mac: "Backspace",
    run: (view: EditorView): boolean => {
      const { state } = view;
      const { selection } = state;

      // Use default behavior for selections or multiple cursors
      if (!selection.main.empty || selection.ranges.length > 1) {
        return false;
      }

      const pos = selection.main.head;
      const line = state.doc.lineAt(pos);

      const task = parseTaskLine(line.text);
      const taskPrefix = task ? `${task.indent}${task.bullet} ` : "";

      // Right after "[ ] " with content following: drop the box, keep the list item
      if (task && pos === line.from + taskPrefix.length + TASK_WITH_WHITESPACE && pos < line.to) {
        replaceLine(view, line, taskPrefix, line.text.substring(pos - line.from), "delete.task");
        return true;
      }

      // Use default behavior if cursor is not at line end
      // (Allow normal character deletion when Delete is pressed in the middle of line)
      if (pos !== line.to) {
        return false;
      }

      // Convert empty task line to regular list line instead of deleting the entire line
      if (task && isTaskLineEndsWithSpace(line.text)) {
        replaceLine(view, line, taskPrefix, "", "delete.task-to-list");
        return true;
      }

      // Handle empty regular list lines - convert to plain text
      const emptyListItem = parseEmptyListLine(line.text);
      if (emptyListItem) {
        replaceLine(view, line, emptyListItem.indent, "", "delete.list-to-text");
        return true;
      }

      // Use default Delete behavior if pattern doesn't match
      return false;
    },
  },
];

export const taskKeyMap = Prec.high(keymap.of(taskKeyBindings));
