import { useState } from "react";
import { BodyMarkdown, DocumentMarkdown } from "../markdown";
import type { DeliverableData } from "../types";

interface DeliverViewProps {
  deliverable: DeliverableData;
  onCopy: (label: string, text: string) => void;
}

export function DeliverView({ deliverable, onCopy }: DeliverViewProps) {
  const [activeTab, setActiveTab] = useState<"human" | "agent">("human");

  const activeText =
    activeTab === "human" ? deliverable.humanReport : deliverable.agentReport;

  return (
    <section className="card deliver-card" key={`deliver:${deliverable.createdAt}`}>
      <div className="eyebrow done">Reports Ready</div>
      <h1 className="question-title">{deliverable.title}</h1>
      {deliverable.summary && <BodyMarkdown text={deliverable.summary} />}

      <div className="download-bar">
        <a
          className="btn-primary confirm download-link"
          href="/api/download/bundle"
          download={`${deliverable.filenameSlug}-grill-output.zip`}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>Download Package (.zip)</span>
        </a>

        <button
          type="button"
          className="btn-secondary"
          onClick={() => onCopy("Agent handoff prompt", deliverable.agentReport)}
        >
          Copy Agent Prompt
        </button>

        <a
          className="btn-secondary download-link"
          href="/api/download/human"
          download={`${deliverable.filenameSlug}-human-report.md`}
        >
          Human Report (.md)
        </a>

        <a
          className="btn-secondary download-link"
          href="/api/download/agent"
          download={`${deliverable.filenameSlug}-agent-handoff.md`}
        >
          Agent Handoff (.md)
        </a>
      </div>

      <p className="package-note">
        The ZIP package includes <code>human-report.md</code>, printable{" "}
        <code>human-report.html</code>, <code>agent-handoff.md</code> (ready to paste into another
        agent to start work), and <code>session-decisions.json</code>.
      </p>

      <div className="report-tabs" role="tablist" aria-label="Report preview">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "human"}
          className={`report-tab${activeTab === "human" ? " active" : ""}`}
          onClick={() => setActiveTab("human")}
        >
          Human-Readable Report
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "agent"}
          className={`report-tab${activeTab === "agent" ? " active" : ""}`}
          onClick={() => setActiveTab("agent")}
        >
          Agent Handoff Prompt
        </button>
        <button
          type="button"
          className="icon-btn tab-copy-btn"
          onClick={() =>
            onCopy(
              activeTab === "human" ? "Human report" : "Agent handoff",
              activeText
            )
          }
        >
          Copy Markdown
        </button>
      </div>

      <div className="report-preview" role="tabpanel">
        <DocumentMarkdown text={activeText} />
      </div>
    </section>
  );
}
