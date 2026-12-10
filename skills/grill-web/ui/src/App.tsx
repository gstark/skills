import { useCallback, useEffect, useRef, useState } from "react";
import { DecisionsDrawer } from "./components/DecisionsDrawer";
import { RoundView } from "./components/RoundView";
import { ThinkingView, WaitingView } from "./components/StatusViews";
import { SummaryView } from "./components/SummaryView";
import { TopBar } from "./components/TopBar";
import type { DraftMap, Question, ServerState, ThemeMode } from "./types";

const THEME_KEY = "grill-web-theme";
const DRAFT_PREFIX = "grill-web-draft:";

interface StoredDraft {
  drafts: DraftMap;
  activeIndex: number;
  reviseText: string;
  updatedAt: number;
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // ignore storage errors
  }
  return "dark";
}

function getDraftStorageKey(srv: ServerState): string | null {
  if (srv.phase === "round" && srv.currentRound) {
    return `${DRAFT_PREFIX}${srv.sessionId}:round:${srv.currentRound.round}:${srv.currentRound.createdAt}`;
  }
  if (srv.phase === "summary" && srv.summary) {
    return `${DRAFT_PREFIX}${srv.sessionId}:summary:${srv.summary.createdAt}`;
  }
  return null;
}

function readLocalDraft(key: string): StoredDraft | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as StoredDraft;
  } catch {
    return null;
  }
}

function writeLocalDraft(key: string, data: StoredDraft): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

function cleanupOldDrafts(keepKey: string | null): void {
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(DRAFT_PREFIX) && k !== keepKey) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) localStorage.removeItem(k);
  } catch {
    // ignore storage errors
  }
}

function isQuestionAnswered(q: Question, drafts: DraftMap): boolean {
  const d = drafts[q.id];
  if (!d) return false;
  return d.selected.length > 0 || d.text.trim().length > 0;
}

