package composio

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestNotionDatabasePreservesNumberPrecision(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_ = json.NewEncoder(w).Encode(proxyResponse{Status: http.StatusOK, Data: json.RawMessage(`{"results":[
			{"id":"small","properties":{"Value":{"type":"number","number":0.000000125}}},
			{"id":"precise","properties":{"Value":{"type":"number","number":12.3456789012345}}},
			{"id":"large","properties":{"Value":{"type":"number","number":9007199254740993}}},
			{"id":"exponent","properties":{"Value":{"type":"number","number":1.25e-7}}},
			{"id":"zero","properties":{"Value":{"type":"number","number":0}}},
			{"id":"empty","properties":{"Value":{"type":"number","number":null}}}
		],"has_more":false}`)})
	}))
	defer server.Close()
	client, err := newTestClient(Config{BaseURL: server.URL, APIKey: "key", HTTPClient: server.Client(), RetryLimit: -1})
	if err != nil {
		t.Fatal(err)
	}
	page, err := client.GetNotionDatabase(t.Context(), "account", NotionResource{ID: "database", Kind: "notion_database"})
	if err != nil {
		t.Fatal(err)
	}
	want := "- Value: 0.000000125\n- Value: 12.3456789012345\n- Value: 9007199254740993\n- Value: 1.25e-7\n- Value: 0\n"
	if page.Markdown != want {
		t.Fatalf("database Markdown = %q, want %q", page.Markdown, want)
	}
}
