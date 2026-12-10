import type { ServerState } from "../types";

export function WaitingView({
  server,
  onToggleFullscreen,
}: {
  server: ServerState;
  onToggleFullscreen: () => void;
}) {
  return (
    <section className="card center-card" key="waiting">
      <div className="eyebrow muted">Ready</div>
      <h1 className="question-title">{server.title || "Design Interview"}</h1>
      <div className="question-body">
        <p>{server.statusMessage || "Waiting for the first round of questions..."}</p>
      </div>
      <div className="summary-actions">
        <button type="button" className="btn-secondary" onClick={onToggleFullscreen}>
          Enter Fullscreen
        </button>
      </div>
    </section>
  );
}

export function ThinkingView({ server }: { server: ServerState }) {
  const lastRound = server.history[server.history.length - 1];

  return (
    <section className="card center-card" key="thinking">
      <div className="progress-bar-track">
        <div className="progress-bar-fill" />
      </div>
      <div className="eyebrow">Working</div>
      <h1 className="question-title">
        {server.statusMessage || "Preparing the next round..."}
      </h1>
      {lastRound && (
        <div className="recap-list">
          {lastRound.answers.map((a) => {
            const val = [a.selectedLabels.join(", "), a.text].filter(Boolean).join(" — ");
            return (
              <div className="recap-item" key={a.id}>
                <div className="recap-q">{a.title}</div>
                <div className="recap-a">{val || "(no response)"}</div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
