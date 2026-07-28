import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "crypto";
import { CreateJobDto } from "./dto/create-job.dto";
import { JobStore } from "./job.store";
import { Job, JobSummary, UrlResult } from "./types";
import { UrlCheckerService } from "./url-checker.service";

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly jobStore: JobStore,
    private readonly urlChecker: UrlCheckerService
  ) {}

  create(dto: CreateJobDto): { jobId: string } {
    const normalized = dto.urls.map((url) => url.trim());

    const job = this.jobStore.create({
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      status: "pending",
      urls: normalized.map((url) => ({
        url,
        status: "pending" as const,
      })),
    });

    void this.urlChecker.processJob(job.id).catch((err) => {
      this.logger.error(`Job ${job.id} failed`, err);
      this.jobStore.update(job.id, (j) => {
        if (j.status === "pending" || j.status === "in_progress") {
          j.status = "failed";
        }
      });
    });

    return { jobId: job.id };
  }

  findAll(): JobSummary[] {
    return this.jobStore.list().map((job) => this.toSummary(job));
  }

  findOne(id: string): Job {
    const job = this.jobStore.get(id);
    if (!job) {
      throw new NotFoundException({ error: "job not found" });
    }
    return job;
  }

  cancel(id: string): Job {
    const job = this.jobStore.get(id);
    if (!job) {
      throw new NotFoundException({ error: "job not found" });
    }

    if (
      job.status === "completed" ||
      job.status === "failed" ||
      job.status === "cancelled"
    ) {
      throw new ConflictException({
        error: `job already ${job.status}`,
        job,
      });
    }

    const cancelled = this.urlChecker.cancelJob(id);
    if (!cancelled) {
      throw new NotFoundException({ error: "job not found" });
    }
    return cancelled;
  }

  private toSummary(job: {
    id: string;
    createdAt: string;
    status: JobSummary["status"];
    urls: UrlResult[];
  }): JobSummary {
    return {
      id: job.id,
      createdAt: job.createdAt,
      status: job.status,
      totalUrls: job.urls.length,
      successCount: job.urls.filter((u) => u.status === "success").length,
      errorCount: job.urls.filter((u) => u.status === "error").length,
    };
  }
}
