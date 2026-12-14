# Document Model

Document Model holds the pure, schema-versioned model of a Room Document: the BlockNote schema, Yjs assembly and validation, and deterministic state helpers, shared by Web and the Document Runtime.

Replacing an image Asset retains its name, caption, alignment, background,
preview visibility, and display width. Supplying a caption replaces the current
caption, including an empty string to clear it.

Commands, conventions and boundaries are in [AGENTS.md](./AGENTS.md).
