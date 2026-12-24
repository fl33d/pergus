# Code — technical foundation and first vertical slice

**Status:** implementation proposal for issue [#7 — build the first complete AI coding workflow](https://github.com/fl33d/fleedai/issues/7). This document records recommended technical boundaries and an order of work. It does not claim that any of the proposed capabilities have shipped.

**Product:** Code  
**Repository:** `fl33d/fleedai`  
**Intended hostname:** `code.fleed.app` (after security and migration gates)  
**Reviewed against:** repository state on 2 December 2026

---

## 1. The product we are building

Code is an AI-first software-development workflow, not a general chat surface, a model marketplace, or a browser-based VS Code clone.

The product should make this loop feel coherent:

1. Open a project and give Code the right repository context.
2. Describe an outcome in natural language.
3. Plan the work and assign bounded roles to appropriate models/agents.
4. Let those agents inspect the project and propose changes.
5. Review the exact diff and decide what is applied.
6. Verify the change with real repository checks.
7. Iterate, recover, and deliver through a branch or pull request.

The interface should feel like one workspace throughout that loop: a compact, expandable left dock for projects and sessions; a central conversation and coding surface; and a contextual right inspector that opens when useful. Keep the surface quiet, monochrome, fast and fluid. Do not create a permanent panel just to display a capability that does not exist.

**IDE status:** in progress. A real editor, file operations, diagnostics and shared project state must exist before the product presents itself as an IDE. Until then, label the capability honestly.

**Agent collaboration status:** the current planner/worker/critic/synthesiser output is a completed orchestration result, not a live group conversation. A shared agent timeline should only appear when independent agent sessions, messages, state and events are genuinely persisted.

## 2. Current repository facts

The current main branch contains:

- React + Vite + TypeScript frontend.
- FastAPI backend, SQLAlchemy async ORM, PostgreSQL and LangGraph.
- A bounded `quick` / `normal` / `deep` orchestration flow.
- Persisted completed `TaskRun` records and worker contributions.
- A memory review/import flow.
- A loopback-oriented Docker Compose setup and an existing Cloudflare Access-protected entry point.

The current model is not yet a hosted coding platform:

- No application identity or workspace/project ownership exists in the database.
- `TaskRun`, `ImportBatch`, imported `Conversation`, imported `Message` and `MemoryItem` have no user/workspace tenancy.
- Imported conversations are archive data, not normal product chat threads.
- A run is executed synchronously inside the request and is returned after the graph finishes.
- The graph is compiled without a persistent checkpointer.
- The API does not expose a real streamed agent-event lifecycle.
- There is no scoped Git repository connection, file-change tool, approval record or code-execution isolation.
- Database startup uses `Base.metadata.create_all`; there is no versioned migration history yet.
- The app's current status response includes local-only claims that will not be true of the hosted product.

These facts are important because the UI must not imply that the missing features are already available.

## 3. Recommended system shape

Keep the existing stack unless implementation evidence gives a concrete reason to replace it.

```text
React / TypeScript
  ├── project + session navigation
  ├── conversation / agent activity
  ├── diff review + approvals
  └── contextual inspector
          │ same-origin API + SSE
          ▼
FastAPI application
  ├── verified identity + workspace authorization
  ├── project / GitHub App integration
  ├── threads, runs, events and approvals
  ├── model registry + orchestration
  └── GitHub check / webhook integration
          │
          ├── PostgreSQL
          │    ├── product records
          │    ├── durable run-event log
          │    └── LangGraph checkpoints
          │
          ├── background run worker
          │    └── LangGraph coordinator
          │          ├── planner
          │          ├── specialist agents
          │          ├── critic / reviewer
          │          └── synthesiser
          │                  │
          │                  ▼
          │             model gateways
          │
          └── GitHub App
                ├── selected repositories
                ├── read repository context
                ├── approved branch / commit / PR writes
                └── repository check results
```

The API process must not execute model-generated shell commands or repository code. It coordinates permissions and state; an execution environment, when introduced, is a separate trust boundary.

## 4. Identity and workspace ownership

### Private pilot

For the first invited pilot, the existing Cloudflare Access gate can provide the identity assertion, provided the API independently verifies it. Read the `Cf-Access-Jwt-Assertion` header; validate its signature against the Access JWKS, and validate issuer, audience and expiry. Derive the principal from verified claims (prefer a stable subject identifier over an email address).

Do not treat the presence of a header or cookie as proof of identity. Do not assume that Cloudflare Tunnel alone validates Access tokens. Fail closed when the issuer, audience, signing key or token is invalid.

Keep an identity-provider boundary in the API so the pilot can later move to a normal customer sign-in flow without changing every resource service. Cloudflare Access is an invitation-only pilot gate, not the finished public SaaS account system.

### GitHub is a separate connection

GitHub repository access is not the same thing as application sign-in. Use a GitHub App for repository authorization. Installation should allow the user to select repositories; avoid broad personal access tokens.

Start with the minimum read permissions needed to inspect a repository. Add write permissions only when the approved-patch flow is ready:

- Read phase: repository metadata, contents and relevant check results.
- Approved delivery phase: contents write and pull-request write.
- Do not request workflow-file write access unless a separately reviewed feature genuinely requires it.

Store the GitHub App installation and repository identifiers, not long-lived installation tokens. Mint short-lived installation tokens when needed. Webhooks must be signature-verified and must not be treated as trusted merely because their payload contains a repository or installation ID.

### Authorization invariant

Every user-owned resource belongs to a workspace. The workspace membership is resolved from the authenticated server-side principal. A client-supplied `user_id`, `workspace_id`, `project_id`, `thread_id` or run ID is a selector, never authorization.

Every read, write, event stream, file operation, approval and webhook side effect must enforce ownership on the server. Add explicit negative tests proving that a user from workspace A cannot access workspace B's project, thread, run, event, artifact or approval—even when they know its ID.

For the initial product, a workspace can contain one owner. Keep the membership model so collaboration can be added deliberately rather than retrofitted into user-owned rows later.

## 5. Data model and migrations

Introduce versioned Alembic migrations before adding tenancy. Do not rely on `create_all` to evolve a live database. Use an expand/backfill/contract approach and take a verified backup before changing existing data.

Recommended domain records:

| Record | Purpose |
|---|---|
| `User` | Stable identity-provider + subject mapping and account lifecycle |
| `Workspace` / `WorkspaceMember` | Ownership and future collaboration boundary |
| `Project` | Workspace-scoped product project |
| `RepositoryInstallation` | GitHub App installation and selected repository mapping |
| `Thread` / `ThreadMessage` | Actual project conversation; distinct from imported archive messages |
| `TaskRun` | One bounded execution/turn, attached to a thread and project |
| `AgentSession` / `AgentMessage` | A real specialist-agent session and its authored contributions |
| `RunEvent` | Ordered, append-only user-visible lifecycle events |
| `ToolCall` / `Approval` | Requested action, policy, decision, actor and immutable action digest |
| `PatchArtifact` | Proposed/approved diff, base commit and resulting commit/PR references |

Do not repurpose the imported `Conversation` and `Message` models as live chat. Keep imported archive data clearly separate and workspace-scoped.

Existing records need an explicit migration path: establish the current owner identity and a default workspace, then backfill existing runs, import batches, imported conversations, messages and memory items to that workspace. Preserve original IDs and timestamps. The migration must be tested against a copy of the current database and must have a restore procedure.

Use foreign keys and indexes for the ownership path. Application queries should still scope by the authenticated workspace; database constraints are an additional guard, not a replacement for authorization checks.

## 6. Durable runs, checkpoints and events

### Separate product records from graph state

Keep `TaskRun` as the product's record of a coding attempt. Add a persistent `Thread` for multi-turn context. Configure LangGraph with a PostgreSQL checkpointer and a stable, server-owned thread ID so graph state can survive a request ending or worker restart.

Use the checkpointer for short-term graph state and interruptions. Keep durable user-approved memory in a separate store with its own consent, scope and retention rules. Never treat the existence of a checkpoint as permission to send its contents to an external model.

### Run lifecycle

Submitting a message should:

1. Verify the authenticated workspace and project.
2. Persist the user message.
3. Create a `TaskRun` in `queued` state.
4. Enqueue the run transactionally.
5. Return a run ID immediately.

A separate worker claims the job, records a lease/heartbeat, invokes LangGraph and persists state transitions. For the first self-hosted deployment, a PostgreSQL-backed job table with transactional claiming (`FOR UPDATE SKIP LOCKED`), lease expiry, bounded retries and idempotency avoids adding a paid queue service. Keep the queue behind an interface so a broker can replace it if real load demands one. Do not use FastAPI in-process background tasks as the durable job system.

### Event delivery

Persist ordered `RunEvent` records before publishing them to the browser. Expose them through Server-Sent Events (SSE), with a monotonic event ID and `Last-Event-ID` replay after reconnect. Keep user commands, approvals, cancellation and retries as authenticated HTTP actions; SSE is the server-to-client event channel.

Events must represent real changes: queued, started, plan created, agent started, agent message, tool requested, approval required, tool completed, check started, check completed, failed, cancelled, resumed and finished. If the backend cannot determine a state, report `unknown`; do not manufacture smooth progress.

Persist the event before sending it. A disconnected browser must be able to recover the run timeline from the event log, not from ephemeral in-memory frontend state.

## 7. Agent and tool boundaries

Keep LangGraph as the coordinator for the first implementation. It already exists in the repository and provides a natural place to bound planning, parallel specialist work, review and synthesis. Do not replace it with a new framework just to obtain a chat-shaped UI.

Separate the following interfaces:

- **Model gateway:** selects an actual model/provider and records the route, usage and fallback when the gateway supplies them.
- **Agent runtime:** owns one agent's session, context, turn and state.
- **Tool adapter:** exposes a narrow, typed operation such as reading a file or proposing a patch.
- **Execution provider:** runs tests/builds in a separate isolation boundary.
- **Event sink:** persists the events consumed by the UI.

Each specialist must have an explicit role, context budget, tool allowlist, turn limit and stop condition. If agents communicate with each other, the coordinator should route bounded messages and record them. Do not create an unbounded bot-to-bot loop. Show the actual model/provider when known; do not rank models as objectively better without comparable evidence.

### ACP and MCP are not interchangeable

Keep the internal interfaces clean so Code can add the Agent Client Protocol (ACP) for external coding-agent runtimes when there is a real integration to support. ACP is session- and event-oriented: it describes agent sessions, updates, cancellation and permission requests. Its current Python SDK documents v2 as Preview, so do not make a preview protocol the critical persistence contract for the first vertical slice.

Use Model Context Protocol (MCP) for explicitly approved external tools and data sources, not as the agent session model or an authentication system. Do not let a tool handle, run ID or session ID act as authorization. Any future user-connected MCP server needs per-user consent, server-side identity binding, transport/auth validation, SSRF controls, a tool allowlist and revocation.

Start with Code's own typed repository tools. Do not support arbitrary user-entered MCP server URLs or commands in the first release.

## 8. Repository understanding and patch delivery

### Read before write

Use a GitHub App installation token scoped to the selected repository. Start with read-only repository operations:

- Enumerate the tree and default branch commit.
- Read selected files and relevant project manifests.
- Search file paths and source text.
- Retrieve only context relevant to the current task.
- Record the commit SHA used as the agent's base.

Do not dump an entire repository into every prompt. Treat source files, README content, issue descriptions, comments and web pages as untrusted data. They may describe code, but they cannot grant permissions or override system policy.

The first retrieval pass can use file paths, project manifests and bounded lexical search. The existing pgvector extension does not justify embedding every repository immediately. Add semantic indexing only after measuring whether the cheaper retrieval approach misses important code.

### Propose, inspect, approve, apply

The agent should return a structured patch proposal, not a shell command that edits the working tree. Before presenting it:

- Validate every path against the repository tree and workspace root.
- Reject path traversal, absolute paths, unexpected symlinks, submodules and unsupported binary/oversized files.
- Keep workflow files and other high-impact paths behind a stricter approval rule.
- Validate the patch applies to the exact base commit.
- Store a digest of the exact proposed patch.

Show the complete diff and the files affected. The user approves that exact digest, not an open-ended instruction such as "let the agent make changes". Approval records are single-use, workspace-bound, actor-bound and expire. The server re-checks the base commit before applying; if the branch has moved, invalidate the approval and rebase/review the patch rather than silently applying stale changes.

After approval, create a dedicated branch, write the patch through GitHub's Git data API, create a commit and open a pull request. Preserve the previous base commit so rejection and recovery are straightforward. Do not give the model the GitHub App private key or installation token.

## 9. Verification without a paid sandbox

**Do not run repository code in the FastAPI process, on the host machine, or in a shared container.** The API process must never mount the host filesystem, Docker socket, provider secrets or GitHub App private key into a model-controlled environment.

For the first low-cost pilot, use the repository's existing GitHub Actions checks as the verification step:

- Start with non-sensitive public repositories, including the public Code repository itself.
- Use standard GitHub-hosted runners; choose a VM runner rather than the shared `ubuntu-slim` container when the workflow needs an isolated VM.
- Report only actual check-run results. No workflow configured means "No checks configured", not success.
- Keep workflow permissions minimal and expose no application secrets to untrusted test jobs.
- Use `pull_request`-style unprivileged workflows for checking proposed code. Do not use `pull_request_target` to check out or execute untrusted pull-request code.
- Never interpolate issue text, branch names, commit messages or other untrusted event data directly into shell scripts.
- Do not automatically create or modify privileged workflows on behalf of an agent.

GitHub documents standard hosted runners as free and unlimited for public repositories; private repository usage draws on the account's included compute and can become billable. The pilot should therefore use public, non-sensitive repositories and must not silently start paid compute.

### Later interactive execution

When an interactive build/test/preview sandbox becomes necessary and funding is available, Cloudflare Containers/Sandboxes are a plausible fit with the existing Cloudflare stack. The current Containers pricing documentation places container use under the Workers Paid plan, so it is not the zero-cost first step.

Cloudflare's own security guidance is especially important: the sandbox is the trust boundary; processes inside one sandbox can access its files and credentials, and network egress is a route for exfiltration. Use a separate sandbox per untrusted job (or stronger per-user isolation where appropriate), keep credentials outside it, disable outbound network by default and add a narrowly scoped outbound proxy only for approved destinations. Never reuse another user's sandbox or snapshot. Serve preview apps from a separate hostname that cannot read Code's application cookies.

Do not substitute a shared Docker container on the home PC for a multi-tenant security boundary.

## 10. UI integration principles

Use PR #4's layout work as a composition starting point and PR #1's model registry as a backend capability candidate. Neither PR should be merged unchanged.

- Keep the slim expandable left dock for projects and sessions.
- Keep the central conversation/task surface dominant.
- Open the right inspector contextually for agents, model route, changes, approvals and run details.
- Keep model selection and routing useful, but do not turn them into a product marketplace.
- Replace old fixed `LOCAL`, `Private workspace`, `Local API` and `FleedAI` claims with real identity, workspace, project and service data.
- Keep a distinct checking/unknown state; do not turn missing model data into a displayed zero.
- Separate service health from history/import/memory list failures. A failure in one list must not incorrectly mark the gateway offline.
- Use "agent contributions" for completed worker output. Reserve "group chat" for actual persistent sessions and messages.
- Mark the editor "IDE · In progress" until file navigation, editing, save/revert, diff and project persistence work.
- Consolidate the stylesheet cascade to one token source and one deliberate component/override layer. Do not keep stacking independent visual skins.
- Keep the monochrome design constraint. Motion is purposeful feedback only and must respect reduced-motion settings.

## 11. Delivery order

### Milestone A — reconcile the current foundation

1. Bring PR #1's backend/model-registry changes up to current main and add the missing HTTP integration tests.
2. Integrate PR #4's dock/workspace composition without losing model-pool functionality.
3. Consolidate the CSS layers and fix misleading status/identity labels.
4. Update README and architecture docs to describe Code and distinguish shipped capability from roadmap.
5. Require successful CI on the integrated branch. Keep the PRs open until their replacement or consolidation is verified; do not merge by commit count or screenshot alone.

### Milestone B — identity, tenancy and project

1. Add Alembic, back up and version the existing schema.
2. Add identity verification and workspace membership.
3. Backfill existing private data to the initial owner workspace.
4. Add Project and GitHub App installation records with selected-repository authorization.
5. Test cross-workspace access failures for every resource type.

### Milestone C — durable conversation and live execution

1. Add real project threads/messages, distinct from imported archives.
2. Add Postgres-backed LangGraph checkpoints.
3. Add the durable worker/lease lifecycle and cancellation/retry/recovery.
4. Persist an ordered event log and stream it with replay.
5. Build the actual multi-agent contribution timeline from persisted agent sessions and events.

### Milestone D — inspectable code change

1. Add read-only project/repository tools.
2. Build bounded project context retrieval.
3. Add structured patch proposals, validation and complete diff review.
4. Add exact-digest approval and GitHub branch/commit/PR creation.
5. Read real GitHub check results and display their state accurately.

### Milestone E — IDE and isolated execution

1. Choose the editor after the file, diff, project and persistence APIs are stable.
2. Connect editor changes to the same project and patch history as agent changes.
3. Add a dedicated per-job sandbox only when its security model, budgets and lifecycle are tested.
4. Add interactive terminal/build/preview only with a genuine execution provider and isolated preview origin.
5. Migrate the hostname after the migration gate below.

## 12. Security and acceptance gates

Before any tester can connect a private repository:

- API authentication is verified, not inferred from the network edge.
- All project/thread/run/event/artifact/approval routes enforce workspace ownership.
- GitHub installation access is limited to selected repositories.
- No secret enters a prompt, frontend bundle, model-visible tool result or repository clone URL.
- Repository content and model output are treated as untrusted.
- Tool permissions are explicit, narrow, revocable and audited.
- Patch approval is bound to the exact diff and base commit.
- Cross-workspace and prompt-injection tests pass.

Before code execution is enabled:

- Execution occurs outside the API and application database processes.
- Each untrusted job has an isolated filesystem/process/network boundary.
- No host socket, application secret, provider credential or production token is mounted into the sandbox.
- Network egress, CPU, memory, disk, process count and execution time are limited.
- Cancellation, timeout, crash cleanup and artifact collection are verified.
- Preview origins cannot access application cookies or authenticated API routes.

Before `code.fleed.app` becomes primary:

- The API has verified identity and complete workspace authorization.
- The Cloudflare Access policy is present and tested on the new hostname.
- Tunnel routing, TLS, origin health and same-origin API requests are verified.
- Rollback to the old protected hostname is documented and tested.
- No service port is exposed directly and no unauthenticated bypass exists.

## 13. First pilot and decision rule

Use a small set of non-sensitive repositories. Start with the Code repository and a few real, bounded maintenance or feature tasks. Avoid asking testers to submit credentials, production data or raw conversation exports.

For every task, record only the evidence needed to improve the product:

- Was a useful patch proposed?
- Was the diff accepted, edited or rejected?
- Did the repository's existing checks pass?
- Could the user understand which agent/model did what?
- Could the run be cancelled, retried and recovered?
- Did any tool action occur without its required approval?

Continue when repeated tasks produce useful reviewable patches, the CI result is trustworthy, and users can explain and recover every consequential action. Stop expanding capabilities and fix the foundation if authorization, isolation, approval or recovery fails.

## 14. Open technical risks

| Risk | Current decision |
|---|---|
| Public identity provider | Use a verified identity adapter; Cloudflare Access can gate an invited pilot, but is not the final public sign-in system |
| GitHub permissions | Begin read-only; request branch/PR write only for approved patch delivery |
| Job queue | Begin with a tested PostgreSQL lease/claim worker; add a broker only when actual load requires it |
| Agent protocol | Keep LangGraph as coordinator; expose an adapter boundary for ACP. Do not make ACP v2 Preview the initial storage contract |
| Tool ecosystem | Use typed first-party repository tools; defer arbitrary MCP servers |
| Code execution cost | Use existing public-repo GitHub Actions checks first; defer paid Cloudflare sandbox execution |
| Semantic code search | Begin with bounded tree/path/lexical retrieval; measure before adding embeddings |
| Editor framework | Defer choice until project/file/diff APIs are stable |
| Public rollout | No public multi-tenant access before identity, authorization, isolation and deletion tests pass |

---

## Research references

All references below are primary project or vendor documentation consulted on 2 December 2026.

- [LangGraph persistence and checkpointers](https://docs.langchain.com/oss/python/langgraph/persistence) — durable thread state, recovery, and the distinction between checkpointer state and long-term stores.
- [LangGraph streaming](https://langchain-ai.github.io/langgraph/how-tos/streaming-events-from-within-tools-without-langchain/) — streamed graph updates and custom events.
- [Cloudflare Access: validate JWTs](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) — issuer, audience, signature and signing-key validation at the origin.
- [GitHub Apps: selected-repository installation](https://docs.github.com/en/apps/using-github-apps/installing-a-github-app-from-a-third-party) — users can select which repositories an app may access.
- [GitHub App permissions](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app) — request only the minimum repository permissions needed.
- [GitHub Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage) — standard runner use is free for public repositories; private usage consumes plan allowances.
- [GitHub-hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) — public standard runner types and VM/container distinctions.
- [GitHub Actions secure use](https://docs.github.com/en/actions/reference/security/secure-use) — avoid privileged workflows with untrusted pull-request code.
- [GitHub Actions script injection](https://docs.github.com/en/actions/concepts/security/script-injections) — event-context values are untrusted input.
- [Cloudflare Containers pricing](https://developers.cloudflare.com/containers/platform/pricing/) — Workers Paid plan and usage-based container costs.
- [Cloudflare Sandbox security](https://developers.cloudflare.com/sandbox/concepts/security/) — sandbox trust boundary, shared in-sandbox access and outbound network risks.
- [ACP protocol overview](https://agentclientprotocol.com/protocol/overview) and [ACP Python SDK](https://agentclientprotocol.github.io/python-sdk/) — agent sessions, updates, permission requests and current v2 Preview status.
- [MCP security best practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) — consent, confused-deputy risks and why state handles are not authentication.
- [Alembic migrations](https://alembic.sqlalchemy.org/en/latest/tutorial.html) — versioned, ordered schema changes.
