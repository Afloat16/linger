# Authored mail evidence

Mail imports retain the full message and a separate authored excerpt for the
sender's profile and insight evidence. Authored excerpts exclude structurally
marked quoted history and signatures.

The plain-text signature delimiter is exactly two dashes followed by one ASCII
space on its own line, as specified by
[RFC 3676](https://www.rfc-editor.org/rfc/rfc3676.html#section-4.3). Bare dashes,
tabs, and longer runs of trailing spaces remain ordinary message content. HTML
flattening preserves the exact delimiter until authored-text extraction runs.
