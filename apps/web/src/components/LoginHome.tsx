export function LoginHome({ onEnter }: { onEnter: () => void }) {
  return (
    <main className="login-home" role="dialog" aria-modal="true" aria-labelledby="login-home-title">
      <div className="login-inner">
        <div className="login-brand">
          <span className="login-logo" aria-hidden="true">p</span>
          <strong id="login-home-title">pergus</strong>
        </div>
        <h2 className="login-heading">Enter Pergus</h2>
        <p className="login-copy">
          Pergus is your multi-model engineering council. Start a council session,
          run parallel model rounds, and keep every transcript private to this
          machine. Nothing leaves this browser unless you send it.
        </p>
        <button type="button" className="login-cta" onClick={onEnter}>
          Enter pergus <span aria-hidden="true">→</span>
        </button>
        <div className="login-hint">Esc to dismiss · nothing stored until you begin</div>
      </div>
    </main>
  );
}
