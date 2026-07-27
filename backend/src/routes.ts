import { Router, Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { jobStore } from "./store";
import { cancelJob, processJob } from "./urlChecker";
import { JobSummary, UrlResult } from "./types";

const router = Router();

function isValidUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function toSummary(job: {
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

router.post("/jobs", (req: Request, res: Response) => {
  const urls = req.body?.urls;

  if (!Array.isArray(urls) || urls.length === 0) {
    res.status(400).json({ error: "urls must be a non-empty array" });
    return;
  }

  if (!urls.every((u) => typeof u === "string" && u.trim().length > 0)) {
    res.status(400).json({ error: "each url must be a non-empty string" });
    return;
  }

  const normalized = urls.map((u: string) => u.trim());
  const invalid = normalized.filter((u) => !isValidUrl(u));
  if (invalid.length > 0) {
    res.status(400).json({
      error: "invalid urls",
      invalid,
    });
    return;
  }

  const job = jobStore.create({
    id: uuidv4(),
    createdAt: new Date().toISOString(),
    status: "pending",
    urls: normalized.map((url) => ({
      url,
      status: "pending" as const,
    })),
  });

  void processJob(job.id).catch((err) => {
    console.error(`Job ${job.id} failed:`, err);
    jobStore.update(job.id, (j) => {
      if (j.status === "pending" || j.status === "in_progress") {
        j.status = "failed";
      }
    });
  });

  res.status(201).json({ jobId: job.id });
});

router.get("/jobs", (_req: Request, res: Response) => {
  const jobs = jobStore.list().map(toSummary);
  res.json(jobs);
});

router.get("/jobs/:id", (req: Request, res: Response) => {
  const id = String(req.params.id);
  const job = jobStore.get(id);
  if (!job) {
    res.status(404).json({ error: "job not found" });
    return;
  }
  res.json(job);
});

router.delete("/jobs/:id", (req: Request, res: Response) => {
  const id = String(req.params.id);
  const job = jobStore.get(id);
  if (!job) {
    res.status(404).json({ error: "job not found" });
    return;
  }

  if (
    job.status === "completed" ||
    job.status === "failed" ||
    job.status === "cancelled"
  ) {
    res.status(409).json({
      error: `job already ${job.status}`,
      job,
    });
    return;
  }

  const cancelled = cancelJob(job.id);
  res.json(cancelled);
});

export default router;
