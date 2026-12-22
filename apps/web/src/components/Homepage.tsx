import { useState, useRef, useEffect } from "react";

const TRAY_ITEMS = [
  { key: "modes", label: "modes", desc: "quick · normal · deep" },
  { key: "council", label: "council round", desc: "side by side · verdict" },
  { key: "pricing", label: "pricing", desc: "free · no api key" },
  { key: "quick-guide", label: "quick guide", desc: "shortcuts · flow" },
];

const ROUND_PROMPTS = [
  "audit an auth race condition across 3 models",
  "compare architectures before writing a line",
  "keep every transcript on this machine",
];

const MODELS = [
  { id: "a", name: "Haiku", copy: "The race is in the cookie parse. One model sets session before the other validates, so the second request wins. Lock the read-modify-write cycle keyed on user id." },
  { id: "b", name: "Sonnet", copy: "Use a Redis SETNX or DB row lock around the auth check. Reject any second request that arrives while the first is still in flight." },
  { id: "c", name: "Opus", copy: "Add idempotency keys at the gateway. Replaying the same request returns the cached result without a second model call or a second write." },
];

export function Homepage({ onEnter }: { onEnter: () => void }) {
  const [trayOpen, setTrayOpen] = useState(false);
  const [trayLabel, setTrayLabel] = useState("modes");
  const [entryOpen, setEntryOpen] = useState(false);
  const [entryMode, setEntryMode] = useState<"signin" | "signup">("signin");
  const [commandOpen, setCommandOpen] = useState(false);
  const [roundPrompt, setRoundPrompt] = useState(0);
  const [privacyOn, setPrivacyOn] = useState(true);
  const [deepOpen, setDeepOpen] = useState<number | null>(null);
  const [composerValue, setComposerValue] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const entryRef = useRef<HTMLDivElement>(null);

  const ready = composerValue.trim().length > 0;

  const closeEntry = () => setEntryOpen(false);
  const closeCmd = () => setCommandOpen(false);

  const handleCmdK = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      setCommandOpen((o) => !o);
    }
  };

  const handleEscape = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      if (trayOpen) setTrayOpen(false);
      if (entryOpen) setEntryOpen(false);
      if (commandOpen) setCommandOpen(false);
    }
  };

  const handleComposerKeydown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const v = composerValue.trim();
      if (v) enterWithValue(v);
      else setEntryOpen(true);
    }
  };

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

  const enterWithValue = (value: string) => {
    setComposerValue("");
    try {
      window.localStorage.setItem("pergus-session", "1");
      window.localStorage.setItem("pergus-email", value || email);
      window.localStorage.setItem("pergus-entered", "1");
    } catch { /* ignore */ }
    onEnter();
  };

  const starters = [
    "audit auth race condition",
    "compare architectures",
    "review sql query",
    "design api contract",
  ];

  useEffect(() => {
    document.addEventListener("keydown", handleCmdK);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("keydown", handleCmdK);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      document.documentElement.style.setProperty("--mx", `${e.clientX}px`);
      document.documentElement.style.setProperty("--my", `${e.clientY}px`);
    };
    document.addEventListener("mousemove", onMove);
    return () => document.removeEventListener("mousemove", onMove);
  }, []);

  return (
    <main className="homepage" id="homepage">
      <nav className="home-nav" aria-label="primary">
        <a href="#" className="home-brand" aria-label="pergus home">pergus</a>
        <div className="home-nav-actions">
          <button
            type="button"
            className={`home-tray-trigger${trayOpen ? " is-open" : ""}`}
            aria-expanded={trayOpen}
            aria-haspopup="true"
            aria-controls="home-tray"
            onClick={() => setTrayOpen((o) => !o)}
          >
            <span className="tray-label">{trayLabel}</span>
            <span className="tray-chevron" aria-hidden="true">⌄</span>
          </button>
          {trayOpen && (
            <div className="home-tray" id="home-tray" role="menu" aria-label="navigation">
              {TRAY_ITEMS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="tray-item"
                  role="menuitem"
                  onClick={() => {
                    setTrayLabel(item.label);
                    setTrayOpen(false);
                  }}
                >
                  <span className="tray-item-label">{item.label}</span>
                  <span className="tray-item-desc">{item.desc}</span>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="home-enter-pill"
            aria-label="enter studio"
            onClick={() => setEntryOpen(true)}
          >
            enter
          </button>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-inner">
          <h1 className="hero-title">pergus</h1>
          <p className="hero-copy">
            run models side by side. transcripts stay on this machine. completely free, no api key required.
          </p>

          <div className="council-round">
            <div className="round-head">
              {ROUND_PROMPTS.map((p, i) => (
                <button
                  key={i}
                  type="button"
                  className={`round-prompt-pill${roundPrompt === i ? " is-active" : ""}`}
                  onClick={() => setRoundPrompt(i)}
                >
                  {p}
                </button>
              ))}
              <button
                type="button"
                className="round-deep"
                aria-pressed={deepOpen !== null}
                onClick={() => setDeepOpen((d) => (d === null ? 0 : null))}
              >
                <span aria-hidden="true">＋</span> deep dive
              </button>
            </div>
            <div className="round-rows">
              {MODELS.map((m, i) => (
                <div key={m.id} className={`round-row${deepOpen === i ? " is-deep" : ""}`}>
                  <div className="round-model">
                    <span className="round-dot" aria-hidden="true"></span>
                    <span className="round-name">{m.name}</span>
                  </div>
                  <div className="round-copy">{m.copy}</div>
                  <button
                    type="button"
                    className={`round-deep-btn${deepOpen === i ? " is-open" : ""}`}
                    aria-expanded={deepOpen === i}
                    onClick={() => setDeepOpen((d) => (d === i ? null : i))}
                  >
                    <span aria-hidden="true">＋</span>
                  </button>
                </div>
              ))}
            </div>
            <div className="round-verdict">
              <strong className="round-verdict-label">council verdict</strong>
              <span className="round-verdict-copy">lock the read-modify-write cycle with an idempotency key; replay returns the cached result without a second model call.</span>
            </div>
            <div className="round-privacy">
              <label className="round-privacy-toggle">
                <input
                  type="checkbox"
                  checked={privacyOn}
                  onChange={(e) => setPrivacyOn(e.target.checked)}
                  className="round-privacy-checkbox"
                />
                <span className="round-privacy-label">transcripts stay on this machine · no api key · local only</span>
              </label>
            </div>
          </div>

          <div className="composer-card">
            <textarea
              className="composer-input"
              ref={textareaRef}
              placeholder={ROUND_PROMPTS[roundPrompt]}
              value={composerValue}
              onChange={(e) => setComposerValue(e.target.value)}
              onKeyDown={handleComposerKeydown}
              rows={1}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
            />
            <div className="composer-bar">
              <div className="composer-left">
                <button
                  type="button"
                  className="mode-trigger"
                  onClick={() => setCommandOpen(!commandOpen)}
                >
                  <span className="mode-label">council</span>
                  <span className="chevron" aria-hidden="true">⌄</span>
                </button>
                {commandOpen && (
                  <div className="home-tray" id="cmd-tray" role="menu" aria-label="commands">
                    <button type="button" className="tray-item" role="menuitem" onClick={() => { setCommandOpen(false); setEntryOpen(true); }}>
                      <span className="tray-item-label">sign in</span>
                      <span className="tray-item-desc">open entry drawer</span>
                    </button>
                    <button type="button" className="tray-item" role="menuitem" onClick={() => { setCommandOpen(false); setEntryOpen(true); setEntryMode("signup"); }}>
                      <span className="tray-item-label">create account</span>
                      <span className="tray-item-desc">open entry drawer</span>
                    </button>
                    <button type="button" className="tray-item" role="menuitem" onClick={closeCmd}>
                      <span className="tray-item-label">quick guide</span>
                      <span className="tray-item-desc">shortcuts and flow</span>
                    </button>
                  </div>
                )}
              </div>
              <div className="composer-right">
                <button type="button" className="cmd-pill" onClick={() => setCommandOpen(!commandOpen)}>
                  <span className="cmd-key">⌘</span>K
                </button>
                <button
                  type="button"
                  className={`run-btn${ready ? " is-ready" : ""}`}
                  onClick={() => {
                    const v = composerValue.trim();
                    if (v) enterWithValue(v);
                    else setEntryOpen(true);
                  }}
                >
                  run <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </div>

          <div className="starters">
            {starters.map((s) => (
              <button
                key={s}
                type="button"
                className="starter-chip"
                onClick={() => {
                  setComposerValue(s);
                  const el = textareaRef.current;
                  if (el) el.focus();
                }}
              >
                <span className="starter-label">{s}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <footer className="homepage-footer">
        <span className="footer-dot" aria-hidden="true">·</span>
        <span className="footer-text">transcripts stay on this machine</span>
        <span className="footer-dot" aria-hidden="true">·</span>
        <span className="footer-brand">pergus</span>
      </footer>

      {entryOpen && (
        <div
          className="entry-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="entry-title"
          onClick={(e) => { if (e.target === e.currentTarget) closeEntry(); }}
        >
          <div className="entry-drawer-backdrop" onClick={closeEntry} />
          <div className="entry-drawer-panel" ref={entryRef} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="entry-drawer-close" aria-label="close drawer" onClick={closeEntry}>
              ×
            </button>
            <h2 id="entry-title" className="entry-title">
              {entryMode === "signin" ? "sign in" : "create account"}
            </h2>
            <p className="entry-sub">
              {entryMode === "signin"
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
                autoComplete={entryMode === "signin" ? "current-password" : "new-password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="entry-field-input"
                placeholder="••••••••"
              />
              {entryMode !== "signin" && (
                <label className="entry-field-label entry-terms-label">
                  <input type="checkbox" name="terms" required className="entry-field-checkbox" />
                  i agree to the terms
                </label>
              )}
              {error && <p className="entry-field-error" role="alert">{error}</p>}
              <button
                type="submit"
                className="entry-field-submit"
                disabled={submitting}
              >
                {submitting ? "entering…" : entryMode === "signin" ? "sign in" : "create account"}
              </button>
              <p className="entry-login-switch">
                {entryMode === "signin" ? "don't have an account? " : "already have an account? "}
                <button
                  type="button"
                  className="entry-home-link-inline"
                  onClick={() => { setEntryMode(entryMode === "signin" ? "signup" : "signin"); setError(""); }}
                >
                  {entryMode === "signin" ? "create account" : "sign in"}
                </button>
              </p>
            </form>
          </div>
          <div className="entry-focus-start" tabIndex={0} />
          <div className="entry-focus-end" tabIndex={0} />
        </div>
      )}

      {commandOpen && (
        <div className="cmd-palette" role="dialog" aria-modal="true" aria-label="command palette" onClick={(e) => { if (e.target === e.currentTarget) closeCmd(); }}>
          <div className="cmd-palette-card" onClick={(e) => e.stopPropagation()}>
            <div className="cmd-header">command palette</div>
            <div className="cmd-list">
              <button type="button" className="cmd-item" onClick={() => { setCommandOpen(false); setEntryOpen(true); }}>
                <span className="cmd-key">⌘</span> sign in
              </button>
              <button type="button" className="cmd-item" onClick={() => { setCommandOpen(false); setEntryOpen(true); setEntryMode("signup"); }}>
                <span className="cmd-key">⌘</span> create account
              </button>
              <button type="button" className="cmd-item" onClick={closeCmd}>
                <span className="cmd-key">⌘</span> quick guide
              </button>
              <button type="button" className="cmd-item cmd-divider" disabled>──────</button>
              <button type="button" className="cmd-item" onClick={closeCmd}>
                <span className="cmd-key">⌘</span> council round
              </button>
            </div>
          </div>
        </div>
      )}
      {commandOpen && <div className="entry-focus-start" tabIndex={0} />}
      {commandOpen && <div className="entry-focus-end" tabIndex={0} />}
    </main>
  );
}
