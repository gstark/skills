import { useLayoutEffect, useRef } from "react";
import { BodyMarkdown, InlineMarkdown } from "../markdown";
import type { DraftMap, Question, QuestionOption, RoundData } from "../types";

interface RoundViewProps {
  round: RoundData;
  activeIndex: number;
  drafts: DraftMap;
  submitting: boolean;
  onToggleOption: (q: Question, optId: string) => void;
  onChangeText: (questionId: string, value: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onSubmit: () => void;
}

function shouldUseTwoColumns(options: QuestionOption[]): boolean {
  if (options.length < 2 || options.length > 4) return false;
  return options.every(
    (o) => o.label.length <= 32 && (!o.description || o.description.length <= 58)
  );
}

function isQuestionAnswered(q: Question, drafts: DraftMap): boolean {
  const d = drafts[q.id];
  if (!d) return false;
  return d.selected.length > 0 || d.text.trim().length > 0;
}

export function RoundView({
  round,
  activeIndex,
  drafts,
  submitting,
  onToggleOption,
  onChangeText,
  onPrev,
  onNext,
  onSubmit,
}: RoundViewProps) {
  const qs = round.questions;
  const idx = Math.min(activeIndex, qs.length - 1);
  const q = qs[idx];
  const draft = drafts[q.id] ?? { selected: [], text: "" };
  const isLast = idx === qs.length - 1;
  const allAnswered = qs.every((item) => isQuestionAnswered(item, drafts));
  const canProceed = isLast ? allAnswered : isQuestionAnswered(q, drafts);
  const twoCol = shouldUseTwoColumns(q.options);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const minH = q.options.length === 0 ? 210 : 124;
    el.style.height = `${Math.max(el.scrollHeight, minH)}px`;
  }, [draft.text, q.id, q.options.length]);

  const eyebrow =
    qs.length > 1
      ? `Round ${round.round} · Question ${idx + 1} of ${qs.length}`
      : `Round ${round.round}`;

  const primaryLabel = submitting
    ? "Sending..."
    : isLast
      ? qs.length > 1
        ? "Submit Answers →"
        : "Submit Answer →"
      : "Next Question →";

  return (
    <section className="card" key={`${round.round}:${round.createdAt}:${q.id}`}>
      <div className="eyebrow">{eyebrow}</div>
      <h1 className="question-title">{q.title}</h1>
      <BodyMarkdown text={q.body} />

      {q.recommendation && (
        <div className="recommendation-callout">
          <strong>Recommended:</strong>
          <span>
            <InlineMarkdown text={q.recommendation} />
          </span>
        </div>
      )}

      {q.options.length > 0 && (
        <div className={`options-grid${twoCol ? " two-col" : ""}`}>
          {q.options.map((opt, optIdx) => {
            const selected = draft.selected.includes(opt.id);
            const cls = [
              "option-btn",
              selected ? "selected" : "",
              q.multi ? "multi" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                key={opt.id}
                type="button"
                className={cls}
                aria-pressed={selected}
                onClick={() => onToggleOption(q, opt.id)}
              >
                <span className="option-key">{optIdx + 1}</span>
                <span className="option-content">
                  <span className="option-label-row">
                    <span className="option-label">{opt.label}</span>
                    {opt.recommended && <span className="rec-badge">Recommended</span>}
                  </span>
                  {opt.description && <div className="option-desc">{opt.description}</div>}
                </span>
                <span className="option-check" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M3.5 8.5L6.5 11.5L12.5 4.5"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="textarea-section">
        <label className="textarea-label" htmlFor="answerText">
          {q.options.length > 0
            ? "Add context, nuance, or type your own answer (optional)"
            : "Your answer"}
        </label>
        <textarea
          ref={textareaRef}
          id="answerText"
          className={`answer-textarea${q.options.length === 0 ? " prominent" : ""}`}
          placeholder={q.placeholder}
          value={draft.text}
          onChange={(e) => onChangeText(q.id, e.target.value)}
        />
      </div>

      <div className="action-bar">
        <div className="action-left">
          {idx > 0 && (
            <button type="button" className="btn-secondary" onClick={onPrev}>
              ← Back
            </button>
          )}
          <span className="kbd-hint">
            {q.options.length > 0 && (
              <>
                <span className="kbd">1–{q.options.length}</span> pick ·{" "}
              </>
            )}
            <span className="kbd">⌘↵</span> continue
          </span>
        </div>

        <button
          type="button"
          className="btn-primary"
          disabled={!canProceed || submitting}
          onClick={isLast ? onSubmit : onNext}
        >
          {primaryLabel}
        </button>
      </div>
    </section>
  );
}
