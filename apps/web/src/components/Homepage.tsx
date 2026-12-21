import { useState, useRef } from "react";

type AuthMode = "login" | "signup";

export function Homepage({ onEnter }: { onEnter: () => void }) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [composerValue, setComposerValue] = useState("");
  const [entryOpen, setEntryOpen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const ready = composerValue.trim().length > 0;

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

  const handleComposerKeydown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const v = composerValue.trim();
      if (v) enterWithEmail(v);
    }
  };

  const closeEntry = () => setEntryOpen(false);

  const enterWithEmail = (value: string) => {
    setComposerValue("");
    try {
      window.localStorage.setItem("pergus-session", "1");
      window.localStorage.setItem("pergus-email", value || email);
      window.localStorage.setItem("pergus-entered", "1");
      onEnter();
    } catch {
      /* ignore */
    }
  };

  return (
    <main className="homepage" id="homepage">
      <nav className="home-nav" aria-label="primary">
        <a href="#" className="home-brand" aria-label="pergus home">pergus</a>
        <div className="home-nav-actions">
          <a href="#" className="home-link">guide</a>
          <a href="#" className="home-link">pricing</a>
          <button type="button" className="home-nav-ghost" aria-label="log in">
            log in
          </button>
          <button
            type="button"
            className="home-enter-pill"
            aria-label="open studio"
            onClick={() => setEntryOpen(true)}
          >
            open studio
          </button>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-inner">
          <h1 className="hero-title">pergus</h1>
          <p className="hero-copy">
            run models side by side. transcripts stay on this machine.
            completely free, no api key required.
          </p>

          <div className="composer-card">
            <textarea
              className="composer-input"
              ref={textareaRef}
              placeholder="ask anything, or describe a task for the council…"
              value={composerValue}
              onChange={(e) => setComposerValue(e.target.value)}
              onKeyDown={handleComposerKeydown}
              rows={1}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
            />
            <div className="composer-bar">
              <button
                type="button"
                className={`run-btn ${ready ? "is-ready" : ""}`}
                onClick={() => {
                  const v = composerValue.trim();
                  if (v) enterWithEmail(v);
                  else setEntryOpen(true);
                }}
              >
                <span className="run-icon">↑</span>
              </button>
            </div>
          </div>

          <div className="starters">
            {["audit auth race condition", "compare architectures", "review sql query"].map((s) => (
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
              {mode !== "login" && (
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