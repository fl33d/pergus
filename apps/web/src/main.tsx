import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
// tokens.css holds the :root design tokens; pergus-human.css is the single design system. The older stylesheets
// (styles.css, ui-polish.css, t3-theme.css, hamood-signature.css) are
// neutralized placeholders and are intentionally no longer imported.
import "./styles/tokens.css";
import "./pergus-human.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
