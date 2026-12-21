import { useState, useEffect, useRef } from "react";

type AuthMode = "login" | "signup";

export function Homepage({ onEnter }: { onEnter: () => void }) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [entryOpen, setEntryOpen] = useState(false);
  const [round, setRound] = useState(0);
  const roundRef = useRef<number>(0);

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

  // Interactive council round simulation
  useEffect(() => {
    const id = setInterval(() => {
      const next = (round + 1) % 4;
      setRound(next);
      roundRef.current = next;
    }, 1400);
    return () => clearInterval(id);
  }, []);

  const closeEntry = () => setEntryOpen(false);

  return (
    <main className="homepage" id="homepage">
      {/* Craft.do-inspired floating nav */}
      <nav className="home-nav" aria-label="primary">
        <a href="#" className="home-brand" aria-label="pergus home">pergus</a>
        <div className="home-nav-actions">
          <button
            type="button"
            className={`home-nav-btn ${navOpen ? "is-active" : ""}`}
            aria-expanded={navOpen}
            onClick={() => setNavOpen(!navOpen)}
          >
            modes
          </button>
          <nav className={`home-nav-tray ${navOpen ? "is-open" : ""}`} aria-hidden={!navOpen}>
            <a href="#" className="home-nav-item">council</a>
            <a href="#" className="home-nav-item">pricing</a>
            <a href="#" className="home-nav-item">quick guide</a>
          </nav>
          <button
            type="button"
            className="home-enter-pill"
            aria-label="enter pergus"
            onClick={() => setEntryOpen(true)}
          >
            enter pergus
          </button>
        </div>
      </nav>

      {/* Hero centerpiece — interactive council preview */}
      <section className="hero">
        <div className="hero-inner">
          <h1 className="hero-title">pergus</h1>
          <p className="hero-copy">
            run every model round side by side. every transcript stays on this
            machine. nothing leaves unless you send it. completely free — no API
            key required.
          </p>

          {/* Signature interactive council centerpiece */}
          <div className="council-preview">
            <div className="council-label">council round preview</div>
            <div className="council-grid">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className={`council-col ${round === i ? "is-active" : ""}`}>
                  <div className="council-badge">{i === 0 ? "council" : `model ${i + 1}`}</div>
                  <div className="council-preview-content">
                    <div className="council-line" style={{ width: "60%" }}></div>
                    <div className="council-line" style={{ width: "90%" }}></div>
                    <div className="council-line" style={{ width: "70%" }}></div>
                    <div className="council-line" style={{ width: "50%" }}></div>
                  </div>
                  <div className="council-dot"></div>
                </div>
              ))}
            </div>
          </div>

          <div className="hero-actions">
            <button type="button" className="home-cta" onClick={() => setEntryOpen(true)}>
              start a room
            </button>
          </div>
        </div>
      </section>

      {/* Entry sheet modal (replaces centered login wall) */}
      {entryOpen && (
        <div className="entry-sheet" role="dialog" aria-modal="true" aria-labelledby="entry-title">
          <div className="entry-card">
            <button
              type="button"
              className="entry-close"
              aria-label="close"
              onClick={closeEntry}
            >
              &times;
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
              {!(mode === "login") && (
                <label className="entry-field-label entry-terms-label">
                  <input
                    type="checkbox"
                    name="terms"
                    required
                    className="entry-field-checkbox"
                  />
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