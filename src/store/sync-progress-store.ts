import { create } from 'zustand';

import type { SyncProgress } from '@/features/breeds/queries/catalog-query';

type SyncProgressState = {
  /** Pages fetched so far in the running sync; `null` when idle. Transient UI state. */
  readonly progress: SyncProgress | null;
  setProgress(progress: SyncProgress | null): void;
};

export const useSyncProgressStore = create<SyncProgressState>()((set) => ({
  progress: null,
  setProgress: (progress) => set({ progress }),
}));
