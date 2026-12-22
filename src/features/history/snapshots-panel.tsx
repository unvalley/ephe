import type { Snapshot } from "../snapshots/snapshot-storage";
import { BUTTON_STYLES, formatDate, PanelMessage } from "./history-ui";

const getSnapshotLineEntries = (content: string) => {
  const lineOccurrences = new Map<string, number>();

  return content.split("\n").map((line) => {
    const occurrenceCount = (lineOccurrences.get(line) ?? 0) + 1;
    lineOccurrences.set(line, occurrenceCount);

    return {
      key: `${line}-${occurrenceCount}`,
      line,
    };
  });
};

type SnapshotPreviewProps = {
  snapshot: Snapshot;
  onRestore: () => void;
  onDelete: () => void;
};

const SnapshotPreview = ({ snapshot, onRestore, onDelete }: SnapshotPreviewProps) => (
  <div className="flex h-full flex-col">
    <div className="mb-4 flex items-center justify-between">
      <h4 className="text-md">{formatDate(snapshot.timestamp)}</h4>
      <div className="flex gap-x-2">
        <button type="button" onClick={onRestore} className={BUTTON_STYLES.primary}>
          Restore
        </button>
        <button type="button" onClick={onDelete} className={BUTTON_STYLES.danger}>
          Delete
        </button>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto rounded border border-neutral-200 bg-neutral-50 p-4 text-sm leading-6 text-gray-700 dark:border-neutral-600 dark:bg-primary-600 dark:text-gray-300">
      {getSnapshotLineEntries(snapshot.content).map(({ key, line }) => (
        <div key={`${snapshot.id}-${key}`} className={line.trim() === "" ? "h-4" : ""}>
          {line}
        </div>
      ))}
    </div>
  </div>
);

type SnapshotsPanelProps = {
  snapshots: Snapshot[];
  isLoading: boolean;
  selectedSnapshot: Snapshot | null;
  onSelect: (snapshot: Snapshot | null) => void;
  onRestore: (snapshot: Snapshot) => void;
  /** Both return whether the deletion succeeded. */
  onDelete: (id: string) => boolean;
  onDeleteAll: () => boolean;
};

export const SnapshotsPanel = ({
  snapshots,
  isLoading,
  selectedSnapshot,
  onSelect,
  onRestore,
  onDelete,
  onDeleteAll,
}: SnapshotsPanelProps) => {
  const handleDelete = (snapshot: Snapshot) => {
    if (!confirm("Are you sure you want to delete this snapshot?")) return;
    if (!onDelete(snapshot.id)) return;

    // Select the neighbour above, or the one below when the first was deleted
    const index = snapshots.findIndex((s) => s.id === snapshot.id);
    const nextIndex = index === 0 ? 1 : Math.max(index - 1, 0);
    onSelect(snapshots.length > 1 ? snapshots[nextIndex] : null);
  };

  const handleDeleteAll = () => {
    if (!confirm("Are you sure you want to delete all snapshots? This action cannot be undone.")) return;
    if (onDeleteAll()) onSelect(null);
  };

  return (
    <>
      {snapshots.length > 0 && (
        <div className="mb-4 flex justify-end">
          <button type="button" onClick={handleDeleteAll} className={BUTTON_STYLES.danger}>
            Delete All
          </button>
        </div>
      )}
      <div className="flex h-[60vh]">
        <div className="flex-1 overflow-y-auto border-r border-neutral-200 pr-4 dark:border-neutral-600">
          {snapshots.length === 0 ? (
            <PanelMessage>
              No snapshots found.
              <br />
              You can save a snapshot by{" "}
              <kbd className="rounded-md border border-neutral-200 bg-neutral-100 px-1 py-0.5 text-xs font-medium text-neutral-800 dark:border-neutral-600 dark:bg-neutral-700 dark:text-neutral-200">
                Cmd + Shift + s
              </kbd>{" "}
              on the editor.
            </PanelMessage>
          ) : isLoading ? (
            <PanelMessage>Loading snapshots…</PanelMessage>
          ) : selectedSnapshot ? (
            <SnapshotPreview
              snapshot={selectedSnapshot}
              onRestore={() => onRestore(selectedSnapshot)}
              onDelete={() => handleDelete(selectedSnapshot)}
            />
          ) : (
            <PanelMessage>No snapshot selected</PanelMessage>
          )}
        </div>
        {snapshots.length > 0 && (
          <div className="w-1/4 overflow-y-auto pl-4">
            {isLoading ? (
              <div className="py-10 text-center text-neutral-500 dark:text-neutral-400">Loading…</div>
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-600">
                {snapshots.map((snapshot) => (
                  <button
                    key={snapshot.id}
                    className={`w-full cursor-pointer px-2 py-3 text-left transition-colors ${
                      selectedSnapshot?.id === snapshot.id
                        ? "bg-neutral-100 dark:bg-neutral-700"
                        : "hover:bg-neutral-50 dark:hover:bg-neutral-700/30"
                    }`}
                    onClick={() => onSelect(snapshot)}
                    aria-label={`Select snapshot: ${formatDate(snapshot.timestamp)}`}
                    type="button"
                  >
                    <div className="flex flex-col">
                      <h5 className="truncate text-sm">{formatDate(snapshot.timestamp)}</h5>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};
