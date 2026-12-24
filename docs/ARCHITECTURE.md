# pergus architecture

## Product boundary

pergus is the orchestration platform. Model providers and gateways are replaceable inference backends; no single model vendor is the application brain.

Browser -> React UI -> FastAPI
                         |
                         +-- PostgreSQL / private local data
                         +-- Search connector (optional)
                         +-- Model registry and router
                               +-- FreeLLMAPI -> upstream provider pool
                               +-- OpenRouter -> upstream provider pool
                               +-- Other OpenAI-compatible gateways

The first adapter protocol is OpenAI-compatible chat completions. This is a wire format, not a dependency on OpenAI as a provider. Native APIs with different protocols require dedicated adapters.

## Gateway connections

The legacy single-gateway settings remain supported:

- FLEEDAI_GATEWAY_BASE_URL
- FLEEDAI_GATEWAY_API_KEY

When FLEEDAI_GATEWAYS_JSON is non-empty, it defines the active named gateway connections instead. Every entry has an identifier, display name, base URL, enabled flag, optional API-key environment-variable reference, and optional pricing_mode (free, paid, or unknown). Credentials are never embedded in gateway JSON. API-key environment-variable names must use the FLEEDAI_ prefix. The legacy FreeLLMAPI hostname is recognised as its free-tier aggregator; other gateways default to unknown unless explicitly configured.

Example JSON:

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

The optional models_params object carries gateway-specific query parameters for model discovery. It is used for FreeLLMAPI's ready-only model list; other compatible endpoints use their ordinary /models response.

## Unified model registry

The registry fetches each enabled and configured gateway's /models endpoint concurrently. One unavailable gateway does not hide models from the others.

Each model receives a qualified ID:

gateway_id::upstream_model_id

The registry normalises fields when the upstream catalogue supplies them:

- Gateway and upstream provider identity
- Availability / execution status
- Context length
- Vision, tool-calling and JSON-output capabilities
- Reliability, speed and intelligence scores
- Rate-limit and pricing metadata when published by the endpoint

A model is marked free only when explicit zero-price input/output metadata is present or its configured gateway is an explicitly declared free-tier pool. Non-zero model-level prices take precedence over a gateway default. Missing or partial metadata from other gateways stays unknown; availability alone does not prove a model is free. Registry results are cached briefly to avoid querying every gateway for every worker request.

## Routing and fallback

Strategy ranking uses only reported metrics and renormalises weights when some metrics are missing:

| Strategy | Main preference |
|---|---|
| Fast | Speed, then reliability |
| Balanced | Reliability and intelligence, with speed considered |
| Smart | Intelligence, then reliability |
| Reliable | Reliability first |

Required capabilities can be used as eligibility filters. Parallel workers receive distinct model routes, preferring distinct upstream providers when that identity is available; if a gateway does not expose upstream provider metadata, pergus still chooses distinct model IDs.

When FreeLLMAPI is the only configured connection, pergus preserves its native auto-prefixed strategy aliases so its internal chain ranking and provider quota handling remain active. With multiple gateways, pergus ranks models from the combined catalogue and routes to the selected gateway/model pair.

Automatic routes have a bounded fallback count (FLEEDAI_GATEWAY_FALLBACK_ATTEMPTS, default 3, maximum 8). Retryable failures include rate limits and temporary upstream/service errors. Explicit model pins do not silently change models unless the caller explicitly enables a fallback strategy.

A model marked ready is not guaranteed to accept a request: provider quotas are shared, rate limits can change, and some upstream model workers may be offline. Fallback is not quota evasion and does not retry indefinitely.

## Worker graph

START
  |
  v
Coordinator / planner
  +-- quick -> synthesiser
  +-- normal / deep
        |
        v
      independent worker calls (parallel)
        +-- researcher
        +-- analyst
        +-- builder
        |
        v
      deep only: critic (one pass)
        |
        v
      Synthesiser
        |
        v
       END

The graph is finite. A critic can identify gaps and recommend corrections; it cannot recursively create more agents or start an unbounded revision cycle. Each worker receives the original task, its own assignment and only selected approved context. The raw ChatGPT export is not a graph input.

## Data separation

- Conversation source data: retained in the original ZIP and local database.
- Memory candidates: pending and local-only.
- Model-approved memories: require explicit approval and per-run inclusion.
- Provider inference: receives only the task and selected approved memory; never the raw archive.

Provider credentials remain in environment variables / the gateway's own secure credential store. They are not returned by the registry API or sent to the browser.

## Health and operational state

- `GET /health` executes `SELECT 1` against PostgreSQL. It returns HTTP 503 when the database cannot be reached, so the Compose API healthcheck does not mistake a live process with a failed database connection for a ready service.
- `GET /api/status` reports database connectivity and gateway availability separately. A missing or unavailable model gateway does not make the API process unhealthy; it does mean coding runs cannot be assumed to work.
- A healthy API response is not proof that an end-to-end coding run works. Verify model discovery, a real or controlled test completion, run persistence, and recovery from provider or database failures separately.

## Persistence and lifecycle

PostgreSQL is used for imports, conversations, messages, memories and run records. pgvector is enabled but embeddings are not generated yet; embedding model choice and vector dimensionality must be explicit before enabling vector search.

The initial graph execution is synchronous from the API request and is stored on completion. Long-running background jobs, live event streaming and LangGraph checkpoint persistence are future work.