export function App() {
  const [server, setServer] = useState<ServerState | null>(null);
  const [connected, setConnected] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [drafts, setDrafts] = useState<DraftMap>({});
  const [reviseText, setReviseText] = useState("");
  const [showReviseBox, setShowReviseBox] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const hydratedKeyRef = useRef<string | null>(null);
  const draftTimestampRef = useRef<number>(0);
  const latestServerRef = useRef<ServerState | null>(null);
  const latestDraftsRef = useRef<DraftMap>({});
  const latestActiveIndexRef = useRef<number>(0);
  const latestReviseTextRef = useRef<string>("");
  const syncTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  latestServerRef.current = server;
  latestDraftsRef.current = drafts;
  latestActiveIndexRef.current = activeIndex;
  latestReviseTextRef.current = reviseText;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const syncDraftToServer = useCallback((useBeacon = false) => {
    const srv = latestServerRef.current;
    if (!srv) return;

    let payload: Record<string, unknown> | null = null;
    if (srv.phase === "round" && srv.currentRound) {
      payload = {
        phase: "round",
        round: srv.currentRound.round,
        drafts: latestDraftsRef.current,
        activeIndex: latestActiveIndexRef.current,
        updatedAt: draftTimestampRef.current || Date.now(),
      };
    } else if (srv.phase === "summary") {
      payload = {
        phase: "summary",
        reviseText: latestReviseTextRef.current,
        updatedAt: draftTimestampRef.current || Date.now(),
      };
    }
    if (!payload) return;

    const json = JSON.stringify(payload);
    if (useBeacon && navigator.sendBeacon) {
      navigator.sendBeacon(
        "/api/draft",
        new Blob([json], { type: "application/json" })
      );
      return;
    }

    fetch("/api/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: json,
      keepalive: true,
    }).catch(() => {
      // Safe to ignore; localStorage already holds the draft and we'll re-sync on reconnect
    });
  }, []);

  const persistDraftLocallyAndQueueSync = useCallback(
    (nextDrafts: DraftMap, nextActiveIndex: number, nextReviseText: string) => {
      const srv = latestServerRef.current;
      if (!srv) return;
      const key = getDraftStorageKey(srv);
      if (!key) return;

      const now = Date.now();
      draftTimestampRef.current = now;
      writeLocalDraft(key, {
        drafts: nextDrafts,
        activeIndex: nextActiveIndex,
        reviseText: nextReviseText,
        updatedAt: now,
      });

      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = window.setTimeout(() => {
        syncDraftToServer(false);
      }, 250);
    },
    [syncDraftToServer]
  );

  const applyServerState = useCallback(
    (next: ServerState) => {
      const storageKey = getDraftStorageKey(next);

      if (storageKey && storageKey !== hydratedKeyRef.current) {
        hydratedKeyRef.current = storageKey;
        cleanupOldDrafts(storageKey);

        const local = readLocalDraft(storageKey);
        const serverTs = next.draftUpdatedAt ?? 0;
        const localTs = local?.updatedAt ?? 0;

        if (next.phase === "round" && next.currentRound) {
          const maxIdx = Math.max(0, next.currentRound.questions.length - 1);
          const clampIdx = (i: number) => Math.max(0, Math.min(i, maxIdx));

          if (local && localTs >= serverTs) {
            const clamped = clampIdx(local.activeIndex ?? 0);
            draftTimestampRef.current = localTs;
            setDrafts(local.drafts ?? {});
            setActiveIndex(clamped);
            // If local draft is newer than server (e.g. edited offline), push it up once connected
            if (localTs > serverTs) {
              setTimeout(() => syncDraftToServer(false), 100);
            }
          } else {
            const clamped = clampIdx(next.activeIndex ?? 0);
            draftTimestampRef.current = serverTs;
            setDrafts(next.drafts ?? {});
            setActiveIndex(clamped);
          }
          setSubmitting(false);
        } else if (next.phase === "summary") {
          const restoredText =
            local && localTs >= serverTs ? local.reviseText ?? "" : next.reviseText ?? "";
          draftTimestampRef.current = Math.max(localTs, serverTs);
          setReviseText(restoredText);
          setShowReviseBox(restoredText.trim().length > 0);
          setSubmitting(false);
        }
      } else if (!storageKey) {
        hydratedKeyRef.current = null;
        cleanupOldDrafts(null);
        setSubmitting(false);
      }

      setServer(next);
    },
    [syncDraftToServer]
  );

  const fetchLatestState = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) throw new Error("State fetch failed");
      const next: ServerState = await res.json();
      setConnected(true);
      applyServerState(next);
    } catch {
      setConnected(false);
    }
  }, [applyServerState]);

  // Sync theme to document root
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Sync fullscreen state
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Flush pending draft to server on page refresh / close
  useEffect(() => {
    const onPageHide = () => syncDraftToServer(true);
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [syncDraftToServer]);

  // Initial HTTP fetch + SSE live subscription + online/visibility recovery
  useEffect(() => {
    fetchLatestState();

    let es: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connectSSE = () => {
      if (disposed) return;
      es?.close();
      es = new EventSource("/events");
      es.addEventListener("state", (ev) => {
        setConnected(true);
        const next: ServerState = JSON.parse((ev as MessageEvent).data);
        applyServerState(next);
      });
      es.onerror = () => {
        setConnected(false);
        if (es && es.readyState === EventSource.CLOSED && !disposed) {
          if (reconnectTimer) window.clearTimeout(reconnectTimer);
          reconnectTimer = window.setTimeout(connectSSE, 2000);
        }
      };
    };

    connectSSE();

    const onOnline = () => {
      fetchLatestState();
      connectSSE();
      syncDraftToServer(false);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchLatestState();
        if (!es || es.readyState === EventSource.CLOSED) {
          connectSSE();
        }
      }
    };

    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      disposed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      es?.close();
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [applyServerState, fetchLatestState, syncDraftToServer]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleSelectStep = useCallback(
    (idx: number) => {
      setActiveIndex(idx);
      persistDraftLocallyAndQueueSync(
        latestDraftsRef.current,
        idx,
        latestReviseTextRef.current
      );
    },
    [persistDraftLocallyAndQueueSync]
  );

  const handleToggleOption = useCallback(
    (q: Question, optId: string) => {
      setDrafts((prev) => {
        const current = prev[q.id] ?? { selected: [], text: "" };
        let nextSelected: string[];
        if (q.multi) {
          nextSelected = current.selected.includes(optId)
            ? current.selected.filter((id) => id !== optId)
            : [...current.selected, optId];
        } else {
          nextSelected = current.selected[0] === optId ? [] : [optId];
        }
        const next = {
          ...prev,
          [q.id]: { ...current, selected: nextSelected },
        };
        persistDraftLocallyAndQueueSync(
          next,
          latestActiveIndexRef.current,
          latestReviseTextRef.current
        );
        return next;
      });
    },
    [persistDraftLocallyAndQueueSync]
  );

  const handleChangeText = useCallback(
    (questionId: string, text: string) => {
      setDrafts((prev) => {
        const current = prev[questionId] ?? { selected: [], text: "" };
        const next = {
          ...prev,
          [questionId]: { ...current, text },
        };
        persistDraftLocallyAndQueueSync(
          next,
          latestActiveIndexRef.current,
          latestReviseTextRef.current
        );
        return next;
      });
    },
    [persistDraftLocallyAndQueueSync]
  );

  const handleChangeReviseText = useCallback(
    (text: string) => {
      setReviseText(text);
      persistDraftLocallyAndQueueSync(
        latestDraftsRef.current,
        latestActiveIndexRef.current,
        text
      );
    },
    [persistDraftLocallyAndQueueSync]
  );

  const handleSubmitRound = useCallback(async () => {
    if (!server || server.phase !== "round" || !server.currentRound || submitting) return;
    if (!server.currentRound.questions.every((q) => isQuestionAnswered(q, drafts))) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          round: server.currentRound.round,
          answers: drafts,
        }),
      });
      if (!res.ok) throw new Error("Failed to submit answers");
      cleanupOldDrafts(null);
    } catch (err) {
      showToast(
        err instanceof Error
          ? `${err.message} — your answers are saved, try again`
          : "Network error — your answers are saved, try again"
      );
      setSubmitting(false);
    }
  }, [server, drafts, submitting, showToast]);

  const handleRespondSummary = useCallback(
    async (confirmed: boolean, feedback: string) => {
      if (submitting) return;
      setSubmitting(true);
      try {
        const res = await fetch("/api/summary/respond", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirmed, feedback }),
        });
        if (!res.ok) throw new Error("Failed to send response");
        cleanupOldDrafts(null);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Failed to send response");
        setSubmitting(false);
      }
    },
    [submitting, showToast]
  );

  const handleCopyMarkdown = useCallback(() => {
    const s = server?.summary;
    if (!s) return;
    const lines = [`# ${s.heading || server.title || "Shared Understanding"}`, ""];
    if (s.overview) lines.push(s.overview, "");
    for (const d of s.decisions) {
      lines.push(`- **${d.title ?? ""}**: ${d.decision || d.answer || ""}`);
      if (d.rationale || d.note) lines.push(`  - ${d.rationale || d.note}`);
    }
    navigator.clipboard?.writeText(lines.join("\n")).then(() => {
      showToast("Copied Markdown to clipboard");
    });
  }, [server, showToast]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      const inInput = tag === "TEXTAREA" || tag === "INPUT";

      if (e.key === "Escape") {
        if (drawerOpen) {
          setDrawerOpen(false);
          return;
        }
        if (inInput) {
          (document.activeElement as HTMLElement).blur();
          return;
        }
      }

      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        if (server?.phase === "round" && server.currentRound) {
          e.preventDefault();
          const qs = server.currentRound.questions;
          const idx = Math.min(activeIndex, qs.length - 1);
          const q = qs[idx];
          const isLast = idx === qs.length - 1;
          if (isLast) {
            handleSubmitRound();
          } else if (isQuestionAnswered(q, drafts)) {
            handleSelectStep(Math.min(idx + 1, qs.length - 1));
          }
        }
        return;
      }

      if (inInput) return;

      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFullscreen();
        return;
      }

      if (e.key === "d" || e.key === "D") {
        e.preventDefault();
        toggleTheme();
        return;
      }

      if (server?.phase === "round" && server.currentRound) {
        const qs = server.currentRound.questions;
        const idx = Math.min(activeIndex, qs.length - 1);
        const q = qs[idx];
        const num = Number(e.key);
        if (num >= 1 && num <= q.options.length) {
          e.preventDefault();
          handleToggleOption(q, q.options[num - 1].id);
          return;
        }
        if (e.key === "ArrowLeft" && idx > 0) {
          e.preventDefault();
          handleSelectStep(idx - 1);
          return;
        }
        if (e.key === "ArrowRight" && idx < qs.length - 1) {
          e.preventDefault();
          handleSelectStep(idx + 1);
          return;
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [
    drawerOpen,
    server,
    activeIndex,
    drafts,
    handleToggleOption,
    handleSelectStep,
    handleSubmitRound,
    toggleFullscreen,
    toggleTheme,
  ]);

  return (
    <div className="app-shell">
      <TopBar
        server={server}
        connected={connected}
        activeIndex={activeIndex}
        drafts={drafts}
        theme={theme}
        isFullscreen={isFullscreen}
        onSelectStep={handleSelectStep}
        onOpenDecisions={() => setDrawerOpen(true)}
        onToggleTheme={toggleTheme}
        onToggleFullscreen={toggleFullscreen}
      />

      {!connected && (
        <div className="reconnect-banner" role="status">
          <span>Connection interrupted — reconnecting. Your answers are saved locally.</span>
          <button type="button" className="reconnect-btn" onClick={fetchLatestState}>
            Retry now
          </button>
        </div>
      )}

      <main className="stage">
        {server?.phase === "waiting" && (
          <WaitingView server={server} onToggleFullscreen={toggleFullscreen} />
        )}
        {server?.phase === "thinking" && <ThinkingView server={server} />}
        {server?.phase === "round" && server.currentRound && (
          <RoundView
            round={server.currentRound}
            activeIndex={activeIndex}
            drafts={drafts}
            submitting={submitting}
            onToggleOption={handleToggleOption}
            onChangeText={handleChangeText}
            onPrev={() => handleSelectStep(Math.max(0, activeIndex - 1))}
            onNext={() =>
              handleSelectStep(
                Math.min((server.currentRound?.questions.length ?? 1) - 1, activeIndex + 1)
              )
            }
            onSubmit={handleSubmitRound}
          />
        )}
        {(server?.phase === "summary" || server?.phase === "complete") && server.summary && (
          <SummaryView
            title={server.title}
            summary={server.summary}
            isComplete={server.phase === "complete"}
            submitting={submitting}
            showReviseBox={showReviseBox}
            reviseText={reviseText}
            onShowReviseBox={() => setShowReviseBox(true)}
            onChangeReviseText={handleChangeReviseText}
            onRespond={handleRespondSummary}
            onCopyMarkdown={handleCopyMarkdown}
          />
        )}
      </main>

      <DecisionsDrawer
        open={drawerOpen}
        decisions={server?.decisions ?? []}
        onClose={() => setDrawerOpen(false)}
      />

      <div className={`toast${toast ? " show" : ""}`}>{toast ?? ""}</div>
    </div>
  );
}
