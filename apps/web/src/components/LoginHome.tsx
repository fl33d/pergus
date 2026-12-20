export function LoginHome({ onEnter }: { onEnter: () => void }) {
  return (
    <main className="login-home" id="login-home">
      <div className="login-grid" aria-hidden="true"></div>
      <div className="login-ambient login-ambient-one" aria-hidden="true"></div>
      <div className="login-ambient login-ambient-two" aria-hidden="true"></div>
      <div className="login-inner">
        <h1 id="login-home-title" className="login-wordmark">pergus</h1>
        <p className="login-copy">
          Pergus is your engineering council. Run parallel model rounds,
          keep every transcript on this machine. Nothing leaves unless you
          send it.
        </p>
        <button type="button" className="login-cta" onClick={onEnter}>
          Enter pergus <span aria-hidden="true">→</span>
        </button>
      </div>
    </main>
  );
}
