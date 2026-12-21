"use client";

import { Command } from "cmdk";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "../../utils/hooks/use-theme";
import { showToast } from "../../utils/components/toast";
import { usePaperMode } from "../../utils/hooks/use-paper-mode";
import { COLOR_THEME } from "../../utils/theme-initializer";
import { useEditorWidth } from "../../utils/hooks/use-editor-width";
import { FONT_FAMILIES, fontFamilyAtom, nextFontFamily } from "../../utils/hooks/use-font";
import type { EditorView } from "@codemirror/view";
import { fetchGitHubIssuesTaskList } from "../integration/github/github-api";
import { formatEditorView, useMarkdownFormatter } from "../editor/markdown/formatter/format-editor";
import { Transaction } from "@codemirror/state";
import {
  CheckCircleIcon,
  FileIcon,
  LinkIcon,
  MagnifyingGlassIcon,
  FloppyDiskIcon,
  SunIcon,
  MoonIcon,
  DesktopIcon,
  ArrowsHorizontalIcon,
  CodeBlockIcon,
  TextAaIcon,
  NotebookIcon,
  GithubLogoIcon,
  CrosshairSimpleIcon,
} from "@phosphor-icons/react";
import { saveSnapshotWithToast } from "../snapshots/snapshot-storage";
import { useFocusMode } from "../../utils/hooks/use-focus-mode";
import { useAtom } from "jotai";
import { isMac } from "../../utils/platform";

type CommandMenuProps = {
  open: boolean;
  onClose?: () => void;
  editorContent?: string;
  editorView: EditorView | null;
  onOpenHistoryModal?: (tabIndex: number) => void;
};

type CommandItem = {
  id: string;
  name: string;
  icon?: React.ReactNode;
  shortcut?: string;
  /** The current setting, shown after the name. */
  detail?: string;
  perform: () => void;
};

const INTERFACE_IDS = new Set(["theme-toggle", "paper-mode", "editor-width", "font-family", "focus-mode"]);
const OPERATION_IDS = new Set([
  "export-markdown",
  "format-document",
  "insert-github-issues",
  "open-tasks",
  "open-snapshots",
  "save-snapshot",
]);
const NAVIGATION_IDS = new Set(["github-repo", "history"]);

const COMMAND_GROUPS = [
  { heading: "Interface", ids: INTERFACE_IDS },
  { heading: "Operations", ids: OPERATION_IDS },
  { heading: "Navigation", ids: NAVIGATION_IDS },
];

const kbdClassName =
  "rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 font-medium dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400";

