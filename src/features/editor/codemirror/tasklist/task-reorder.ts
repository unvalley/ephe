import type { EditorView } from "@codemirror/view";
import type { Text } from "@codemirror/state";
import { isTaskLine, isRegularListLine, parseTaskLine, parseRegularListLine } from "./task-list-utils";
import { isHeadingLine } from "./task-section-utils";

const EMPTY_LINE = /^\s*$/u;

type Direction = "up" | "down";

type BlockRange = {
  start: number;
  end: number;
  content: string;
};

const isListLine = (text: string): boolean => isTaskLine(text) || isRegularListLine(text);
const isEmptyLine = (text: string): boolean => EMPTY_LINE.test(text);

/**
 * Parse a list-like line once and return indent length.
 * This avoids parsing twice (task->list) on hot paths.
 */
const getIndentLevel = (text: string): number => {
  const taskParsed = parseTaskLine(text);
  if (taskParsed) return taskParsed.indent.length;

  const listParsed = parseRegularListLine(text);
  if (listParsed) return listParsed.indent.length;

  return 0;
};

/** Whether the nearest non-empty line from `start` in the given direction is a heading. */
const nearestNonEmptyIsHeading = (doc: Text, start: number, step: 1 | -1): boolean => {
  for (let i = start; i >= 1 && i <= doc.lines; i += step) {
    const text = doc.line(i).text;
    if (!isEmptyLine(text)) return isHeadingLine(text);
  }
  return false;
};

const isEmptyLineAdjacentToHeading = (doc: Text, lineNumber: number): boolean => {
  // nearest non-empty above or below is a heading
  return nearestNonEmptyIsHeading(doc, lineNumber - 1, -1) || nearestNonEmptyIsHeading(doc, lineNumber + 1, 1);
};

/** The last line of the list item at `lineNumber`, nested children included. */
const findBlockEnd = (doc: Text, lineNumber: number): number => {
  const baseIndent = getIndentLevel(doc.line(lineNumber).text);
  let end = lineNumber;
  while (end < doc.lines) {
    const nextText = doc.line(end + 1).text;
    if (!isListLine(nextText) || getIndentLevel(nextText) <= baseIndent) break;
    end++;
  }
  return end;
};

const findParentTask = (doc: Text, lineNumber: number): number | undefined => {
  const currentIndent = getIndentLevel(doc.line(lineNumber).text);
  if (currentIndent === 0) return undefined;

  for (let i = lineNumber - 1; i >= 1; i--) {
    const text = doc.line(i).text;
    if (isEmptyLine(text)) return undefined;
    if (isListLine(text) && getIndentLevel(text) < currentIndent) return i;
  }

  return undefined;
};

/**
 * The list item to swap with: the nearest one in `direction` at the same level.
 * Headings, plain text and the blank lines around a heading are stepped over;
 * any other blank line ends the search. A nested item stays within its parent.
 */
const findTarget = (
  doc: Text,
  startLine: number,
  lastLine: number,
  currentIndent: number,
  isNested: boolean,
  direction: Direction,
): number | undefined => {
  const step = direction === "up" ? -1 : 1;

  for (let i = startLine + step; i >= 1 && i <= lastLine; i += step) {
    const text = doc.line(i).text;

    if (isEmptyLine(text)) {
      if (isEmptyLineAdjacentToHeading(doc, i)) continue;
      return undefined;
    }
    if (!isListLine(text)) continue;

    const indent = getIndentLevel(text);
    if (indent === currentIndent) return i;
    if (indent < currentIndent) return isNested ? undefined : i;
  }

  return undefined;
};

const getBlock = (doc: Text, startLine: number): BlockRange => {
  const start = doc.line(startLine).from;
  const end = doc.line(findBlockEnd(doc, startLine)).to;
  return { start, end, content: doc.sliceString(start, end) };
};

const swapBlocks = (
  view: EditorView,
  currentBlock: BlockRange,
  targetBlock: BlockRange,
  cursorPos: number,
  direction: Direction,
): void => {
  const isMovingDown = direction === "down";
  const [first, second] = isMovingDown ? [currentBlock, targetBlock] : [targetBlock, currentBlock];

  // The cursor keeps its place within the moved block. Moving down, the block ends where the target ended.
  const newBlockStart = isMovingDown ? targetBlock.end - currentBlock.content.length : targetBlock.start;

  view.dispatch({
    changes: [
      { from: first.start, to: first.end, insert: second.content },
      { from: second.start, to: second.end, insert: first.content },
    ],
    selection: { anchor: newBlockStart + (cursorPos - currentBlock.start) },
    userEvent: `move.task.${direction}`,
  });
};

const moveTask =
  (direction: Direction) =>
  (view: EditorView): boolean => {
    const { doc, selection } = view.state;
    if (selection.ranges.length > 1) return false;

    const cursorPos = selection.main.head;
    const line = doc.lineAt(cursorPos);
    if (!isListLine(line.text)) return false;

    const parentLine = findParentTask(doc, line.number);
    const isNested = parentLine !== undefined;
    const startLine = direction === "up" ? line.number : findBlockEnd(doc, line.number);
    const lastLine = direction === "down" && isNested ? findBlockEnd(doc, parentLine) : doc.lines;

    const targetLine = findTarget(doc, startLine, lastLine, getIndentLevel(line.text), isNested, direction);
    if (targetLine !== undefined) {
      swapBlocks(view, getBlock(doc, line.number), getBlock(doc, targetLine), cursorPos, direction);
    }

    // Suppress the default cursor movement even when there is nowhere to move to
    return true;
  };

export const moveTaskUp = moveTask("up");
export const moveTaskDown = moveTask("down");
