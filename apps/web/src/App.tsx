import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Chat as ChatIcon, History as HistoryIcon, Memory as MemoryIcon, Models as ModelsIcon, Settings as SettingsIcon, SidebarToggle, Plus as PlusIcon, QuickSearch as QuickSearchIcon, SmartRouting as SmartRoutingIcon, GroupChat as GroupChatIcon, WebSearch as WebSearchIcon, Mic as MicIcon, ArrowUp as ArrowUpIcon, ArrowDown as ArrowDownIcon, StopSquare as StopSquareIcon, Copy as CopyIcon, Check as CheckIcon, Chevron as ChevronIcon, Refresh as RefreshIcon, StatusCompleted, StatusFailed, StatusIdle, StatusRunning, ArchiveIcon, FileUpIcon, BookOpenIcon, MenuIcon, PinIcon, FolderIcon, FolderPlusIcon, TrashIcon, SendIcon, ShieldCheckIcon, XIcon, ChevronRightIcon, ArrowRightIcon, ArrowUpRightIcon, Gear as GearIcon, Sun as SunIcon, Sliders as SlidersIcon } from "./components/Icons";
import { BrandIcon } from "./components/BrandIcons";
import { LoginHome } from "./components/LoginHome";
import { Command } from "cmdk";
import { api, type Folder as FolderRecord, type MemoryItem, type ModelCard, type RunResult, type StatusInfo } from "./api";

type View = "chat" | "runs" | "memory" | "models" | "settings";
type Mode = "quick" | "normal" | "deep";
type SearchItem = { label: string; meta: string; view?: View; run?: RunResult; action?: () => void; group: "Go to" | "Actions" | "Chats"; shortcut?: string };

/* Paco Coursey cmdk-style ranking: prefix > substring > subsequence, so
   typing "light" floats the theme action first. -1 = no match. */
function searchScore(item: SearchItem, rawQuery: string): number {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return 0;
  const label = item.label.toLowerCase();
  const meta = `${item.label} ${item.meta}`.toLowerCase();
  if (label.startsWith(q)) return 100;
  const at = label.indexOf(q);
  if (at >= 0) return 80 - Math.min(at, 40);
  if (meta.includes(q)) return 60;
  let qi = 0; let first = -1; let last = -1;
  for (let i = 0; i < label.length && qi < q.length; i++) {
    if (label[i] === q[qi]) { if (first < 0) first = i; last = i; qi++; }
  }
  return qi === q.length ? 40 - Math.min(last - first + 1 - q.length, 30) : -1;
}

