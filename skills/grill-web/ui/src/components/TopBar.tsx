import type { DraftMap, Question, ServerState, ThemeMode } from "../types";

interface TopBarProps {
  server: ServerState | null;
  connected: boolean;
  activeIndex: number;
  drafts: DraftMap;
  theme: ThemeMode;
  isFullscreen: boolean;
  onSelectStep: (idx: number) => void;
  onRequestWrapUp: () => void;
  onOpenDecisions: () => void;
  onToggleTheme: () => void;
  onToggleFullscreen: () => void;
}

function isAnswered(q: Question, drafts: DraftMap): boolean {
  const d = drafts[q.id];
  if (!d) return false;
  return d.selected.length > 0 || d.text.trim().length > 0;
}

export function TopBar({
  server,
  connected,
  activeIndex,
  drafts,
  theme,
  isFullscreen,
  onSelectStep,
  onRequestWrapUp,
  onOpenDecisions,
  onToggleTheme,
  onToggleFullscreen,
}: TopBarProps) {
  const decisionsCount = server?.decisions?.length ?? 0;

  return (
    <header className="topbar">
      <div className="topbar-left">
        <span
          className={`live-dot${connected ? "" : " disconnected"}`}
          title={connected ? "Connected" : "Reconnecting..."}
        />
        <span className="session-title">{server?.title || "Design Interview"}</span>
      </div>

      <div className="topbar-center">
        {server?.phase === "round" && server.currentRound && (
          <>
            <span className="round-label">Round {server.currentRound.round}</span>
            {server.currentRound.questions.length > 1 && (
              <div className="step-pills">
                {server.currentRound.questions.map((q, idx) => {
                  const active = idx === activeIndex;
                  const answered = !active && isAnswered(q, drafts);
                  const cls = [
                    "step-pill",
                    active ? "active" : "",
                    answered ? "answered" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <button
                      key={q.id}
                      type="button"
                      className={cls}
                      onClick={() => onSelectStep(idx)}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
        {server?.phase === "summary" && <span className="round-label">Final Review</span>}
        {server?.phase === "output_select" && <span className="round-label">Choose Output</span>}
        {server?.phase === "deliverable" && <span className="round-label">Reports Ready</span>}
        {server?.phase === "complete" && <span className="round-label">Confirmed</span>}
      </div>

      <div className="topbar-right">
        {server?.phase === "round" && (
          <button
            type="button"
            className="icon-btn wrap-up-btn"
            title="Answered enough questions — move to the final output step"
            onClick={onRequestWrapUp}
          >
            <span>Wrap up →</span>
          </button>
        )}

        <button type="button" className="icon-btn" onClick={onOpenDecisions}>
          <span>Decisions</span>
          <span className="count-badge">{decisionsCount}</span>
        </button>

        <button
          type="button"
          className="icon-btn"
          title="Toggle Dark Mode (D)"
          onClick={onToggleTheme}
        >
          {theme === "dark" ? (
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          ) : (
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
          <span>{theme === "dark" ? "Light" : "Dark"}</span>
        </button>

        <button
          type="button"
          className="icon-btn"
          title="Toggle Fullscreen (F)"
          onClick={onToggleFullscreen}
        >
          <span>{isFullscreen ? "Exit Fullscreen" : "Fullscreen"}</span>
        </button>
      </div>
    </header>
  );
}
