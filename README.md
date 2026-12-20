# pergus

**An AI-powered software development workspace.** One interface; multiple independent workers; one controlled orchestration layer.

pergus is designed to plan a task, assign separate pieces of work to suitable models, compare their contributions, optionally critique the result, and synthesise a final answer. It does not send your whole conversation archive to every model.

> **Rebrand note:** pergus was previously developed as FleedAI / Code. The product name, interface branding and metadata now use **pergus** (the AI coding product within the fleed ecosystem). Internal identifiers that would orphan existing data — the Docker Compose project and volume names, database defaults, and the API package name — intentionally keep their existing values until a planned data migration. History and attribution are preserved.

## Languages and technologies

- **Python** — FastAPI backend, orchestration, import pipeline and data access.
- **TypeScript** — React frontend components and application logic.
- **CSS** — frontend styling.
- **HTML** — frontend document shell.
- **YAML** — Docker Compose configuration.

## Current build status

This starter is the first implementation scaffold, not a finished production platform. The four ZIP-importer tests pass, and the Compose/Python/frontend manifests parse. Locally verified on CachyOS with Docker Compose: the API and PostgreSQL are healthy, FreeLLMAPI is reachable, model discovery works, and an end-to-end chat response has been returned through the Kilo route. The API currently returns a run after the bounded workflow finishes; live token-by-token progress and resumable checkpoints are later work.

- FastAPI backend with LangGraph task flow (`quick`, `normal`, `deep`).
- React + Vite frontend with task submission, run history, gateway status and memory review.
- Provider-neutral adapter for multiple OpenAI-compatible gateway endpoints, including FreeLLMAPI and OpenRouter.
- Optional SearXNG search connector for researcher workers.
- PostgreSQL with pgvector extension enabled for the later semantic-memory stage.
- Local ChatGPT ZIP import: retains the original ZIP under `private/`, indexes text conversations, and creates **pending** memory candidates.
- Memory candidates stay local and are never passed to an external model unless explicitly approved for external use and selected for a task.
- Docker Compose binds the app to loopback (`127.0.0.1`) only.

Not included yet: user authentication, Tailscale/Cloudflare remote access, durable graph checkpoints, model-specific quotas dashboard, automatic memory embeddings, or production deployment. Do not expose this first build to the public internet.

## Architecture

```text
Browser (127.0.0.1:3000)
        │
        ▼
React UI ── /api ──► FastAPI (127.0.0.1:8000)
                         │
                ┌────────┼─────────┐
                ▼        ▼         ▼
             LangGraph  Postgres  SearXNG (optional)
             planner    + pgvector       │
             workers    task/memory      ▼
             critic     records     search results
             synthesiser
                │
                ▼
       pergus model registry and router
                │
       ┌────────┼──────────┐
       ▼        ▼          ▼
   FreeLLMAPI OpenRouter  Other compatible gateways
       │        │          │
       └────────┴──────────┘
          model/provider pool
```

**Responsibilities are separate:**

- **Gateways** expose model catalogues and inference endpoints. FreeLLMAPI and OpenRouter are supported examples; either can aggregate many upstream model providers.
- **pergus** owns the combined registry, capability filtering, strategy ranking, worker diversity, bounded fallback, task planning, critique, synthesis and memory approval rules.

pergus is not centred on any model provider. It currently connects to multiple OpenAI-compatible gateway endpoints. That describes the API protocol, not a dependency on OpenAI as a service. Native Anthropic or Gemini API adapters are separate future integrations; those providers can also be reached through a compatible gateway.

## Local prerequisites

- Linux (the first setup targets your CachyOS machine)
- Docker Engine and Docker Compose plugin
- Git
- A browser

No need to change system Python or install a model locally for the first run. The API runs in a Python 3.13 container. LangGraph supports Python 3.10+, and its current published package classifiers list through Python 3.13; using 3.13 in the container avoids coupling the service to the host's Python 3.14 installation.

## First setup

