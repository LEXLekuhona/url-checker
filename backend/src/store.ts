import { Job } from "./types";

const jobs = new Map<string, Job>();

export const jobStore = {
  create(job: Job): Job {
    jobs.set(job.id, job);
    return job;
  },

  get(id: string): Job | undefined {
    return jobs.get(id);
  },

  list(): Job[] {
    return Array.from(jobs.values()).sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  update(id: string, updater: (job: Job) => void): Job | undefined {
    const job = jobs.get(id);
    if (!job) return undefined;
    updater(job);
    return job;
  },
};
