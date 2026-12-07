package composio

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestNotionCodeBlocksPreserveEmbeddedFences(t *testing.T) {
	for _, test := range []struct {
		name, code, markdown string
	}{
		{"ordinary", "fmt.Println(42)", "```\nfmt.Println(42)\n```\n"},
		{"markdown example", "```go\nfmt.Println(42)\n```", "````\n```go\nfmt.Println(42)\n```\n````\n"},
		{"longer fence", "before\n````\nafter", "`````\nbefore\n````\nafter\n`````\n"},
	} {
		t.Run(test.name, func(t *testing.T) {
			text, err := json.Marshal(test.code)
			if err != nil {
				t.Fatal(err)
			}
			server := httptest.NewServer(http.HandlerFunc(func(response http.ResponseWriter, request *http.Request) {
				data := json.RawMessage(`{"results":[{"id":"code","type":"code","code":{"rich_text":[{"plain_text":` + string(text) + `}]}}],"has_more":false}`)
				_ = json.NewEncoder(response).Encode(proxyResponse{Status: http.StatusOK, Data: data})
			}))
			defer server.Close()
			client, err := newTestClient(Config{BaseURL: server.URL, APIKey: "key", HTTPClient: server.Client(), RetryLimit: -1})
			if err != nil {
				t.Fatal(err)
			}
			snapshot, err := client.GetNotionPage(context.Background(), "account", NotionResource{ID: "page", Kind: "notion_page"})
			if err != nil {
				t.Fatal(err)
			}
			if snapshot.Markdown != test.markdown {
				t.Fatalf("imported code = %q; want %q", snapshot.Markdown, test.markdown)
			}
		})
	}
}