function searchItemValue(item: SearchItem): string {
  if (item.run) return `chat:${item.run.id}`;
  if (item.view) return `go:${item.view}`;
  return `act:${item.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

const viewItems: Array<{ id: View; label: string; icon: ComponentType<{ size?: number; className?: string }>; group: string }> = [
  { id: "chat", label: "Chat", icon: ChatIcon, group: "Explore" },
  { id: "runs", label: "History", icon: HistoryIcon, group: "Explore" },
  { id: "memory", label: "Memory", icon: MemoryIcon, group: "Library" },
  { id: "models", label: "Models", icon: ModelsIcon, group: "Library" },
];

function viewFromHash(): View {
  const hash = window.location.hash.replace(/^#\/?/, "");
  return viewItems.some((item) => item.id === hash) ? (hash as View) : "chat";
}

function RunStatusIcon({ status, size = 14 }: { status?: string; size?: number }) {
  if (status === "failed" || status === "error") return <StatusFailed size={size} />;
  if (status === "running" || status === "pending") return <StatusRunning size={size} />;
  if (status === "completed" || status === "complete") return <StatusCompleted size={size} />;
  return <StatusIdle size={size} />;
}


type SettingsPrefs = { toasts: boolean; autoscroll: boolean; elapsed: boolean; codeWrap: boolean; defaultEffort: string; defaultRouting: string; councilRounds: string; personalGreeting: boolean };
const DEFAULT_SETTINGS_PREFS: SettingsPrefs = { toasts: true, autoscroll: true, elapsed: true, codeWrap: false, defaultEffort: "", defaultRouting: "", councilRounds: "1", personalGreeting: true };
function loadSettingsPrefs(): SettingsPrefs {
  try {
    const raw = window.localStorage.getItem("pergus:settings-prefs");
    if (!raw) return { ...DEFAULT_SETTINGS_PREFS };
    return { ...DEFAULT_SETTINGS_PREFS, ...(JSON.parse(raw) as Partial<SettingsPrefs>) };
  } catch { return { ...DEFAULT_SETTINGS_PREFS }; }
}
const ROUTING_STRATEGIES = ["smart", "balanced", "fast"] as const;
const SETTINGS_CATEGORIES: Array<{ id: string; label: string; group: string }> = [
  { id: "general", label: "General", group: "Workspace" },
  { id: "appearance", label: "Appearance", group: "Workspace" },
  { id: "composer", label: "Chat & Composer", group: "Workspace" },
  { id: "keybindings", label: "Keybindings", group: "Workspace" },
  { id: "gateways", label: "Gateways & Providers", group: "Agents & Models" },
  { id: "council", label: "Council (Group Chat)", group: "Agents & Models" },
  { id: "websearch", label: "Web Search", group: "Agents & Models" },
  { id: "memory", label: "Memory & Storage", group: "Data & Privacy" },
  { id: "privacy", label: "Privacy Boundaries", group: "Data & Privacy" },
  { id: "guide", label: "Quick Guide", group: "Data & Privacy" },
];
function SettingsSwitch({ checked, onChange, label, description, disabled, title }: { checked: boolean; onChange: (value: boolean) => void; label: string; description?: string; disabled?: boolean; title?: string }) {
  return <div className="settings-pref-row">
    <span className="settings-pref-copy"><strong>{label}</strong>{description && <small>{description}</small>}</span>
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="apple-switch" disabled={disabled} title={title} onClick={() => onChange(!checked)}><span className="apple-switch-knob" aria-hidden="true" /></button>
  </div>;
}

function categoryIcon(id: string) {
  const props = { size: 15, className: "settings-rail-icon" } as const;
  switch (id) {
    case "appearance": return <SunIcon {...props} />;
    case "composer": return <ChatIcon {...props} />;
    case "keybindings": return <QuickSearchIcon {...props} />;
    case "gateways": return <SmartRoutingIcon {...props} />;
    case "council": return <GroupChatIcon {...props} />;
    case "websearch": return <WebSearchIcon {...props} />;
    case "memory": return <MemoryIcon {...props} />;
    case "privacy": return <ShieldCheckIcon {...props} />;
    case "guide": return <BookOpenIcon {...props} />;
    default: return <SettingsIcon {...props} />;
  }
}

function UserPrompt({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [fullHeight, setFullHeight] = useState<number | undefined>(undefined);
  const isLong = text.length > 420 || text.split("\n").length > 6;
  useEffect(() => { const el = bodyRef.current; if (el) setFullHeight(el.scrollHeight); }, [text]);
  const lead = text.match(/^(\s*)(\/[\w-]+|@[\w.-]+|\$[\w-]+)/);
  return <div className={`conversation-prompt ${isLong && !expanded ? "is-collapsed" : ""}`}>
    <div ref={bodyRef} className="conversation-prompt-body" style={isLong ? { maxHeight: expanded ? fullHeight : 140 } : undefined}>
      <p>{lead ? <>{lead[1]}<span className="prompt-token">{lead[2]}</span>{text.slice(lead[0].length)}</> : text}</p>
    </div>
    {isLong && <button type="button" className="conversation-prompt-toggle" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? "Show less" : "Show more"}</button>}
  </div>;
}

function App() {
  const [view, setView] = useState<View>(() => viewFromHash());
  const [mode, setMode] = useState<Mode>(() => { const v = loadSettingsPrefs().defaultEffort; return v === "quick" || v === "deep" ? v : "normal"; });
  const [groupMode, setGroupMode] = useState(false);
  const [discussionRounds, setDiscussionRounds] = useState<1 | 2>(() => loadSettingsPrefs().councilRounds === "2" ? 2 : 1);
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([]);
  const [participantMenuOpen, setParticipantMenuOpen] = useState(false);
  const [expandedParticipantProvider, setExpandedParticipantProvider] = useState<string | null>(null);
  const [participantSearch, setParticipantSearch] = useState("");
  const participantMenuRef = useRef<HTMLDivElement>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);
  const modelTriggerRef = useRef<HTMLButtonElement>(null);
  const participantTriggerRef = useRef<HTMLButtonElement>(null);
  const searchDialogRef = useRef<HTMLDivElement>(null);
  const suppressSearchRestoreRef = useRef(false);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const chatScrollRef = useRef<HTMLElement>(null);
  const stickToBottomRef = useRef(true);
  const freshResultRef = useRef(false);
  const mainRef = useRef<HTMLElement>(null);
  const pinMigrationRef = useRef(false);
  const [cmdkValue, setCmdkValue] = useState("");
  const [strategy, setStrategy] = useState<string>(() => { const v = loadSettingsPrefs().defaultRouting; return (ROUTING_STRATEGIES as readonly string[]).includes(v) ? v : "smart"; });
  const [prompt, setPrompt] = useState("");
  const [includeMemory, setIncludeMemory] = useState(false);
  const [searchRequested, setSearchRequested] = useState(false);
  const [status, setStatus] = useState<StatusInfo | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [runElapsed, setRunElapsed] = useState(0);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [confirmExternalId, setConfirmExternalId] = useState<string | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [runs, setRuns] = useState<RunResult[]>([]);
  const [archivedRuns, setArchivedRuns] = useState<RunResult[]>([]);
  const [folders, setFolders] = useState<FolderRecord[]>([]);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [approvedMemories, setApprovedMemories] = useState<MemoryItem[]>([]);
  const [approvedAllMemories, setApprovedAllMemories] = useState<MemoryItem[]>([]);
  const [dismissedMemories, setDismissedMemories] = useState<MemoryItem[]>([]);
  const [imports, setImports] = useState<any[]>([]);
  const [modelCatalog, setModelCatalog] = useState<ModelCard[]>([]);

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
  const [listening, setListening] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<"all" | "completed" | "failed">("all");
  const [historyScope, setHistoryScope] = useState<"active" | "archived">("active");
  const [historyFolder, setHistoryFolder] = useState<string>("all");
  const [folderDraft, setFolderDraft] = useState("");
  const [folderCreatorOpen, setFolderCreatorOpen] = useState(false);
  const [pendingFolderRunId, setPendingFolderRunId] = useState<string | null>(null);
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [folderRenameDraft, setFolderRenameDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteFolderId, setConfirmDeleteFolderId] = useState<string | null>(null);
  const [leavingRunIds, setLeavingRunIds] = useState<string[]>([]);
  const [historySearch, setHistorySearch] = useState("");
  const [memoryTab, setMemoryTab] = useState<"pending" | "approved" | "dismissed">("pending");
  const [importDragging, setImportDragging] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState<string | null>(null);
  const [historyThumb, setHistoryThumb] = useState({ x: 0, w: 0, ready: false });
  const [capabilityThumb, setCapabilityThumb] = useState({ x: 0, w: 0, ready: false });
  const historySegRef = useRef<HTMLDivElement>(null);
  const capabilitySegRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const runAbortRef = useRef<AbortController | null>(null);
  const attachInputRef = useRef<HTMLInputElement>(null);
  const modeSelectRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const [toastText, setToastText] = useState("");
  const [toastVisible, setToastVisible] = useState(false);
  const [modeThumb, setModeThumb] = useState({ x: 0, w: 0, ready: false });
  const [promptCaret, setPromptCaret] = useState<number | null>(null);
  const [popoverIndex, setPopoverIndex] = useState(0);
    const [popoverDismissed, setPopoverDismissed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(() => window.location.hash.replace(/^#\/?/, "") === "settings");
  const [settingsMobileView, setSettingsMobileView] = useState<"list" | "detail">("list");
  const [runSettingsOpen, setRunSettingsOpen] = useState(false);
  // Default and invalid values resolve to "system", matching the pre-paint
  // script in index.html — first visit follows the OS with no flash or flip.
  const [themePref, setThemePref] = useState<"dark" | "light" | "system">(() => { try { const v = window.localStorage.getItem("pergus-theme"); return v === "light" || v === "dark" || v === "system" ? v : "system"; } catch { return "system"; } });
  const [systemLight, setSystemLight] = useState(() => window.matchMedia("(prefers-color-scheme: light)").matches);
  const effectiveTheme: "dark" | "light" = themePref === "system" ? (systemLight ? "light" : "dark") : themePref;
  const [displayName, setDisplayName] = useState(() => { try { return window.localStorage.getItem("pergus-display-name") || "hamood"; } catch { return "hamood"; } });
  const [entered, setEntered] = useState(() => { try { return window.localStorage.getItem("pergus-entered") === "1"; } catch { return false; } });
  const enterApp = () => { try { window.localStorage.setItem("pergus-entered", "1"); } catch { /* localStorage optional. */ } setEntered(true); };
  useEffect(() => { try { window.localStorage.setItem("pergus-display-name", displayName); } catch { /* Display name is optional. */ } }, [displayName]);
  const shownName = displayName.trim() || "hamood";
  const avatarLetter = shownName.charAt(0).toUpperCase();
  const greetingWord = (() => { const h = new Date().getHours(); return h < 12 ? "morning" : h < 18 ? "afternoon" : "evening"; })();
  const [historyFlyoutOpen, setHistoryFlyoutOpen] = useState(false);
  const [historyFlyoutPos, setHistoryFlyoutPos] = useState({ x: 0, y: 0 });
  const historyAnchorRef = useRef<HTMLDivElement>(null);
  const historyCloseTimer = useRef<number | undefined>(undefined);
  const historyFlyoutOpenRef = useRef(historyFlyoutOpen);
  historyFlyoutOpenRef.current = historyFlyoutOpen;
  function openHistoryFlyout() {
    if (window.innerWidth < 768) return;
    window.clearTimeout(historyCloseTimer.current);
    const el = historyAnchorRef.current;
    if (el) { const r = el.getBoundingClientRect(); setHistoryFlyoutPos({ x: r.right + 8, y: Math.max(8, Math.min(r.top, window.innerHeight - 272)) }); }
    setHistoryFlyoutOpen(true);
  }
  function scheduleHistoryFlyoutClose() {
    window.clearTimeout(historyCloseTimer.current);
    historyCloseTimer.current = window.setTimeout(() => setHistoryFlyoutOpen(false), 120);
  }
  const settingsSearchRef = useRef<HTMLInputElement>(null);
  const settingsOpenRef = useRef(settingsOpen);
  settingsOpenRef.current = settingsOpen;
  const viewRef = useRef(view);
  viewRef.current = view;
  useEffect(() => {
    document.documentElement.dataset.theme = effectiveTheme;
    try { window.localStorage.setItem("pergus-theme", themePref); } catch { /* Theme preference is optional. */ }
  }, [effectiveTheme, themePref]);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => setSystemLight(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const [prefs, setPrefs] = useState<SettingsPrefs>(loadSettingsPrefs);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const [settingsCategory, setSettingsCategory] = useState("general");
  const [settingsSearch, setSettingsSearch] = useState("");
  const [selectedGatewayId, setSelectedGatewayId] = useState<string | null>(null);
  const [modelInspector, setModelInspector] = useState<ModelCard | null>(null);
  const [modelMenuIndex, setModelMenuIndex] = useState(0);
  const [attachedFiles, setAttachedFiles] = useState<Array<{ name: string; text: string }>>([]);
  const [welcomeLeaving, setWelcomeLeaving] = useState(false);
  useEffect(() => { try { window.localStorage.setItem("pergus:settings-prefs", JSON.stringify(prefs)); } catch { /* Preferences are optional. */ } }, [prefs]);

  function copyEnvName(name: string) {
    void navigator.clipboard?.writeText(name).then(() => { setCopiedEnv(name); showToast(`Copied ${name}`); window.setTimeout(() => setCopiedEnv((current) => (current === name ? null : current)), 1800); }).catch(() => undefined);
  }
  function copyModelId(model: ModelCard) {
    void navigator.clipboard?.writeText(model.id).then(() => showToast("Copied model ID")).catch(() => undefined);
  }
  function useModelInChat(model: ModelCard) {
    setSelectedModelIds([model.id]);
    setModelInspector(null);
    goTo("chat");
    showToast(`${model.name} selected`);
  }
  function addToCouncil(model: ModelCard) {
    if (selectedModelIds.includes(model.id)) { setGroupMode(true); setModelInspector(null); showToast(`${model.name} is already in Council`); return; }
    if (selectedModelIds.length >= 3) { showToast("Council holds up to three models"); return; }
    setSelectedModelIds((current) => [...current, model.id]);
    setGroupMode(true);
    setModelInspector(null);
    showToast(`${model.name} added to Council`);
  }
  function updatePref<K extends keyof SettingsPrefs>(key: K, value: SettingsPrefs[K]) {
    setPrefs((current) => ({ ...current, [key]: value }));
  }
  function selectMemoryTab(tab: "pending" | "approved" | "dismissed") {
    setMemoryTab(tab);
    if (tab === "dismissed") void api.memories("rejected").then((result) => setDismissedMemories(result.data || [])).catch(() => undefined);
  }
  function showToast(message: string) {
    if (!prefsRef.current.toasts) return;
    setToastText(message);
    setToastVisible(true);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastVisible(false), 2200);
  }

  useEffect(() => {
    function measureModeThumb() {
      const container = modeSelectRef.current;
      if (!container) return;
      const button = container.querySelector<HTMLButtonElement>(`button[data-mode="${mode}"]`);
      if (!button) return;
      setModeThumb({ x: button.offsetLeft, w: button.offsetWidth, ready: true });
    }
    measureModeThumb();
    const frame = requestAnimationFrame(measureModeThumb);
    window.addEventListener("resize", measureModeThumb);
    document.fonts?.ready.then(measureModeThumb).catch(() => undefined);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", measureModeThumb); };
  }, [mode, groupMode, view]);

  useEffect(() => {
    function measureHistoryThumb() {
      const container = historySegRef.current;
      if (!container) return;
      const button = container.querySelector<HTMLButtonElement>(`button[data-seg="${historyFilter}"]`);
      if (!button) return;
      setHistoryThumb({ x: button.offsetLeft, w: button.offsetWidth, ready: true });
    }
    measureHistoryThumb();
    const frame = requestAnimationFrame(measureHistoryThumb);
    window.addEventListener("resize", measureHistoryThumb);
    document.fonts?.ready.then(measureHistoryThumb).catch(() => undefined);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", measureHistoryThumb); };
  }, [historyFilter, view]);

  useEffect(() => {
    function measureCapabilityThumb() {
      const container = capabilitySegRef.current;
      if (!container) return;
      const activeSegment = modelFilters[0] ?? "all";
      const button = container.querySelector<HTMLButtonElement>(`button[data-seg="${activeSegment}"]`);
      if (!button) return;
      setCapabilityThumb({ x: button.offsetLeft, w: button.offsetWidth, ready: true });
    }
    measureCapabilityThumb();
    const frame = requestAnimationFrame(measureCapabilityThumb);
    window.addEventListener("resize", measureCapabilityThumb);
    document.fonts?.ready.then(measureCapabilityThumb).catch(() => undefined);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", measureCapabilityThumb); };
  }, [modelFilters, view, modelCatalog]);

  const gatewayReady = Boolean(status?.gateway?.reachable);
  const searchConfigured = Boolean(status?.search?.configured);
  const voiceSupported = typeof window !== "undefined" && Boolean(
    (window as unknown as Record<string, unknown>).SpeechRecognition
    || (window as unknown as Record<string, unknown>).webkitSpeechRecognition,
  );

  useEffect(() => () => { recognitionRef.current?.stop?.(); }, []);
  const pendingCount = memories.length;
  const externalMemoryCount = approvedMemories.length;
  const workingRuns = runs.filter((run) => run.status === "running" || run.status === "pending");
  const activeGatewayStatus = (status?.gateway?.gateways || []).find((gateway) => gateway.id === selectedGatewayId);
  const effectiveGateway = activeGatewayStatus || (status?.gateway?.gateways || [])[0];
  const activeSettingsCategory = SETTINGS_CATEGORIES.find((category) => category.id === settingsCategory) ?? SETTINGS_CATEGORIES[0];
  const visibleSettingsCategories = SETTINGS_CATEGORIES.filter((category) => !settingsSearch.trim() || category.label.toLowerCase().includes(settingsSearch.trim().toLowerCase()));

  async function refresh(manual = false): Promise<StatusInfo | null> {
    if (manual) setRefreshing(true);
    try {
      const [nextStatus, nextRuns, nextArchivedRuns, nextFolders, nextMemories, nextApprovedMemories, nextImports] = await Promise.all([
        api.status(), api.runs(), api.runs(true).catch(() => ({ data: [] as RunResult[] })),
        api.folders().catch(() => ({ data: [] as FolderRecord[] })),
        api.memories("pending"), api.memories("approved"), api.imports(),
      ]);
      setStatus(nextStatus);
      setApiOnline(true);

      const activeLoaded = nextRuns.data || [];
      const archivedLoaded = nextArchivedRuns.data || [];
      setRuns(activeLoaded);
      setArchivedRuns(archivedLoaded);
      setFolders(nextFolders.data || []);
      // One-time migration: pins used to live only in localStorage. Move any
      // surviving local pins onto the backend, then drop the local copy.
      if (!pinMigrationRef.current) {
        pinMigrationRef.current = true;
        try {
          const localPins = JSON.parse(window.localStorage.getItem("pergus:pinned-runs") || "[]") as string[];
          const known = new Map([...activeLoaded, ...archivedLoaded].map((run) => [run.id, run]));
          const targets = localPins.filter((id) => known.get(id) && !known.get(id)?.pinned);
          if (targets.length) {
            await Promise.all(targets.map((id) => api.updateRun(id, { pinned: true })));
            window.localStorage.removeItem("pergus:pinned-runs");
            void refresh();
          } else if (localPins.length) {
            window.localStorage.removeItem("pergus:pinned-runs");
          }
        } catch { /* Local pin migration is best-effort. */ }
      }
      setMemories(nextMemories.data || []);
      setApprovedMemories((nextApprovedMemories.data || []).filter((item) => item.external_allowed));
      setApprovedAllMemories(nextApprovedMemories.data || []);
      setImports(nextImports.data || []);
      setError("");
      return nextStatus;
    } catch {
      // Background refresh failures surface in the connection pill only.
      // A full-page error on every load reads as a broken app, not a status.
      setApiOnline(false);
      setStatus(null);
      return null;
    } finally {
      if (manual) setRefreshing(false);
    }
  }

  async function refreshWithToast() {
    const next = await refresh(true);
    showToast(next?.gateway?.reachable ? "Up to date" : next ? "Gateway offline" : "API offline");
  }

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      // No point polling for a tab nobody is looking at.
      if (!document.hidden) void refresh();
    }, 12000);
    return () => window.clearInterval(timer);
  }, []);

  // Keep the URL in step with the view so back/forward and refresh behave.
  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash.replace(/^#\/?/, "") === "settings") { setSettingsOpen(true); setMobileNav(false); return; }
      setSettingsOpen(false);
      setView(viewFromHash());
      setMobileNav(false);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (!running) { setRunElapsed(0); return; }
    const timer = window.setInterval(() => setRunElapsed((s) => Math.round((s + 0.1) * 10) / 10), 100);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (view !== "models" && !groupMode) return;
    if (modelCatalog.length > 0) return;
    let cancelled = false;
    setModelCatalogLoading(true);
    api.models().then((registry) => {
      if (cancelled) return;
      setModelCatalog(registry.data || []);

    }).catch((e) => {
      if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the model catalogue");
    }).finally(() => {
      if (!cancelled) setModelCatalogLoading(false);
    });
    return () => { cancelled = true; };
  }, [view, groupMode, modelCatalog.length]);

  useEffect(() => {
    if (!participantMenuOpen && !modelMenuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (participantMenuOpen && !participantMenuRef.current?.contains(target)) {
        setParticipantMenuOpen(false);
        setParticipantSearch("");
      }
      if (modelMenuOpen && !modelMenuRef.current?.contains(target)) {
        setModelMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [participantMenuOpen, modelMenuOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const dialog = searchDialogRef.current;
    const returnTarget = document.activeElement as HTMLElement | null;
    const input = dialog?.querySelector("input");
    input?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !dialog) return;
      const focusables = Array.from(dialog.querySelectorAll<HTMLElement>("input, button")).filter((el) => !el.hasAttribute("disabled"));
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    dialog?.addEventListener("keydown", onKeyDown);
    return () => {
      dialog?.removeEventListener("keydown", onKeyDown);
      // Put focus back where it was — unless choosing a result already
      // moved it to the new view.
      if (suppressSearchRestoreRef.current) {
        suppressSearchRestoreRef.current = false;
      } else if (returnTarget && document.contains(returnTarget)) {
        returnTarget.focus({ preventScroll: true });
      }
    };
  }, [searchOpen]);



  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [prompt]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editing = Boolean(target && (target.matches("input, textarea, select") || target.isContentEditable));
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => {
          if (open) return false;
          setQuery("");
          return true;
        });
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "n" && !editing) {
        event.preventDefault();
        newChat();
      }
      if ((event.ctrlKey || event.metaKey) && event.key === "\\") {
        event.preventDefault();
        setSidebarCollapsed((value) => !value);
      }
      if ((event.ctrlKey || event.metaKey) && event.key === ",") {
        event.preventDefault();
        openSettings();
      }
      if (event.key === "/" && settingsOpenRef.current && !editing) {
        event.preventDefault();
        settingsSearchRef.current?.focus();
      }
      if (event.key === "Escape") {
        if (historyFlyoutOpenRef.current) setHistoryFlyoutOpen(false);
        else if (settingsOpenRef.current) closeSettings();
        setSearchOpen(false);
        setModelMenuOpen(false);
        setParticipantMenuOpen(false);
        setParticipantSearch("");
        setModelInspector(null);
        setMobileNav(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function openSettings() {
    setSettingsOpen(true);
    setSettingsMobileView("list");
    setSearchOpen(false);
    setMobileNav(false);
    if (window.location.hash.replace(/^#\/?/, "") !== "settings") window.location.hash = "settings";
  }
  function closeSettings() {
    setSettingsOpen(false);
    const target = `#${viewRef.current}`;
    if (window.location.hash !== target) window.history.pushState(null, "", target);
  }
  function openQuickGuide() {
    setSettingsCategory("guide");
    setSettingsOpen(true);
    setSettingsMobileView("detail");
    setSearchOpen(false);
    setMobileNav(false);
    if (window.location.hash.replace(/^#\/?/, "") !== "settings") window.location.hash = "settings";
  }

  function goTo(nextView: View) {
    if (nextView === "settings") { openSettings(); return; }
    setView(nextView);
    const hash = `#${nextView}`;
    if (window.location.hash !== hash) window.location.hash = hash;
    setMobileNav(false);
    setSearchOpen(false);
    setModelMenuOpen(false);
    setParticipantMenuOpen(false);
    setParticipantSearch("");
    // Land keyboard focus at the top of the new view, not stranded in the
    // sidebar or inside a closed dialog.
    requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
  }

  function newChat() {
    stickToBottomRef.current = true;
    setCurrentRun(null);
    setPrompt("");
    setError("");
    setNotice("");
    setSearchRequested(false);
    setGroupMode(false);
    setSelectedModelIds([]);
    setAttachedFiles([]);
    setParticipantMenuOpen(false);
    setExpandedParticipantProvider(null);
    setDiscussionRounds(1);
    goTo("chat");
  }

  function openRun(run: RunResult) {
    stickToBottomRef.current = true;
    setCurrentRun(run);
    setPrompt("");
    goTo("chat");
  }

  function replaceRunEverywhere(run: RunResult) {
    setRuns((current) => current.map((item) => item.id === run.id ? run : item));
    setArchivedRuns((current) => current.map((item) => item.id === run.id ? run : item));
    setCurrentRun((current) => current?.id === run.id ? run : current);
  }

  function placeRunEverywhere(run: RunResult) {
    if (run.archived) {
      setRuns((current) => current.filter((item) => item.id !== run.id));
      setArchivedRuns((current) => [run, ...current.filter((item) => item.id !== run.id)]);
    } else {
      setArchivedRuns((current) => current.filter((item) => item.id !== run.id));
      setRuns((current) => [run, ...current.filter((item) => item.id !== run.id)]);
    }
    setCurrentRun((current) => current?.id === run.id ? run : current);
  }

  function forgetRun(runId: string) {
    setRuns((current) => current.filter((item) => item.id !== runId));
    setArchivedRuns((current) => current.filter((item) => item.id !== runId));
  }

  async function togglePinned(run: RunResult) {
    const pinned = !run.pinned;
    replaceRunEverywhere({ ...run, pinned });
    try {
      replaceRunEverywhere(await api.updateRun(run.id, { pinned }));
    } catch {
      replaceRunEverywhere({ ...run, pinned: !pinned });
      showToast("Pinning didn't save — try again");
    }
  }

  function setRunArchived(run: RunResult, archived: boolean) {
    setLeavingRunIds((current) => [...new Set([...current, run.id])]);
    window.setTimeout(async () => {
      const next = { ...run, archived };
      placeRunEverywhere(next);
      if (archived && currentRun?.id === run.id) {
        setCurrentRun(null);
        setPrompt("");
      }
      try {
        placeRunEverywhere(await api.updateRun(run.id, { archived }));
        showToast(archived ? "Chat archived" : "Chat restored");
      } catch {
        showToast(archived ? "Couldn't archive — try again" : "Couldn't restore — try again");
        void refresh();
      } finally {
        setLeavingRunIds((current) => current.filter((id) => id !== run.id));
      }
    }, 180);
  }

  function requestDeleteRun(run: RunResult) {
    if (confirmDeleteId !== run.id) {
      setConfirmDeleteId(run.id);
      showToast("Select Delete again to confirm");
      return;
    }
    setConfirmDeleteId(null);
    setLeavingRunIds((current) => [...new Set([...current, run.id])]);
    window.setTimeout(async () => {
      forgetRun(run.id);
      if (currentRun?.id === run.id) {
        setCurrentRun(null);
        setPrompt("");
      }
      try {
        await api.deleteRun(run.id);
        showToast("Chat deleted");
      } catch {
        showToast("Couldn't delete — try again");
        void refresh();
      } finally {
        setLeavingRunIds((current) => current.filter((id) => id !== run.id));
      }
    }, 180);
  }

  async function moveRunToFolder(run: RunResult, folder: string) {
    const previous = run.folder || "";
    if (previous === folder) return;
    replaceRunEverywhere({ ...run, folder });
    try {
      const saved = await api.updateRun(run.id, { folder });
      replaceRunEverywhere(saved);
      setFolders(await api.folders().then((result) => result.data || []).catch(() => folders));
      showToast(folder ? `Moved to ${folder}` : "Removed from folder");
    } catch {
      replaceRunEverywhere({ ...run, folder: previous });
      showToast("Folder move didn't save — try again");
    }
  }

  async function createFolder(name: string) {
    const cleaned = name.trim().slice(0, 120);
    if (!cleaned) return null;
    try {
      const folder = await api.createFolder(cleaned);
      setFolders((current) => current.some((item) => item.id === folder.id) ? current : [...current, folder].sort((a, b) => a.name.localeCompare(b.name)));
      return folder;
    } catch {
      showToast("That folder couldn't be created");
      return null;
    }
  }

  async function createFolderFromDraft() {
    const folder = await createFolder(folderDraft);
    if (!folder) return;
    setFolderDraft("");
    setFolderCreatorOpen(false);
    if (pendingFolderRunId) {
      const run = [...runs, ...archivedRuns].find((item) => item.id === pendingFolderRunId);
      setPendingFolderRunId(null);
      if (run) await moveRunToFolder(run, folder.name);
    }
    setHistoryFolder(folder.name);
    setHistoryScope("active");
    goTo("runs");
    showToast(`Folder “${folder.name}” created`);
  }

  async function renameFolder(folder: FolderRecord, name: string) {
    const cleaned = name.trim().slice(0, 120);
    if (!cleaned || cleaned === folder.name) { setRenamingFolderId(null); return; }
    const previous = folder.name;
    setFolders((current) => current.map((item) => item.id === folder.id ? { ...item, name: cleaned } : item));
    setRuns((current) => current.map((item) => item.folder === previous ? { ...item, folder: cleaned } : item));
    setArchivedRuns((current) => current.map((item) => item.folder === previous ? { ...item, folder: cleaned } : item));
    setHistoryFolder((current) => current === previous ? cleaned : current);
    setRenamingFolderId(null);
    try {
      const saved = await api.renameFolder(folder.id, cleaned);
      setFolders((current) => current.map((item) => item.id === saved.id ? saved : item));
    } catch {
      showToast("Folder rename didn't save — try again");
      void refresh();
    }
  }

  function requestDeleteFolder(folder: FolderRecord) {
    if (confirmDeleteFolderId !== folder.id) {
      setConfirmDeleteFolderId(folder.id);
      return;
    }
    setConfirmDeleteFolderId(null);
    setFolders((current) => current.filter((item) => item.id !== folder.id));
    setRuns((current) => current.map((item) => item.folder === folder.name ? { ...item, folder: "" } : item));
    setArchivedRuns((current) => current.map((item) => item.folder === folder.name ? { ...item, folder: "" } : item));
    setHistoryFolder((current) => current === folder.name ? "all" : current);
    void api.deleteFolder(folder.id).then(() => showToast(`Folder “${folder.name}” deleted`)).catch(() => {
      showToast("Folder delete didn't save — try again");
      void refresh();
    });
  }

  function toggleSection(key: keyof typeof expanded) {
    setExpanded((current) => ({ ...current, [key]: !current[key] }));
  }

  useEffect(() => {
    // Wait for `running` to clear: the result state lands one commit before the
    // pending UI swaps for the answer, and measuring in between reads the
    // pending height (distance 0) and hides the jump button wrongly.
    if (running || !freshResultRef.current || !currentRun) return;
    freshResultRef.current = false;
    if (!stickToBottomRef.current || !prefsRef.current.autoscroll) {
      // The reader scrolled away: leave the viewport alone and offer the jump button.
      requestAnimationFrame(() => { const el = chatScrollRef.current; if (el) setShowScrollDown(el.scrollHeight - el.scrollTop - el.clientHeight > 120); });
      return;
    }
    requestAnimationFrame(() => chatScrollRef.current?.scrollTo({ top: chatScrollRef.current.scrollHeight, behavior: "smooth" }));
  }, [currentRun, running]);

  async function submitTask(override?: string) {
    const taskText = (override ?? prompt).trim();
    if (!taskText || running) return;
    if (groupMode && selectedModelIds.length === 1) {
      setError("Choose at least two models for a group chat, or switch back to Automatic.");
      setParticipantMenuOpen(true);
      return;
    }
    if (!currentRun) { setWelcomeLeaving(true); window.setTimeout(() => setWelcomeLeaving(false), 260); }
    const controller = new AbortController();
    runAbortRef.current = controller;
    setRunning(true);
    setError("");
    setNotice("");
    setCurrentRun(null);
    const attachmentText = override ? "" : attachedFiles.map((file) => `\n\nAttached file: ${file.name}\n${file.text}`).join("");
    const taskPrompt = `${taskText}${attachmentText}${searchRequested && searchConfigured ? "\n\nUse web research where relevant and include source URLs in the result." : ""}`;
    try {
      const result = groupMode
        ? await api.groupChat({ prompt: taskPrompt, model_strategy: strategy, include_memory: includeMemory, discussion_rounds: discussionRounds, model_ids: selectedModelIds, use_web_search: searchRequested && searchConfigured }, controller.signal)
        : await api.streamRun(
            { prompt: taskPrompt, mode, model_strategy: strategy, include_memory: includeMemory },
            (partial) => {
              setCurrentRun({
                id: (partial as any).run_id || "streaming",
                prompt: taskPrompt,
                mode,
                status: "running",
                answer: partial.answer || "",
                error: "",
                critique: partial.critique || "",
                plan: partial.plan || [],
                worker_results: partial.worker_results || [],
                events: partial.events || [],
                sources: partial.sources || [],
                included_memory_count: 0,
              });
            },
            controller.signal,
          );
      freshResultRef.current = true;
      setCurrentRun(result);
      setPrompt("");
      setPromptCaret(null);
      if (!override) setAttachedFiles([]);
      if (result.status === "failed") setError(result.error || "The run failed");
      await refresh();
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") {
        setNotice("Stopped — the composer is ready again. The server may still finish that run in the background.");
      } else {
        setError(e instanceof Error ? e.message : "The task could not be started");
      }
    } finally {
      if (runAbortRef.current === controller) runAbortRef.current = null;
      setRunning(false);
    }
  }

  function stopTask() {
    runAbortRef.current?.abort();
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

  async function attachTextFile(file?: File) {
    if (!file) return;
    try {
      const text = await file.text();
      const trimmed = text.slice(0, 50000);
      setAttachedFiles((current) => [...current, { name: file.name, text: `${trimmed}${text.length > 50000 ? "\n[truncated]" : ""}` }]);
      showToast(`Attached ${file.name}`);
      requestAnimationFrame(() => composerRef.current?.focus());
    } catch {
      setError("That file couldn't be read as text.");
    }
  }

  function toggleVoice() {
    if (listening) {
      recognitionRef.current?.stop?.();
      return;
    }
    const Ctor = (window as unknown as Record<string, any>).SpeechRecognition
      || (window as unknown as Record<string, any>).webkitSpeechRecognition;
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript as string | undefined;
      if (transcript) setPrompt((current) => `${current}${current.trim() ? " " : ""}${transcript}`);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }

  async function review(item: MemoryItem, approved: boolean, externalAllowed: boolean) {
    if (reviewingId) return;
    setReviewingId(item.id);
    try {
      await api.reviewMemory(item.id, approved, externalAllowed);
      setMemories((items) => items.filter((memory) => memory.id !== item.id));
      setNotice(approved ? (externalAllowed ? "Memory approved for optional model use." : "Memory approved locally. It will not be sent to models.") : "Memory candidate rejected.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update memory");
    } finally {
      setReviewingId(null);
      setConfirmExternalId((current) => (current === item.id ? null : current));
    }
  }

  const searchItems = useMemo<SearchItem[]>(() => [
    { label: "New chat", meta: "Start a conversation", view: "chat", group: "Go to", shortcut: "⌘N" },
    { label: "History", meta: "Past conversations", view: "runs", group: "Go to" },
    { label: "Memory", meta: "Reviewed context", view: "memory", group: "Go to" },
    { label: "Models", meta: "Models, providers and capabilities", view: "models", group: "Go to" },
    { label: "Settings", meta: "Connections and privacy", view: "settings", group: "Go to", shortcut: "⌘," },
    { label: effectiveTheme === "dark" ? "Switch to Light mode" : "Switch to Dark mode", meta: "Appearance", group: "Actions", action: () => setThemePref(effectiveTheme === "dark" ? "light" : "dark") },
    { label: "Open Quick Guide", meta: "Settings guide and shortcuts", group: "Actions", action: () => openQuickGuide() },
    ...runs.map((run) => ({ label: run.prompt, meta: `${run.mode} · ${run.status}`, group: "Chats" as const, run })),
  ], [runs, effectiveTheme]);
  /* Grouped cmdk list: ranked within each group, chats capped (5 at
     rest, 8 while searching) so the palette stays a palette. */
  const groupedSearchItems = (["Go to", "Actions", "Chats"] as const).map((group) => ({
    group,
    items: searchItems
      .filter((item) => item.group === group)
      .map((item) => ({ item, score: searchScore(item, query) }))
      .filter(({ score }) => score >= 0)
      .sort((a, b) => b.score - a.score)
      .map(({ item }) => item)
      .slice(0, group === "Chats" ? (query.trim() ? 8 : 5) : undefined),
  })).filter(({ items }) => items.length > 0);
  const flatSearchItems = groupedSearchItems.flatMap(({ items }) => items);
  const firstSearchValue = flatSearchItems.length ? searchItemValue(flatSearchItems[0]) : "";
  /* cmdk selection resets to the top hit whenever the query changes. */
  useEffect(() => { if (searchOpen) setCmdkValue(firstSearchValue); }, [query, searchOpen, firstSearchValue]);
  const pinnedRuns = runs.filter((run) => run.pinned);
  const recentRuns = runs.filter((run) => !run.pinned).slice(0, 8);
  const activeLabel = viewItems.find((item) => item.id === view)?.label ?? "New chat";
  const visibleModels = modelCatalog.filter((model) => {
    const query = modelSearch.trim().toLowerCase();
    const matchesSearch = !query || [
      model.name, model.model_id, model.provider, model.gateway_name, model.execution_status,
    ].some((value) => String(value || "").toLowerCase().includes(query));
    const matchesCapabilities = modelFilters.every((capability) => capability === "free-models"
      ? model.pricing_status === "free"
      : model.capabilities.includes(capability));
    const minimum = Number(minimumContext);
    const matchesContext = !minimum || (model.context_length ?? 0) >= minimum;
    return matchesSearch && matchesCapabilities && matchesContext;
  });
  const historySource = historyScope === "archived" ? archivedRuns : runs;
  const runFolderNames = [...new Set([
    ...folders.map((folder) => folder.name),
    ...runs.map((run) => run.folder || "").filter(Boolean),
    ...archivedRuns.map((run) => run.folder || "").filter(Boolean),
  ])].sort((a, b) => a.localeCompare(b));
  const folderCounts = new Map<string, number>();
  historySource.forEach((run) => { const name = run.folder || ""; folderCounts.set(name, (folderCounts.get(name) || 0) + 1); });
  const filteredRuns = historySource.filter((run) => (historyFilter === "all" || run.status === historyFilter)
    && (historyFolder === "all" || (historyFolder === "unfiled" ? !(run.folder || "") : run.folder === historyFolder))
    && (!historySearch.trim() || run.prompt.toLowerCase().includes(historySearch.trim().toLowerCase())));
  const historyCompletedCount = historySource.filter((run) => run.status === "completed" || run.status === "complete").length;
  const historyFailedCount = historySource.filter((run) => run.status === "failed" || run.status === "error").length;
  const availableModelCount = modelCatalog.filter((model) => model.available).length;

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
  const drawerModel = modelCatalog.find((model) => model.id === selectedModelIds[0]);

  // Only offer capability filters that actually exist in the catalogue —
  // a "Vision" button that always yields zero results just confuses people.
  const capabilityOptions = useMemo(() => {
    const counts = new Map<string, number>();
    modelCatalog.forEach((model) => model.capabilities.forEach((cap) => counts.set(cap, (counts.get(cap) || 0) + 1)));
    const capabilities = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return [["free-models", modelCatalog.filter((model) => model.pricing_status === "free").length] as [string, number], ...capabilities];
  }, [modelCatalog]);

  function chooseSearchItem(item: SearchItem) {
    suppressSearchRestoreRef.current = true;
    if (item.run) openRun(item.run);
    else if (item.action) { setSearchOpen(false); item.action(); }
    else if (item.view) goTo(item.view);
  }

  function handleMenuKeys(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not([disabled])"));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "ArrowDown"
      ? buttons[Math.min(index + 1, buttons.length - 1)]
      : buttons[Math.max(index - 1, 0)];
    (next || buttons[0])?.focus();
  }

  const caretPosition = promptCaret ?? prompt.length;
  const promptUptoCaret = prompt.slice(0, caretPosition);
  const promptTokenMatch = promptUptoCaret.match(/(^|\s)([/@$])([\w-]*)$/);
  const promptTrigger = promptTokenMatch?.[2] ?? "";
  const promptQuery = (promptTokenMatch?.[3] ?? "").toLowerCase();
  type ComposerItem = { id: string; label: string; hint?: string; keepFocus?: boolean; icon: React.ReactNode; run: () => void };
  const toggleGroupChat = () => setGroupMode((value) => !value);
  const toggleWebSearch = () => { if (searchConfigured) setSearchRequested((value) => !value); else goTo("settings"); };
  const openModeMenu = () => { setModelMenuIndex(Math.max(0, ROUTING_STRATEGIES.indexOf(strategy as typeof ROUTING_STRATEGIES[number]))); setModelMenuOpen(true); requestAnimationFrame(() => modelMenuRef.current?.querySelector<HTMLButtonElement>(".model-menu button.selected, .model-menu button")?.focus()); };
  const composerItems: ComposerItem[] = promptTrigger === "/" ? [
    { id: "new", label: "New chat", hint: "⌘N", icon: <PlusIcon size={14} />, run: () => newChat() },
    { id: "history", label: "History", icon: <HistoryIcon size={14} />, run: () => goTo("runs") },
    { id: "memory", label: "Memory", icon: <MemoryIcon size={14} />, run: () => goTo("memory") },
    { id: "models", label: "Models", icon: <ModelsIcon size={14} />, run: () => goTo("models") },
    { id: "settings", label: "Settings", icon: <SettingsIcon size={14} />, run: () => goTo("settings") },
    { id: "group", label: groupMode ? "Group chat on — turn off" : "Group chat", icon: <GroupChatIcon size={14} />, run: toggleGroupChat },
    { id: "search", label: "Web search", icon: <WebSearchIcon size={14} />, run: toggleWebSearch },
    { id: "attach", label: "Attach a file", icon: <FileUpIcon size={14} />, run: () => attachInputRef.current?.click() },
  ] : promptTrigger === "@" ? [
    { id: "attach", label: "Attach a file", hint: "context", icon: <FileUpIcon size={14} />, run: () => attachInputRef.current?.click() },
    { id: "group", label: groupMode ? "Group chat on — turn off" : "Group chat", hint: "context", icon: <GroupChatIcon size={14} />, run: toggleGroupChat },
    { id: "routing", label: "Smart routing", hint: "context", keepFocus: true, icon: <SmartRoutingIcon size={14} />, run: openModeMenu },
    { id: "search", label: "Web search", hint: "context", icon: <WebSearchIcon size={14} />, run: toggleWebSearch },
    { id: "memory", label: "Memory", hint: "context", icon: <MemoryIcon size={14} />, run: externalMemoryCount > 0 ? () => setIncludeMemory((value) => !value) : () => goTo("memory") },
  ] : promptTrigger === "$" ? [
    { id: "preset-quick", label: "Quick preset", hint: "effort", icon: <RefreshIcon size={14} />, run: () => setMode("quick") },
    { id: "preset-normal", label: "Normal preset", hint: "effort", icon: <SmartRoutingIcon size={14} />, run: () => setMode("normal") },
    { id: "preset-deep", label: "Deep preset", hint: "effort", icon: <ShieldCheckIcon size={14} />, run: () => setMode("deep") },
  ] : [];
  const filteredComposerItems = composerItems.filter((item) => !promptQuery || `${item.id} ${item.label}`.toLowerCase().includes(promptQuery));
  const popoverOpen = Boolean(promptTrigger) && !popoverDismissed && !running && filteredComposerItems.length > 0;
  const safePopoverIndex = filteredComposerItems.length ? Math.min(popoverIndex, filteredComposerItems.length - 1) : 0;
  function executeComposerItem(item: ComposerItem) {
    const tokenStart = caretPosition - promptTrigger.length - (promptTokenMatch?.[3]?.length ?? 0);
    setPrompt(`${prompt.slice(0, tokenStart)}${prompt.slice(caretPosition)}`);
    setPromptCaret(tokenStart);
    setPopoverDismissed(false);
    setPopoverIndex(0);
    item.run();
    if (!item.keepFocus) {
      requestAnimationFrame(() => { composerRef.current?.focus(); composerRef.current?.setSelectionRange(tokenStart, tokenStart); });
    }
  }

  const showWelcome = !currentRun && !running;
  const composerForm = (
    <form className={`chat-composer${running ? " is-running" : ""}${groupMode ? " is-group" : ""}`} onSubmit={(event) => { event.preventDefault(); void submitTask(); }}>
              {attachedFiles.length > 0 && <div className="attached-chips">{attachedFiles.map((file, index) => <span className="attached-chip" key={`${file.name}-${index}`}><span>{file.name}</span><button type="button" aria-label={`Remove ${file.name}`} onClick={() => setAttachedFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))}><XIcon size={11} /></button></span>)}</div>}
              <textarea ref={composerRef} value={prompt} onChange={(event) => { setPrompt(event.target.value); setPromptCaret(event.target.selectionStart); setPopoverIndex(0); setPopoverDismissed(false); }} onSelect={(event) => setPromptCaret(event.currentTarget.selectionStart)} onClick={(event) => setPromptCaret(event.currentTarget.selectionStart)} onKeyUp={(event) => setPromptCaret(event.currentTarget.selectionStart)} onKeyDown={(event) => {
                if (popoverOpen && filteredComposerItems.length) {
                  if (event.key === "ArrowDown") { event.preventDefault(); setPopoverIndex((i) => (i + 1) % filteredComposerItems.length); return; }
                  if (event.key === "ArrowUp") { event.preventDefault(); setPopoverIndex((i) => (i - 1 + filteredComposerItems.length) % filteredComposerItems.length); return; }
                  if ((event.key === "Enter" || event.key === "Tab") && !event.nativeEvent.isComposing) { event.preventDefault(); executeComposerItem(filteredComposerItems[safePopoverIndex]); return; }
                  if (event.key === "Escape") { event.preventDefault(); setPopoverDismissed(true); return; }
                }
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void submitTask(); }
              }} placeholder="Ask anything, @ files, or / commands..." rows={showWelcome ? 3 : 1} aria-label="Message" aria-expanded={popoverOpen} disabled={running} />
              {popoverOpen && <div className="composer-popover" role="listbox" aria-label={promptTrigger === "/" ? "Commands" : promptTrigger === "$" ? "Presets" : "Context actions"}>
                {filteredComposerItems.map((item, index) => <button type="button" key={item.id} role="option" aria-selected={index === safePopoverIndex} className={index === safePopoverIndex ? "is-active" : ""} onMouseEnter={() => setPopoverIndex(index)} onMouseDown={(event) => { event.preventDefault(); executeComposerItem(item); }}><span className="composer-popover-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>{item.hint && <small>{item.hint}</small>}</button>)}
              </div>}
              <div className="composer-toolbar">
                <div className="composer-tools">
                  <label className="composer-attach" title="Attach a text or code file"><PlusIcon size={16} /><input ref={attachInputRef} type="file" accept=".txt,.md,.markdown,.ts,.tsx,.js,.jsx,.mjs,.py,.json,.csv,.log,.html,.css" aria-label="Attach a text or code file" onChange={(event) => { void attachTextFile(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
                  <div className="model-select-wrap" ref={modelMenuRef}>
                                <button type="button" ref={modelTriggerRef} className={`model-select ${modelMenuOpen ? "is-open" : ""}`} onClick={() => {
                                  const opening = !modelMenuOpen;
                                  if (opening) setModelMenuIndex(Math.max(0, ROUTING_STRATEGIES.indexOf(strategy as typeof ROUTING_STRATEGIES[number])));
                                  setModelMenuOpen(opening);
                                  if (opening) requestAnimationFrame(() => modelMenuRef.current?.querySelector<HTMLButtonElement>(".model-menu button.selected, .model-menu button")?.focus());
                                }} aria-expanded={modelMenuOpen} aria-haspopup="menu" aria-label="Choose routing strategy">
                                  <SmartRoutingIcon size={14} /><span className="model-select-copy"><strong>{strategyLabel(strategy)}</strong><small>Model routing</small></span>
                                  <ChevronIcon size={14} />
                                </button>
                                {modelMenuOpen && <div className="model-menu" role="menu" onKeyDown={(event) => {
                                  handleMenuKeys(event);
                                  if (event.key === "Escape") { setModelMenuOpen(false); modelTriggerRef.current?.focus(); }
                                }}>
                                  <div className="model-menu-heading">ROUTING STRATEGY</div>
                                  {ROUTING_STRATEGIES.map((option, index) => <button type="button" key={option} className={`${strategy === option ? "selected" : ""} ${index === modelMenuIndex ? "is-roving" : ""}`} role="menuitemradio" aria-checked={strategy === option} onMouseEnter={() => setModelMenuIndex(index)} onFocus={() => setModelMenuIndex(index)} onClick={() => { setStrategy(option); updatePref("defaultRouting", option); setModelMenuOpen(false); }}>
                                    <span><strong>{strategyLabel(option)}</strong><small>{strategyDescription(option)}</small></span>
                                    {strategy === option && <CheckIcon size={15} />}
                                  </button>)}
                                  <div className="model-menu-footer">{gatewayReady ? "Gateway connected" : "Gateway is not connected"}</div>
                                </div>}
                              </div>

                  <button type="button" className={"tool-pill room-toggle " + (groupMode ? "tool-pill-active" : "")} aria-pressed={groupMode} onClick={() => {
                    setGroupMode((value) => !value);
                    setParticipantMenuOpen(false);
                    setModelMenuOpen(false);
                  }} title="Let two or three models compare their independent responses and synthesise a result"><GroupChatIcon size={14} /><span>Group chat</span></button>
                  {groupMode && <>
                    <div className="participant-menu-wrap" ref={participantMenuRef}>
                      <button type="button" ref={participantTriggerRef} className={"tool-pill participant-toggle " + (participantMenuOpen ? "is-open" : "")} aria-expanded={participantMenuOpen} aria-haspopup="true" onClick={() => {
                        const opening = !participantMenuOpen;
                        setModelMenuOpen(false);
                        setParticipantMenuOpen(opening);
                        if (opening) requestAnimationFrame(() => participantMenuRef.current?.querySelector<HTMLInputElement>(".participant-search input")?.focus());
                      }}>
                        <GroupChatIcon size={14} />
                        <span>{selectedModelIds.length ? selectedModelIds.length + " selected" : "Automatic"}</span>
                        <ChevronIcon size={12} aria-hidden="true" />
                      </button>
                      {participantMenuOpen && <section className="participant-menu" role="group" aria-label="Choose group chat participants" onKeyDown={(event) => {
                        if (event.key === "Escape") { setParticipantMenuOpen(false); setParticipantSearch(""); participantTriggerRef.current?.focus(); }
                      }}>
                        <header className="participant-menu-head">
                          <div><strong>Participants</strong><span>Choose two or three models, or let routing decide.</span></div>
                          <button type="button" className="participant-auto" onClick={() => { setSelectedModelIds([]); setParticipantSearch(""); }}>Automatic</button>
                        </header>
                        <div className="participant-menu-summary">
                          <span>{selectedModelIds.length ? selectedModelIds.length + " of 3 selected" : "Automatic · 2–3 models"}</span>
                          <span>{modelCatalogLoading ? "Loading…" : availableModelCount + " available"}</span>
                        </div>
                        <label className="participant-search">
                          <QuickSearchIcon size={13} />
                          <input value={participantSearch} onChange={(event) => setParticipantSearch(event.target.value)} placeholder="Find a model or provider..." aria-label="Find a group chat model" />
                          {participantSearch && <button type="button" aria-label="Clear participant search" onClick={() => setParticipantSearch("")}><XIcon size={12} /></button>}
                        </label>
                        <div className="participant-provider-list">
                          {modelCatalogLoading ? <p className="participant-empty">Loading available models…</p>
                            : filteredParticipantBuckets.length ? filteredParticipantBuckets.map(([provider, models]) => {
                              const isExpanded = expandedParticipantProvider === provider || Boolean(participantSearch.trim());
                              const providerSelected = models.filter((model) => selectedModelIds.includes(model.id)).length;
                              return <section className={"participant-provider " + (isExpanded ? "is-expanded" : "")} key={provider}>
                                <button type="button" className="participant-provider-trigger" aria-expanded={isExpanded} onClick={() => setExpandedParticipantProvider((current) => current === provider ? null : provider)}>
                                  <ChevronRightIcon size={13} />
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
                                        <span className="participant-model-check">{selected && <CheckIcon size={11} />}</span>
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

                  <button type="button" className={`tool-pill ${searchRequested ? "tool-pill-active" : ""} ${!searchConfigured ? "tool-pill-unavailable" : ""}`} aria-pressed={searchConfigured ? searchRequested : undefined} onClick={() => searchConfigured ? setSearchRequested((value) => !value) : goTo("settings")} title={searchConfigured ? "Let Pergus look things up on the web for this task" : "Web search isn't set up yet — open Settings to add it"}><WebSearchIcon size={14} /><span>Web search</span>{searchConfigured && <span className="tool-state-dot" aria-hidden="true" />}</button>
                  {externalMemoryCount > 0 && <label className={includeMemory ? "tool-pill memory-pill tool-pill-active" : "tool-pill memory-pill"} title="Use reviewed memories you approved for external model use"><MemoryIcon size={14} /><span>Memory</span><input type="checkbox" checked={includeMemory} onChange={(event) => setIncludeMemory(event.target.checked)} /></label>}
                </div>
                <div className="composer-submit-side">
                  {!groupMode && <div className="mode-select" role="radiogroup" aria-label="Run mode" ref={modeSelectRef}>
                    <span className="mode-thumb" aria-hidden="true" style={{ transform: `translateX(${modeThumb.x}px)`, width: modeThumb.w, opacity: modeThumb.ready ? 1 : 0 }} />
                    {(["quick", "normal", "deep"] as Mode[]).map((item) => <button type="button" key={item} data-mode={item} role="radio" aria-checked={mode === item} className={mode === item ? "selected" : ""} title={item === "quick" ? "Fastest — lighter models, shorter leash" : item === "normal" ? "Balanced speed and thoroughness" : "Most thorough — more checking, slower"} onClick={() => setMode(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}
                  </div>}
                  <button type="button" className={`icon-button composer-mic ${listening ? "is-listening" : ""}`} onClick={toggleVoice} disabled={!voiceSupported || running} aria-pressed={listening} aria-label={listening ? "Stop dictation" : "Dictate message"} title={voiceSupported ? "Dictate" : "Voice input is not supported in this browser"}><MicIcon size={15} /></button>
                  <span className={`send-wrap ${running ? "is-running" : ""}`}>
                    {running && <svg className="send-ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" /></svg>}
                    <button className={`send-button ${running ? "is-stop" : ""}`} type={running ? "button" : "submit"} disabled={!running && (!prompt.trim() || (groupMode && selectedModelIds.length === 1))} onClick={running ? stopTask : undefined} aria-label={running ? "Stop generating" : groupMode ? "Send to model room" : "Send message"} title={running ? "Stop" : groupMode ? "Send to model room" : "Send message"}>
                      {running ? <StopSquareIcon size={12} /> : <ArrowUpIcon size={16} />}
                    </button>
                  </span>
                </div>
              </div>
            </form>
  );

  if (!entered) return <LoginHome onEnter={enterApp} />;

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-is-collapsed" : ""} ${prefs.codeWrap ? "code-wrap-on" : ""}`}>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      {mobileNav && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}

      <aside inert={sidebarCollapsed} className={`sidebar ${mobileNav ? "sidebar-open" : ""} ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
        <div className="sidebar-inner">
          <div className="brand-row">
            {!sidebarCollapsed && <button className="brand-lockup" onClick={newChat} aria-label="New chat home"><span className="brand-word">pergus</span></button>}
            <button type="button" className="icon-button desktop-rail-toggle" onClick={() => setSidebarCollapsed((value) => !value)} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-keyshortcuts="Meta+\ Control+\" title="Toggle sidebar (⌘\)"><SidebarToggle size={15} expanded={!sidebarCollapsed} /></button>
            <button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><XIcon size={17} /></button>
          </div>

          <div className="sidebar-actions">
            <button className="new-chat-button" onClick={newChat} title="New chat" aria-keyshortcuts="Control+N Meta+N">
              <span className="sidebar-action-main"><PlusIcon size={15} /><span className="sidebar-action-label">New chat</span></span>
              {!sidebarCollapsed && <kbd>⌘ N</kbd>}
            </button>
            <button className="quick-search-button" onClick={() => { setSearchOpen(true); setQuery(""); }} title="Quick search" aria-keyshortcuts="Control+K Meta+K">
              <span className="sidebar-action-main"><QuickSearchIcon size={15} /><span className="sidebar-action-label">Quick search...</span></span>
              {!sidebarCollapsed && <kbd>⌘ K</kbd>}
            </button>
          </div>

          <nav className="sidebar-primary-navigation" aria-label="Primary navigation">
            {(["Explore", "Library"] as const).map((group) => <div className="sidebar-section sidebar-nav-group" key={group}>
              {!sidebarCollapsed && <div className="sidebar-section-label">{group}</div>}
              {viewItems.filter((item) => item.group === group).map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              const linkButton = <button
                key={item.id}
                type="button"
                className={`sidebar-view-link ${active ? "active" : ""}`}
                data-view={item.id}
                onClick={() => goTo(item.id)}
                aria-current={active ? "page" : undefined}
                aria-haspopup={item.id === "runs" ? "menu" : undefined}
                aria-expanded={item.id === "runs" ? historyFlyoutOpen : undefined}
                title={item.label}
              >
                <span className="sidebar-view-icon"><Icon size={15} /></span>
                {!sidebarCollapsed && <span className="sidebar-view-label">{item.label}</span>}
                {!sidebarCollapsed && item.id === "memory" && pendingCount > 0 && <span className="sidebar-count">{pendingCount}</span>}
              </button>;
              if (item.id !== "runs") return linkButton;
              return <div key={item.id} className="history-flyout-anchor" ref={historyAnchorRef} onMouseEnter={openHistoryFlyout} onMouseLeave={scheduleHistoryFlyoutClose} onFocus={openHistoryFlyout} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) scheduleHistoryFlyoutClose(); }}>
                {linkButton}
                {historyFlyoutOpen && <div className="history-flyout" role="menu" aria-label="Recent chats" style={{ left: historyFlyoutPos.x, top: historyFlyoutPos.y }} onMouseEnter={() => window.clearTimeout(historyCloseTimer.current)} onMouseLeave={scheduleHistoryFlyoutClose}>
                  {runs.length ? <>
                    {runs.slice(0, 5).map((run) => <button type="button" key={run.id} role="menuitem" className="history-flyout-row" onClick={() => { setHistoryFlyoutOpen(false); openRun(run); }}><RunStatusIcon status={run.status} size={14} /><span className="history-flyout-title">{run.prompt}</span><span className="history-flyout-meta tabular-nums">{runModeLabel(run.mode)} · {new Date(run.created_at || Date.now()).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></button>)}
                    <button type="button" className="history-flyout-open" onClick={() => { setHistoryFlyoutOpen(false); goTo("runs"); }}>Open full history <ArrowRightIcon size={13} /></button>
                  </> : <p className="history-flyout-empty">No prompts yet</p>}
                </div>}
              </div>;
              })}
            </div>)}
          </nav>

          <div className="sidebar-section sidebar-recents">
            <button className="accordion-trigger" aria-expanded={expanded.recents} aria-controls="recents-content" onClick={() => {
              // In the collapsed rail the list itself is hidden, so this
              // icon's job is to bring the sidebar back — not toggle nothing.
              if (sidebarCollapsed) setSidebarCollapsed(false);
              else toggleSection("recents");
            }} title={sidebarCollapsed ? "Expand sidebar" : "Recents"}>
              <HistoryIcon className="collapsed-recents-icon" size={15} />
              <span className="accordion-title">Recents</span>
              {!sidebarCollapsed && <ChevronRightIcon className={`accordion-chevron ${expanded.recents ? "is-open" : ""}`} size={13} />}
            </button>
            {!sidebarCollapsed && <div id="recents-content" className={`accordion-content ${expanded.recents ? "is-open" : ""}`}>
              <div className="accordion-content-inner">
                {workingRuns.length > 0 && <>
                  <div className="nested-label working-label"><StatusRunning size={12} /> Working</div>
                  <ul className="chat-tree-list">
                    {workingRuns.map((run) => <RecentRun key={run.id} run={run} pinned={Boolean(run.pinned)} leaving={leavingRunIds.includes(run.id)} confirmDelete={confirmDeleteId === run.id} onOpen={() => openRun(run)} onPin={() => void togglePinned(run)} onArchive={() => setRunArchived(run, true)} onDelete={() => requestDeleteRun(run)} />)}
                  </ul>
                </>}
                {pinnedRuns.length > 0 && <>
                  <div className="nested-label">PINNED</div>
                  <ul className="chat-tree-list">
                    {pinnedRuns.map((run) => <RecentRun key={run.id} run={run} pinned leaving={leavingRunIds.includes(run.id)} confirmDelete={confirmDeleteId === run.id} onOpen={() => openRun(run)} onPin={() => void togglePinned(run)} onArchive={() => setRunArchived(run, true)} onDelete={() => requestDeleteRun(run)} />)}
                  </ul>
                </>}
                <ul className="chat-tree-list">
                  {recentRuns.map((run) => <RecentRun key={run.id} run={run} pinned={false} leaving={leavingRunIds.includes(run.id)} confirmDelete={confirmDeleteId === run.id} onOpen={() => openRun(run)} onPin={() => void togglePinned(run)} onArchive={() => setRunArchived(run, true)} onDelete={() => requestDeleteRun(run)} />)}
                </ul>
                {runs.length === 0 && <p className="sidebar-empty">Your chats will appear here.</p>}
              </div>
            </div>}
          </div>

          {!sidebarCollapsed && <div className="sidebar-section sidebar-folders">
            <div className="nested-label sidebar-folders-label"><span>Folders</span><button type="button" className="sidebar-folder-add" aria-label="New folder" title="New folder" onClick={() => { setPendingFolderRunId(null); setFolderCreatorOpen(true); setHistoryScope("active"); goTo("runs"); }}><FolderPlusIcon size={13} /></button></div>
            {runFolderNames.length ? <div className="sidebar-folder-list">{runFolderNames.map((name) => <button type="button" key={name} className={`sidebar-folder-row${view === "runs" && historyScope === "active" && historyFolder === name ? " is-selected" : ""}`} onClick={() => { setHistoryScope("active"); setHistoryFolder(name); goTo("runs"); }} title={`Open ${name}`}><FolderIcon size={14} /><span className="sidebar-folder-name">{name}</span><span className="sidebar-folder-count tabular-nums">{runs.filter((run) => run.folder === name).length}</span></button>)}</div> : <p className="sidebar-empty">No folders yet</p>}
          </div>}

          {!sidebarCollapsed ? <button type="button" className="sidebar-profile-button" onClick={openSettings} aria-label="Open Settings" title="Settings">
            <span className="sidebar-bottom-main">
              <span className="sidebar-bottom-badge" aria-hidden="true">{avatarLetter}</span>
              <span className="sidebar-bottom-copy"><strong>{shownName}</strong></span>
            </span>
            <GearIcon size={15} className="sidebar-bottom-gear" />
          </button> : <button type="button" className="sidebar-profile-collapsed" aria-label="Open Settings" title="Settings" onClick={openSettings}><GearIcon size={16} /></button>}

        </div>
      </aside>

      <main id="main-content" ref={mainRef} tabIndex={-1} className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            {sidebarCollapsed && <button type="button" className="icon-button desktop-rail-toggle" onClick={() => setSidebarCollapsed(false)} aria-label="Expand sidebar" aria-keyshortcuts="Meta+\ Control+\" title="Expand sidebar (⌘\)"><SidebarToggle size={15} expanded={false} /></button>}
            <button className="icon-button mobile-menu" onClick={() => { setSidebarCollapsed(false); setMobileNav(true); }} aria-label="Open menu"><MenuIcon size={16} /></button>
            <span className="topbar-context" title={view === "chat" && currentRun ? currentRun.prompt : activeLabel}>{view === "chat" && currentRun ? currentRun.prompt : activeLabel}</span>
          </div>
          <div className="topbar-right">{view === "chat" && <button type="button" className="icon-button run-settings-toggle" aria-pressed={runSettingsOpen} aria-label="Toggle run settings" title="Run settings" onClick={() => setRunSettingsOpen((value) => !value)}><SlidersIcon size={16} /></button>}
            <button className="icon-button refresh-button" onClick={() => void refreshWithToast()} disabled={refreshing} aria-busy={refreshing} title="Refresh status" aria-label={apiOnline === null ? "Refresh status, connecting" : gatewayReady ? "Refresh status, gateway connected" : "Refresh status, gateway offline"}><RefreshIcon size={15} className={refreshing ? "spin-icon" : undefined} /></button>
          </div>
        </header>

        <div className="workspace-sheet">
        {error && <div className="global-alert alert-error" role="alert"><XIcon size={15} /><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss error"><XIcon size={14} /></button></div>}
        {notice && <div className="global-alert alert-notice" role="status" aria-live="polite"><CheckIcon size={15} /><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss notice"><XIcon size={14} /></button></div>}

        {view === "chat" && <div className="chat-layout">
          {prefs.personalGreeting && !currentRun && !running && <p className={`chat-greeting-top${prompt.trim() ? " is-hidden" : ""}`}>Good {greetingWord}, {shownName}</p>}
          <section ref={chatScrollRef} className={`chat-scroll ${currentRun ? "has-result" : ""}`} onWheel={(event) => { const el = event.currentTarget; requestAnimationFrame(() => { stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 120; }); }} onTouchMove={(event) => { const el = event.currentTarget; requestAnimationFrame(() => { stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 120; }); }} onScroll={(event) => {
            const el = event.currentTarget;
            setShowScrollDown(el.scrollHeight - el.scrollTop - el.clientHeight > 120);
          }}>
            <div className="chat-content">
              {!currentRun && !running ? <div className="welcome-block">
                <h1>pergus</h1>
                <div className="welcome-composer">{composerForm}</div>
                {groupMode && selectedModelIds.length === 1 && <p className="welcome-hint" role="status">Choose at least two models</p>}
              </div> : running && welcomeLeaving ? <div className="welcome-block is-leaving" aria-hidden="true"><h1>pergus</h1><div className="welcome-composer" /></div> : running ? <div className="run-pending" role="status" aria-live="polite">
                <StatusRunning size={18} />
                <div><strong>{groupMode ? "The group is thinking" : "We're on it"}</strong><small className="tabular-nums">{groupMode ? "Each model answers on its own first, then they get combined." : "Breaking this into pieces and keeping track of who does what."}{prefs.elapsed ? ` · ${runElapsed.toFixed(1)}s` : ""}</small></div>
              </div> : <>
                <UserPrompt text={currentRun!.prompt} />
                <RunPanel run={currentRun!} onRegenerate={() => void submitTask(currentRun!.prompt)} onContinueWithModel={(worker) => {
                  const found = modelCatalog.find((model) => model.id === worker.model || model.model_id === worker.model || model.name === worker.model);
                  if (!found) { showToast("That model is not in the catalogue"); return; }
                  setSelectedModelIds([found.id]);
                  setGroupMode(false);
                  showToast(`${found.name} selected — context kept`);
                  requestAnimationFrame(() => composerRef.current?.focus());
                }} />
              </>}
            </div>
          </section>

          {runSettingsOpen && <aside className="run-settings-drawer" aria-label="Run settings">
            <div className="run-settings-head"><strong>Run settings</strong><button type="button" className="icon-button" aria-label="Close run settings" onClick={() => setRunSettingsOpen(false)}><XIcon size={15} /></button></div>
            <div className="run-settings-row"><span>Routing</span><select className="settings-select" aria-label="Routing strategy" value={strategy} onChange={(event) => { setStrategy(event.target.value); updatePref("defaultRouting", event.target.value); }}><option value="smart">Smart routing</option><option value="balanced">Balanced</option><option value="fast">Fast routing</option></select></div>
            <div className="run-settings-row"><span>Model</span><span className="run-settings-model">{drawerModel ? <><BrandIcon name={drawerModel.name} provider={drawerModel.provider} gateway={drawerModel.gateway_name} size={15} /><span>{drawerModel.name}</span></> : <><SmartRoutingIcon size={14} /><span>Auto</span></>}</span></div>
            <div className="run-settings-row is-block"><span>Effort</span><div className="run-settings-effort" role="group" aria-label="Reasoning effort">{(["quick", "normal", "deep"] as const).map((option) => <button type="button" key={option} aria-pressed={mode === option} className={mode === option ? "is-selected" : ""} onClick={() => setMode(option)}>{option === "quick" ? "Quick" : option === "normal" ? "Normal" : "Deep"}</button>)}</div></div>
            <div className="run-settings-row"><span>Council (Group chat)</span><button type="button" role="switch" aria-checked={groupMode} aria-label="Council (Group chat)" className="apple-switch" onClick={toggleGroupChat}><span className="apple-switch-knob" aria-hidden="true" /></button></div>
            <div className="run-settings-row"><span>Web search</span><button type="button" role="switch" aria-checked={searchRequested} aria-label="Web search" className="apple-switch" disabled={!searchConfigured} title={searchConfigured ? "Search the web for this task" : "Web search is not configured yet"} onClick={toggleWebSearch}><span className="apple-switch-knob" aria-hidden="true" /></button></div>
            <button type="button" className="quiet-button run-settings-link" onClick={() => goTo("models")}>View models</button>
          </aside>}

          {!showWelcome && <div className="composer-dock">
            <button type="button" className={`scroll-down-button ${showScrollDown ? "is-visible" : ""}`} tabIndex={showScrollDown ? 0 : -1} aria-hidden={!showScrollDown} aria-label="Jump to the latest message" title="Jump to the latest message" onClick={() => { stickToBottomRef.current = true; chatScrollRef.current?.scrollTo({ top: chatScrollRef.current.scrollHeight, behavior: "smooth" }); }}><ArrowDownIcon size={15} /></button>
            {composerForm}
            {groupMode && selectedModelIds.length === 1 && <div className="composer-disclaimer" role="status"><span>Choose at least two models</span></div>}{groupMode && selectedModelIds.length >= 2 && <div className="composer-disclaimer"><span>{selectedParticipants.map((model) => model.name).join(" · ")}</span></div>}
          </div>}
        </div>}

        {view === "runs" && <><div className="view-header"><h1 className="sr-only">Run history</h1><input className="view-header-search" value={historySearch} onChange={(event) => setHistorySearch(event.target.value)} placeholder="Search runs..." aria-label="Search run history" /><div className="segmented-control" ref={historySegRef} role="group" aria-label="Filter runs by status"><span className="segmented-thumb" aria-hidden="true" style={{ transform: `translateX(${historyThumb.x}px)`, width: historyThumb.w, opacity: historyThumb.ready ? 1 : 0 }} />{(["all", "completed", "failed"] as const).map((f) => <button type="button" key={f} data-seg={f} className={historyFilter === f ? "selected" : ""} aria-pressed={historyFilter === f} onClick={() => setHistoryFilter(f)}>{f === "all" ? "All" : f === "completed" ? "Completed" : "Failed"}</button>)}</div><span className="view-header-note tabular-nums">{historySource.length} runs{" "}<span className="history-summary-dot is-ok" aria-hidden="true" />{" "}{historyCompletedCount} completed{historyFailedCount > 0 && <>{" "}<span className="history-summary-dot is-bad" aria-hidden="true" />{" "}{historyFailedCount} failed</>}</span></div><div className="page-wrap" key={view}><section className="content-view content-history">
          <div className="history-organize">
            <div className="history-scope" role="group" aria-label="Chat list scope">
              <button type="button" aria-pressed={historyScope === "active"} className={historyScope === "active" ? "is-selected" : ""} onClick={() => setHistoryScope("active")}>Active<span className="tabular-nums">{runs.length}</span></button>
              <button type="button" aria-pressed={historyScope === "archived"} className={historyScope === "archived" ? "is-selected" : ""} onClick={() => setHistoryScope("archived")}>Archived<span className="tabular-nums">{archivedRuns.length}</span></button>
            </div>
            <div className="history-folders" role="group" aria-label="Filter by folder">
              <button type="button" aria-pressed={historyFolder === "all"} className={`history-folder-chip${historyFolder === "all" ? " is-selected" : ""}`} onClick={() => setHistoryFolder("all")}>All folders<span className="tabular-nums">{historySource.length}</span></button>
              <button type="button" aria-pressed={historyFolder === "unfiled"} className={`history-folder-chip${historyFolder === "unfiled" ? " is-selected" : ""}`} onClick={() => setHistoryFolder("unfiled")}>Unfiled<span className="tabular-nums">{folderCounts.get("") || 0}</span></button>
              {runFolderNames.map((name) => <button type="button" key={name} aria-pressed={historyFolder === name} className={`history-folder-chip${historyFolder === name ? " is-selected" : ""}`} onClick={() => setHistoryFolder(name)}>{name}<span className="tabular-nums">{folderCounts.get(name) || 0}</span></button>)}
              <button type="button" className="history-folder-new" onClick={() => { setPendingFolderRunId(null); setFolderCreatorOpen((value) => !value); }}><FolderPlusIcon size={13} />New folder</button>
            </div>
          </div>
          {folderCreatorOpen && <form className="history-folder-creator" onSubmit={(event) => { event.preventDefault(); void createFolderFromDraft(); }}>
            <FolderPlusIcon size={15} />
            <input value={folderDraft} onChange={(event) => setFolderDraft(event.target.value)} placeholder="Folder name" aria-label="New folder name" maxLength={120} autoFocus />
            <button type="submit" className="history-folder-create" disabled={!folderDraft.trim()}>Create</button>
            <button type="button" className="quiet-button" onClick={() => { setFolderCreatorOpen(false); setPendingFolderRunId(null); setFolderDraft(""); }}>Cancel</button>
          </form>}
          {folders.filter((folder) => folder.name === historyFolder).map((folder) => <div className="history-folder-manage" key={folder.id}>
            <FolderIcon size={15} /><strong>{folder.name}</strong><span className="tabular-nums">{folderCounts.get(folder.name) || 0} chats</span>
            {renamingFolderId === folder.id ? <form className="history-folder-rename" onSubmit={(event) => { event.preventDefault(); void renameFolder(folder, folderRenameDraft); }}>
              <input value={folderRenameDraft} onChange={(event) => setFolderRenameDraft(event.target.value)} aria-label="Rename folder" maxLength={120} autoFocus />
              <button type="submit" disabled={!folderRenameDraft.trim()}>Save</button>
              <button type="button" className="quiet-button" onClick={() => setRenamingFolderId(null)}>Cancel</button>
            </form> : <>
              <span className="history-folder-manage-spacer" />
              <button type="button" className="quiet-button" onClick={() => { setRenamingFolderId(folder.id); setFolderRenameDraft(folder.name); }}>Rename</button>
              {confirmDeleteFolderId === folder.id ? <><button type="button" className="history-action-confirm" onClick={() => requestDeleteFolder(folder)}>Delete folder</button><button type="button" className="quiet-button" onClick={() => setConfirmDeleteFolderId(null)}>Keep</button></> : <button type="button" className="history-folder-delete" onClick={() => requestDeleteFolder(folder)}>Delete</button>}
            </>}
          </div>)}
          <div className="history-list">{filteredRuns.length ? filteredRuns.map((run) => { const brandWorker = run.worker_results?.find((worker) => worker.provider || worker.model); const brandName = brandWorker?.model || brandWorker?.provider || run.events?.find((event) => event.model)?.model; const modeClass = run.mode === "group" ? "is-council" : run.mode === "deep" ? "is-deep" : run.mode === "quick" ? "is-quick" : "is-normal"; return <div className={`history-row${leavingRunIds.includes(run.id) ? " is-leaving" : ""}`} key={run.id} title={run.prompt}><button type="button" className="history-open" onClick={() => openRun(run)}><span className="history-icon"><RunStatusIcon status={run.status} size={15} /></span><span className="history-brand-icon" aria-hidden={!brandName}>{brandName && <BrandIcon name={brandName} provider={brandWorker?.provider} size={14} />}</span><span className="history-copy"><strong>{run.prompt.slice(0, 110)}</strong><span className="tabular-nums">{new Date(run.created_at || Date.now()).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></span></button><select className="history-folder-select" value={run.folder || ""} aria-label={`Folder for ${run.prompt}`} title={run.folder ? `Folder: ${run.folder}` : "Move to folder"} onChange={(event) => { const next = event.target.value; if (next === "__new__") { setPendingFolderRunId(run.id); setFolderDraft(""); setFolderCreatorOpen(true); } else void moveRunToFolder(run, next); }}><option value="">Unfiled</option>{runFolderNames.map((name) => <option key={name} value={name}>{name}</option>)}<option value="__new__">New folder…</option></select><span className={`history-mode-tag ${modeClass}`}>{runModeLabel(run.mode)}</span><span className="history-status">{run.status}</span><span className="history-row-actions"><button type="button" className={`history-icon-action${run.pinned ? " is-pinned" : ""}`} aria-pressed={Boolean(run.pinned)} aria-label={`${run.pinned ? "Unpin" : "Pin"} chat`} title={run.pinned ? "Unpin" : "Pin"} onClick={() => void togglePinned(run)}><PinIcon size={14} /></button><button type="button" className="history-icon-action" aria-label={run.archived ? "Restore chat" : "Archive chat"} title={run.archived ? "Restore" : "Archive"} onClick={() => setRunArchived(run, !run.archived)}><ArchiveIcon size={14} /></button>{confirmDeleteId === run.id ? <><button type="button" className="history-action-confirm" onClick={() => requestDeleteRun(run)}>Delete</button><button type="button" className="history-action-cancel" onClick={() => setConfirmDeleteId(null)}>Keep</button></> : <button type="button" className="history-icon-action is-danger" aria-label="Delete chat" title="Delete" onClick={() => requestDeleteRun(run)}><TrashIcon size={14} /></button>}</span><span className="history-row-arrow"><ArrowRightIcon size={15} /></span></div>; }) : <div className="empty-state"><div className="empty-icon"><ArchiveIcon size={17} /></div><strong>Nothing here yet</strong><span>{historySearch.trim() ? "No runs match this search." : historyScope === "archived" ? "Archived chats will rest here, out of the way." : historyFolder !== "all" ? "No chats match this folder and filter." : historyFilter === "all" ? "Start a chat and it will show up here when it is done." : "No runs with this status yet."}</span>{(historySearch.trim() || historyFilter !== "all" || historyFolder !== "all") && <button type="button" className="quiet-button" onClick={() => { setHistorySearch(""); setHistoryFilter("all"); setHistoryFolder("all"); }}>Clear filters</button>}</div>}</div>
        </section></div></>}

        {view === "memory" && <><div className="view-header"><h1>Memory &amp; imports</h1><span className="view-header-note tabular-nums">{imports.length} imports</span></div><div className="page-wrap" key={view}><section className="content-view content-memory">
          <div className={`import-card${importDragging ? " is-dragging" : ""}`} onDragOver={(event) => { event.preventDefault(); setImportDragging(true); }} onDragLeave={() => setImportDragging(false)} onDrop={(event) => { event.preventDefault(); setImportDragging(false); void importFile(event.dataTransfer.files?.[0]); }}><div className="import-symbol"><ArchiveIcon size={19} /></div><div className="import-copy"><strong>Import ChatGPT data export</strong><span>Choose the ZIP from your export email. Importing never calls a model.</span><small>Stored privately on this machine · importing the same ZIP twice adds nothing</small></div><label className="upload-button">{busyImport ? <><span className="spinner dark" /> Importing</> : <><FileUpIcon size={14} /> Choose ZIP</>}<input type="file" accept=".zip,application/zip" aria-label="Import a ChatGPT export ZIP" disabled={busyImport} onChange={(event) => { void importFile(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label></div>
          <div className="memory-summary"><span className="tabular-nums">{memories.length} pending · {imports.length} imports</span><span className="memory-access"><span>Model access</span><button type="button" role="switch" aria-checked={includeMemory} className="apple-switch" disabled={externalMemoryCount === 0} title={externalMemoryCount === 0 ? "Approve a memory for model use first" : "Include approved memories in new tasks"} onClick={() => setIncludeMemory((value) => !value)}><span className="apple-switch-knob" aria-hidden="true" /></button><span>{externalMemoryCount > 0 && includeMemory ? "On" : "Off"}</span></span></div>
          <div className="section-heading"><div><h2>Suggested memories</h2></div><div className="memory-tabs" role="group" aria-label="Filter memories by status">{(["pending", "approved", "dismissed"] as const).map((tab) => <button type="button" key={tab} aria-pressed={memoryTab === tab} onClick={() => selectMemoryTab(tab)}>{tab[0].toUpperCase() + tab.slice(1)}</button>)}</div><span className="section-note tabular-nums">{memoryTab === "pending" ? `${memories.length} awaiting review` : memoryTab === "approved" ? `${approvedAllMemories.length} approved` : `${dismissedMemories.length} dismissed`}</span></div>
          <div className="memory-list">{memoryTab !== "pending" ? (<>{(memoryTab === "approved" ? approvedAllMemories : dismissedMemories).map((item) => <article className="memory-card memory-readonly" key={item.id}><div className="memory-card-top"><span className="pending-dot" aria-hidden="true" />{memoryTab === "approved" ? (item.external_allowed ? "APPROVED FOR MODEL USE" : "APPROVED LOCALLY") : "DISMISSED"}<span className="memory-date">{item.created_at ? new Date(item.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : ""}</span></div><h3>{item.title}</h3><p>{item.content}</p></article>)}{!(memoryTab === "approved" ? approvedAllMemories : dismissedMemories).length && <EmptyState title={memoryTab === "approved" ? "Nothing approved yet" : "Nothing dismissed"} text={memoryTab === "approved" ? "Memories you approve will show up here." : "Memories you reject will show up here."} />}</>) : (<>{memories.length ? memories.map((item) => <article className="memory-card" key={item.id}><div className="memory-card-top"><span className="pending-dot" aria-hidden="true" /> PENDING REVIEW <span className="memory-date">{item.created_at ? new Date(item.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : ""}</span></div><h3>{item.title}</h3><p>{item.content}</p><div className="memory-actions"><button className="quiet-button" disabled={reviewingId === item.id} onClick={() => void review(item, false, false)}><XIcon size={13} /> Reject</button><button className="approve-local" disabled={reviewingId === item.id} onClick={() => void review(item, true, false)}><CheckIcon size={13} /> Approve locally</button><button className="approve-external" disabled={reviewingId === item.id} aria-expanded={confirmExternalId === item.id} onClick={() => setConfirmExternalId((current) => (current === item.id ? null : item.id))}><SendIcon size={12} /> Approve for model use</button></div>{confirmExternalId === item.id && <div className="confirm-strip" role="group" aria-label="Confirm sharing this memory with models"><span>Share this one with models? It only ever gets used when you turn Memory on for a specific task.</span><button className="approve-external" disabled={reviewingId === item.id} onClick={() => void review(item, true, true)}>{reviewingId === item.id ? "Saving…" : "Yes, share it"}</button><button className="quiet-button" disabled={reviewingId === item.id} onClick={() => setConfirmExternalId(null)}>Not yet</button></div>}</article>) : <EmptyState title="All caught up" text="Nothing's waiting for your review. Import an export and we'll suggest memories from it." />}</>)}</div>
          {imports.length > 0 && <div className="section-block"><div className="section-heading"><div><h2>Imported exports</h2></div></div><div className="history-list">{imports.map((item) => <div className="history-row static-row" key={item.id}><div className="history-icon"><ArchiveIcon size={16} /></div><div className="history-copy"><strong>{item.filename}</strong><span>{item.conversation_count} conversations · {item.message_count} messages</span></div><span className="history-status"><StatusCompleted size={14} />Local</span></div>)}</div></div>}
        </section></div></>}

        {view === "models" && <><div className="view-header"><span className="view-header-title">Models</span><span className="view-header-telemetry">{gatewayReady ? "Default gateway connected" : "Gateway offline"}</span><input className="view-header-search" value={modelSearch} onChange={(event) => setModelSearch(event.target.value)} placeholder="Search models or providers..." aria-label="Search model catalogue" />{modelSearch && <button type="button" className="model-search-clear" onClick={() => setModelSearch("")}>Clear search</button>}<select className="view-header-select" value={minimumContext} onChange={(event) => setMinimumContext(event.target.value)} aria-label="Minimum context length"><option value="0">Any context</option><option value="32768">32K+</option><option value="131072">128K+</option><option value="1048576">1M+</option></select><span className="view-header-note tabular-nums">Showing {visibleModels.length} of {modelCatalog.length}</span></div><div className="page-wrap" key={view}><section className="content-view content-models">
          <div className="model-pool-toolbar">
            <div className="segmented-control models-segmented" ref={capabilitySegRef} role="group" aria-label="Filter by capability or price">
              <span className="segmented-thumb" aria-hidden="true" style={{ transform: `translateX(${capabilityThumb.x}px)`, width: capabilityThumb.w, opacity: capabilityThumb.ready ? 1 : 0 }} />
              <button type="button" data-seg="all" className={!modelFilters.length ? "selected" : ""} aria-pressed={!modelFilters.length} onClick={() => setModelFilters([])}>All</button>
              {capabilityOptions.map(([capability, count]) => <button key={capability} type="button" data-seg={capability} className={modelFilters.includes(capability) ? "selected" : ""} aria-pressed={modelFilters.includes(capability)} onClick={() => setModelFilters(modelFilters.includes(capability) ? [] : [capability])}>{capabilityLabel(capability)} · {count}</button>)}
            </div>
          </div>
          <div className="model-pool-results-head"><span className="model-results-count tabular-nums">Showing {visibleModels.length} of {modelCatalog.length} models</span><span className="section-note">Free means the gateway marks a free-tier pool or reports zero input and output pricing.</span><button type="button" disabled={!modelFilters.length && !modelSearch && minimumContext === "0"} onClick={() => { setModelFilters([]); setMinimumContext("0"); setModelSearch(""); }}>Clear filters</button></div>
          {modelCatalogLoading ? <EmptyState title="Loading model catalogue" text="Discovering models across configured gateways." /> : visibleModels.length ? <div className="model-catalog-list">{visibleModels.map((model) => <article className="model-row" key={model.id} title={`${model.provider} · ${model.gateway_name}`} tabIndex={0} onClick={() => setModelInspector(model)} onKeyDown={(event) => { if (event.key === "Enter") setModelInspector(model); }}><span className={model.available ? "model-row-dot is-online" : "model-row-dot"} aria-hidden="true" /><span className="model-brand-icon"><BrandIcon name={`${model.name} ${model.id}`} provider={model.provider} gateway={model.gateway_name} size={16} /></span><div className="model-row-name"><strong title={model.name}>{model.name}</strong></div><div className="model-row-chips">{model.pricing_status === "free" && <span className="model-row-chip" key="pricing-free">Free</span>}{model.capabilities.map((capability) => <span className="model-row-chip" key={capability}>{capabilityLabel(capability)}</span>)}</div><span className="model-row-context tabular-nums">{model.context_length ? formatContext(model.context_length) : "—"}</span><span className="model-row-id" title={model.id}>{model.id}</span><button type="button" className="model-row-copy" aria-label={`Copy model ID for ${model.name}`} onClick={(event) => { event.stopPropagation(); copyModelId(model); }}><CopyIcon size={13} />Copy ID</button><button type="button" className="model-row-use" disabled={!model.available} aria-label={`Use ${model.name} in Chat`} onClick={(event) => { event.stopPropagation(); useModelInChat(model); }}>Use in Chat</button></article>)}</div> : <EmptyState title="No models match these filters" text="Change the search or capability filters to see more models." />}
        </section></div></>}

        {settingsOpen && <div className="settings-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) closeSettings(); }}><div className="settings-modal" role="dialog" aria-modal="true" aria-label="Settings"><section className="content-settings">
          <div className={`settings-frame is-mobile-${settingsMobileView}`}>
            <aside className="settings-rail" aria-label="Settings categories">
              <label className="settings-rail-searchwrap"><input ref={settingsSearchRef} className="settings-rail-search" value={settingsSearch} onChange={(event) => setSettingsSearch(event.target.value)} placeholder="Search settings..." aria-label="Search settings" /><kbd aria-hidden="true">/</kbd></label>
              {(["Workspace", "Agents & Models", "Data & Privacy"] as const).map((group) => {
                const items = visibleSettingsCategories.filter((category) => category.group === group);
                return items.length ? <div className="settings-rail-group" key={group}><span className="settings-rail-group-label">{group}</span>{items.map((category) => <button type="button" key={category.id} className={`settings-rail-item${settingsCategory === category.id ? " is-selected" : ""}`} aria-pressed={settingsCategory === category.id} onClick={() => { setSettingsCategory(category.id); setSettingsMobileView("detail"); }}>{categoryIcon(category.id)}{category.label}</button>)}</div> : null;
              })}
              {!visibleSettingsCategories.length && <p className="settings-rail-empty">No settings match “{settingsSearch}”.</p>}
            </aside>
            <div className="settings-detail">
              <div className="settings-detail-head">
                <span className="settings-head-left"><button type="button" className="settings-back" aria-label="Back to settings categories" onClick={() => setSettingsMobileView("list")}><ChevronRightIcon size={15} style={{ transform: "rotate(180deg)" }} />Back</button><span className="settings-breadcrumb"><span>Settings</span><span aria-hidden="true">/</span><strong>{activeSettingsCategory.label}</strong></span></span>
                <span className="settings-head-actions"><button type="button" className="quiet-button" onClick={() => { setPrefs({ ...DEFAULT_SETTINGS_PREFS }); prefsRef.current = { ...DEFAULT_SETTINGS_PREFS }; setMode("normal"); setStrategy("smart"); setDiscussionRounds(1); setDisplayName("hamood"); showToast("Defaults restored"); }}>Restore defaults</button><button type="button" className="icon-button settings-close" aria-label="Close Settings" onClick={closeSettings}><XIcon size={16} /></button></span>
              </div>

              {settingsCategory === "general" && <div className="settings-group">
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Display name</strong><small>Shown in the sidebar profile and your new-chat greeting</small></span><input className="settings-text-input" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="hamood" aria-label="Display name" maxLength={32} /></div>
                <SettingsSwitch checked={prefs.personalGreeting} onChange={(value) => updatePref("personalGreeting", value)} label="Personal greeting on new chat" description="A quiet greeting at the top of an empty chat" />
                <SettingsSwitch checked={prefs.toasts} onChange={(value) => updatePref("toasts", value)} label="In-app toast notifications" description="Small confirmations for copy, refresh and model actions" />
                <SettingsSwitch checked={prefs.autoscroll} onChange={(value) => updatePref("autoscroll", value)} label="Auto-scroll during stream" description="Follow new answers until you scroll away" />
                <SettingsSwitch checked={prefs.elapsed} onChange={(value) => updatePref("elapsed", value)} label="Show elapsed timer" description="Seconds elapsed while a run is working" />
              </div>}

              {settingsCategory === "appearance" && <div className="settings-group">
                <div className="theme-cards" role="group" aria-label="Theme">
                  {(["dark", "light", "system"] as const).map((option) => <button type="button" key={option} className={`theme-card${themePref === option ? " is-selected" : ""}`} aria-pressed={themePref === option} onClick={() => setThemePref(option)}><span className={`theme-card-preview is-${option}`} aria-hidden="true"><span /></span><span className="theme-card-label">{option === "dark" ? "Dark" : option === "light" ? "Light" : "System"}</span></button>)}
                </div>
                <SettingsSwitch checked={prefs.codeWrap} onChange={(value) => updatePref("codeWrap", value)} label="Wrap long code lines" description="Soften horizontal scrolling inside code blocks" />
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Interface type</strong><small>Locked Pergus families — serif hero, system sans, JetBrains Mono</small></span><span className="settings-pref-value">System</span></div>
              </div>}

              {settingsCategory === "composer" && <div className="settings-group">
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Default reasoning effort</strong><small>Starting mode for new chats</small></span><select className="settings-select" aria-label="Default reasoning effort" value={prefs.defaultEffort} onChange={(event) => { updatePref("defaultEffort", event.target.value); if (event.target.value === "quick" || event.target.value === "normal" || event.target.value === "deep") setMode(event.target.value); }}><option value="">Composer choice</option><option value="quick">Quick</option><option value="normal">Normal</option><option value="deep">Deep</option></select></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Default routing</strong><small>Starting strategy in Smart routing</small></span><select className="settings-select" aria-label="Default routing" value={prefs.defaultRouting || strategy} onChange={(event) => { updatePref("defaultRouting", event.target.value); setStrategy(event.target.value); }}><option value="smart">Smart routing</option><option value="balanced">Balanced</option><option value="fast">Fast routing</option></select></div>
                <SettingsSwitch checked={prefs.elapsed} onChange={(value) => updatePref("elapsed", value)} label="Show elapsed timer" description="Seconds elapsed while a run is working" />
              </div>}

              {settingsCategory === "keybindings" && <div className="settings-group">
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Quick search</strong><small>Jump to a chat, page, or action</small></span><kbd>⌘K</kbd></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>New chat</strong><small>Start a fresh conversation</small></span><kbd>⌘N</kbd></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Toggle sidebar</strong><small>Collapse or expand the rail</small></span><kbd>⌘\</kbd></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Navigate menus</strong><small>Move through popovers and ⌘K results</small></span><span className="keycap-group"><kbd>↑</kbd><kbd>↓</kbd></span></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Open selection</strong><small>Run the highlighted item</small></span><kbd>↵</kbd></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Close</strong><small>Dismiss dialogs and menus</small></span><kbd>Esc</kbd></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Open Settings</strong><small>Floating settings panel</small></span><kbd>⌘,</kbd></div>
              </div>}

              {settingsCategory === "gateways" && <>
                <div className="gateway-scope"><span>Applying settings for <strong>this workspace</strong></span><button type="button" className="quiet-button" onClick={() => void refreshWithToast()} disabled={refreshing}>Check all</button></div>
                <div className="gateway-inspector">
                  <div className="gateway-master" role="listbox" aria-label="Gateways and connectors">
                    {(status?.gateway?.gateways || []).map((gateway) => <button type="button" key={gateway.id} role="option" aria-selected={selectedGatewayId !== "web-search" && effectiveGateway?.id === gateway.id} className={`gateway-master-row${selectedGatewayId !== "web-search" && effectiveGateway?.id === gateway.id ? " is-selected" : ""}`} onClick={() => setSelectedGatewayId(gateway.id)}><span className={gateway.reachable ? "gateway-dot online" : "gateway-dot"} aria-hidden="true" /><BrandIcon name={gateway.name} size={15} /><span className="gateway-master-name">{gateway.name}</span><small className="tabular-nums">{gateway.reachable ? `${gateway.model_count} models` : "Offline"}</small></button>)}
                    <button type="button" role="option" aria-selected={selectedGatewayId === "web-search"} className={`gateway-master-row${selectedGatewayId === "web-search" ? " is-selected" : ""}`} onClick={() => setSelectedGatewayId("web-search")}><span className={searchConfigured ? "gateway-dot online" : "gateway-dot"} aria-hidden="true" /><span className="gateway-master-name">Web search · SearXNG</span><small>{searchConfigured ? "Configured" : "Off"}</small></button>
                    {!(status?.gateway?.gateways || []).length && <p className="settings-help">No gateways reported yet — press Check all once the API is reachable.</p>}
                  </div>
                  <div className="gateway-detail">
                    {selectedGatewayId === "web-search" ? <>
                      <div className="gateway-detail-head"><strong>Web search · SearXNG</strong><span>{searchConfigured ? "Configured" : "Off"}</span></div>
                      <div className="settings-details">
                        <div><span>Status</span><strong>{searchConfigured ? "Configured" : "Off"}</strong></div>
                        <div><span>Connector</span><strong>SearXNG</strong></div>
                        <div><span>Credentials</span><strong>Server-side .env only</strong></div>
                      </div>
                      <p className="settings-help">Point <button type="button" className={`env-chip${copiedEnv === "PERGUS_SEARXNG_URL" ? " is-copied" : ""}`} onClick={() => copyEnvName("PERGUS_SEARXNG_URL")} title="Copy">{copiedEnv === "PERGUS_SEARXNG_URL" ? <><CheckIcon size={12} /> Copied</> : "PERGUS_SEARXNG_URL"}</button> at your SearXNG instance in <code>.env</code> and restart the API.</p>
                      <button type="button" className="quiet-button" onClick={() => void refreshWithToast()} disabled={refreshing}>Test connection</button>
                    </> : effectiveGateway ? <>
                      <div className="gateway-detail-head"><strong>{effectiveGateway.name}</strong><span className="tabular-nums">{effectiveGateway.model_count} models</span></div>
                      <div className="settings-details">
                        <div><span>Status</span><strong>{effectiveGateway.reachable ? "Reachable" : "Offline"}</strong></div>
                        <div><span>Ready models</span><strong className="tabular-nums">{effectiveGateway.model_count}</strong></div><div><span>Pricing</span><strong>{effectiveGateway.pricing_mode === "free" ? "Free-tier pool" : effectiveGateway.pricing_mode === "paid" ? "Paid gateway" : "Provider-reported / unknown"}</strong></div>
                        <div><span>Credentials</span><strong>Server-side .env only</strong></div>
                      </div>
                      {effectiveGateway.error && <p className="settings-help">{effectiveGateway.error}</p>}
                      <p className="settings-help">Configure endpoints with <button type="button" className={`env-chip${copiedEnv === "PERGUS_GATEWAYS_JSON" ? " is-copied" : ""}`} onClick={() => copyEnvName("PERGUS_GATEWAYS_JSON")} title="Copy">{copiedEnv === "PERGUS_GATEWAYS_JSON" ? <><CheckIcon size={12} /> Copied</> : "PERGUS_GATEWAYS_JSON"}</button> in the root <code>.env</code>. Keys are never sent to the browser.</p>
                      <button type="button" className="quiet-button" onClick={() => void refreshWithToast()} disabled={refreshing}>Test connection</button>
                    </> : <p className="settings-help">Select a gateway to inspect it.</p>}
                  </div>
                </div>
              </>}

              {settingsCategory === "council" && <div className="settings-group">
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Discussion rounds</strong><small>How many passes a Council run makes</small></span><select className="settings-select" aria-label="Discussion rounds" value={prefs.councilRounds} onChange={(event) => { const rounds = event.target.value === "2" ? 2 : 1; setDiscussionRounds(rounds); updatePref("councilRounds", String(rounds)); }}><option value="1">1 round</option><option value="2">2 rounds</option></select></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Models per chat</strong><small>Picked with Group chat in the composer</small></span><span className="settings-pref-value">2–3</span></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Composer</strong><small>Start a Council run from chat</small></span><button type="button" className="quiet-button" onClick={() => goTo("chat")}>Open Chat</button></div>
              </div>}

              {settingsCategory === "websearch" && <div className="settings-group">
                <div className="settings-details">
                  <div><span>Status</span><strong>{searchConfigured ? "Configured" : "Off"}</strong></div>
                  <div><span>Connector</span><strong>SearXNG</strong></div>
                  <div><span>Credentials</span><strong>Server-side .env only</strong></div>
                </div>
                <p className="settings-help">Point <button type="button" className={`env-chip${copiedEnv === "PERGUS_SEARXNG_URL" ? " is-copied" : ""}`} onClick={() => copyEnvName("PERGUS_SEARXNG_URL")} title="Copy">{copiedEnv === "PERGUS_SEARXNG_URL" ? <><CheckIcon size={12} /> Copied</> : "PERGUS_SEARXNG_URL"}</button> at your SearXNG instance in <code>.env</code> and restart the API. The Web search button in the composer switches on by itself.</p>
                <button type="button" className="quiet-button" onClick={() => void refreshWithToast()} disabled={refreshing}>Test connection</button>
              </div>}

              {settingsCategory === "memory" && <div className="settings-group">
                <div className="settings-details">
                  <div><span>Pending review</span><strong className="tabular-nums">{memories.length}</strong></div>
                  <div><span>Imported exports</span><strong className="tabular-nums">{imports.length}</strong></div>
                  <div><span>Approved for model use</span><strong className="tabular-nums">{externalMemoryCount}</strong></div>
                  <div><span>Storage</span><strong>PostgreSQL + pgvector, local Docker volume</strong></div>
                </div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Memory library</strong><small>Review pending memories and imports</small></span><button type="button" className="quiet-button" onClick={() => goTo("memory")}>Open Memory</button></div>
              </div>}

              {settingsCategory === "privacy" && <div className="settings-group">
                <ul className="privacy-list">
                  <li><StatusCompleted size={14} /> Bound to 127.0.0.1 only</li>
                  <li><StatusCompleted size={14} /> Original export never enters prompts</li>
                  <li><StatusCompleted size={14} /> Pending memories are local-only</li>
                  <li><StatusCompleted size={14} /> External memory requires explicit approval and task opt-in</li>
                  <li><StatusCompleted size={14} /> Provider keys stay in server-side environment variables</li>
                </ul>
              </div>}

              {settingsCategory === "guide" && <div className="settings-group">
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Ask and attach</strong><small>Type a prompt, use @ to mention files, and attach files from the composer.</small></span><kbd>@</kbd></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Commands</strong><small>Start with / for composer commands and run options.</small></span><kbd>/</kbd></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Presets</strong><small>Type $ to switch between Quick, Normal, and Deep reasoning effort.</small></span><kbd>$</kbd></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Council</strong><small>Turn on Group chat to compare models side by side, then continue with the model you prefer.</small></span><span className="settings-pref-value">Group chat</span></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Gateways</strong><small>Configure model endpoints in the server .env.</small></span><button type="button" className={`env-chip${copiedEnv === "PERGUS_GATEWAYS_JSON" ? " is-copied" : ""}`} onClick={() => copyEnvName("PERGUS_GATEWAYS_JSON")} title="Copy">{copiedEnv === "PERGUS_GATEWAYS_JSON" ? <><CheckIcon size={12} /> Copied</> : "PERGUS_GATEWAYS_JSON"}</button></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Web search</strong><small>Point this at your SearXNG instance, restart the API, then enable Web search per task.</small></span><button type="button" className={`env-chip${copiedEnv === "PERGUS_SEARXNG_URL" ? " is-copied" : ""}`} onClick={() => copyEnvName("PERGUS_SEARXNG_URL")} title="Copy">{copiedEnv === "PERGUS_SEARXNG_URL" ? <><CheckIcon size={12} /> Copied</> : "PERGUS_SEARXNG_URL"}</button></div>
                <div className="settings-pref-row"><span className="settings-pref-copy"><strong>Shortcuts</strong><small>Quick search, new chat, sidebar, and settings stay one chord away.</small></span><span className="keycap-group"><kbd>⌘K</kbd><kbd>⌘N</kbd><kbd>⌘\</kbd><kbd>⌘,</kbd></span></div>
              </div>}
            </div>
          </div>
        </section></div></div>}
        </div>

      </main>

      {modelInspector && <div className="model-inspector-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setModelInspector(null); }}>
        <aside className="model-inspector" role="dialog" aria-modal="true" aria-label={`Model details for ${modelInspector.name}`}>
          <header className="model-inspector-head"><span className="model-brand-icon"><BrandIcon name={`${modelInspector.name} ${modelInspector.id}`} provider={modelInspector.provider} gateway={modelInspector.gateway_name} size={18} /></span><div><strong>{modelInspector.name}</strong><span>{modelInspector.provider} · {modelInspector.gateway_name || "Default gateway"}</span></div><button type="button" className="icon-button" aria-label="Close model details" onClick={() => setModelInspector(null)}><XIcon size={15} /></button></header>
          <div className="model-inspector-meta">
            <div><span>Status</span><strong>{modelInspector.available ? "Available" : "Unavailable"}</strong></div>
            <div><span>Context</span><strong className="tabular-nums">{modelInspector.context_length ? formatContext(modelInspector.context_length) : "—"}</strong></div>
            <div><span>Gateway</span><strong>{modelInspector.gateway_name || "Default gateway"}</strong></div>
            <div><span>Execution</span><strong>{modelInspector.execution_status || "—"}</strong></div>
          </div>
          <div className="model-inspector-chips">{modelInspector.pricing_status && <span className="model-row-chip" key="pricing-status">{modelInspector.pricing_status === "free" ? "Free" : modelInspector.pricing_status === "paid" ? "Paid" : "Price unknown"}</span>}{modelInspector.capabilities.map((capability) => <span className="model-row-chip" key={capability}>{capabilityLabel(capability)}</span>)}</div>
          <div className="model-inspector-id"><span>Model ID</span><code title={modelInspector.id}>{modelInspector.id}</code></div>
          <div className="model-inspector-actions">
            <button type="button" className="quiet-button" onClick={() => copyModelId(modelInspector)}><CopyIcon size={13} /> Copy ID</button>
            <button type="button" className="model-row-use" disabled={!modelInspector.available} onClick={() => useModelInChat(modelInspector)}>Use in Chat</button>
            <button type="button" className="quiet-button" disabled={!modelInspector.available} onClick={() => addToCouncil(modelInspector)}>Add to Council</button>
          </div>
        </aside>
      </div>}

      <div className={`status-toast ${toastVisible ? "is-visible" : ""}`} role="status" aria-live="polite">{toastText && <><CheckIcon size={13} />{toastText}</>}</div>

      {searchOpen && <div className="search-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setSearchOpen(false); }}>
        <div className="search-dialog" ref={searchDialogRef} role="dialog" aria-modal="true" aria-label="Quick search">
          <Command className="cmdk-palette" label="Quick search" loop shouldFilter={false} value={cmdkValue} onValueChange={setCmdkValue}>
            <div className="search-input-wrap"><QuickSearchIcon size={17} aria-hidden="true" /><Command.Input value={query} onValueChange={setQuery} aria-label="Jump to a chat, page, or action" placeholder="Jump to a chat, page, or action..." /><kbd>ESC</kbd></div>
            <Command.List className="search-results" aria-label="Quick search results">
              {groupedSearchItems.map(({ group, items }) => <Command.Group key={group} heading={group}>{items.map((item) => { const value = searchItemValue(item); return <Command.Item key={value} value={value} onSelect={() => chooseSearchItem(item)} className={value === cmdkValue ? "active" : ""}><span className="search-result-icon">{item.run ? <ChatIcon size={15} /> : <QuickSearchIcon size={15} />}</span><span className="search-result-copy"><strong>{item.label}</strong><small>{item.meta}</small></span>{item.shortcut ? <kbd className="search-result-shortcut">{item.shortcut}</kbd> : <ArrowRightIcon size={14} />}</Command.Item>; })}</Command.Group>)}
              {flatSearchItems.length === 0 && <Command.Empty>Nothing matches “{query}”. Try a page name or part of a chat.</Command.Empty>}
            </Command.List>
            <div className="search-footer"><span><kbd>↑↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span><span><kbd>Esc</kbd> Close</span></div>
          </Command>
        </div>
      </div>}

    </div>
  );
}

function RecentRun({ run, pinned, leaving, confirmDelete, onOpen, onPin, onArchive, onDelete }: { run: RunResult; pinned: boolean; leaving?: boolean; confirmDelete?: boolean; onOpen: () => void; onPin: () => void; onArchive: () => void; onDelete: () => void }) {
  return <li className={`recent-run group${leaving ? " is-leaving" : ""}`}>
    <button className="recent-run-open" onClick={onOpen} title={run.prompt}>
      <span className="recent-status-icon" aria-hidden="true"><RunStatusIcon status={run.status} size={15} /></span>
      <span className="recent-folder-icon" aria-hidden="true">{run.folder && <FolderIcon size={12} />}</span>
      <span className="recent-run-title">{run.prompt || "Untitled task"}<span className="sr-only"> ({run.status})</span></span>
    </button>
    <button className={`recent-pin recent-action${pinned ? " is-pinned" : ""}`} onClick={(event) => { event.stopPropagation(); onPin(); }} aria-label={`${pinned ? "Unpin" : "Pin"} ${run.prompt}`} aria-pressed={pinned} title={pinned ? "Unpin" : "Pin"}><PinIcon size={13} /></button>
    <button className="recent-pin recent-action" onClick={(event) => { event.stopPropagation(); onArchive(); }} aria-label={`Archive ${run.prompt}`} title="Archive"><ArchiveIcon size={13} /></button>
    {confirmDelete ? <button className="recent-pin recent-action is-confirm" onClick={(event) => { event.stopPropagation(); onDelete(); }} aria-label={`Confirm delete ${run.prompt}`} title="Select again to delete"><TrashIcon size={13} /><span>Sure?</span></button> : <button className="recent-pin recent-action is-danger" onClick={(event) => { event.stopPropagation(); onDelete(); }} aria-label={`Delete ${run.prompt}`} title="Delete"><TrashIcon size={13} /></button>}
  </li>;
}

function runModeLabel(mode?: string) {
  if (!mode) return "Chat";
  if (mode === "group") return "Council";
  return mode[0].toUpperCase() + mode.slice(1);
}

function capabilityLabel(capability: string) {
  if (capability === "free-models") return "Free";
  if (capability === "json") return "JSON";
  return capability[0].toUpperCase() + capability.slice(1);
}

function formatContext(value: number) {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1) + "M";
  if (value >= 1024) return Math.round(value / 1024) + "K";
  return String(value);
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

// Code blocks get a copy button — copying a fenced block by hand-selecting
// it is fiddly on every platform, especially touch.
function CodeBlockPre({ children, ...rest }: React.HTMLAttributes<HTMLPreElement>) {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(preRef.current?.textContent || "");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch { /* Clipboard unavailable — selection still works. */ }
  }
  const codeChild = Array.isArray(children) ? children.find((child) => child !== null && typeof child === "object") : children;
  const lang = (codeChild !== null && typeof codeChild === "object" && "props" in codeChild
    ? (codeChild as { props?: { className?: string } }).props?.className
    : undefined)?.match(/language-([\w-]+)/)?.[1];
  return <div className="code-block">
    <div className="code-block-bar"><span className="code-block-lang">{lang || "code"}</span><button type="button" className={`code-copy-button ${copied ? "is-copied" : ""}`} onClick={() => void copy()} aria-label="Copy code">
      {copied ? <><CheckIcon size={12} /> Copied</> : <><CopyIcon size={12} /> Copy</>}
    </button></div>
    <pre ref={preRef} {...rest}>{children}</pre>
  </div>;
}

const markdownComponents = {
  // Links inside an answer open in a new tab so the result isn't lost.
  a: ({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => {
    const external = Boolean(href && /^(https?:)?\/\//.test(href));
    return <a href={href} {...rest} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>{children}</a>;
  },
  pre: CodeBlockPre,
};

function MarkdownText({ value }: { value: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>{renderableMarkdown(value)}</ReactMarkdown>;
}

function RunPanel({ run, onRegenerate, onContinueWithModel }: { run: RunResult; onRegenerate?: () => void; onContinueWithModel?: (worker: RunResult["worker_results"][number]) => void }) {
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
    return <div className={`acc-section ${open ? "is-open" : ""}`}>
      <button type="button" className="acc-head" aria-expanded={open} onClick={() => toggleSection(key)}>{title}<ChevronIcon className="acc-chevron" size={13} /></button>
      <div className="acc-body"><div className="acc-body-inner">{body}</div></div>
    </div>;
  }
  function workerStatus(status?: string) {
    if (status === "failed" || status === "error") return <span className="worker-status is-failed" aria-label="failed"><StatusFailed size={14} /></span>;
    if (status === "running" || status === "pending") return <span className="worker-status" aria-label="running"><StatusRunning size={14} /></span>;
    return <span className="worker-status is-completed" aria-label="completed"><StatusCompleted size={14} /></span>;
  }
  return <section className="run-panel" aria-label={run.status === "failed" ? "Task needs attention" : undefined}>
    {run.mode === "group" && run.worker_results?.length > 0 && <section className="room-transcript" aria-label="Group chat transcript">
      <div className="room-transcript-heading">
        <div className="segmented-control council-view-switch" ref={councilSegRef} role="group" aria-label="Council view">
          <span className="segmented-thumb" aria-hidden="true" style={{ transform: `translateX(${councilThumb.x}px)`, width: councilThumb.w, opacity: councilThumb.ready ? 1 : 0 }} />
          {([["consensus", "Consensus"], ["sidebyside", "Side-by-Side"], ["contributors", "Contributors"]] as const).map(([id, label]) => <button type="button" key={id} data-seg={id} className={councilView === id ? "selected" : ""} aria-pressed={councilView === id} onClick={() => setCouncilView(id)}>{label}</button>)}
        </div>
        <span className="tabular-nums">{new Set(run.worker_results.map((worker) => worker.worker)).size} participants · {run.worker_results.some((worker) => worker.round === 2) ? "2 rounds" : "1 round"}</span>
      </div>
      {run.events?.length > 0 && <div className="room-pipeline" aria-label="Run stages">{run.events.map((event, index) => <span key={`${event.stage}-${index}`}>{event.status === "failed" || event.status === "error" ? <StatusFailed size={14} /> : <StatusCompleted size={14} />}{event.stage}</span>)}</div>}
      {councilView === "consensus" && (run.answer ? <section className="run-synthesis council-consensus"><h3>Consensus</h3><div className="answer-body"><MarkdownText value={run.answer} />{isStreaming && <span className="streaming-cursor" aria-hidden="true" />}</div></section> : <p className="run-error council-consensus-empty">No combined answer was returned.</p>)}
      {councilView === "contributors" && run.worker_results.map((worker, index) => <article className="room-message" key={worker.worker + "-" + (worker.round || index) + "-" + index}>
        <header className="room-message-head">
          <BrandIcon name={worker.model} provider={worker.provider} size={15} /><div><span className="room-round-label">{worker.round === 2 ? "FOLLOW-UP" : "FIRST RESPONSE"}</span><strong>{worker.worker}</strong></div>
          <span className="room-model-label">{[worker.provider, worker.model].filter(Boolean).join(" · ")}</span>
        </header>
        <div className="room-message-body"><MarkdownText value={worker.output || ""} /></div>
      </article>)}
      {councilView === "sidebyside" && <div className="council-sidebyside">{run.worker_results.map((worker, index) => <article className="council-column" key={worker.worker + "-" + (worker.round || index) + "-" + index}>
        <header className="council-column-head"><BrandIcon name={worker.model} provider={worker.provider} size={16} /><div><strong>{worker.worker}</strong><span>{[worker.provider, worker.model].filter(Boolean).join(" · ") || "Routed model"}</span></div>{workerStatus(worker.status)}</header>
        <div className="answer-body"><MarkdownText value={worker.output || ""} /></div>
        {onContinueWithModel && worker.model && <button type="button" className="run-copy-button" onClick={() => onContinueWithModel(worker)}>Continue with model</button>}
      </article>)}</div>}
    </section>}
    {run.mode !== "group" && (run.answer
      ? <div className="answer-body"><MarkdownText value={run.answer} />{isStreaming && <span className="streaming-cursor" aria-hidden="true" />}</div>
      : <p className="run-error">{run.error || "No response was returned."}</p>)}
    {run.events?.length > 0 && run.mode !== "group" && <div className="quiet-steps" aria-label="Run steps">{run.events.map((event, index) => renderSection(`event-${index}`, <span className="quiet-step-title">{event.status === "failed" || event.status === "error" ? <StatusFailed size={12} /> : <StatusCompleted size={12} />}{event.stage}</span>, <div className="quiet-step-body">{event.detail || event.status}</div>))}</div>}
    {run.mode !== "group" && run.worker_results?.length > 0 && <div className="run-workers"><h3>Individual contributions</h3>{run.worker_results.map((worker, index) => renderSection(`worker-${index}`, <span className="worker-title">{workerStatus(worker.status)}<strong>{worker.worker}</strong><span>{worker.model || "Routed model"}</span></span>, <div className="answer-body worker-output"><MarkdownText value={worker.output || ""} /></div>))}</div>}
    {run.sources?.length > 0 && <div className="run-sources">{run.sources.map((source, index) => <a key={`${source.url}-${index}`} href={source.url} target="_blank" rel="noreferrer" title={source.title}><span className="source-chip-index">[{index + 1}]</span><span>{(() => { try { return new URL(source.url).hostname.replace(/^www\./, ""); } catch { return source.title; } })()}</span><ArrowUpRightIcon size={11} /><span className="sr-only"> (opens in a new tab)</span></a>)}</div>}
    {run.critique && renderSection("critic", <span>Critic review</span>, <div className="answer-body"><MarkdownText value={run.critique} /></div>)}
    {run.answer && <div className="run-actions"><button type="button" className={`run-copy-button ${answerCopied ? "is-copied" : ""}`} onClick={() => void copyAnswer()} aria-label="Copy answer">{answerCopied ? <><CheckIcon size={13} /> Copied</> : <><CopyIcon size={13} /> Copy</>}</button>{onRegenerate && <button type="button" className="run-copy-button" onClick={onRegenerate} aria-label="Regenerate answer"><RefreshIcon size={12} /> Regenerate</button>}</div>}
  </section>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><div className="empty-icon"><ArchiveIcon size={17} /></div><strong>{title}</strong><span>{text}</span></div>;
}

export default App;
