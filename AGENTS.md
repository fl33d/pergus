# pergus — project instructions

pergus is the AI coding product in the fleed ecosystem. It coordinates coding tasks across models and agents. It is separate from the T3 Code application, which may act as a host or control surface but is not the product's design or architecture template.

The user has reported that pergus is unstable (2026-12-22). Treat runtime reliability as unverified until the relevant workflows have been exercised in the target environment. Do not diagnose the cause from a successful frontend build or unit-test run alone.

## Product and data boundaries

- Preserve existing user changes, local work, branches, data, database volumes and deployment boundaries.
- Inspect repository state, current instructions, recent commits, runtime configuration, tests and relevant logs before changing behaviour.
- Keep the default spend at £0/$0. No paid fallback, top-up, automatic purchase, hidden billing or quota circumvention.
- Require explicit approval for production deployment, destructive changes, external integrations, DNS/account changes or paid resources.
- Keep credentials out of source, prompts, screenshots, logs and reports. Never rename internal identifiers such as Compose projects, volumes, database defaults or the `FLEEDAI_` environment prefix without a migration plan.
- Keep the app loopback-bound or behind its existing access boundary. Do not expose the API, gateway or database directly.

## Shared Fleed working standard

- `fleed.app` is the approved visual reference. Leave its source, layout, copy and deployment untouched.
- Carry across its restraint: clear hierarchy, deliberate spacing, aligned content, quiet borders, neutral surfaces, limited colour and direct controls. Keep pergus' task and orchestration model; do not copy the portal's page structure.
- T3 Code is a possible host, not a visual reference. Do not reproduce T3's layout, terminology or workflow merely because the project is used there.
- Do not add dashboard cards, decorative agent panels, fake telemetry, placeholder navigation, invented model activity, gradients, perpetual animation or cursor effects. Show only real state and actions.
- Write plain, factual copy. Remove hype, adjective stacks, vague claims, marketing slogans and repeated labels. Distinguish implemented, tested, available, planned and unavailable features.
- Keep product names lowercase: `fleed`, `pergus`, `fleedfolio`, `studeed`. Preserve case-sensitive identifiers that existing code or data depends on.

## Engineering workflow

1. Read the relevant source and current project state. Check branch, diff, configuration, services, dependencies and tests.
2. Reproduce the requested behaviour or failure before changing it. Record the exact conditions and observed result.
3. Write acceptance criteria and identify files and interfaces that may change.
4. For substantial work, split research and implementation into independent tasks with explicit file ownership. Never allow parallel agents to edit the same files. One integration owner reconciles and tests the combined work.
5. Reuse existing components, adapters and patterns. Make the smallest complete change. Add dependencies or tools only for a specific need.
6. Test the affected layer, then the full user path: browser → API → orchestration → provider → persistence/checkpoint → returned result. Include restarts, timeouts, cancellation, quota exhaustion, fallback and partial failures where relevant.
7. Review the diff independently for correctness, security, privacy, UX, accessibility, maintainability and scope.
8. Verify the running application at desktop and mobile widths. Check empty, loading, success and error states, keyboard use, touch and reduced motion.
9. Update project docs and handoff notes to match what is actually implemented. Date time-sensitive facts and link the source.
10. Do not call a feature stable, complete or deployed until the relevant checks and live behaviour have been verified.

## Agent and model use

- Choose models by task requirements, context, tool support, provider health and legitimate remaining quota.
- Use lower-cost eligible models for bounded routine work; reserve stronger models for architecture, hard debugging and independent review.
- Delegate only work that can be parallelised safely. Give each agent the same relevant source of truth, a bounded task and acceptance criteria.
- Do not claim multiple agents participated, reviewed independently or executed commands unless that actually happened.
- Keep shared memory concise, editable and auditable. Send each model only the project context needed for its task.

## Completion requirements

Correctness, reliability, design, copy, accessibility, responsiveness, privacy, security, performance, maintainability, documentation and current information are all requirements. A passing TypeScript check or API unit-test suite does not establish end-to-end stability. Report exactly what ran, what failed, what remains unverified and whether a deployment actually occurred.
