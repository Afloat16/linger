package composio

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestNotionImportsDatesStatusesAndMultipleSelections(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(response http.ResponseWriter, request *http.Request) {
		_ = json.NewEncoder(response).Encode(proxyResponse{Status: http.StatusOK, Data: json.RawMessage(`{"results":[{"id":"row","properties":{
			"Due":{"type":"date","date":{"start":"2026-12-14","end":"2026-12-16","time_zone":null}},
			"Status":{"type":"status","status":{"name":"In progress"}},
			"Tags":{"type":"multi_select","multi_select":[{"name":"Alpha"},{"name":"Beta"}]}
		}}],"has_more":false}`)})
	}))
	defer server.Close()
	client, err := newTestClient(Config{BaseURL: server.URL, APIKey: "test-key", HTTPClient: server.Client(), RetryLimit: -1})
	if err != nil {
		t.Fatal(err)
	}
	snapshot, err := client.GetNotionDatabase(t.Context(), "notion-account", NotionResource{ID: "database", Kind: "notion_database", Title: "Projects"})
	if err != nil {
		t.Fatal(err)
	}
	want := "- Due: 2026-12-14 to 2026-12-16 · Status: In progress · Tags: Alpha, Beta\n"
	if snapshot.Markdown != want {
		t.Fatalf("snapshot = %q, want %q", snapshot.Markdown, want)
	}
	documents, err := RenderNotionDocumentsWithLimits(NotionIdentity{BotID: "bot", WorkspaceName: "Workspace"}, []NotionSnapshot{snapshot}, DefaultAppImportLimits())
	if err != nil || len(documents) != 1 || !strings.Contains(string(documents[0].Markdown), want) {
		t.Fatalf("import documents = %+v, %v", documents, err)
	}
}

func TestNotionPropertyValuesKeepDateZonesAndEmptyValues(t *testing.T) {
	for _, test := range []struct{ raw, want string }{
		{`{"type":"date","date":{"start":"2026-12-14T09:00:00","end":null,"time_zone":"Asia/Shanghai"}}`, "2026-12-14T09:00:00 [Asia/Shanghai]"},
		{`{"type":"date","date":{"start":"2026-12-14","end":null}}`, "2026-12-14"},
		{`{"type":"date","date":null}`, ""},
		{`{"type":"status","status":null}`, ""},
		{`{"type":"multi_select","multi_select":[]}`, ""},
	} {
		if got := notionPropertyPlain(json.RawMessage(test.raw)); got != test.want {
			t.Errorf("property %s = %q, want %q", test.raw, got, test.want)
		}
	}
}
