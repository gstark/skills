import { useLayoutEffect, useRef } from "react";
import { BodyMarkdown } from "../markdown";
import type { OutputDraft, OutputOptionsData, QuestionOption } from "../types";

interface OutputOptionsViewProps {
  data: OutputOptionsData;
  draft: OutputDraft;
  submitting: boolean;
  onToggleSuggestion: (optId: string) => void;
  onChangePrompt: (prompt: string) => void;
  onGenerate: () => void;
  onResumeGrilling: () => void;
}

function shouldUseTwoColumns(options: QuestionOption[]): boolean {
  if (options.length < 2 || options.length > 4) return false;
  return options.every(
    (o) => o.label.length <= 34 && (!o.description || o.description.length <= 68)
  );
}

export function OutputOptionsView({
  data,
  draft,
  submitting,
  onToggleSuggestion,
  onChangePrompt,
  onGenerate,
  onResumeGrilling,
}: OutputOptionsViewProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const canGenerate = draft.selected.length > 0 || draft.prompt.trim().length > 0;
  const twoCol = shouldUseTwoColumns(data.suggestions);

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const minH = data.suggestions.length === 0 ? 210 : 128;
    el.style.height = `${Math.max(el.scrollHeight, minH)}px`;
  }, [draft.prompt, data.suggestions.length]);

  return (
    <section className="card" key={`output:${data.createdAt}`}>
      <div className="eyebrow">Final Step · Choose Output</div>
      <h1 className="question-title">{data.heading}</h1>
      <BodyMarkdown text={data.body} />

      {data.suggestions.length > 0 && (
        <div className={`options-grid${twoCol ? " two-col" : ""}`}>
          {data.suggestions.map((opt, idx) => {
            const selected = draft.selected.includes(opt.id);
            const cls = [
              "option-btn",
              selected ? "selected" : "",
              data.multi ? "multi" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                key={opt.id}
                type="button"
                className={cls}
                aria-pressed={selected}
                onClick={() => onToggleSuggestion(opt.id)}
              >
                <span className="option-key">{idx + 1}</span>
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
        <label className="textarea-label" htmlFor="outputPrompt">
          {data.suggestions.length > 0
            ? "Or type a custom prompt / extra instructions for the agent"
            : "Describe the output you want the agent to produce"}
        </label>
        <textarea
          ref={textareaRef}
          id="outputPrompt"
          className={`answer-textarea${data.suggestions.length === 0 ? " prominent" : ""}`}
          placeholder={data.placeholder}
          value={draft.prompt}
          onChange={(e) => onChangePrompt(e.target.value)}
        />
      </div>

      <div className="action-bar">
        <div className="action-left">
          <button
            type="button"
            className="btn-secondary"
            disabled={submitting}
            onClick={onResumeGrilling}
          >
            ← Keep grilling
          </button>
          <span className="kbd-hint">
            {data.suggestions.length > 0 && (
              <>
                <span className="kbd">1–{data.suggestions.length}</span> pick ·{" "}
              </>
            )}
            <span className="kbd">⌘↵</span> generate
          </span>
        </div>

        <button
          type="button"
          className="btn-primary confirm"
          disabled={!canGenerate || submitting}
          onClick={onGenerate}
        >
          {submitting ? "Starting..." : "Generate Reports →"}
        </button>
      </div>
    </section>
  );
}
