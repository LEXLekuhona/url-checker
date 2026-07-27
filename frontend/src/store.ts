import { create } from "zustand";
import { api } from "./api";
import type { Job, JobSummary } from "./types";

const TERMINAL: Job["status"][] = ["completed", "cancelled", "failed"];

interface AppState {
  jobs: JobSummary[];
  activeJobId: string | null;
  activeJob: Job | null;
  jobsLoading: boolean;
  detailLoading: boolean;
  creating: boolean;
  cancelling: boolean;
  error: string | null;
  pollGeneration: number;
  fetchJobs: () => Promise<void>;
  createJob: (urls: string[]) => Promise<void>;
  selectJob: (id: string) => Promise<void>;
  cancelActiveJob: () => Promise<void>;
  startPolling: (jobId: string) => void;
  stopPolling: () => void;
  clearError: () => void;
}

let pollTimer: ReturnType<typeof setTimeout> | null = null;

function clearPollTimer() {
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  jobs: [],
  activeJobId: null,
  activeJob: null,
  jobsLoading: false,
  detailLoading: false,
  creating: false,
  cancelling: false,
  error: null,
  pollGeneration: 0,

  clearError: () => set({ error: null }),

  stopPolling: () => {
    clearPollTimer();
    set((state) => ({ pollGeneration: state.pollGeneration + 1 }));
  },

  fetchJobs: async () => {
    set({ jobsLoading: true, error: null });
    try {
      const jobs = await api.listJobs();
      set({ jobs, jobsLoading: false });
    } catch (err) {
      set({
        jobsLoading: false,
        error: err instanceof Error ? err.message : "Failed to load jobs",
      });
    }
  },

  createJob: async (urls: string[]) => {
    set({ creating: true, error: null });
    try {
      get().stopPolling();
      const { jobId } = await api.createJob(urls);
      await get().fetchJobs();
      await get().selectJob(jobId);
      set({ creating: false });
    } catch (err) {
      set({
        creating: false,
        error: err instanceof Error ? err.message : "Failed to create job",
      });
    }
  },

  selectJob: async (id: string) => {
    get().stopPolling();
    set({
      activeJobId: id,
      detailLoading: true,
      error: null,
      activeJob: null,
    });

    try {
      const job = await api.getJob(id);
      const { activeJobId } = get();
      if (activeJobId !== id) return;

      set({ activeJob: job, detailLoading: false });
      if (!TERMINAL.includes(job.status)) {
        get().startPolling(id);
      }
    } catch (err) {
      const { activeJobId } = get();
      if (activeJobId !== id) return;
      set({
        detailLoading: false,
        error: err instanceof Error ? err.message : "Failed to load job",
      });
    }
  },

  startPolling: (jobId: string) => {
    clearPollTimer();
    const generation = get().pollGeneration;

    const tick = async () => {
      const state = get();
      if (state.pollGeneration !== generation) return;
      if (state.activeJobId !== jobId) return;

      try {
        const job = await api.getJob(jobId);
        const latest = get();
        if (latest.pollGeneration !== generation) return;
        if (latest.activeJobId !== jobId) return;

        set({ activeJob: job });
        await latest.fetchJobs();

        if (TERMINAL.includes(job.status)) {
          clearPollTimer();
          return;
        }
      } catch (err) {
        const latest = get();
        if (latest.pollGeneration !== generation) return;
        if (latest.activeJobId !== jobId) return;
        set({
          error: err instanceof Error ? err.message : "Polling failed",
        });
      }

      pollTimer = setTimeout(() => {
        void tick();
      }, 1500);
    };

    pollTimer = setTimeout(() => {
      void tick();
    }, 1500);
  },

  cancelActiveJob: async () => {
    const { activeJobId } = get();
    if (!activeJobId) return;

    set({ cancelling: true, error: null });
    try {
      const job = await api.cancelJob(activeJobId);
      const { activeJobId: currentId } = get();
      if (currentId !== activeJobId) {
        set({ cancelling: false });
        return;
      }

      set({ activeJob: job, cancelling: false });
      await get().fetchJobs();
      get().stopPolling();
    } catch (err) {
      set({
        cancelling: false,
        error: err instanceof Error ? err.message : "Failed to cancel job",
      });
    }
  },
}));
