import { create } from 'zustand';
import { ConnectivityState } from '@/types';

interface ConnectivityStore {
  status: ConnectivityState;
  manualOfflineMode: boolean;
  lastSyncedAt: string | null;
  pendingSyncCount: number;
  lastSyncError: string | null;

  setStatus: (status: ConnectivityState) => void;
  setManualOfflineMode: (enabled: boolean) => void;
  setSyncStats: (stats: {
    lastSyncedAt?: string | null;
    pendingSyncCount?: number;
    lastSyncError?: string | null;
  }) => void;
}

export const useConnectivityStore = create<ConnectivityStore>((set, get) => ({
  status: 'ONLINE',
  manualOfflineMode: false,
  lastSyncedAt: null,
  pendingSyncCount: 0,
  lastSyncError: null,

  setStatus: (status) => {
    if (get().manualOfflineMode && status === 'ONLINE') {
      set({ status: 'OFFLINE' });
      return;
    }
    set({ status });
  },

  setManualOfflineMode: (enabled) => {
    set({
      manualOfflineMode: enabled,
      status: enabled ? 'OFFLINE' : 'RECONNECTING',
    });
  },

  setSyncStats: (stats) =>
    set((prev) => ({
      lastSyncedAt: stats.lastSyncedAt !== undefined ? stats.lastSyncedAt : prev.lastSyncedAt,
      pendingSyncCount:
        stats.pendingSyncCount !== undefined ? stats.pendingSyncCount : prev.pendingSyncCount,
      lastSyncError: stats.lastSyncError !== undefined ? stats.lastSyncError : prev.lastSyncError,
    })),
}));
