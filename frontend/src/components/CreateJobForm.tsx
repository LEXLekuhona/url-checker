import { useState, type FormEvent } from "react";
import { useAppStore } from "../store";

export function CreateJobForm() {
  const [text, setText] = useState("");
  const creating = useAppStore((s) => s.creating);
  const createJob = useAppStore((s) => s.createJob);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const urls = text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (urls.length === 0) return;
    await createJob(urls);
    setText("");
  };

  return (
    <section className="panel">
      <h2>Новое задание</h2>
      <p className="muted">По одному URL на строку</p>
      <form onSubmit={onSubmit} className="create-form">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder={"https://example.com\nhttps://httpbin.org/status/200"}
          disabled={creating}
        />
        <button type="submit" disabled={creating || !text.trim()}>
          {creating ? "Запуск…" : "Запустить проверку"}
        </button>
      </form>
    </section>
  );
}
