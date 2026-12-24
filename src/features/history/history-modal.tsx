import {
  Dialog,
  DialogPanel,
  Tab,
  TabGroup,
  TabList,
  TabPanel,
  TabPanels,
  Transition,
  TransitionChild,
} from "@headlessui/react";
import { XIcon } from "@phosphor-icons/react";
import { Fragment, useEffect, useState } from "react";
import type { Snapshot } from "../snapshots/snapshot-storage";
import { SnapshotsPanel } from "./snapshots-panel";
import { TasksPanel } from "./tasks-panel";
import { useHistoryData } from "./use-history-data";

type HistoryModalProps = {
  isOpen: boolean;
  onClose: () => void;
  initialTabIndex?: number;
};

const tabClassName = ({ selected }: { selected: boolean }) =>
  `rounded px-1.5 py-1 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-neutral-300 focus-visible:outline-none dark:focus-visible:ring-neutral-600 ${
    selected
      ? "font-medium text-neutral-900 dark:text-neutral-50"
      : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50"
  }`;

export const HistoryModal = ({ isOpen, onClose, initialTabIndex = 0 }: HistoryModalProps) => {
  const [selectedSnapshot, setSelectedSnapshot] = useState<Snapshot | null>(null);
  const {
    snapshots,
    tasks,
    isLoading,
    handleRestoreSnapshot,
    handleDeleteSnapshot,
    handleDeleteAllSnapshots,
    handleDeleteTask,
    handleRestoreTask,
    handleDeleteAllTasks,
  } = useHistoryData(isOpen);

  useEffect(() => {
    if (isOpen && snapshots.length > 0 && !selectedSnapshot) {
      setSelectedSnapshot(snapshots[0]);
    }
  }, [isOpen, snapshots, selectedSnapshot]);

  const handleRestore = (snapshot: Snapshot) => {
    handleRestoreSnapshot(snapshot);
    onClose();
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-out duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-scrim" />
        </TransitionChild>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <TransitionChild
              as={Fragment}
              enter="ease-out-expo duration-200"
              enterFrom="opacity-0 translate-y-1.5 scale-[0.98]"
              enterTo="opacity-100 translate-y-0 scale-100"
              leave="ease-out duration-150"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-[0.98]"
            >
              <DialogPanel className="w-full max-w-3xl overflow-hidden rounded-xl bg-surface p-2 text-left align-middle text-neutral-950 shadow-floating transition-[opacity,translate,scale] dark:text-neutral-50">
                <TabGroup key={initialTabIndex} defaultIndex={initialTabIndex}>
                  <div className="flex items-center justify-between py-1 pr-1 pl-1.5">
                    <TabList className="flex items-center gap-x-1">
                      <Tab className={tabClassName}>Tasks</Tab>
                      <div className="text-sm text-neutral-300 dark:text-neutral-600">/</div>
                      <Tab className={tabClassName}>Snapshots</Tab>
                    </TabList>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close"
                      className="flex size-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-neutral-300 focus-visible:outline-none dark:text-neutral-400 dark:hover:bg-white/10 dark:focus-visible:ring-neutral-600"
                    >
                      <XIcon className="size-4" />
                    </button>
                  </div>
                  <TabPanels className="mt-1">
                    <TabPanel className="focus:outline-none">
                      <TasksPanel
                        tasks={tasks}
                        isLoading={isLoading}
                        onDelete={handleDeleteTask}
                        onRestore={handleRestoreTask}
                        onDeleteAll={handleDeleteAllTasks}
                      />
                    </TabPanel>
                    <TabPanel className="focus:outline-none">
                      <SnapshotsPanel
                        snapshots={snapshots}
                        isLoading={isLoading}
                        selectedSnapshot={selectedSnapshot}
                        onSelect={setSelectedSnapshot}
                        onRestore={handleRestore}
                        onDelete={handleDeleteSnapshot}
                        onDeleteAll={handleDeleteAllSnapshots}
                      />
                    </TabPanel>
                  </TabPanels>
                </TabGroup>
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};
