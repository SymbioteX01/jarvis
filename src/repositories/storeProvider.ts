import { Platform } from 'react-native';
import { IDataStore } from './interfaces';
import { IndexedDbDataStore } from './indexedDbStore';
import { MemoryDataStore } from './memoryStore';
import { SqliteDataStore } from './sqliteStore';

let storeSingleton: IDataStore | null = null;

/**
 * Returns the platform-appropriate operational data store:
 * - Android / iOS: Expo SQLite
 * - Web: IndexedDB
 * - Node / Test fallback: MemoryDataStore
 */
export async function getDataStore(): Promise<IDataStore> {
  if (storeSingleton) {
    return storeSingleton;
  }

  if (Platform.OS === 'web') {
    if (typeof indexedDB !== 'undefined') {
      storeSingleton = new IndexedDbDataStore();
    } else {
      storeSingleton = new MemoryDataStore();
    }
    await storeSingleton.init();
    return storeSingleton;
  }

  try {
    const sqlite = new SqliteDataStore();
    await sqlite.init();
    storeSingleton = sqlite;
  } catch (err) {
    console.warn('SQLite init failed, falling back to MemoryDataStore:', err);
    storeSingleton = new MemoryDataStore();
    await storeSingleton.init();
  }

  return storeSingleton;
}

export function setDataStoreForTesting(store: IDataStore | null): void {
  storeSingleton = store;
}