export const CommandMenu = ({
  open,
  onClose = () => {},
  editorContent = "",
  editorView,
  onOpenHistoryModal,
}: CommandMenuProps) => {
  const { nextTheme, cycleTheme } = useTheme();
  const { paperMode: currentPaperMode, cyclePaperMode } = usePaperMode();
  const { editorWidth: currentEditorWidth, toggleEditorWidth } = useEditorWidth();
  const formatterRef = useMarkdownFormatter();
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [fontFamily, setFontFamily] = useAtom(fontFamilyAtom);
  const { focusMode, toggleFocusMode } = useFocusMode();

  useEffect(() => {
    if (!open) {
      // Clear input when menu closes
      setInputValue("");
      return;
    }
    // Focus the input after the menu mounts. Replaces the autoFocus attribute,
    // which trips jsx-a11y/no-autofocus.
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || (e.key === "k" && (isMac() ? e.metaKey : e.ctrlKey))) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown, true); // Use capture phase
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [open, onClose]);

  const cyclePaperModeThenClose = () => {
    cyclePaperMode();
    onClose();
  };

  const toggleEditorWidthThenClose = () => {
    toggleEditorWidth();
    onClose();
  };

  const toggleFocusModeThenClose = () => {
    toggleFocusMode();
    onClose();
  };

  const cycleFont = () => {
    setFontFamily(nextFontFamily(fontFamily));
    onClose();
  };

  const openHistoryTab = (tabIndex: number) => {
    if (!onOpenHistoryModal) return;
    onClose(); // Close command menu first
    // Use requestAnimationFrame to ensure command menu has completed its close animation
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        onOpenHistoryModal(tabIndex);
      });
    });
  };

  const handleExportMarkdown = () => {
    if (!editorContent) {
      showToast("No content to export", "error");
      onClose();
      return;
    }
    try {
      const blob = new Blob([editorContent], { type: "text/markdown" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const date = new Date().toISOString().split("T")[0];
      a.href = url;
      a.download = `ephe_${date}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Markdown exported", "success");
    } catch (error) {
      console.error("Export failed:", error);
      showToast("Failed to export markdown", "error");
    } finally {
      onClose();
    }
  };

  const handleFormatDocument = async () => {
    if (!editorView || !formatterRef.current) {
      showToast("Editor or markdown formatter not available", "error");
      onClose();
      return;
    }
    try {
      await formatEditorView(editorView, formatterRef.current, Transaction.userEvent.of("input"));
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown";
      showToast(`Error formatting document: ${message}`, "error");
      console.error("Formatting error:", error);
    } finally {
      onClose();
    }
  };

  const handleInsertGitHubIssues = async () => {
    if (!editorView) {
      showToast("Editor not available", "error");
      onClose();
      return;
    }
    try {
      const github_user_id = prompt("Enter GitHub User ID:");
      if (!github_user_id) {
        onClose();
        return;
      }
      const issuesTaskList = await fetchGitHubIssuesTaskList(github_user_id);
      const state = editorView.state;
      const cursorPos = state.selection.main.head;

      editorView.dispatch({
        changes: { from: cursorPos, to: cursorPos, insert: issuesTaskList },
        selection: { anchor: cursorPos + issuesTaskList.length },
      });

      showToast(`Inserted GitHub issues for ${github_user_id}`, "success");
    } catch (error) {
      console.error("Error inserting GitHub issues:", error);
      showToast("Failed to insert GitHub issues", "error");
    } finally {
      onClose();
    }
  };

  const goToGitHubRepo = () => {
    window.open("https://github.com/unvalley/ephe", "_blank");
    onClose();
  };

  const cycleThemeThenClose = () => {
    cycleTheme();
    onClose();
  };

  const handleSaveSnapshot = () => {
    saveSnapshotWithToast(editorContent);
    onClose();
  };

  const commandsList = (): CommandItem[] => {
    const list: CommandItem[] = [
      {
        id: "theme-toggle",
        name: `Switch to ${nextTheme} mode`,
        icon:
          nextTheme === COLOR_THEME.LIGHT ? (
            <SunIcon className="size-4" weight="light" />
          ) : nextTheme === COLOR_THEME.DARK ? (
            <MoonIcon className="size-4" weight="light" />
          ) : (
            <DesktopIcon className="size-4" weight="light" />
          ),
        perform: cycleThemeThenClose,
      },
    ];

    list.push({
      id: "paper-mode",
      name: "Cycle paper mode",
      icon: <NotebookIcon className="size-4" weight="light" />, // changed from Newspaper
      detail: currentPaperMode,
      perform: cyclePaperModeThenClose,
    });

    list.push({
      id: "editor-width",
      name: "Toggle editor width",
      icon: <ArrowsHorizontalIcon className="size-4" weight="light" />, // changed from Columns
      detail: currentEditorWidth,
      perform: toggleEditorWidthThenClose,
    });

    list.push({
      id: "font-family",
      name: "Change font",
      icon: <TextAaIcon className="size-4" weight="light" />, // changed from FileText
      detail: FONT_FAMILIES[fontFamily].displayValue,
      perform: cycleFont,
    });

    list.push({
      id: "focus-mode",
      name: "Toggle focus mode",
      icon: <CrosshairSimpleIcon className="size-4" weight="light" />,
      detail: focusMode,
      perform: toggleFocusModeThenClose,
    });
    list.push({
      id: "export-markdown",
      name: "Export markdown",
      icon: <FileIcon className="size-4" weight="light" />,
      perform: handleExportMarkdown,
    });

    if (editorView && formatterRef.current) {
      list.push({
        id: "format-document",
        name: "Format document",
        icon: <CodeBlockIcon className="size-4" weight="light" />,
        shortcut: "⌘S",
        perform: handleFormatDocument,
      });
    }

    if (editorView) {
      list.push({
        id: "insert-github-issues",
        name: "Create GitHub issue list (Public Repos)",
        icon: <GithubLogoIcon className="size-4" weight="light" />,
        perform: handleInsertGitHubIssues,
      });
    }

    list.push({
      id: "open-tasks",
      name: "Open task modal",
      icon: <CheckCircleIcon className="size-4" weight="light" />,
      perform: () => openHistoryTab(0),
    });

    list.push({
      id: "open-snapshots",
      name: "Open snapshot modal",
      icon: <FileIcon className="size-4" weight="light" />,
      perform: () => openHistoryTab(1),
    });

    list.push({
      id: "save-snapshot",
      name: "Save snapshot",
      icon: <FloppyDiskIcon className="size-4" weight="light" />,
      perform: handleSaveSnapshot,
    });
    list.push({
      id: "github-repo",
      name: "Go to Ephe GitHub Repo",
      icon: <LinkIcon className="size-4" weight="light" />,
      perform: goToGitHubRepo,
    });

    return list;
  };

  const commands = open ? commandsList() : [];

  return (
    <>
      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-scrim"
            onClick={(e) => {
              // Only close if clicking on the backdrop itself, not its children
              if (e.target === e.currentTarget) {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }
            }}
            aria-hidden="true"
          />

          <Command
            role="dialog"
            label="Command Menu"
            className="fixed top-[20%] left-1/2 z-50 w-[90vw] max-w-[640px] -translate-x-1/2 overflow-hidden rounded-xl bg-surface shadow-floating"
            onClick={(e) => {
              // Prevent clicks inside the command menu from closing it
              e.stopPropagation();
            }}
          >
            <div className="relative border-b border-divider">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <MagnifyingGlassIcon className="size-4" weight="thin" />
              </div>
              <Command.Input
                ref={inputRef}
                value={inputValue}
                onValueChange={setInputValue}
                placeholder="Type a command or search..."
                className="w-full border-none bg-transparent py-2.5 pr-3 pl-9 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:ring-0 dark:text-neutral-100 dark:placeholder:text-neutral-500" // focus:ring-0 でフォーカス時のリングを消去
              />
            </div>

            <Command.List
              ref={listRef}
              className="max-h-[min(60vh,350px)] scrollbar-thin scrollbar-thumb-neutral-200 scrollbar-track-transparent overflow-y-auto p-2 dark:scrollbar-thumb-neutral-700"
            >
              <Command.Empty className="py-6 text-center text-sm text-neutral-500 dark:text-neutral-400">
                No results found.
              </Command.Empty>

              {COMMAND_GROUPS.map(({ heading, ids }) => (
                <Command.Group
                  key={heading}
                  heading={heading}
                  className="mb-1 px-1 text-xs font-medium tracking-wider text-neutral-500 dark:text-neutral-400"
                >
                  {commands
                    .filter((command) => ids.has(command.id))
                    .map((command) => (
                      <Command.Item
                        key={command.id}
                        value={command.name}
                        onSelect={command.perform}
                        className="group mt-1 flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 text-sm text-neutral-900 transition-colors aria-selected:bg-primary-500/10 aria-selected:text-primary-600 dark:text-neutral-100 dark:aria-selected:bg-primary-500/20 dark:aria-selected:text-primary-400"
                      >
                        <div className="flex items-center gap-2">
                          <div className="flex size-5 flex-shrink-0 items-center justify-center rounded bg-neutral-100/80 text-neutral-900 transition-colors group-aria-selected:bg-primary-500/20 dark:bg-neutral-700/60 dark:text-neutral-100 dark:group-aria-selected:bg-primary-600/20">
                            {command.icon}
                          </div>
                          <span className="flex-grow truncate">
                            {command.name}
                            {command.detail && (
                              <span className="ml-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                                ({command.detail})
                              </span>
                            )}
                          </span>
                        </div>
                        {command.shortcut && (
                          <kbd
                            className={`${kbdClassName} hidden flex-shrink-0 text-xs text-neutral-500 select-none sm:inline-block`}
                          >
                            {command.shortcut}
                          </kbd>
                        )}
                      </Command.Item>
                    ))}
                </Command.Group>
              ))}
            </Command.List>

            <div className="flex items-center justify-between border-t border-divider px-3 py-2 text-xs text-neutral-500 dark:text-neutral-400">
              <div className="flex items-center gap-1">
                <kbd className={`${kbdClassName} text-neutral-600`}>⌘</kbd>
                <kbd className={`${kbdClassName} text-neutral-600`}>k</kbd>
                <span className="ml-1">to close</span>
              </div>
            </div>
          </Command>
        </>
      )}
    </>
  );
};
