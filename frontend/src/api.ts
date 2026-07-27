import type { Job, JobSummary } from "./types";

const API_BASE = import.meta.env.VITE_API_URL ?? "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof data?.error === "string" ? data.error : `Request failed (${response.status})`;
    throw new Error(message);
  }

  return data as T;
}

export const api = {
  createJob(urls: string[]): Promise<{ jobId: string }> {
    return request("/jobs", {
      method: "POST",
      body: JSON.stringify({ urls }),
    });
  },

  listJobs(): Promise<JobSummary[]> {
    return request("/jobs");
  },

  getJob(id: string): Promise<Job> {
    return request(`/jobs/${id}`);
  },

  cancelJob(id: string): Promise<Job> {
    return request(`/jobs/${id}`, { method: "DELETE" });
  },
};
