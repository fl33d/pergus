import { useState, useRef, useEffect } from "react";

type AuthMode = "login" | "signup";

export function Homepage({ onEnter }: { onEnter: () => void }) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [entryOpen, setEntryOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const [activeLane, setActiveLane] = useState("planner");
  const [showVerdict, setShowVerdict] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setNavOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.includes("@")) {
      setError("that email looks wrong.");
      return;
    }
    if (password.length < 8) {
      setError("password needs 8+ characters.");
      return;
    }
    setSubmitting(true);
    try {
      window.localStorage.setItem("pergus-session", "1");
      window.localStorage.setItem("pergus-email", email);
      window.localStorage.setItem("pergus-entered", "1");
      onEnter();
    } catch {
      setError("session didn't save. try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const lanes = [
    { id: "planner", name: "planner", color: "#f5f5f7" },
    { id: "builder", name: "builder", color: "#a7abc2" },
    { id: "critic", name: "critic", color: "#f5f5f7" },
  ];

  const laneContent: Record<string, string[]> = {
    planner: [
      "break task into dependency graph",
      "identify shared state boundaries",
      "sequence safe commit order",
    ],
    builder: [
      "write typed interfaces first",
      "implement core loop + guards",
      "wire council messages to bus",
    ],
    critic: [
      "race condition on line 22",
      "missing cleanup on unmount",
      "add retry + backoff guard",
    ],
  };

  const toggleLane = (id: string) => setActiveLane(id);
  const runCouncil = () => setShowVerdict(true);
  const toggleTranscript = () => setShowTranscript(!showTranscript);

  const closeEntry = () => setEntryOpen(false);

  return (
    <main className="homepage" id="homepage">
      {/* Craft.do-inspired floating nav with centered ? morph */}
      <nav className="home-nav" aria-label="primary" ref={navRef}>
        <a href="#" className="home-brand" aria-label="pergus home">
          pergus
        </a>
        <div className="home-nav-center">
          <button
            type="button"
            className={`home-nav-quest ${navOpen ? "is-open" : ""}`}
            aria-expanded={navOpen}
            aria-haspopup="true"
            onClick={() => setNavOpen(!navOpen)}
          >
            ?
          </button>
          {navOpen && (
            <nav className="home-nav-tray" ref={trayRef} aria-label="nav menu">
              <a href="#" className="home-nav-item">what is pergus</a>
              <a href="#" className="home-nav-item">council</a>
              <a href="#" className="home-nav-item">modes</a>
              <a href="#" className="home-nav-item">local privacy</a>
              <a href="#" className="home-nav-item">pricing</a>
            </nav>
          )}
        </div>
        <div className="home-nav-actions">
          <button type="button" className="home-nav-ghost" aria-label="log in">
            log in
          </button>
          <button
            type="button"
            className="home-enter-pill"
            aria-label="start a room"
            onClick={() => setEntryOpen(true)}
          >
            start a room
          </button>
        </div>
      </nav>

      {/* Hero centerpiece - flat scroll page, no clipping */}
      <section className="hero">
        <div className="hero-inner">
          <h1 className="hero-title">pergus</h1>
          <p className="hero-eyebrow">where multiple models plan, debate, and build locally.</p>
          <p className="hero-copy">
            run every model round side by side. every transcript stays on this machine.
            nothing leaves unless you send it. completely free - no api key required.
          </p>
          <div className="hero-actions">
            <button type="button" className="home-cta home-cta-primary" onClick={() => setEntryOpen(true)}>
              start a room
            </button>
            <button type="button" className="home-cta home-cta-ghost" onClick={() => setEntryOpen(true)}>
              run sample round
            </button>
            <div className="hero-status-pill">
              <span className="status-dot"></span>
              <span className="status-text">local-first · council v1 →</span>
            </div>
          </div>

          {/* Interactive council workbench */}
          <div className="workbench">
            <div className="workbench-bar">
              <div className="workbench-prompt">
                <span className="prompt-kbd">⌘k</span>
                <input type="text" placeholder="fix auth race, design state machine, audit sql query…" />
                <button type="button" className="workbench-run" onClick={runCouncil}>run council</button>
              </div>
              <div className="workbench-lanes">
                {lanes.map((lane) => (
                  <button
                    key={lane.id}
                    type="button"
                    className={`lane-chip ${activeLane === lane.id ? "is-active" : ""}`}
                    onClick={() => toggleLane(lane.id)}
                  >
                    {lane.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="workbench-rounds">
              {lanes.map((lane) => (
                <div key={lane.id} className={`lane ${activeLane === lane.id ? "is-active" : ""}`}>
                  <div className="lane-header">
                    <span className="lane-name">{lane.name}</span>
                    <span className="lane-status dot"></span>
                  </div>
                  <div className="lane-content">
                    {laneContent[lane.id].map((line, i) => (
                      <div key={i} className="lane-line">
                        <span className="lane-bullet">✓</span>
                        {line}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {showVerdict && (
              <div className="workbench-verdict">
                <div className="verdict-header">council verdict</div>
                <div className="verdict-body">
                  run in parallel rounds - planner sequences, builder implements,
                  critic flags race on line 22 + cleanup guard. all transcripts
                  stay local.
                </div>
                <button type="button" className="verdict-toggle" onClick={toggleTranscript}>
                  {showTranscript ? "hide local transcript" : "show local transcript"}
                </button>
                {showTranscript && (
                  <div className="verdict-transcript">
                    <div className="transcript-line">{"{"}</div>
                    <div className="transcript-line">  "round": 1,</div>
                    <div className="transcript-line">  "lanes": ["planner","builder","critic"],</div>
                    <div className="transcript-line">  "verdict": "approved with guards",</div>
                    <div className="transcript-line">  "local": true,</div>
                    <div className="transcript-line">{"}"}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* FIG_01 architecture schematic */}
      <section className="fig-section">
        <div className="fig-inner">
          <div className="fig-label">fig_01 // council orchestration</div>
          <svg className="fig-svg" viewBox="0 0 560 180" role="img" aria-label="council orchestration diagram">
            <defs>
              <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                <polygon points="0,0 6,3 0,6" fill="#a7abc2" />
              </marker>
            </defs>
            <rect x="60" y="40" width="260" height="100" rx="8" fill="none" stroke="rgba(255,255,255,0.06)" />
            <circle cx="190" cy="90" r="24" fill="#09090b" stroke="#a7abc2" stroke-width="1" />
            <text x="190" y="95" text-anchor="middle" fill="#f5f5f7" font-size="13" font-family="monospace" letter-spacing="0.04em">prompt</text>
            <line x1="255" y1="90" x2="320" y2="90" stroke="#a7abc2" stroke-width="1" marker-end="url(#arrow)" />
            <rect x="330" y="20" width="210" height="140" rx="8" fill="none" stroke="rgba(255,255,255,0.06)" />
            <text x="435" y="35" text-anchor="middle" fill="#f5f5f7" font-family="monospace" font-size="11" letter-spacing="0.04em">parallel</text>
            <text x="435" y="50" text-anchor="middle" fill="#f5f5f7" font-family="monospace" font-size="11" letter-spacing="0.04em">rounds</text>
            <circle cx="370" cy="75" r="18" fill="#09090b" stroke="#a7abc2" stroke-width="1" />
            <circle cx="435" cy="75" r="18" fill="#09090b" stroke="#a7abc2" stroke-width="1" />
            <circle cx="500" cy="75" r="18" fill="#09090b" stroke="#a7abc2" stroke-width="1" />
            <text x="370" y="80" text-anchor="middle" fill="#f5f5f7" font-size="10">planner</text>
            <text x="435" y="80" text-anchor="middle" fill="#f5f5f7" font-size="10">builder</text>
            <text x="500" y="80" text-anchor="middle" fill="#f5f5f7" font-size="10">critic</text>
            <line x1="320" y1="90" x2="362" y2="75" stroke="#a7abc2" stroke-width="1" marker-end="url(#arrow)" />
            <line x1="320" y1="90" x2="427" y2="75" stroke="#a7abc2" stroke-width="1" marker-end="url(#arrow)" />
            <line x1="320" y1="90" x2="492" y2="75" stroke="#a7abc2" stroke-width="1" marker-end="url(#arrow)" />
            <line x1="370" y1="93" x2="370" y2="130" stroke="#a7abc2" stroke-width="1" marker-end="url(#arrow)" />
            <line x1="435" y1="93" x2="435" y2="130" stroke="#a7abc2" stroke-width="1" marker-end="url(#arrow)" />
            <line x1="500" y1="93" x2="500" y2="130" stroke="#a7abc2" stroke-width="1" marker-end="url(#arrow)" />
            <rect x="350" y="136" width="20" height="14" rx="4" fill="#a7abc2" />
            <text x="360" y="148" text-anchor="middle" fill="#09090b" font-family="monospace" font-size="9" font-weight="700">critique</text>
            <rect x="415" y="136" width="40" height="14" rx="4" fill="#a7abc2" />
            <text x="435" y="148" text-anchor="middle" fill="#09090b" font-family="monospace" font-size="9" font-weight="700">synthesize</text>
            <rect x="480" y="136" width="40" height="14" rx="4" fill="#a7abc2" />
            <text x="500" y="148" text-anchor="middle" fill="#09090b" font-family="monospace" font-size="9" font-weight="700">verdict</text>
            <line x1="370" y1="150" x2="370" y2="160" stroke="#a7abc2" stroke-width="1" marker-end="url(#arrow)" />
            <line x1="435" y1="150" x2="435" y2="160" stroke="#a7abc2" stroke-width="1" marker-end="url(#arrow)" />
            <line x1="500" y1="150" x2="435" y2="160" stroke="#a7abc2" stroke-width="1" marker-end="url(#arrow)" />
            <text x="190" y="150" text-anchor="middle" fill="#78787c" font-family="monospace" font-size="10" letter-spacing="0.04em">local transcript →</text>
          </svg>
          <div className="fig-note">
            model rounds run in parallel. critic pass runs after. verdicts write to local storage.
            nothing leaves this machine unless you send it.
          </div>
        </div>
      </section>

      {/* Progressive disclosures */}
      <section className="disclose-section">
        <div className="disclose-inner">
          {[
            { id: "council", q: "how does the council work?", a: "pergus runs parallel model rounds - planner sequences, builder implements, critic flags issues - then synthesizes a single verdict. every transcript stays on this machine unless you explicitly send it." },
            { id: "zero-cost", q: "how does zero-cost routing work?", a: "pergus connects to free model providers directly. no API key required, no billing activation, no top-up. if a provider allowance is exhausted, the active task checkpoints and hands off to another eligible provider with remaining capacity." },
            { id: "privacy", q: "why do transcripts stay on this machine?", a: "local-first means your transcripts are written to this machine’s storage by default. pergus never uploads, retrains, or bills you for usage unless you explicitly connect a provider." },
          ].map((item) => (
            <div key={item.id} className="disclose-row">
              <button
                type="button"
                className={`disclose-trigger ${item.id === "council" ? "is-open" : ""}`}
                aria-expanded={item.id === "council"}
                onClick={() => {}}
              >
                {item.q} <span className="disclose-plus">＋</span>
              </button>
              <div className={`disclose-answer ${item.id === "council" ? "is-open" : ""}`}>{item.a}</div>
            </div>
          ))}
        </div>
      </section>

      <footer className="homepage-footer">
        pergus · built by hamood &nbsp;|&nbsp;
        <a href="#" className="footer-link">council</a>
        <a href="#" className="footer-link">pricing</a>
        <a href="#" className="footer-link">quick guide</a>
      </footer>

      {/* Entry sheet modal */}
      {entryOpen && (
        <div className="entry-sheet" role="dialog" aria-modal="true" aria-labelledby="entry-title">
          <div className="entry-card">
            <button type="button" className="entry-close" aria-label="close" onClick={closeEntry}>
              ×
            </button>
            <h2 id="entry-title" className="entry-title">
              {mode === "login" ? "sign in" : "create account"}
            </h2>
            <p className="entry-sub">
              {mode === "login"
                ? "already have an account? sign in to continue."
                : "new here? create an account to start."}
            </p>
            <form onSubmit={handleSubmit} noValidate>
              <label className="entry-field-label">email address</label>
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="entry-field-input"
                placeholder="you@example.com"
              />
              <label className="entry-field-label">password</label>
              <input
                type="password"
                name="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="entry-field-input"
                placeholder="••••••••"
              />
              {!(
                mode === "login"
              ) && (
                <label className="entry-field-label entry-terms-label">
                  <input type="checkbox" name="terms" required className="entry-field-checkbox" />
                  i agree to the terms
                </label>
              )}
              {error && <p className="entry-field-error" role="alert">{error}</p>}
              <button type="submit" className="entry-field-submit" disabled={submitting}>
                {submitting ? "entering…" : mode === "login" ? "sign in" : "create account"}
              </button>
              <p className="entry-login-switch">
                {mode === "login"
                  ? "don't have an account? "
                  : "already have an account? "}
                <button
                  type="button"
                  className="entry-home-link-inline"
                  onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }}
                >
                  {mode === "login" ? "create account" : "sign in"}
                </button>
              </p>
            </form>
          </div>
        </div>
      )}
      {entryOpen && <div className="entry-focus-start" tabIndex={0} />}
      {entryOpen && <div className="entry-focus-end" tabIndex={0} />}
    </main>
  );
}