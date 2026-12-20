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
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password needs at least 8 characters.");
      return;
    }
    setSubmitting(true);
    try {
      window.localStorage.setItem("pergus-session", "1");
      window.localStorage.setItem("pergus-email", email);
      window.localStorage.setItem("pergus-entered", "1");
      onEnter();
    } catch {
      setError("Could not save session. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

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
          <h1 className="hero-title">
            pergus<br />
            <span className="hero-title-weak">your engineering council</span>
          </h1>
          <p className="hero-copy">
            run parallel model rounds, keep every transcript on this machine.
            nothing leaves unless you send it.
          </p>
          <div className="hero-actions">
            <button type="button" className="home-cta home-cta-primary" onClick={() => setMode("login")}>
              enter pergus <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <h2 className="login-title">{mode === "login" ? "sign in" : "create account"}</h2>
          <p className="login-sub">
            {mode === "login"
              ? "already have an council? sign in to continue."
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
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field-input"
              placeholder="••••••••"
            />
            {mode === "signup" && (
              <label className="field-label">
                <input
                  type="checkbox"
                  name="terms"
                  required
                  className="field-checkbox"
                />
                i agree to the terms and privacy notice
              </label>
            )}
            {error && <p className="field-error" role="alert">{error}</p>}
            <button
              type="submit"
              className="field-submit"
              disabled={submitting}
            >
              {submitting ? "entering…" : mode === "login" ? "sign in" : "create account"}
            </button>
            <p className="login-switch">
              {mode === "login"
                ? "don't have an council? "
                : "already have an council? "}
              <button
                type="button"
                className="home-link-inline"
                onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }}
              >
                {mode === "login" ? "create account" : "sign in"}
              </button>
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
