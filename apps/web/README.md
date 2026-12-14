# Web

Web is the Room-centered React/Vite product client, built on React Router Data Mode and TanStack Query. Active product data comes only from TeamHub.

Commands, conventions and boundaries are in [AGENTS.md](./AGENTS.md).

The local message outbox reads saved intents through an Account/Tenant/Room
index, so opening one Room does not load attachment records from other Rooms.
The index upgrade preserves current intents and their original retry keys.

Inline Document mentions in Room messages show a file icon and the current
Document title when available, falling back to the original mention text.
They open the referenced Document without adding a separate file card.