The public source repository is [fl33d/pergus](https://github.com/fl33d/pergus). Clone it into your preferred workspace:

~~~fish
mkdir -p ~/Roadmap
cd ~/Roadmap
git clone https://github.com/fl33d/pergus.git pergus
cd pergus
~~~

Create the private data directories and environment file:

~~~fish
mkdir -p private/import/exports private/memory private/backups
chmod 700 private private/import private/import/exports private/memory private/backups
cp .env.example .env
chmod 600 .env
~~~

Generate a database password locally:

~~~fish
set dbpass (openssl rand -hex 32)
sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$dbpass|" .env
set -e dbpass
~~~

Check your user and group IDs:

~~~fish
id -u
id -g
~~~

Set FLEEDAI_UID and FLEEDAI_GID in .env to those values if they differ from the defaults.

Create the shared Docker network required by the API:

~~~fish
docker network inspect fleedai-gateway >/dev/null 2>&1
or docker network create fleedai-gateway
~~~

Start the local foundation:

~~~fish
docker compose up -d --build
~~~

Open **http://localhost:3000**. API health is available at **http://localhost:8000/health**. The interface and database can run before any model gateway is connected; the model pool will show gateways as disconnected until configured.

## Connect model gateways

pergus can keep multiple OpenAI-compatible gateway connections active at the same time. The model registry combines their catalogues and gives each model a stable qualified ID in the form \`gateway_id::model_id\`, so identical model IDs from different gateways do not collide.

The legacy single-gateway variables remain supported:

- \`FLEEDAI_GATEWAY_BASE_URL\`
- \`FLEEDAI_GATEWAY_API_KEY\`

To configure multiple gateways, set \`FLEEDAI_GATEWAYS_JSON\` in the root \`.env\`. The JSON stores connection metadata and **environment-variable names**, never API-key values. Example:

\`\`\`json
[
  {
    "id": "freellmapi",
    "name": "FreeLLMAPI",
    "base_url": "http://freellmapi:3001/v1",
    "api_key_env": "FLEEDAI_GATEWAY_API_KEY",
    "enabled": true,
    "models_params": {"execution_status": "ready"},
    "pricing_mode": "free"
  },
  {
    "id": "openrouter",
    "name": "OpenRouter",
    "base_url": "https://openrouter.ai/api/v1",
    "api_key_env": "FLEEDAI_OPENROUTER_API_KEY",
    "enabled": true
  }
]
\`\`\`

Put the corresponding credentials in \`.env\`:

\`\`\`dotenv
FLEEDAI_GATEWAY_API_KEY=your-local-freellmapi-unified-key
FLEEDAI_OPENROUTER_API_KEY=your-openrouter-key
FLEEDAI_GATEWAY_FALLBACK_ATTEMPTS=3
\`\`\`

Only configure providers and accounts you are eligible to use under their current terms. Keep \`.env\` mode 600 and never put credentials in the JSON, frontend, source files or Git.

The API discovers each enabled gateway's \`/models\` endpoint, normalises provider, context length and reported capabilities (such as vision and tool calling), and records supplied reliability/speed/intelligence metrics when available. Missing metrics are left unknown rather than invented. Model pricing is classified as **free**, **paid** or **unknown**. A gateway can explicitly declare its catalogue pricing mode (`pricing_mode`); the legacy FreeLLMAPI connection is recognised as a free-tier aggregator. Otherwise, Pergus uses complete zero-priced input/output metadata for the Free label, marks non-zero prices as paid, and leaves missing or partial pricing unknown. An explicit per-model price takes precedence over the gateway default. The Models view includes a Free filter for confirmed zero-cost and declared free-tier models. This label does not guarantee availability, quota, or eligibility. The router ranks eligible models by the selected strategy, assigns distinct models/providers to parallel workers where metadata permits, and tries a bounded number of alternatives after retryable provider errors such as rate limits or temporary outages.

When FreeLLMAPI is the only configured gateway, pergus preserves its native \`auto:fast\`, \`auto:balanced\` and \`auto:smart\` routing so its own upstream quotas and chain scores remain in control. When multiple gateways are configured, pergus can choose directly from the combined model pool.

**Availability is not a quota guarantee.** A model listed as ready may still return 429, become unavailable, or have a shared provider limit. Fallback attempts are bounded and do not bypass provider limits.

FreeLLMAPI can remain on its own Compose stack. The included pergus Compose file attaches its API to the external \`fleedai-gateway\` network. Attach the FreeLLMAPI service to that same network and give it the network alias \`freellmapi\`; keep its published port bound to localhost. Do not expose the gateway to the LAN or internet just to connect the containers.

This release supports OpenAI-compatible chat-completion and model-list endpoints. Native provider APIs with different protocols will need dedicated adapters; they are not silently treated as OpenAI-compatible.

## Search

If you already have SearXNG running on the host, set `FLEEDAI_SEARXNG_URL` in `.env` to its host-reachable base URL (for example `http://host.docker.internal:8080`) and recreate the API container. pergus checks the SearXNG JSON search endpoint. If search is not configured, research workers will work only from the assigned task and model knowledge; the UI will show search as disconnected.

## Import your ChatGPT export

When the export email arrives:

1. Open pergus at `http://localhost:3000`.
2. Go to **Memory** and choose the ChatGPT ZIP export.
3. pergus saves the unchanged ZIP under `private/import/exports/`, indexes text conversations into PostgreSQL, and creates candidate memories for review.
4. Review each candidate. **Approve locally** keeps it on this machine. **Approve for model use** permits it to be sent to external models only when you also switch on “Include approved memory” for a task.

The importer does not call an AI provider. It does not send the archive, conversations, or pending memory candidates out of the machine. It omits assistant messages marked as internal analysis and tool-directed messages when those markers are present in the export. A ZIP already imported is detected by SHA-256 and won't be duplicated.

**At-rest limitation:** this first build does not application-encrypt the original ZIP or PostgreSQL volume. Local file permissions and loopback-only ports are not encryption. Before importing the real archive, make sure the host storage is encrypted and set up an encrypted backup with a tested restore. Do not put the real export on an unencrypted or shared machine.

## Privacy model

| Data | Default handling |
|---|---|
| Original ChatGPT ZIP | Local `private/import/exports/`; never sent to a model |
| Imported conversation text | Local PostgreSQL volume |
| Extracted memory candidates | Pending, local-only; requires review |
| Approved local memories | Local-only; excluded from model prompts |
| External-approved memories | Still excluded unless “Include approved memory” is selected for a task |
| Provider keys | Stored in the separate FreeLLMAPI service; never committed to Git |
| Task prompt | Sent to the configured gateway only when you submit a task |

A remote model provider receives the prompt and any explicitly included memory that passes the approval filter. Local-first does not mean that remote inference is private: check the provider's data-use policy before enabling it, and only use a provider if you are eligible under its age and account rules. Don't import passwords, access tokens, or private keys into an AI memory store.

## Modes

- **Quick:** one model call, minimal overhead.
- **Normal:** a coordinator plans distinct subtasks, up to two workers run in parallel, and a synthesiser combines their outputs.
- **Deep:** up to three workers, one bounded critic pass, then a final synthesis. It does not loop indefinitely.

Worker roles are separate model calls with task-specific context. pergus does not intentionally forward the entire chat history or raw export to each worker. By default it uses different gateway routing strategies per role, but those strategies may still select the same underlying provider model. Pin exact, distinct model IDs in `.env` when you need guaranteed model diversity. The current first build does not yet have live run streaming, persistent chat transcripts, project isolation, or resumable graph checkpoints; these are later milestones.

## Development

API tests:

```fish
docker compose run --rm api pytest
```

Frontend development (from `apps/web`) can be run outside Compose with Node.js 22+:

```fish
npm install
npm run dev
```

Set `VITE_API_BASE_URL=http://localhost:8000` in `apps/web/.env.local` when using the Vite development server.

## GitHub and private access

The public source repository is **[fl33d/pergus](https://github.com/fl33d/pergus)**. Development changes should be made on feature branches, tested, reviewed and merged through pull requests. Never commit `.env`, `private/`, provider keys, exports, database dumps or local backups.

**Private address:** [ai.fleed.app](https://ai.fleed.app/). The hostname is routed through the existing Cloudflare Tunnel and protected by Cloudflare Access. A request without an authorised Access session is redirected to the Access sign-in page. The application itself still binds to loopback on the host; the machine and its services must be running for the address to work.

Cloudflare Access is the external access gate, not application-level user authentication. Keep its policy enabled, do not add a public bypass, and do not expose ports 3000, 8000, 3001 or the database directly to the internet. The private hostname is not a public demo or a promise of production readiness.

## Current limitations / next milestones

1. Finish the local import and memory review loop with your real export.
2. Connect and verify the model gateway; test one provider at a time under its current terms and quotas.
3. Add durable run/checkpoint storage and live progress events.
4. Add projects, scoped memory retrieval and a proper source browser.
5. Add application-level authentication and strengthen the private remote-access model.
6. Add user-approved backups, restore testing and then any domain/tunnel setup.

No public unauthenticated deployment, paid services, automatic account creation, or quota workarounds are part of this first build. The existing Access-protected hostname is only a private entry point.

## Interface design

The current interface direction builds on the private **Operator** workbench. Its three design drafts and Cloudflare-inspired interaction principles are documented in [docs/HAMOOD-SIGNATURE-REVIEW-2026-11-29.md](docs/HAMOOD-SIGNATURE-REVIEW-2026-11-29.md). pergus remains local-first and Cloudflare Access protected; this visual direction does not expose it publicly.
