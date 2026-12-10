import { useLayoutEffect, useRef } from "react";
import { BodyMarkdown, InlineMarkdown } from "../markdown";
import type { SummaryData } from "../types";

interface SummaryViewProps {
  title: string;
  summary: SummaryData;
  isComplete: boolean;
  submitting: boolean;
  showReviseBox: boolean;
  reviseText: string;
  onShowReviseBox: () => void;
  onChangeReviseText: (value: string) => void;
  onRespond: (confirmed: boolean, feedback: string) => void;
  onCopyMarkdown: () => void;
}

export function SummaryView({
  summary,
  isComplete,
  submitting,
  showReviseBox,
  reviseText,
  onShowReviseBox,
  onChangeReviseText,
  onRespond,
  onCopyMarkdown,
}: SummaryViewProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 124)}px`;
  }, [reviseText, showReviseBox]);

  const handleReviseClick = () => {
    if (!showReviseBox) {
      onShowReviseBox();
      setTimeout(() => textareaRef.current?.focus(), 20);
      return;
    }
    onRespond(false, reviseText.trim());
  };

  return (
    <section className="card" key={`summary:${summary.createdAt}:${isComplete}`}>
      <div className={`eyebrow${isComplete ? " done" : ""}`}>
        {isComplete ? "Confirmed" : "Shared Understanding"}
      </div>
      <h1 className="question-title">{summary.heading || "Shared Understanding"}</h1>
      <BodyMarkdown text={summary.overview} />

      <div className="summary-decisions">
        {summary.decisions.map((d, i) => (
          <div className="decision-card" key={i}>
            <div className="decision-card-title">{d.title || ""}</div>
            <div className="decision-card-value">{d.decision || d.answer || ""}</div>
            {(d.rationale || d.note) && (
              <div className="decision-card-note">{d.rationale || d.note}</div>
            )}
          </div>
        ))}
      </div>

      {summary.openItems.length > 0 && (
        <div className="textarea-section">
          <div className="textarea-label">Open items</div>
          <div className="question-body">
            <ul>
              {summary.openItems.map((item, i) => (
                <li key={i}>
                  <InlineMarkdown text={item} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {isComplete ? (
        <div className="summary-actions">
          <button type="button" className="btn-secondary" onClick={onCopyMarkdown}>
            Copy as Markdown
          </button>
        </div>
      ) : (
        <>
          {showReviseBox && (
            <div className="textarea-section">
              <label className="textarea-label" htmlFor="reviseText">
                What needs to change or be explored further?
              </label>
              <textarea
                ref={textareaRef}
                id="reviseText"
                className="answer-textarea"
                placeholder="Type your feedback or corrections..."
                value={reviseText}
                onChange={(e) => onChangeReviseText(e.target.value)}
              />
            </div>
          )}

          <div className="summary-actions">
            <button
              type="button"
              className="btn-primary confirm"
              disabled={submitting}
              onClick={() => onRespond(true, "")}
            >
              {summary.confirmLabel || "Confirm Shared Understanding"}
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={submitting}
              onClick={handleReviseClick}
            >
              {showReviseBox ? "Send Feedback →" : summary.reviseLabel || "Keep Grilling"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
