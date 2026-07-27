import { useAppStore } from "../store";
import type { JobStatus, UrlStatus } from "../types";

function badge(status: JobStatus | UrlStatus): string {
  return `badge badge-${status}`;
}

export function JobDetails() {
  const activeJob = useAppStore((s) => s.activeJob);
  const detailLoading = useAppStore((s) => s.detailLoading);
  const cancelling = useAppStore((s) => s.cancelling);
  const cancelActiveJob = useAppStore((s) => s.cancelActiveJob);

  if (detailLoading) {
    return (
      <section className="panel">
        <h2>Детали задания</h2>
        <p className="muted">Загрузка…</p>
      </section>
    );
  }

  if (!activeJob) {
    return (
      <section className="panel">
        <h2>Детали задания</h2>
        <p className="muted">Выберите задание из списка или создайте новое</p>
      </section>
    );
  }

  const processed = activeJob.urls.filter((u) =>
    ["success", "error", "cancelled"].includes(u.status)
  ).length;
  const total = activeJob.urls.length;
  const canCancel = ["pending", "in_progress"].includes(activeJob.status);

  return (
    <section className="panel">
      <div className="details-header">
        <div>
          <h2>Детали задания</h2>
          <p className="muted">
            <code>{activeJob.id}</code>
          </p>
        </div>
        {canCancel && (
          <button
            type="button"
            className="danger"
            disabled={cancelling}
            onClick={() => void cancelActiveJob()}
          >
            {cancelling ? "Отмена…" : "Отменить задание"}
          </button>
        )}
      </div>

      <div className="progress-row">
        <span className={badge(activeJob.status)}>{activeJob.status}</span>
        <span>
          {processed} из {total} обработано
        </span>
      </div>

      <div className="progress-bar" aria-hidden>
        <div
          className="progress-fill"
          style={{ width: `${total === 0 ? 0 : (processed / total) * 100}%` }}
        />
      </div>

      <ul className="url-list">
        {activeJob.urls.map((item, index) => (
          <li key={`${item.url}-${index}`} className="url-item">
            <div className="url-top">
              <a href={item.url} target="_blank" rel="noreferrer">
                {item.url}
              </a>
              <span className={badge(item.status)}>{item.status}</span>
            </div>
            <div className="url-meta">
              {item.httpStatus !== undefined && <span>HTTP {item.httpStatus}</span>}
              {item.error && <span className="error-text">{item.error}</span>}
              {item.durationMs !== undefined && (
                <span>{(item.durationMs / 1000).toFixed(1)}s</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
