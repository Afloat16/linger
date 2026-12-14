# Document Model

Document Model holds the pure, schema-versioned model of a Room Document: the BlockNote schema, Yjs assembly and validation, and deterministic state helpers, shared by Web and the Document Runtime.

Commands, conventions and boundaries are in [AGENTS.md](./AGENTS.md).

## Comment anchors

Comment anchor quotes and surrounding context include inline line breaks. Anchors
spanning those breaks mark the selected text on each side while preserving the
Document's blocks, visible content, and Asset references.
