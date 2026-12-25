import type { ReactNode } from "react";

// What the two panels of the history modal share

const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export const formatDate = (dateString: string) => dateFormat.format(new Date(dateString));

export const BUTTON_STYLES = {
  primary:
    "rounded-full bg-neutral-100 px-3 py-1.5 text-[13px] transition-colors hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-neutral-300 focus-visible:outline-none dark:bg-white/10 dark:hover:bg-white/15 dark:focus-visible:ring-neutral-600",
  /** Deleting is never the point of the dialog, so it stays muted and turns red only under the pointer. */
  danger:
    "rounded-full px-3 py-1.5 text-[13px] text-neutral-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:ring-2 focus-visible:ring-neutral-300 focus-visible:outline-none dark:text-neutral-400 dark:hover:bg-red-900/30 dark:hover:text-red-300 dark:focus-visible:ring-neutral-600",
} as const;

/** Stands in for a panel's content while there is none to show. */
export const PanelMessage = ({ children }: { children: ReactNode }) => (
  <div className="flex h-full items-center justify-center">
    <div className="text-center text-sm leading-6 text-neutral-500 dark:text-neutral-400">{children}</div>
  </div>
);

type PanelFooterProps = { count: number; noun: string; onDeleteAll: () => void; notice?: ReactNode };

/** How much a panel holds, or for a while a `notice` in its place, and the way to clear it, away from the rows. */
export const PanelFooter = ({ count, noun, onDeleteAll, notice }: PanelFooterProps) => (
  <div className="mt-3 flex h-12 items-center justify-between gap-3 border-t border-divider pt-2 pl-3 text-xs text-neutral-500 dark:text-neutral-400">
    <div role="status" className="flex min-w-0 items-center tabular-nums">
      {notice ?? (count > 0 && `${count} ${count === 1 ? noun : `${noun}s`}`)}
    </div>
    {count > 0 && (
      <button type="button" onClick={onDeleteAll} className={`${BUTTON_STYLES.danger} shrink-0`}>
        Delete All
      </button>
    )}
  </div>
);
