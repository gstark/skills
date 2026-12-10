import type { DecisionRecord } from "../types";

interface DecisionsDrawerProps {
  open: boolean;
  decisions: DecisionRecord[];
  onClose: () => void;
}

export function DecisionsDrawer({ open, decisions, onClose }: DecisionsDrawerProps) {
  return (
    <>
      <div
        className={`drawer-backdrop${open ? " open" : ""}`}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside className={`drawer${open ? " open" : ""}`} aria-label="Settled decisions">
        <div className="drawer-header">
          <h2 className="drawer-title">Settled Decisions</h2>
          <button type="button" className="icon-btn" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="drawer-body">
          {decisions.length === 0 ? (
            <p className="empty-drawer">
              Settled decisions will appear here after each round.
            </p>
          ) : (
            decisions.map((d, i) => (
              <div className="decision-card" key={`${d.round}-${d.questionId}-${i}`}>
                <div className="decision-card-title">
                  Round {d.round} · {d.title}
                </div>
                <div className="decision-card-value">{d.answer}</div>
                {d.note && <div className="decision-card-note">{d.note}</div>}
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
