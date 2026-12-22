export type StorageProvider = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

type DateFilter = {
  year?: number;
  month?: number;
  day?: number;
};

export type ItemStorage<T> = {
  getAll: () => T[];
  save: (item: T) => void;
  deleteById: (id: string) => void;
  deleteWhere: (shouldDelete: (item: T) => boolean) => void;
  deleteAll: () => void;
  getByDate: (filter?: DateFilter) => Record<string, T[]>;
};

// Create browser local storage provider
const createBrowserLocalStorage = (): StorageProvider => ({
  getItem: (key: string): string | null => localStorage.getItem(key),
  setItem: (key: string, value: string): void => localStorage.setItem(key, value),
});

// Pure utility functions for date handling
export const formatDateKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

type DatedItem = { timestamp?: string; completedAt?: string };

const getItemDate = (item: DatedItem): string => item.timestamp || item.completedAt || "";

const filterItemsByDate = <T extends DatedItem>(items: T[], filter?: DateFilter): T[] => {
  if (!filter) return items;

  return items.filter((item) => {
    const dateStr = getItemDate(item);

    if (!dateStr) return false;

    const date = new Date(dateStr);
    const itemYear = date.getFullYear();
    const itemMonth = date.getMonth() + 1; // JavaScript months are 0-indexed
    const itemDay = date.getDate();

    // Apply filters
    if (filter.year && itemYear !== filter.year) return false;
    if (filter.month && itemMonth !== filter.month) return false;
    if (filter.day && itemDay !== filter.day) return false;

    return true;
  });
};

const groupItemsByDate = <T extends DatedItem>(items: T[]): Record<string, T[]> => {
  const itemsByDate: Record<string, T[]> = {};

  for (const item of items) {
    const dateStr = getItemDate(item);

    if (!dateStr) continue;

    const date = new Date(dateStr);
    const localDateStr = formatDateKey(date);

    if (!itemsByDate[localDateStr]) {
      itemsByDate[localDateStr] = [];
    }
    itemsByDate[localDateStr].push(item);
  }

  return itemsByDate;
};

// Generic storage factory function
export const createStorage = <T extends { id: string } & DatedItem>(
  storage: StorageProvider,
  storageKey: string,
): ItemStorage<T> => {
  const getAll = (): T[] => {
    try {
      const itemsJson = storage.getItem(storageKey);
      return itemsJson ? JSON.parse(itemsJson) : [];
    } catch (error) {
      console.error(`Error retrieving items from ${storageKey}:`, error);
      return [];
    }
  };

  const save = (item: T): void => {
    try {
      storage.setItem(storageKey, JSON.stringify([item, ...getAll()]));
    } catch (error) {
      console.error(`Error saving item to ${storageKey}:`, error);
    }
  };

  const deleteWhere = (shouldDelete: (item: T) => boolean): void => {
    try {
      const remainingItems = getAll().filter((item) => !shouldDelete(item));
      storage.setItem(storageKey, JSON.stringify(remainingItems));
    } catch (error) {
      console.error(`Error deleting items from ${storageKey}:`, error);
    }
  };

  const deleteById = (id: string): void => deleteWhere((item) => item.id === id);

  const deleteAll = (): void => {
    try {
      storage.setItem(storageKey, JSON.stringify([]));
    } catch (error) {
      console.error(`Error purging items from ${storageKey}:`, error);
    }
  };

  const getByDate = (filter?: DateFilter): Record<string, T[]> => groupItemsByDate(filterItemsByDate(getAll(), filter));

  return {
    getAll,
    save,
    deleteById,
    deleteWhere,
    deleteAll,
    getByDate,
  };
};

// Create singleton instances for the app to use
export const defaultStorageProvider = createBrowserLocalStorage();
