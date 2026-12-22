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
import { Fragment, useEffect, useState } from "react";
import type { Snapshot } from "../snapshots/snapshot-storage";
import { BUTTON_STYLES } from "./history-ui";
import { SnapshotsPanel } from "./snapshots-panel";
import { TasksPanel } from "./tasks-panel";
import { useHistoryData } from "./use-history-data";

type HistoryModalProps = {
  isOpen: boolean;
  onClose: () => void;
  initialTabIndex?: number;
};

const tabClassName = ({ selected }: { selected: boolean }) =>
  `rounded-md px-2 py-1 transition-colors ${selected ? "" : "text-neutral-300 dark:text-neutral-500"}`;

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
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-scrim" />
        </TransitionChild>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <TransitionChild
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <DialogPanel className="w-full max-w-5xl overflow-hidden rounded-xl bg-surface p-6 text-left align-middle shadow-floating transition-all">
                <div className="mt-4">
                  <TabGroup key={initialTabIndex} defaultIndex={initialTabIndex}>
                    <TabList className="flex gap-x-1">
                      <Tab className={tabClassName}>Tasks</Tab>
                      <div className="flex items-center text-neutral-400 dark:text-neutral-500">/</div>
                      <Tab className={tabClassName}>Snapshots</Tab>
                    </TabList>
                    <TabPanels className="mt-2">
                      <TabPanel className="p-3">
                        <TasksPanel
                          tasks={tasks}
                          isLoading={isLoading}
                          onDelete={handleDeleteTask}
                          onDeleteAll={handleDeleteAllTasks}
                        />
                      </TabPanel>
                      <TabPanel className="p-3">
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
                </div>

                <div className="mt-6 flex justify-end">
                  <button type="button" className={BUTTON_STYLES.close} onClick={onClose}>
                    Close
                  </button>
                </div>
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};
