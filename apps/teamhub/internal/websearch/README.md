# Keyless You.com event streams

The MCP transport accepts JSON replies and server-sent events. Event streams
recognize LF, CRLF, and CR line endings, including CRLF split between network
reads, and ignore one leading UTF-8 byte-order mark as required by the
[event-stream format](https://html.spec.whatwg.org/multipage/server-sent-events.html#parsing-an-event-stream).

Data lines from one event are joined with newlines. A matching JSON-RPC reply
completes the call and closes its response immediately after the event's blank
line; the server does not need to close the stream first.
