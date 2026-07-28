import { Injectable, Logger } from "@nestjs/common";
import { Job } from "./types";
import { JobStore } from "./job.store";

const MAX_CONCURRENCY = 5;
const HEAD_TIMEOUT_MS = 15_000;

@Injectable()
export class UrlCheckerService {
  private readonly logger = new Logger(UrlCheckerService.name);

  constructor(private readonly jobStore: JobStore) {}

  async processJob(jobId: string): Promise<void> {
    const job = this.jobStore.get(jobId);
    if (!job || job.status === "cancelled") return;

    job.status = "in_progress";

    let cursor = 0;
    let active = 0;

    await new Promise<void>((resolve) => {
      const maybeDone = () => {
        const current = this.jobStore.get(jobId);
        if (!current) {
          resolve();
          return;
        }

        if (current.status === "cancelled") {
          this.markPendingAsCancelled(current);
          if (active === 0) resolve();
          return;
        }

        this.finalizeJob(current);

        const isTerminal =
          current.status === "completed" || current.status === "failed";

        if (active === 0 && (isTerminal || cursor >= current.urls.length)) {
          this.finalizeJob(current);
          resolve();
        }
      };

      const pump = () => {
        const current = this.jobStore.get(jobId);
        if (!current) {
          resolve();
          return;
        }

        if (current.status === "cancelled") {
          this.markPendingAsCancelled(current);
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
            const result = await this.checkUrl(item.url);
            await this.delay(this.randomDelayMs());

            const latest = this.jobStore.get(jobId);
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
            this.finalizeJob(latest);

            if (latest.status === "cancelled") {
              this.markPendingAsCancelled(latest);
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
          })().catch((err) => {
            this.logger.error(`URL worker failed for job ${jobId}`, err);
            active -= 1;
            pump();
          });
        }

        maybeDone();
      };

      pump();
    });
  }

  cancelJob(jobId: string): Job | undefined {
    return this.jobStore.update(jobId, (job) => {
      if (
        job.status === "completed" ||
        job.status === "failed" ||
        job.status === "cancelled"
      ) {
        return;
      }

      job.status = "cancelled";
      this.markPendingAsCancelled(job);
    });
  }

  private markPendingAsCancelled(job: Job): void {
    for (const item of job.urls) {
      if (item.status === "pending") {
        item.status = "cancelled";
      }
    }
  }

  private finalizeJob(job: Job): void {
    if (job.status === "cancelled") {
      this.markPendingAsCancelled(job);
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

  private async checkUrl(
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

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private randomDelayMs(): number {
    return Math.floor(Math.random() * 10_001);
  }
}
