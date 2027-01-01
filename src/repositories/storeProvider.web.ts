import { IDataStore } from './interfaces';
import { IndexedDbDataStore } from './indexedDbStore';
import { MemoryDataStore } from './memoryStore';

let storeSingleton: IDataStore | null = null;

/**
 * Web-specific data store provider using IndexedDB (no expo-sqlite import on web).
 */
export async function getDataStore(): Promise<IDataStore> {
  if (storeSingleton) {
    return storeSingleton;
  }

  if (typeof indexedDB !== 'undefined') {
    storeSingleton = new IndexedDbDataStore();
  } else {
    storeSingleton = new MemoryDataStore();
  }

  await storeSingleton.init();
  return storeSingleton;
}

export function setDataStoreForTesting(store: IDataStore | null): void {
  storeSingleton = store;
}
