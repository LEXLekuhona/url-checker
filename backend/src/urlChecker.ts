import { Job } from "./types";
import { jobStore } from "./store";

const MAX_CONCURRENCY = 5;
const HEAD_TIMEOUT_MS = 15_000;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelayMs(): number {
  return Math.floor(Math.random() * 10_001);
}

async function checkUrl(
  url: string
): Promise<{ httpStatus?: number; error?: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), HEAD_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
    });
    return { httpStatus: response.status };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === "AbortError"
          ? "Request timed out"
          : err.message
        : "Unknown error";
    return { error: message };
  } finally {
    clearTimeout(timeout);
  }
}

function markPendingAsCancelled(job: Job): void {
  for (const item of job.urls) {
    if (item.status === "pending") {
      item.status = "cancelled";
    }
  }
}

function finalizeJob(job: Job): void {
  if (job.status === "cancelled") {
    markPendingAsCancelled(job);
    return;
  }

  const remaining = job.urls.some(
    (u) => u.status === "pending" || u.status === "in_progress"
  );
  if (remaining) return;

  const allCancelled = job.urls.every((u) => u.status === "cancelled");
  if (allCancelled) {
    job.status = "cancelled";
    return;
  }

  const anySuccess = job.urls.some((u) => u.status === "success");
  const anyError = job.urls.some((u) => u.status === "error");

  if (!anySuccess && anyError) {
    job.status = "failed";
  } else {
    job.status = "completed";
  }
}

export async function processJob(jobId: string): Promise<void> {
  const job = jobStore.get(jobId);
  if (!job || job.status === "cancelled") return;

  job.status = "in_progress";

  let cursor = 0;
  let active = 0;

  await new Promise<void>((resolve) => {
    const maybeDone = () => {
      const current = jobStore.get(jobId);
      if (!current) {
        resolve();
        return;
      }

      if (current.status === "cancelled") {
        markPendingAsCancelled(current);
        if (active === 0) resolve();
        return;
      }

      finalizeJob(current);

      const isTerminal =
        current.status === "completed" || current.status === "failed";

      if (active === 0 && (isTerminal || cursor >= current.urls.length)) {
        finalizeJob(current);
        resolve();
      }
    };

    const pump = () => {
      const current = jobStore.get(jobId);
      if (!current) {
        resolve();
        return;
      }

      if (current.status === "cancelled") {
        markPendingAsCancelled(current);
        if (active === 0) resolve();
        return;
      }

      while (active < MAX_CONCURRENCY && cursor < current.urls.length) {
        const index = cursor++;
        const item = current.urls[index];
        if (item.status !== "pending") continue;

        active += 1;
        item.status = "in_progress";
        item.startedAt = new Date().toISOString();

        void (async () => {
          const result = await checkUrl(item.url);
          await delay(randomDelayMs());

          const latest = jobStore.get(jobId);
          if (!latest) {
            active -= 1;
            if (active === 0) resolve();
            return;
          }

          const target = latest.urls[index];
          target.finishedAt = new Date().toISOString();
          if (target.startedAt) {
            target.durationMs =
              new Date(target.finishedAt).getTime() -
              new Date(target.startedAt).getTime();
          }

          if (result.error) {
            target.status = "error";
            target.error = result.error;
            if (result.httpStatus !== undefined) {
              target.httpStatus = result.httpStatus;
            }
          } else {
            target.status = "success";
            target.httpStatus = result.httpStatus;
          }

          active -= 1;
          finalizeJob(latest);

          if (latest.status === "cancelled") {
            markPendingAsCancelled(latest);
            if (active === 0) resolve();
            else pump();
            return;
          }

          if (
            latest.status === "completed" ||
            latest.status === "failed"
          ) {
            if (active === 0) resolve();
            else pump();
            return;
          }

          pump();
        })();
      }

      maybeDone();
    };

    pump();
  });
}

export function cancelJob(jobId: string): Job | undefined {
  return jobStore.update(jobId, (job) => {
    if (
      job.status === "completed" ||
      job.status === "failed" ||
      job.status === "cancelled"
    ) {
      return;
    }

    job.status = "cancelled";
    markPendingAsCancelled(job);
  });
}
