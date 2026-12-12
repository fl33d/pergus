# pergus privacy boundaries

1. Keep this service bound to loopback until authentication and private remote access are implemented.
2. Keep the source export in `private/import/exports/`; it is never attached to a model prompt.
3. Candidate memories start as pending, local-only records.
4. An external model may receive a memory only if it is approved for external use and the task explicitly opts into including approved memory.
5. Do not store provider credentials, passwords, recovery codes, private keys or session cookies as memories.
6. Do not commit `.env`, `private/`, raw exports, database volumes or backups.
7. Remote inference sends submitted prompts to the selected provider(s). Check the provider's current retention and training terms before enabling it.
8. Respect provider age requirements and each provider's acceptable-use and rate-limit terms. Do not automate account cycling or evade quotas.
9. **Current limitation:** the starter does not encrypt the PostgreSQL volume or original ZIP at application level. File permissions and loopback binding are not disk encryption. Before importing a real export, ensure the host storage is encrypted (or add an encrypted storage layer) and make an encrypted backup with a tested restore path.
10. Do not put the database, gateway or API directly on a public network.
