import { useAppStore } from "../store";
import type { JobStatus } from "../types";

function statusClass(status: JobStatus): string {
  return `badge badge-${status}`;
}

export function JobList() {
  const jobs = useAppStore((s) => s.jobs);
  const activeJobId = useAppStore((s) => s.activeJobId);
  const jobsLoading = useAppStore((s) => s.jobsLoading);
  const selectJob = useAppStore((s) => s.selectJob);

  return (
    <section className="panel">
      <h2>Список заданий</h2>
      {jobsLoading && jobs.length === 0 ? (
        <p className="muted">Загрузка…</p>
      ) : jobs.length === 0 ? (
        <p className="muted">Пока нет заданий</p>
      ) : (
        <ul className="job-list">
          {jobs.map((job) => (
            <li key={job.id}>
              <button
                type="button"
                className={`job-item ${activeJobId === job.id ? "active" : ""}`}
                onClick={() => void selectJob(job.id)}
              >
                <div className="job-item-top">
                  <code className="job-id">{job.id.slice(0, 8)}</code>
                  <span className={statusClass(job.status)}>{job.status}</span>
                </div>
                <div className="job-item-meta">
                  <span>{new Date(job.createdAt).toLocaleString()}</span>
                  <span>
                    ✓ {job.successCount} / ✗ {job.errorCount} / {job.totalUrls} URL
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
