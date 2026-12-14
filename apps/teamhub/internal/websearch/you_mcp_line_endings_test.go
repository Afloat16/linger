package websearch

import (
	"io"
	"net/http"
	"strings"
	"testing"
)

func TestMCPAcceptsEventStreamLineEndingsAndBOM(t *testing.T) {
	for _, test := range []struct {
		name   string
		chunks []string
	}{
		{"leading BOM", []string{"\ufeffdata: {\"id\":2,\"result\":{\"ok\":true}}\n\n"}},
		{"carriage returns", []string{"data: {\"id\":2,\rdata: \"result\":{\"ok\":true}}\r\r"}},
		{"split CRLF", []string{"data: {\"id\":2,\r", "\ndata: \"result\":{\"ok\":true}}\r", "\n\r", "\n"}},
	} {
		t.Run(test.name, func(t *testing.T) {
			body := &mcpChunkedBody{chunks: test.chunks}
			provider := newProviders(Endpoints{YouMCP: "http://mcp.example", Client: &http.Client{Transport: mcpRoundTripper(func(request *http.Request) (*http.Response, error) {
				return &http.Response{StatusCode: http.StatusOK, Header: http.Header{"Content-Type": {"text/event-stream"}}, Body: body, Request: request}, nil
			})}})
			result, err := provider.mcpCall(t.Context(), "session", 2, "tools/call", nil)
			if err != nil || string(result) != `{"ok":true}` {
				t.Fatalf("reply = %s, %v", result, err)
			}
			if body.readPastReply || !body.closed {
				t.Fatalf("read past complete reply=%v, closed=%v", body.readPastReply, body.closed)
			}
		})
	}
}

func TestMCPDoesNotTreatSplitCRLFAsAnEmptyLine(t *testing.T) {
	reader := io.MultiReader(strings.NewReader("data: first\r"), strings.NewReader("\ndata: second\r"), strings.NewReader("\n\r\n"))
	var events []string
	for event := range eventStreamData(reader) {
		events = append(events, string(event))
	}
	if len(events) != 1 || events[0] != "first\nsecond" {
		t.Fatalf("events = %#v", events)
	}
}

type mcpChunkedBody struct {
	chunks        []string
	readPastReply bool
	closed        bool
}

func (body *mcpChunkedBody) Read(buffer []byte) (int, error) {
	for len(body.chunks) > 0 {
		if body.chunks[0] == "" {
			body.chunks = body.chunks[1:]
			continue
		}
		n := copy(buffer, body.chunks[0])
		body.chunks[0] = body.chunks[0][n:]
		return n, nil
	}
	body.readPastReply = true
	return 0, io.ErrUnexpectedEOF
}

func (body *mcpChunkedBody) Close() error {
	body.closed = true
	return nil
}
