# pergus — UI polish overhaul

> **Current direction — 22 December 2026:** Use `fleed.app` as the ecosystem reference. Keep the approved portal unchanged. Apply its hierarchy, spacing, neutral surfaces, alignment, restrained borders and direct controls to pergus without copying the portal layout. T3 Code is a development host, not a product design template. Keep pergus focused on real coding tasks, model selection, agent output, diffs and verification. Remove placeholder controls, invented activity, fake metrics, hype and repeated labels. This note supersedes earlier visual-direction references below where they conflict; the research is retained for history.


**Working branch:** `ui-polish-overhaul`  
**Intended destination:** `ai.fleed.app`  
**Current service:** pergus / local-first multi-model gateway  
**Release state:** Pull request review; no DNS, Cloudflare Access or production deployment changes in this pass.

## Design brief

Build a coding workspace around real tasks, code changes and results. Keep controls next to the work they affect. Use motion only to communicate state. Avoid copying another product's layout.

## Research notes

### T3 Codes — workflow clarity

Reference: https://t3.codes/

Borrow:
- conversation/task threads as the durable navigation unit
- model choice and orchestration close to the composer
- visible distinction between one model and a group of agents
- task history without inventing a filesystem or project tree

Reject:
- fake project/file navigation; this app does not expose a code editor, repository browser or filesystem
- decorative activity panels that do not correspond to real data

### Paco Coursey — precision and restraint

References:
- https://paco.me/
- https://writer.paco.sh/
- https://paco.me/craft/
- https://paco.me/craft/ios-menu
- https://paco.me/craft/command
- https://paco.me/craft/blur
- https://paco.me/craft/windows

Borrow:
- Writer's plain writing surface: keep the text area comfortable and let the task lead
- discrete, focused interaction examples rather than global animation
- nested menu reveal using clipping and small transforms where hierarchy benefits from it
- translucency for surfaces that float over content, not every card

Reject:
- adding every Craft experiment to one interface
- animating high-frequency keyboard actions; quick search and shortcuts should feel immediate

### Rauno Freiberg — interaction detail

Reference: https://2023.rauno.me/craft

Borrow:
- feedback that makes state changes legible
- responsive controls with carefully bounded motion
- attention to selection, focus, timing and reduced-motion behaviour

Reject:
- perpetual pointer trails or ambient movement in a work surface
- transitions that add latency to repeated actions

### Alec Babala — personal presentation

Reference: https://www.awwwards.com/sites/alec-babala-portoflio

Useful outside this product: personal work should be presented with a clear point of view and deliberate editorial structure. It is not a reason to turn this operational workspace into a portfolio or a gallery.

### Hamood signature

Borrow the restrained graphite palette, strong typographic hierarchy, careful alignment, translucent floating surfaces and quiet borders. The distinctive portfolio cursor stays on hamood.uk; it does not belong in text fields, model controls or editing surfaces.

## Drafts considered

| Draft | Decision | Reason |
|---|---|---|
| Three-pane IDE with project tree, file browser and editor | Rejected | Those capabilities are not implemented; the chrome would promise fake functionality |
| Dashboard of model cards, usage tiles and activity charts | Rejected | The conversation is the primary job; operational metrics should not be invented or given equal weight |
| Conversation-first workspace with real thread history and composer-level routing | Selected | Matches the actual product: start a task, choose routing, optionally bring in a model room, inspect the returned contributions, then continue |

## Decisions implemented

- Keep the pergus identity while refining the workspace chrome; T3 Code is a workflow reference, not a naming or branding template.
- Keep only real navigation destinations: chat, history, memory, model pool and settings. Remove placeholder folders, workspaces, connections and knowledge sections.
- Move model routing beside the composer, where it affects the next request.
- Rename the model-room switch to **Group chat**.
- Show the normal quick/normal/deep run selector only for single-model runs; group chat instead exposes its real one- or two-round option.
- Render actual group participants and round contributions as a transcript, followed by a separate **Combined answer** synthesis.
- Show the Memory composer toggle only when there is at least one reviewed memory approved for external model use.
- Remove the inactive attachment button.
- Display a pending state while a request is running; do not simulate individual models typing or invent streaming status.
- Keep focus-visible treatment, reduced-motion and reduced-transparency handling.
- Keep keyboard search and New chat shortcuts immediate; use a restrained reveal only for the routing menu.
- Retain the current authentication, storage, gateway and Cloudflare Access boundaries.

## Honest capability boundary

The current configured gateway exposes 47 ready models in the tested environment; none is identified as Grok. Group chat uses the actual configured model pool, gathers individual contributions, optionally runs a second discussion round, and produces a synthesis. This is a coordinated multi-model run, not an always-on streaming group room. No fake Grok participant or paid provider was added.

The memory toggle is available only for reviewed records explicitly marked as allowed for external model use. No local gateway endpoint, credential or database is exposed by this UI change.

## Review and release gate

Review actual browser renders at 1440px, 768px and 390px. Check the following before merging:

- chat, history, models, memory and settings navigation
- routing menu open, selection and close behaviour
- Cmd/Ctrl+K search and Cmd/Ctrl+N New chat
- single-model and group-chat composer states
- one-round and two-round selection
- group transcript and synthesis with a representative response fixture
- mobile drawer, composer wrapping and horizontal overflow
- keyboard focus, reduced motion and reduced transparency
- frontend build, backend group-chat tests and `git diff --check`

Do not change DNS, Cloudflare Access, secrets, databases or production deployments as part of this visual PR. The move from `ai.fleed.app` to `ai.fleed.app` remains a separate cutover step and must preserve the existing Access boundary.
