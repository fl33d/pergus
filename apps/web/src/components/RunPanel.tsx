import { useEffect, useRef, useState } from "react";
import type { RunResult } from "../api";
import { BrandIcon } from "./BrandIcons";
import { ChevronIcon, CheckIcon, CopyIcon, RefreshIcon, StatusCompleted, StatusFailed, StatusRunning, ArrowUpRightIcon } from "./Icons";
import { MarkdownText } from "../utils/markdown";

export function RunPanel({ run, onRegenerate, onContinueWithModel }: { run: RunResult; onRegenerate?: () => void; onContinueWithModel?: (worker: RunResult["worker_results"][number]) => void }) {
  const [answerCopied, setAnswerCopied] = useState(false);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [councilView, setCouncilView] = useState<"consensus" | "sidebyside" | "contributors">("consensus");
  const [councilThumb, setCouncilThumb] = useState({ x: 0, w: 0, ready: false });
  const councilSegRef = useRef<HTMLDivElement>(null);
  const isStreaming = run.status === "running" || run.status === "pending";

  useEffect(() => {
    function measureCouncilThumb() {
      const container = councilSegRef.current;
      if (!container) return;
      const button = container.querySelector<HTMLButtonElement>(`button[data-seg="${councilView}"]`);
      if (!button) return;
      setCouncilThumb({ x: button.offsetLeft, w: button.offsetWidth, ready: true });
    }
    measureCouncilThumb();
    const frame = requestAnimationFrame(measureCouncilThumb);
    window.addEventListener("resize", measureCouncilThumb);
    document.fonts?.ready.then(measureCouncilThumb).catch(() => undefined);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", measureCouncilThumb); };
  }, [councilView]);

  async function copyAnswer() {
    try {
      await navigator.clipboard.writeText(run.answer || "");
      setAnswerCopied(true);
      window.setTimeout(() => setAnswerCopied(false), 1500);
    } catch { /* Clipboard unavailable. */ }
  }

  function toggleSection(key: string) {
    setOpenSections((current) => ({ ...current, [key]: !current[key] }));
  }

  function renderSection(key: string, title: React.ReactNode, body: React.ReactNode) {
    const open = Boolean(openSections[key]);
    return (
      <div className={`acc-section ${open ? "is-open" : ""}`}>
        <button type="button" className="acc-head" aria-expanded={open} onClick={() => toggleSection(key)}>{title}<ChevronIcon className="acc-chevron" size={13} /></button>
        <div className="acc-body"><div className="acc-body-inner">{body}</div></div>
      </div>
    );
  }

  function workerStatus(status?: string) {
    if (status === "failed" || status === "error") return <span className="worker-status is-failed" aria-label="failed"><StatusFailed size={14} /></span>;
    if (status === "running" || status === "pending") return <span className="worker-status" aria-label="running"><StatusRunning size={14} /></span>;
    return <span className="worker-status is-completed" aria-label="completed"><StatusCompleted size={14} /></span>;
  }

  return (
    <section className="run-panel" aria-label={run.status === "failed" ? "Task needs attention" : undefined}>
      {run.mode === "group" && run.worker_results?.length > 0 && (
        <section className="room-transcript" aria-label="Group chat transcript">
          <div className="room-transcript-heading">
            <div className="segmented-control council-view-switch" ref={councilSegRef} role="group" aria-label="Council view">
              <span className="segmented-thumb" aria-hidden="true" style={{ transform: `translateX(${councilThumb.x}px)`, width: councilThumb.w, opacity: councilThumb.ready ? 1 : 0 }} />
              {([["consensus", "Consensus"], ["sidebyside", "Side-by-Side"], ["contributors", "Contributors"]] as const).map(([id, label]) => (
                <button type="button" key={id} data-seg={id} className={councilView === id ? "selected" : ""} aria-pressed={councilView === id} onClick={() => setCouncilView(id)}>{label}</button>
              ))}
            </div>
            <span className="tabular-nums">{new Set(run.worker_results.map((worker) => worker.worker)).size} participants · {run.worker_results.some((worker) => worker.round === 2) ? "2 rounds" : "1 round"}</span>
          </div>
          {run.events?.length > 0 && (
            <div className="room-pipeline" aria-label="Run stages">{run.events.map((event, index) => <span key={`${event.stage}-${index}`}>{event.status === "failed" || event.status === "error" ? <StatusFailed size={14} /> : <StatusCompleted size={14} />}{event.stage}</span>)}</div>
          )}
          {councilView === "consensus" && (
            run.answer ? (
              <section className="run-synthesis council-consensus">
                <h3>Consensus</h3>
                <div className="answer-body"><MarkdownText value={run.answer} />{isStreaming && <span className="streaming-cursor" aria-hidden="true" />}</div>
              </section>
            ) : (
              <p className="run-error council-consensus-empty">No combined answer was returned.</p>
            )
          )}
          {councilView === "contributors" && run.worker_results.map((worker, index) => (
            <article className="room-message" key={worker.worker + "-" + (worker.round || index) + "-" + index}>
              <header className="room-message-head">
                <BrandIcon name={worker.model} provider={worker.provider} size={15} />
                <div>
                  <span className="room-round-label">{worker.round === 2 ? "FOLLOW-UP" : "FIRST RESPONSE"}</span>
                  <strong>{worker.worker}</strong>
                </div>
                <span className="room-model-label">{[worker.provider, worker.model].filter(Boolean).join(" · ")}</span>
              </header>
              <div className="room-message-body"><MarkdownText value={worker.output || ""} /></div>
            </article>
          ))}
          {councilView === "sidebyside" && (
            <div className="council-sidebyside">
              {run.worker_results.map((worker, index) => (
                <article className="council-column" key={worker.worker + "-" + (worker.round || index) + "-" + index}>
                  <header className="council-column-head">
                    <BrandIcon name={worker.model} provider={worker.provider} size={16} />
                    <div>
                      <strong>{worker.worker}</strong>
                      <span>{[worker.provider, worker.model].filter(Boolean).join(" · ") || "Routed model"}</span>
                    </div>
                    {workerStatus(worker.status)}
                  </header>
                  <div className="answer-body"><MarkdownText value={worker.output || ""} /></div>
                  {onContinueWithModel && worker.model && (
                    <button type="button" className="run-copy-button" onClick={() => onContinueWithModel(worker)}>Continue with model</button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
      {run.mode !== "group" && (
        run.answer ? (
          <div className="answer-body"><MarkdownText value={run.answer} />{isStreaming && <span className="streaming-cursor" aria-hidden="true" />}</div>
        ) : (
          <p className="run-error">{run.error || "No response was returned."}</p>
        )
      )}
      {run.events?.length > 0 && run.mode !== "group" && (
        <div className="quiet-steps" aria-label="Run steps">{run.events.map((event, index) => renderSection(`event-${index}`, <span className="quiet-step-title">{event.status === "failed" || event.status === "error" ? <StatusFailed size={12} /> : <StatusCompleted size={12} />}{event.stage}</span>, <div className="quiet-step-body">{event.detail || event.status}</div>))}</div>
      )}
      {run.mode !== "group" && run.worker_results?.length > 0 && (
        <div className="run-workers">
          <h3>Individual contributions</h3>
          {run.worker_results.map((worker, index) => renderSection(`worker-${index}`, <span className="worker-title">{workerStatus(worker.status)}<strong>{worker.worker}</strong><span>{worker.model || "Routed model"}</span></span>, <div className="answer-body worker-output"><MarkdownText value={worker.output || ""} /></div>))}
        </div>
      )}
      {run.sources?.length > 0 && (
        <div className="run-sources">{run.sources.map((source, index) => (
          <a key={`${source.url}-${index}`} href={source.url} target="_blank" rel="noreferrer" title={source.title}>
            <span className="source-chip-index">[{index + 1}]</span>
            <span>{(() => { try { return new URL(source.url).hostname.replace(/^www\./, ""); } catch { return source.title; } })()}</span>
            <ArrowUpRightIcon size={11} />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ))}
        </div>
      )}
      {run.critique && renderSection("critic", <span>Critic review</span>, <div className="answer-body"><MarkdownText value={run.critique} /></div>)}
      {run.answer && (
        <div className="run-actions">
          <button type="button" className={`run-copy-button ${answerCopied ? "is-copied" : ""}`} onClick={() => void copyAnswer()} aria-label="Copy answer">{answerCopied ? <><CheckIcon size={13} /> Copied</> : <><CopyIcon size={13} /> Copy</>}</button>
          {onRegenerate && <button type="button" className="run-copy-button" onClick={onRegenerate} aria-label="Regenerate answer"><RefreshIcon size={12} /> Regenerate</button>}
        </div>
      )}
    </section>
  );
}
