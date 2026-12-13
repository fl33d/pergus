# Pergus web design system, 2026-12-13

This is the consolidated plan for the next Pergus interface pass. It combines patterns from Grok, Google AI Studio, Apple HIG, Material 3, Awwwards-listed sites, Linear, Raycast, Cursor, Vercel, and Stripe. The goal is an original interface that feels hand-made: quiet chrome, confident type, one accent, and motion that explains state instead of decorating it.

Reference captures from this pass are local files under `/tmp/kilo/refs/`: `grok.png`, `ai-studio.png`, `apple.png`, `awwwards.png`, `linear.png`, `raycast.png`, `cursor.png`, `vercel.png`, `stripe.png`.

## 1. What each source contributes

| Source | Take this | Avoid this |
|---|---|---|
| Grok | Centered ask-first composer, dark/light contrast, sparse chrome, plain prompt language | Marketing gradients, fake glowing AI blobs, generic "assistant" copy |
| Google AI Studio | Structured left navigation, model parameter rail, clear prompt/run/result separation | Dense blue chrome, small gray text, tool clutter |
| Apple HIG | SF/system type, 13 pt macOS body baseline, semantic color, Liquid Glass only for controls, high contrast, Dynamic Type | Custom fonts as decoration, low-contrast gray labels, heavy shadows everywhere |
| Material 3 | State layers, clear focus, motion that is short and eased, color roles | Long bouncy animation, parallax, decorative motion |
| Awwwards sites | Big confident typography, generous whitespace, one memorable detail, purposeful micro-interaction | Busy backgrounds, random gradients, scroll jacking, motion without meaning |
| Linear Workbench | Agent sessions as first-class rows, status that says what needs a human, focused review surface | Ten loose tabs, hidden state, ambiguous "running" |
| Raycast | Command palette centered, keyboard-first, arrow/enter navigation, visible shortcuts | Mouse-only flows, hidden features |
| Cursor/Vercel/Stripe | Product clarity, black/white base with one accent, crisp cards, honest empty states | "AI-powered" labels, fake dashboards, decorative charts |

## 2. Non-negotiable "does not look AI" rules

1. No gradient text, aurora blobs, animated grid, or glowing orb as the default background.
2. No purple-blue gradient buttons. Primary actions are solid ink or one accent color.
3. No emoji in UI chrome. Icons come from the existing Lucide set and are aria-hidden.
4. Copy is direct and human. No "AI-powered", "delve", "seamless", "unlock insights", or chatbot wrappers.
5. One typeface family for UI plus at most one serif italic accent. Apple HIG says minimize typefaces.
6. Real states only: offline shows an error, loading shows a spinner, empty shows an empty state. No simulated activity.
7. Motion is 120 to 240 ms, ease-out, and removed under `prefers-reduced-motion`.
8. Color is never the only signal. Every status has text and/or shape.

## 3. Tokens

### Color

Light theme is the default. Dark theme is a later phase; tokens below already leave room for it.

- Canvas: `#f5f5f7` (Apple grouped background feel)
- Surface: `#ffffff`
- Elevated surface: `#ffffff` with shadow, not gray fill
- Ink: `#1d1d1f`
- Secondary text: `#6e6e73`
- Tertiary text: `#55555a` (6.81:1 on canvas, 7.41:1 on white)
- Hairline: `rgba(0, 0, 0, 0.08)`
- Accent: solid ink `#09090b` for primary actions, focus, active nav, and selected states; cool lavender-grey `#e6e6ed` only as a restrained highlight surface
- Primary button: `#1d1d1f` with white text
- Danger: `#c9271e` (5.54:1 on white) only for real errors, always with text
- Success/warning: ink on highlight surface with a text label, never color alone

### Type

- UI font stack: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", sans-serif`
- Load `Inter` as the cross-platform fallback and `Instrument Serif` only for one italic accent word in the welcome heading.
- Body: 14 px, line-height 1.45, tracking `-0.008em`
- Small label: 11 to 12 px, weight 600, uppercase tracking `0.08em` only for section labels
- Headline: 28 px page titles, welcome uses `clamp(40px, 7vw, 72px)` with tracking `-0.045em`
- Numbers: `font-variant-numeric: tabular-nums`

### Space, radius, shadow

- Grid: 4 px base, common gaps 8/12/16/24
- Sidebar: 264 px desktop, collapsed 64 px
- Topbar: 56 px
- Content column: max 760 px for chat, max 980 px for pages
- Radius: cards 18 px, composer 24 px, pills 999 px, menus 16 px
- Shadows: `0 1px 2px rgba(0,0,0,.05), 0 12px 32px rgba(0,0,0,.08)` for floating; `0 1px 0 rgba(0,0,0,.04)` for resting
- Glass: controls only, `rgba(255,255,255,.72)` + `backdrop-filter: blur(20px) saturate(1.4)`; content cards are solid white

### Motion

- Micro feedback: 120 ms ease-out
- Menus/dialogs enter: 180 to 220 ms ease-out, fade + 6 px rise + scale from .98
- Exit: 120 ms ease-in
- Streaming answer: caret blink only, no layout jumps
- No parallax, no continuous background animation, no infinite pulsing except a tiny status dot

