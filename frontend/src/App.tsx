import { useEffect } from "react";
import { CreateJobForm } from "./components/CreateJobForm";
import { JobDetails } from "./components/JobDetails";
import { JobList } from "./components/JobList";
import { useAppStore } from "./store";
import "./App.css";

function App() {
  const fetchJobs = useAppStore((s) => s.fetchJobs);
  const error = useAppStore((s) => s.error);
  const clearError = useAppStore((s) => s.clearError);

  useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  return (
    <div className="app">
      <header className="hero">
        <p className="brand">URL Checker</p>
        <h1>Асинхронная проверка списка URL</h1>
        <p className="lede">
          Создавайте задания, следите за прогрессом и отменяйте незавершённые проверки.
        </p>
      </header>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={clearError}>
            Закрыть
          </button>
        </div>
      )}

      <main className="layout">
        <div className="column">
          <CreateJobForm />
          <JobList />
        </div>
        <div className="column">
          <JobDetails />
        </div>
      </main>
    </div>
  );
}

export default App;
