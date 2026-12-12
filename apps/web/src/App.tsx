import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive, ArrowDown, ArrowRight, Check,
  CheckCircle2, ChevronDown, ChevronRight, Clock3, Cpu, Database,
  FileUp, Fingerprint, Globe2, Layers3, LockKeyhole, Menu,
  MessageSquare, Network, PanelLeftClose,
  PanelLeftOpen, Pin, Plus, RefreshCw, Search, Send, Settings2,
  ShieldCheck, Users, Workflow, X,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api, type GatewayStatus, type MemoryItem, type ModelCard, type RunResult } from "./api";

type View = "chat" | "runs" | "memory" | "models" | "settings";
type Mode = "quick" | "normal" | "deep";
type SearchItem = { label: string; meta: string; view?: View; run?: RunResult };

const viewItems: Array<{ id: View; label: string; icon: typeof MessageSquare }> = [
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "runs", label: "History", icon: Clock3 },
  { id: "memory", label: "Memory", icon: Database },
  { id: "models", label: "Models", icon: Cpu },
  { id: "settings", label: "Settings", icon: Settings2 },
];

function App() {
  const [view, setView] = useState<View>("chat");
  const [mode, setMode] = useState<Mode>("normal");
  const [groupMode, setGroupMode] = useState(false);
  const [discussionRounds, setDiscussionRounds] = useState<1 | 2>(1);
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([]);
  const [participantMenuOpen, setParticipantMenuOpen] = useState(false);
  const [expandedParticipantProvider, setExpandedParticipantProvider] = useState<string | null>(null);
  const [participantSearch, setParticipantSearch] = useState("");
  const participantMenuRef = useRef<HTMLDivElement>(null);
  const [strategy, setStrategy] = useState("smart");
  const [prompt, setPrompt] = useState("");
  const [includeMemory, setIncludeMemory] = useState(false);
  const [searchRequested, setSearchRequested] = useState(false);
  const [status, setStatus] = useState<any>(null);
  const [runs, setRuns] = useState<RunResult[]>([]);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [approvedMemories, setApprovedMemories] = useState<MemoryItem[]>([]);
  const [imports, setImports] = useState<any[]>([]);
  const [modelCatalog, setModelCatalog] = useState<ModelCard[]>([]);
  const [modelGateways, setModelGateways] = useState<GatewayStatus[]>([]);
  const [modelCatalogLoading, setModelCatalogLoading] = useState(false);
  const [modelSearch, setModelSearch] = useState("");
  const [modelFilters, setModelFilters] = useState<string[]>([]);
  const [minimumContext, setMinimumContext] = useState("0");
  const [currentRun, setCurrentRun] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [busyImport, setBusyImport] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [expanded, setExpanded] = useState({ recents: true });
  const [pinned, setPinned] = useState<string[]>([]);

  const gatewayReady = Boolean(status?.gateway?.reachable);
  const searchConfigured = Boolean(status?.search?.configured);
  const pendingCount = memories.length;
  const externalMemoryCount = approvedMemories.length;

  async function refresh() {
    try {
      const [nextStatus, nextRuns, nextMemories, nextApprovedMemories, nextImports] = await Promise.all([
        api.status(), api.runs(), api.memories("pending"), api.memories("approved"), api.imports(),
      ]);
      setStatus(nextStatus);
      setModelGateways(nextStatus.gateway?.gateways || []);
      setRuns(nextRuns.data);
      setMemories(nextMemories.data);
      setApprovedMemories((nextApprovedMemories.data || []).filter((item) => item.external_allowed));
      setImports(nextImports.data);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not connect to the local API");
    }
  }

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 12000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (view !== "models" && !groupMode) return;
    if (modelCatalog.length > 0) return;
    let cancelled = false;
    setModelCatalogLoading(true);
    api.models().then((registry) => {
      if (cancelled) return;
      setModelCatalog(registry.data || []);
      setModelGateways(registry.gateways || []);
    }).catch((e) => {
      if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the model catalogue");
    }).finally(() => {
      if (!cancelled) setModelCatalogLoading(false);
    });
    return () => { cancelled = true; };
  }, [view, groupMode, modelCatalog.length]);

  useEffect(() => {
    if (!participantMenuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!participantMenuRef.current?.contains(event.target as Node)) {
        setParticipantMenuOpen(false);
        setParticipantSearch("");
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [participantMenuOpen]);

  useEffect(() => {
    try {
      // pergus replaced the fleedai:pinned-runs key; fall back to it once so pins survive the rebrand.
      const stored = window.localStorage.getItem("pergus:pinned-runs") ?? window.localStorage.getItem("fleedai:pinned-runs");
      if (stored) setPinned(JSON.parse(stored) as string[]);
    } catch {
      setPinned([]);
    }
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem("pergus:pinned-runs", JSON.stringify(pinned)); } catch { /* Local pinning is optional. */ }
  }, [pinned]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
        setQuery("");
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "n") {
        event.preventDefault();
        newChat();
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
        setModelMenuOpen(false);
        setParticipantMenuOpen(false);
        setParticipantSearch("");
        setMobileNav(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function goTo(nextView: View) {
    setView(nextView);
    setMobileNav(false);
    setSearchOpen(false);
    setModelMenuOpen(false);
    setParticipantMenuOpen(false);
    setParticipantSearch("");
  }

  function newChat() {
    setCurrentRun(null);
    setPrompt("");
    setError("");
    setNotice("");
    setSearchRequested(false);
    setGroupMode(false);
    setSelectedModelIds([]);
    setParticipantMenuOpen(false);
    setExpandedParticipantProvider(null);
    setDiscussionRounds(1);
    goTo("chat");
  }

  function openRun(run: RunResult) {
    setCurrentRun(run);
    setPrompt("");
    goTo("chat");
  }

  function togglePinned(run: RunResult) {
    setPinned((current) => current.includes(run.id)
      ? current.filter((id) => id !== run.id)
      : [run.id, ...current]);
  }

  function toggleSection(key: keyof typeof expanded) {
    setExpanded((current) => ({ ...current, [key]: !current[key] }));
  }

  async function submitTask() {
    if (!prompt.trim() || running) return;
    if (groupMode && selectedModelIds.length === 1) {
      setError("Choose at least two models for a group chat, or switch back to Automatic.");
      setParticipantMenuOpen(true);
      return;
    }
    setRunning(true);
    setError("");
    setNotice("");
    setCurrentRun(null);
    const taskPrompt = `${prompt.trim()}${searchRequested && searchConfigured ? "\n\nUse web research where relevant and include source URLs in the result." : ""}`;
    try {
      const result = groupMode
        ? await api.groupChat({ prompt: taskPrompt, model_strategy: strategy, include_memory: includeMemory, discussion_rounds: discussionRounds, model_ids: selectedModelIds, use_web_search: searchRequested && searchConfigured })
        : await api.run({ prompt: taskPrompt, mode, model_strategy: strategy, include_memory: includeMemory });
      setCurrentRun(result);
      setPrompt("");
      if (result.status === "failed") setError(result.error || "The run failed");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The task could not be started");
    } finally {
      setRunning(false);
    }
  }

  async function importFile(file?: File) {
    if (!file) return;
    setBusyImport(true);
    setError("");
    setNotice("");
    try {
      const result = await api.importChatGPT(file);
      setNotice(result.status === "already_imported"
        ? "This exact export was already imported — no duplicates were added."
        : `Imported ${result.conversation_count} conversations and ${result.message_count} messages. ${result.candidate_count} memory candidates need your review. No models were called.`);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The export could not be imported");
    } finally {
      setBusyImport(false);
    }
  }

  async function review(item: MemoryItem, approved: boolean, externalAllowed: boolean) {
    try {
      await api.reviewMemory(item.id, approved, externalAllowed);
      setMemories((items) => items.filter((memory) => memory.id !== item.id));
      setNotice(approved ? (externalAllowed ? "Memory approved for optional model use." : "Memory approved locally. It will not be sent to models.") : "Memory candidate rejected.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update memory");
    }
  }

  const searchItems = useMemo<SearchItem[]>(() => [
    { label: "New chat", meta: "Start a conversation", view: "chat" },
    { label: "History", meta: "Past conversations", view: "runs" },
    { label: "Memory", meta: "Reviewed context", view: "memory" },
    { label: "Models", meta: "Models, providers and capabilities", view: "models" },
    { label: "Settings", meta: "Connections and privacy", view: "settings" },
    ...runs.map((run) => ({ label: run.prompt, meta: `${run.mode} · ${run.status}`, run })),
  ], [runs]);
  const filteredSearchItems = searchItems.filter((item) => `${item.label} ${item.meta}`.toLowerCase().includes(query.toLowerCase())).slice(0, 10);
  const pinnedRuns = runs.filter((run) => pinned.includes(run.id));
  const recentRuns = runs.filter((run) => !pinned.includes(run.id)).slice(0, 8);
  const activeLabel = viewItems.find((item) => item.id === view)?.label ?? "New chat";
  const visibleModels = modelCatalog.filter((model) => {
    const query = modelSearch.trim().toLowerCase();
    const matchesSearch = !query || [
      model.name, model.model_id, model.provider, model.gateway_name, model.execution_status,
    ].some((value) => String(value || "").toLowerCase().includes(query));
    const matchesCapabilities = modelFilters.every((capability) => model.capabilities.includes(capability));
    const minimum = Number(minimumContext);
    const matchesContext = !minimum || (model.context_length ?? 0) >= minimum;
    return matchesSearch && matchesCapabilities && matchesContext;
  });
  const availableModelCount = modelCatalog.filter((model) => model.available).length;
  const reachableGatewayCount = modelGateways.filter((gateway) => gateway.reachable).length;
  const participantBuckets = useMemo(() => {
    const groups = new Map<string, ModelCard[]>();
    modelCatalog.filter((model) => model.available).forEach((model) => {
      const provider = (model.provider || model.gateway_name || "Other models").trim();
      const current = groups.get(provider) || [];
      current.push(model);
      groups.set(provider, current);
    });
    return [...groups.entries()]
      .map(([provider, models]) => [provider, models.sort((a, b) => a.name.localeCompare(b.name))] as const)
      .sort(([a], [b]) => a.localeCompare(b));
  }, [modelCatalog]);
  const filteredParticipantBuckets = participantBuckets
    .map(([provider, models]) => [provider, models.filter((model) => {
      const term = participantSearch.trim().toLowerCase();
      return !term || [model.name, model.model_id, model.provider, model.gateway_name]
        .some((value) => String(value || "").toLowerCase().includes(term));
    })] as const)
    .filter(([, models]) => models.length > 0);
  const selectedParticipants = modelCatalog.filter((model) => selectedModelIds.includes(model.id));

  function chooseSearchItem(item: SearchItem) {
    if (item.run) openRun(item.run);
    else if (item.view) goTo(item.view);
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-is-collapsed" : ""}`}>
      {mobileNav && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}

      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""} ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
        <div className="sidebar-inner">
          <div className="brand-row">
            <button className="brand-lockup" onClick={newChat} aria-label="New chat home">
              {!sidebarCollapsed && <span className="brand-word">pergus</span>}
            </button>
            <button className="icon-button sidebar-collapse" onClick={() => setSidebarCollapsed((value) => !value)} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}>
              {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
            <button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={17} /></button>
          </div>

          <div className="sidebar-actions">
            <button className="new-chat-button" onClick={newChat} title="New chat">
              <Plus size={16} /><span>New chat</span>
              {!sidebarCollapsed && <kbd>⌘ N</kbd>}
            </button>
            <button className="quick-search-button" onClick={() => { setSearchOpen(true); setQuery(""); }} title="Quick search">
              <Search size={15} /><span>Quick search...</span>
              {!sidebarCollapsed && <kbd>⌘ K</kbd>}
            </button>
          </div>

          <div className="sidebar-section sidebar-primary-navigation" aria-label="Primary navigation">
            {!sidebarCollapsed && <div className="sidebar-section-label">WORKSPACE</div>}
            {viewItems.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return <button
                key={item.id}
                type="button"
                className={`sidebar-view-link ${active ? "active" : ""}`}
                data-view={item.id}
                onClick={() => goTo(item.id)}
                aria-current={active ? "page" : undefined}
                title={item.label}
              >
                <span className="sidebar-view-icon"><Icon size={15} aria-hidden="true" /></span>
                {!sidebarCollapsed && <span className="sidebar-view-label">{item.label}</span>}
                {!sidebarCollapsed && item.id === "memory" && pendingCount > 0 && <span className="sidebar-count">{pendingCount}</span>}
                <span className="sidebar-view-mark" aria-hidden="true" />
              </button>;
            })}
          </div>

          <div className="sidebar-section sidebar-recents">
            <button className="accordion-trigger" aria-expanded={expanded.recents} onClick={() => toggleSection("recents")} title="Recents">
              <Clock3 className="collapsed-recents-icon" size={15} />
              <span className="accordion-title">Recents</span>
              {!sidebarCollapsed && <ChevronRight className={`accordion-chevron ${expanded.recents ? "is-open" : ""}`} size={13} />}
            </button>
            {!sidebarCollapsed && <div className={`accordion-content ${expanded.recents ? "is-open" : ""}`}>
              <div className="accordion-content-inner">
                {pinnedRuns.length > 0 && <>
                  <div className="nested-label">PINNED</div>
                  <ul className="chat-tree-list">
                    {pinnedRuns.map((run) => <RecentRun key={run.id} run={run} pinned onOpen={() => openRun(run)} onPin={() => togglePinned(run)} />)}
                  </ul>
                </>}
                <div className="nested-label">RECENT CHATS</div>
                <ul className="chat-tree-list">
                  {recentRuns.map((run) => <RecentRun key={run.id} run={run} pinned={false} onOpen={() => openRun(run)} onPin={() => togglePinned(run)} />)}
                </ul>
                {runs.length === 0 && <p className="sidebar-empty">Your chats will appear here.</p>}
              </div>
            </div>}
          </div>

        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button desktop-rail-toggle" onClick={() => setSidebarCollapsed((value) => !value)} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}>{sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}</button>
            <button className="icon-button mobile-menu" onClick={() => { setSidebarCollapsed(false); setMobileNav(true); }} aria-label="Open menu"><Menu size={18} /></button>
            <span className="topbar-context">{activeLabel}</span>
          </div>
          <div className="topbar-right"><div className={status ? (gatewayReady ? "connection-pill online" : "connection-pill offline") : "connection-pill checking"}><i />{status ? (gatewayReady ? String(status.gateway.ready_models) + " models ready" : "Gateway offline") : "Connecting"}</div>
            <button className="icon-button refresh-button" onClick={() => void refresh()} title="Refresh status" aria-label="Refresh status"><RefreshCw size={15} /></button>
          </div>
        </header>

        {error && <div className="global-alert alert-error"><X size={15} /><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss error"><X size={14} /></button></div>}
        {notice && <div className="global-alert alert-notice"><Check size={15} /><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss notice"><X size={14} /></button></div>}

        {view === "chat" && <div className="chat-layout">
          <section className={`chat-scroll ${currentRun ? "has-result" : ""}`}>
            <div className="chat-content">
              {!currentRun && !running ? <div className="welcome-block">
                <h1>What can we work on?</h1>
                <div className="starter-prompts">
                  <button onClick={() => setPrompt("Research this topic and give me a concise, sourced explanation: ")}><Search size={15} /><span><strong>Research something</strong><small>Explore a question with sources</small></span><ArrowRight size={14} /></button>
                  <button onClick={() => setPrompt("Help me plan this project, break it into milestones and identify risks: ")}><Workflow size={15} /><span><strong>Plan a project</strong><small>Turn an idea into clear steps</small></span><ArrowRight size={14} /></button>
                  <button onClick={() => setPrompt("Review this code for correctness, maintainability and potential issues: ")}><Layers3 size={15} /><span><strong>Review some code</strong><small>Analyse implementation and trade-offs</small></span><ArrowRight size={14} /></button>
                </div>
              </div> : running ? <div className="run-pending" role="status" aria-live="polite">
                <span className="pending-indicator" aria-hidden="true"><i /><i /><i /></span>
                <div><strong>{groupMode ? "Models are responding" : "Working on your request"}</strong><small>{groupMode ? "Collecting independent model responses before synthesis." : "Preparing a response."}</small></div>
              </div> : <>
                <div className="conversation-prompt"><div><span className="message-role">YOU</span><p>{currentRun!.prompt}</p></div></div>
                <RunPanel run={currentRun!} />
              </>}
            </div>
          </section>

          <div className="composer-dock">
            <form className={running ? "chat-composer is-running" : "chat-composer"} onSubmit={(event) => { event.preventDefault(); void submitTask(); }}>
              <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void submitTask(); } }} placeholder={groupMode ? "Ask the room..." : "Message..."} rows={2} aria-label="Message" disabled={running} />
              <div className="composer-toolbar">
                <div className="composer-tools">
                  <div className="model-select-wrap">
                                <button className={`model-select ${modelMenuOpen ? "is-open" : ""}`} onClick={() => setModelMenuOpen((value) => !value)} aria-expanded={modelMenuOpen} aria-haspopup="menu" aria-label="Choose routing strategy">
                                  <span className="model-select-copy"><strong>{strategyLabel(strategy)}</strong><small>Model routing</small></span>
                                  <ChevronDown size={14} />
                                </button>
                                {modelMenuOpen && <div className="model-menu" role="menu">
                                  <div className="model-menu-heading">ROUTING STRATEGY</div>
                                  {(["smart", "balanced", "fast"] as const).map((option) => <button key={option} className={strategy === option ? "selected" : ""} role="menuitemradio" aria-checked={strategy === option} onClick={() => { setStrategy(option); setModelMenuOpen(false); }}>
                                    <span><strong>{strategyLabel(option)}</strong><small>{strategyDescription(option)}</small></span>
                                    {strategy === option && <Check size={15} />}
                                  </button>)}
                                  <div className="model-menu-footer">{gatewayReady ? `${status?.gateway?.ready_models ?? 0} models ready through gateway` : "Gateway is not connected"}</div>
                                </div>}
                              </div>

                  <button type="button" className={"tool-pill room-toggle " + (groupMode ? "tool-pill-active" : "")} aria-pressed={groupMode} onClick={() => {
                    setGroupMode((value) => !value);
                    setParticipantMenuOpen(false);
                    setModelMenuOpen(false);
                  }} title="Let two or three models compare their independent responses and synthesise a result"><Network size={14} /><span>Group chat</span></button>
                  {groupMode && <>
                    <div className="participant-menu-wrap" ref={participantMenuRef}>
                      <button type="button" className={"tool-pill participant-toggle " + (participantMenuOpen ? "is-open" : "")} aria-expanded={participantMenuOpen} aria-haspopup="dialog" onClick={() => {
                        setModelMenuOpen(false);
                        setParticipantMenuOpen((value) => !value);
                      }}>
                        <Users size={14} />
                        <span>{selectedModelIds.length ? selectedModelIds.length + " selected" : "Automatic"}</span>
                        <ChevronDown size={12} />
                      </button>
                      {participantMenuOpen && <section className="participant-menu" role="dialog" aria-label="Choose group chat participants">
                        <header className="participant-menu-head">
                          <div><strong>Participants</strong><span>Choose two or three models, or let routing decide.</span></div>
                          <button type="button" className="participant-auto" onClick={() => { setSelectedModelIds([]); setParticipantSearch(""); }}>Automatic</button>
                        </header>
                        <div className="participant-menu-summary">
                          <span>{selectedModelIds.length ? selectedModelIds.length + " of 3 selected" : "Automatic · 2–3 models"}</span>
                          <span>{modelCatalogLoading ? "Loading…" : availableModelCount + " available"}</span>
                        </div>
                        <label className="participant-search">
                          <Search size={13} />
                          <input value={participantSearch} onChange={(event) => setParticipantSearch(event.target.value)} placeholder="Find a model or provider..." aria-label="Find a group chat model" />
                          {participantSearch && <button type="button" aria-label="Clear participant search" onClick={() => setParticipantSearch("")}><X size={12} /></button>}
                        </label>
                        <div className="participant-provider-list">
                          {modelCatalogLoading ? <p className="participant-empty">Loading available models…</p>
                            : filteredParticipantBuckets.length ? filteredParticipantBuckets.map(([provider, models]) => {
                              const isExpanded = expandedParticipantProvider === provider || Boolean(participantSearch.trim());
                              const providerSelected = models.filter((model) => selectedModelIds.includes(model.id)).length;
                              return <section className={"participant-provider " + (isExpanded ? "is-expanded" : "")} key={provider}>
                                <button type="button" className="participant-provider-trigger" aria-expanded={isExpanded} onClick={() => setExpandedParticipantProvider((current) => current === provider ? null : provider)}>
                                  <ChevronRight size={13} />
                                  <strong>{provider}</strong>
                                  <small>{providerSelected ? providerSelected + " selected · " : ""}{models.length} available</small>
                                </button>
                                <div className="participant-model-reveal" aria-hidden={!isExpanded}>
                                  <div className="participant-model-list">
                                    {models.map((model) => {
                                      const selected = selectedModelIds.includes(model.id);
                                      const limitReached = selectedModelIds.length >= 3 && !selected;
                                      return <button type="button" role="checkbox" aria-checked={selected} disabled={limitReached} className={"participant-model " + (selected ? "is-selected" : "")} key={model.id} onClick={() => {
                                        setSelectedModelIds((current) => selected ? current.filter((id) => id !== model.id) : current.length < 3 ? [...current, model.id] : current);
                                      }}>
                                        <span className="participant-model-check">{selected && <Check size={11} />}</span>
                                        <span className="participant-model-copy"><strong>{model.name}</strong><small>{model.model_id}</small></span>
                                      </button>;
                                    })}
                                  </div>
                                </div>
                              </section>;
                            }) : <p className="participant-empty">No available models match that search.</p>}
                        </div>
                        <footer className="participant-menu-footer">
                          <span>{selectedModelIds.length === 1 ? "Select one more model to continue." : selectedModelIds.length ? "Pinned participants stay fixed for this run." : "Automatic picks distinct available models."}</span>
                          <button type="button" onClick={() => { setParticipantMenuOpen(false); setParticipantSearch(""); }}>Done</button>
                        </footer>
                      </section>}
                    </div>
                    <select className="room-round-select" aria-label="Discussion rounds" value={discussionRounds} onChange={(event) => setDiscussionRounds(Number(event.target.value) as 1 | 2)}><option value={1}>1 round</option><option value={2}>2 rounds</option></select>
                  </>}

                  <button type="button" className={`tool-pill ${searchRequested ? "tool-pill-active" : ""} ${!searchConfigured ? "tool-pill-unavailable" : ""}`} onClick={() => searchConfigured ? setSearchRequested((value) => !value) : goTo("settings")} title={searchConfigured ? "Ask the coordinator to use configured web search" : "Configure SearXNG in settings first"}><Globe2 size={14} /><span>Web search</span>{searchConfigured && <span className="tool-state-dot" />}</button>
                  {externalMemoryCount > 0 && <label className={includeMemory ? "tool-pill memory-pill tool-pill-active" : "tool-pill memory-pill"} title="Use reviewed memories you approved for external model use"><Fingerprint size={14} /><span>Memory</span><input type="checkbox" checked={includeMemory} onChange={(event) => setIncludeMemory(event.target.checked)} /></label>}
                </div>
                <div className="composer-submit-side">
                  {!groupMode && <div className="mode-select" role="group" aria-label="Run mode">
                    {(["quick", "normal", "deep"] as Mode[]).map((item) => <button type="button" key={item} className={mode === item ? "selected" : ""} onClick={() => setMode(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}
                  </div>}
                  <button className="send-button" type="submit" disabled={!prompt.trim() || running || (groupMode && selectedModelIds.length === 1)} aria-label={running ? "Task running" : groupMode ? "Send to model room" : "Send message"}>
                    {running ? <span className="spinner" /> : <Send size={15} />}
                  </button>
                </div>
              </div>
            </form>
            <div className="composer-disclaimer"><span>{groupMode && selectedModelIds.length === 1 ? "Choose at least two models" : "Ctrl + Enter to run"}</span>{groupMode && selectedModelIds.length >= 2 && <span>{selectedParticipants.map((model) => model.name).join(" · ")}</span>}</div>
          </div>
        </div>}

        {view === "runs" && <div className="page-wrap"><section className="content-view">
          <div className="page-heading"><div className="eyebrow">ACTIVITY</div><h1>Run history</h1><p>Past tasks and their worker contributions, stored in your local database.</p></div>
          <div className="history-list">{runs.length ? runs.map((run) => <button className="history-row" key={run.id} onClick={() => openRun(run)}><div className="history-icon"><Workflow size={16} /></div><div className="history-copy"><strong>{run.prompt.slice(0, 110)}</strong><span>{run.mode} · {new Date(run.created_at || Date.now()).toLocaleString()}</span></div><span className={`status-tag ${run.status}`}>{run.status}</span><ArrowRight size={15} /></button>) : <EmptyState title="No runs yet" text="Your completed tasks will appear here." />}</div>
        </section></div>}

        {view === "memory" && <div className="page-wrap"><section className="content-view">
          <div className="page-heading"><div className="eyebrow">CONTEXT LIBRARY</div><h1>Memory &amp; imports</h1><p>Review imported context and decide which memories can be included in tasks.</p></div>
          <div className="import-card"><div className="import-symbol"><Archive size={19} /></div><div className="import-copy"><strong>Import ChatGPT data export</strong><span>Choose the ZIP from your export email. The importer never calls a model.</span><small>Original archive retained in private/import/exports · duplicate ZIPs detected by SHA-256</small></div><label className="upload-button">{busyImport ? <><span className="spinner dark" /> Importing</> : <><FileUp size={14} /> Choose ZIP</>}<input type="file" accept=".zip,application/zip" disabled={busyImport} onChange={(event) => { void importFile(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label></div>
          <div className="memory-stats"><div className="stat-card"><span>Pending review</span><strong>{memories.length}</strong><small>Need your decision</small></div><div className="stat-card"><span>Imports</span><strong>{imports.length}</strong><small>Export archives indexed</small></div><div className="stat-card"><span>Model access</span><strong>Off</strong><small>Nothing shared by default</small></div></div>
          <div className="section-heading"><div><div className="eyebrow">REVIEW QUEUE</div><h2>Suggested memories</h2></div><span className="section-note">{memories.length} awaiting review</span></div>
          <div className="memory-list">{memories.length ? memories.map((item) => <article className="memory-card" key={item.id}><div className="memory-card-top"><span className="pending-dot" /> PENDING REVIEW <span className="memory-date">{item.created_at ? new Date(item.created_at).toLocaleDateString() : ""}</span></div><h3>{item.title}</h3><p>{item.content}</p><div className="memory-actions"><button className="quiet-button" onClick={() => void review(item, false, false)}><X size={13} /> Reject</button><button className="approve-local" onClick={() => void review(item, true, false)}><Check size={13} /> Approve locally</button><button className="approve-external" onClick={() => { if (window.confirm("This memory may be included in a prompt to an external model, but only when you opt in on a task. Approve external use?")) void review(item, true, true); }}><Send size={12} /> Approve for model use</button></div></article>) : <EmptyState title="Nothing waiting for review" text="No pending candidates. Import an export to review possible memories." />}</div>
          {imports.length > 0 && <div className="section-block"><div className="section-heading"><div><div className="eyebrow">SOURCE ARCHIVES</div><h2>Imported exports</h2></div></div><div className="history-list">{imports.map((item) => <div className="history-row static-row" key={item.id}><div className="history-icon"><Archive size={16} /></div><div className="history-copy"><strong>{item.filename}</strong><span>{item.conversation_count} conversations · {item.message_count} messages</span></div><span className="status-tag completed">Local</span></div>)}</div></div>}
        </section></div>}

        {view === "models" && <div className="page-wrap"><section className="content-view">
          <div className="page-heading"><div className="eyebrow">MODEL REGISTRY</div><h1>Model pool</h1><p>One catalogue across your connected gateways. Code uses reported capabilities and provider metadata to route each worker.</p></div>
          <div className="model-pool-stats">
            <div className="stat-card"><span>Discovered</span><strong>{modelCatalog.length}</strong><small>Across all gateways</small></div>
            <div className="stat-card"><span>Available</span><strong>{availableModelCount}</strong><small>Reported ready by gateways</small></div>
            <div className="stat-card"><span>Connections</span><strong>{reachableGatewayCount}/{modelGateways.length}</strong><small>Reachable gateways</small></div>
          </div>
          <div className="model-pool-connections">
            {modelGateways.map((gateway) => <div className="model-gateway-row" key={gateway.id}>
              <span className={gateway.reachable ? "gateway-dot online" : "gateway-dot"} />
              <div><strong>{gateway.name}</strong><small>{gateway.id} · {gateway.model_count} models</small></div>
              <span className="model-gateway-state">{gateway.reachable ? "Connected" : gateway.error || "Offline"}</span>
            </div>)}
          </div>
          <div className="model-pool-toolbar">
            <input value={modelSearch} onChange={(event) => setModelSearch(event.target.value)} placeholder="Search models or providers..." aria-label="Search model catalogue" />
            <div className="model-filter-group">
              <button type="button" className={modelFilters.includes("vision") ? "active" : ""} onClick={() => setModelFilters((items) => items.includes("vision") ? items.filter((item) => item !== "vision") : [...items, "vision"])}>Vision</button>
              <button type="button" className={modelFilters.includes("tools") ? "active" : ""} onClick={() => setModelFilters((items) => items.includes("tools") ? items.filter((item) => item !== "tools") : [...items, "tools"])}>Tools</button>
              <select value={minimumContext} onChange={(event) => setMinimumContext(event.target.value)} aria-label="Minimum context length">
                <option value="0">Any context</option>
                <option value="32768">32K+</option>
                <option value="131072">128K+</option>
                <option value="1048576">1M+</option>
              </select>
            </div>
          </div>
          <div className="model-pool-results-head"><strong>{visibleModels.length} of {modelCatalog.length} shown models</strong><button type="button" onClick={() => { setModelFilters([]); setMinimumContext("0"); setModelSearch(""); }}>Clear filters</button></div>
          {modelCatalogLoading ? <EmptyState title="Loading model catalogue" text="Discovering models across configured gateways." /> : visibleModels.length ? <div className="model-catalog-list">
            {visibleModels.map((model) => <article className="model-catalog-card" key={model.id}>
              <div className="model-catalog-main">
                <div><strong>{model.name}</strong><small>{model.provider} · {model.gateway_name}</small></div>
                <span className={model.available ? "model-status available" : "model-status unavailable"}>{model.available ? "Available" : model.execution_status}</span>
              </div>
              <div className="model-catalog-meta">
                {model.context_length ? <span>{formatContext(model.context_length)} context</span> : <span>Context unknown</span>}
                {model.capabilities.map((capability) => <span key={capability}>{capability}</span>)}
                {model.reliability_score !== undefined && <span>Reliability {formatScore(model.reliability_score)}</span>}
                {model.speed_score !== undefined && <span>Speed {formatScore(model.speed_score)}</span>}
                {model.intelligence_score !== undefined && <span>Intelligence {formatScore(model.intelligence_score)}</span>}
                {model.score !== undefined && <span>Score {formatScore(model.score)}</span>}
                {model.limits !== undefined && <span>Limits {formatModelMeta(model.limits)}</span>}
                {model.pricing !== undefined && <span>Pricing {formatModelMeta(model.pricing)}</span>}
              </div>
              <div className="model-catalog-id">{model.id}</div>
            </article>)}
          </div> : <EmptyState title="No models match these filters" text="Change the search or capability filters to see more models." />}
        </section></div>}

        {view === "settings" && <div className="page-wrap"><section className="content-view">
          <div className="page-heading"><div className="eyebrow">CONFIGURATION</div><h1>Settings</h1><p>This app runs on your machine. Model providers are reached only through the gateway you configure.</p></div>
          <div className="settings-grid">
            <div className="settings-card"><div className="settings-card-head"><div className="info-icon"><Network size={16} /></div><div><h3>Model gateways</h3><span>{reachableGatewayCount} of {modelGateways.length} reachable from the model pool</span></div><span className={`connection-pill ${gatewayReady ? "online" : "offline"}`}><i />{gatewayReady ? "Online" : "Offline"}</span></div><div className="settings-details"><div><span>Connections</span><strong>{status?.gateway?.gateways?.length ?? 0}</strong></div><div><span>Ready models</span><strong>{status?.gateway?.ready_models ?? 0}</strong></div><div><span>Credentials</span><strong>Server-side environment only</strong></div></div><div className="gateway-settings-list">{(status?.gateway?.gateways || []).map((gateway: GatewayStatus) => <div className="gateway-settings-row" key={gateway.id}><span className={gateway.reachable ? "gateway-dot online" : "gateway-dot"} /><span>{gateway.name}</span><small>{gateway.reachable ? gateway.model_count + " models" : gateway.error || "Offline"}</small></div>)}</div><p className="settings-help">Configure multiple OpenAI-compatible endpoints with <code>FLEEDAI_GATEWAYS_JSON</code> in the root <code>.env</code>. Keep each provider credential in its own environment variable; keys are never sent to the browser.</p></div>
            <div className="settings-card"><div className="settings-card-head"><div className="info-icon"><Search size={16} /></div><div><h3>Web search</h3><span>{searchConfigured ? "SearXNG endpoint configured" : "Optional connector"}</span></div><span className={`connection-pill ${searchConfigured ? "online" : "offline"}`}><i />{searchConfigured ? "Configured" : "Off"}</span></div><p className="settings-help">Set <code>FLEEDAI_SEARXNG_URL</code> to an existing SearXNG base URL in <code>.env</code>. The Web search composer control becomes available when this connector is configured.</p></div>
            <div className="settings-card"><div className="settings-card-head"><div className="info-icon"><LockKeyhole size={16} /></div><div><h3>Privacy boundaries</h3><span>Current safeguards</span></div><ShieldCheck className="verified-icon" size={17} /></div><ul className="privacy-list"><li><CheckCircle2 size={14} /> Bound to 127.0.0.1 only</li><li><CheckCircle2 size={14} /> Original export never enters prompts</li><li><CheckCircle2 size={14} /> Pending memories are local-only</li><li><CheckCircle2 size={14} /> External memory requires explicit approval and task opt-in</li></ul></div>
            <div className="settings-card"><div className="settings-card-head"><div className="info-icon"><Database size={16} /></div><div><h3>Storage</h3><span>PostgreSQL + pgvector</span></div></div><p className="settings-help">Task runs, imported text and memory review state are stored in the local Docker volume. The vector extension is enabled; semantic embeddings are not generated until an embedding model and vector size are deliberately selected.</p></div>
          </div>
        </section></div>}

      </main>

      {searchOpen && <div className="search-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setSearchOpen(false); }}>
        <div className="search-dialog" role="dialog" aria-modal="true" aria-label="Quick search">
          <div className="search-input-wrap"><Search size={17} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search chats and navigation..." /><kbd>ESC</kbd></div>
          <div className="search-results">{filteredSearchItems.length ? filteredSearchItems.map((item, index) => <button key={`${item.label}-${index}`} onClick={() => chooseSearchItem(item)}><span className="search-result-icon">{item.run ? <MessageSquare size={15} /> : <Search size={15} />}</span><span className="search-result-copy"><strong>{item.label}</strong><small>{item.meta}</small></span><ArrowRight size={14} /></button>) : <p>No results found.</p>}</div>
          <div className="search-footer"><span><kbd>↵</kbd> Open</span><span><kbd>Esc</kbd> Close</span></div>
        </div>
      </div>}

    </div>
  );
}

function RecentRun({ run, pinned, onOpen, onPin }: { run: RunResult; pinned: boolean; onOpen: () => void; onPin: () => void }) {
  return <li className="recent-run group">
    <button className="recent-run-open" onClick={onOpen} title={run.prompt}>
      <span className="recent-run-title">{run.prompt || "Untitled task"}</span>
      <span className="recent-run-meta">{run.mode} · {run.status}</span>
    </button>
    <button className={`recent-pin ${pinned ? "is-pinned" : ""}`} onClick={(event) => { event.stopPropagation(); onPin(); }} aria-label={`${pinned ? "Unpin" : "Pin"} ${run.prompt}`} title={pinned ? "Unpin" : "Pin"}><Pin size={13} /></button>
  </li>;
}

function formatContext(value: number) {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1) + "M";
  if (value >= 1024) return Math.round(value / 1024) + "K";
  return String(value);
}

function formatScore(value: number) {
  return String(Math.round(value <= 1 ? value * 100 : value));
}

function formatModelMeta(value: Record<string, unknown> | string | number) {
  const text = typeof value === "object" ? JSON.stringify(value) : String(value);
  return text.length > 64 ? text.slice(0, 61) + "..." : text;
}

function strategyLabel(strategy: string) {
  if (strategy === "balanced") return "Balanced";
  if (strategy === "fast") return "Fast routing";
  return "Smart routing";
}

function strategyDescription(strategy: string) {
  if (strategy === "balanced") return "Balance speed and capability";
  if (strategy === "fast") return "Prefer quicker responses";
  return "Choose a suitable model per task";
}


function renderableMarkdown(value: string) {
  return value.replace(/\\([`*_])/g, "$1");
}

function RunPanel({ run }: { run: RunResult }) {
  return <section className="run-panel"><div className="run-panel-head"><div><div className="eyebrow">{run.mode === "group" ? "MODEL ROOM · COLLABORATIVE RESULT" : `TASK RESULT · ${run.mode.toUpperCase()}`}</div><h2>{run.status === "completed" ? "Completed" : "Task needs attention"}</h2></div><span className={`status-tag ${run.status}`}>{run.status}</span></div>
    {run.mode === "group" && run.worker_results?.length > 0 && <section className="room-transcript" aria-label="Group chat transcript">
      <div className="room-transcript-heading">
        <div><div className="eyebrow">GROUP CHAT</div><h3>Conversation</h3></div>
        <span>{new Set(run.worker_results.map((worker) => worker.worker)).size} participants · {run.worker_results.some((worker) => worker.round === 2) ? "2 rounds" : "1 round"}</span>
      </div>
      {run.worker_results.map((worker, index) => <article className="room-message" key={worker.worker + "-" + (worker.round || index) + "-" + index}>
        <header className="room-message-head">
          <div><span className="room-round-label">{worker.round === 2 ? "FOLLOW-UP" : "FIRST RESPONSE"}</span><strong>{worker.worker}</strong></div>
          <span className="room-model-label">{[worker.provider, worker.model].filter(Boolean).join(" · ")}</span>
        </header>
        <div className="room-message-body"><ReactMarkdown remarkPlugins={[remarkGfm]}>{renderableMarkdown(worker.output || "")}</ReactMarkdown></div>
      </article>)}
    </section>}
    {run.mode !== "group" && (run.answer
      ? <div className="answer-body"><ReactMarkdown remarkPlugins={[remarkGfm]}>{renderableMarkdown(run.answer)}</ReactMarkdown></div>
      : <p className="run-error">{run.error || "No response was returned."}</p>)}
    {run.mode === "group" && run.answer && <section className="run-synthesis"><div className="eyebrow">SYNTHESIS</div><h3>Combined answer</h3><div className="answer-body"><ReactMarkdown remarkPlugins={[remarkGfm]}>{renderableMarkdown(run.answer)}</ReactMarkdown></div></section>}
    {run.events?.length > 0 && run.mode !== "group" && <div className="event-strip">{run.events.map((event, index) => <span key={`${event.stage}-${index}`}><CheckCircle2 size={12} />{event.stage}</span>)}</div>}
    {run.mode !== "group" && run.worker_results?.length > 0 && <div className="run-workers"><h3>{run.mode === "group" ? "Room discussion" : "Worker contributions"}</h3>{run.worker_results.map((worker, index) => <details key={`${worker.worker}-${index}`}><summary><span className="worker-dot" /><strong>{worker.worker}</strong><span>{worker.model || "Routed model"}</span><ChevronDown size={13} /></summary><p>{worker.output}</p></details>)}</div>}
    {run.sources?.length > 0 && <div className="run-sources"><h3>Sources</h3>{run.sources.map((source, index) => <a key={`${source.url}-${index}`} href={source.url} target="_blank" rel="noreferrer"><Globe2 size={12} />{source.title}<ArrowDown size={11} /></a>)}</div>}
    {run.critique && <details className="critic-details"><summary>Critic review <ChevronDown size={13} /></summary><p>{run.critique}</p></details>}
  </section>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><div className="empty-icon"><Archive size={17} /></div><strong>{title}</strong><span>{text}</span></div>;
}

export default App;