## 4. Layout and flows

### App shell

`sidebar (264) | main`
Main has `topbar (56) | scroll content | composer dock` on chat. Other views use `page-wrap` centered at 980 px.

Mobile under 760 px: sidebar becomes a full-height drawer behind a scrim. Topbar keeps menu, current view, and status. Composer stays bottom-anchored with safe-area padding.

### Flow 1: first-run chat

1. Welcome: large heading `What should we ship today?` with `ship` in italic serif. Subcopy: `Start with the messy version. Pergus splits the work and shows which model did what.`
2. Six starter cards in a 3x2 grid on desktop, 1 column on mobile. Each card has icon, short title, one-line benefit, arrow.
3. Clicking a card fills the composer and focuses it. Ctrl+Enter sends.
4. Composer is a floating white rounded box: left tool pills (routing, group chat, participants, rounds, web search, memory), textarea, right mode segmented control + black send button.
5. While running, the welcome area is replaced by a status card: `Council is on it` and `Splitting the work and keeping the evidence straight.` For group mode: `The room is thinking` / `Each model answers independently before synthesis.`
6. Result renders prompt, then worker cards, then synthesis. Each worker card shows model, provider, status, duration, tokens if present.

### Flow 2: command palette

Ctrl/Cmd+K opens a centered Spotlight-style dialog: blur overlay, 640 px dialog, input with `Jump to a chat, page, or action`, results list, footer `↑↓ Navigate · ↵ Open · Esc Close`. Arrow keys move an active row, Enter opens, focus is trapped, Escape restores focus.

### Flow 3: group chat

Toggle `Group chat` in composer tools. Participant picker opens above composer: search, provider groups, checkboxes, `Automatic` reset, footer explains `Automatic picks distinct available models.` Selecting 1 model keeps send disabled with hint `Choose at least two models`.

### Flow 4: models, memory, settings, history

Each is a page view with eyebrow, title, intro sentence, stat cards or toolbar, then list/cards. Model pool keeps filters, search, capability chips, gateway rows. Memory keeps review queue and import card. Settings keeps gateway/search/privacy/storage cards. History keeps run rows with status tags.

### Flow 5: errors and offline

API failure shows a red alert with `role="alert"`, dismiss button, and the chat shell remains usable. Non-JSON 200 responses are treated as errors by the API client. Connection pill shows `Connecting`, `N models ready`, or `Gateway offline` with aria-label.

## 5. Components

- Button primary: solid `#1d1d1f`, radius 999, height 36, hover lift 1 px, active scale .98.
- Button quiet: transparent, ink text, hover `rgba(0,0,0,.05)`.
- Tool pill: white/glass, hairline border, icon + label, active state accent-tinted with dot.
- Sidebar nav: 36 px rows, radius 10, icon 16, active row white with accent bar on left.
- Card: white, radius 18, hairline border, shadow on hover only for interactive cards.
- Menu: white, radius 16, shadow, 8 px padding, item height 34, check on selected.
- Dialog: centered, radius 20, max 640, blur overlay `rgba(245,245,247,.7)`.
- Alert: top center under topbar, radius 12, icon, text, dismiss.
- Status pill: dot + text, online uses success text, offline uses danger text, checking uses gray.
- Empty state: icon in 40 px tile, title, one sentence, optional action.

## 6. Accessibility checklist

- Text contrast at least 4.5:1; large headings at least 3:1.
- Focus ring: `2px solid #09090b`, offset 2 px, visible on all interactive elements.
- All icon-only buttons have aria-label and title.
- Dialogs use `role="dialog"`, `aria-modal`, labelled; menus use `menu`/`menuitemradio`/`option`; alerts use `alert`/`status`.
- Keyboard: Ctrl/Cmd+K palette, Ctrl/Cmd+N new chat outside inputs, arrows+Enter in palette, Escape closes menus/dialogs, Tab is trapped in dialogs.
- Touch targets at least 36 px; icon-only 36x36.
- Reduced motion removes aurora, pulse, rise-in, and transitions.
- No horizontal overflow at 320, 390, 768, 1024, 1440.

## 7. Implementation phases

1. Tokens and base: fonts, color tokens, canvas, sidebar, topbar, buttons, cards, scrollbars.
2. Chat shell: welcome, starter cards, composer, status, result cards.
3. Overlays: command palette, routing menu, participant menu, alerts.
4. Pages: history, models, memory, settings.
5. Mobile: drawer, safe areas, 320 px fit, thumb-reachable composer.
6. Verification: `npm run build`, `scripts/verify-theme.py`, Playwright desktop/mobile smoke, contrast checks, no console errors, no horizontal overflow.

## 8. Microcopy

- Welcome: `What should we ship today?`
- Subcopy: `Start with the messy version. Pergus splits the work and shows which model did what.`
- Composer: `What should exist when this is done?`
- Group composer: `Ask the room what to build next...`
- Search placeholder: `Jump to a chat, page, or action...`
- Running: `Council is on it` / `Splitting the work and keeping the evidence straight.`
- Group running: `The room is thinking` / `Each model answers independently before synthesis.`
- Empty recents: `Your chats will appear here.`
- Offline: `Gateway offline`
