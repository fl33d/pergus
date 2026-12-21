import { useState } from "react";
import { BrandMark } from "./Icons";

type AuthMode = "login" | "signup";

export function Homepage({ onEnter }: { onEnter: () => void }) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.includes("@")) {
      setError("That email looks wrong.");
      return;
    }
    if (password.length < 8) {
      setError("Password needs 8+ characters.");
      return;
    }
    setSubmitting(true);
    try {
      window.localStorage.setItem("pergus-session", "1");
      window.localStorage.setItem("pergus-email", email);
      window.localStorage.setItem("pergus-entered", "1");
      onEnter();
    } catch {
      setError("Session didn't save. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const isLogin = mode === "login";

  return (
    <main className="homepage" id="homepage">
      <nav className="home-nav" aria-label="Primary">
        <a href="#" className="home-brand" aria-label="pergus home">
          <BrandMark size={18} className="home-brand-mark" />
          <span className="home-brand-word">pergus</span>
        </a>
        <div className="home-nav-actions">
          <a href="#" className="home-link">pricing</a>
          <a href="#" className="home-link">quick guide</a>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-inner">
          <h1 className="hero-title">pergus</h1>
          <p className="hero-copy">
            Open a room. Run the same prompt across models at once. Every
            transcript stays on this machine. Nothing leaves unless you send it.
          </p>
          <div className="hero-actions">
            <button type="button" className="home-cta" onClick={() => setMode("login")}>
              start a room <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <h2 className="login-title">{isLogin ? "sign in" : "create account"}</h2>
          <p className="login-sub">
            {isLogin
              ? "already have an account? sign in to continue."
              : "new here? create an account to start."}
          </p>
          <form onSubmit={handleSubmit} noValidate>
            <label className="field-label">email address</label>
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field-input"
              placeholder="you@example.com"
            />
            <label className="field-label">password</label>
            <input
              type="password"
              name="password"
              autoComplete={isLogin ? "current-password" : "new-password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field-input"
              placeholder="••••••••"
            />
            {!isLogin && (
              <label className="field-label">
                <input
                  type="checkbox"
                  name="terms"
                  required
                  className="field-checkbox"
                />
                i agree to the terms
              </label>
            )}
            {error && <p className="field-error" role="alert">{error}</p>}
            <button
              type="submit"
              className="field-submit"
              disabled={submitting}
            >
              {submitting ? "entering…" : isLogin ? "sign in" : "create account"}
            </button>
            <p className="login-switch">
              {isLogin ? "don't have an account? " : "already have an account? "}
              <button
                type="button"
                className="home-link-inline"
                onClick={() => { setMode(isLogin ? "signup" : "login"); setError(""); }}
              >
                {isLogin ? "create account" : "sign in"}
              </button>
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
