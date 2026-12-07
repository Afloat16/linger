package composio

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestNotionDatabasePropertyOrderIsStable(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_ = json.NewEncoder(w).Encode(proxyResponse{Status: http.StatusOK, Data: json.RawMessage(`{"results":[{"id":"row","properties":{
			"Zulu":{"type":"checkbox","checkbox":false},"Alpha":{"type":"checkbox","checkbox":true},
			"Delta":{"type":"checkbox","checkbox":false},"Beta":{"type":"checkbox","checkbox":true}
		}}],"has_more":false}`)})
	}))
	defer server.Close()
	client, err := newTestClient(Config{BaseURL: server.URL, APIKey: "key", HTTPClient: server.Client(), RetryLimit: -1})
	if err != nil {
		t.Fatal(err)
	}
	for range 32 {
		page, err := client.GetNotionDatabase(t.Context(), "account", NotionResource{ID: "database", Kind: "notion_database"})
		if err != nil {
			t.Fatal(err)
		}
		if page.Markdown != "- Alpha: yes · Beta: yes · Delta: no · Zulu: no\n" {
			t.Fatalf("database Markdown = %q", page.Markdown)
		}
	}
}

func TestGitHubProfileFieldOrderIsStable(t *testing.T) {
	identity := GitHubIdentity{UserID: "1", Login: "owner", HTMLURL: "https://github.com/owner", Name: "Owner", Bio: "Builds things", Location: "Earth", Blog: "https://example.com"}
	want := "# GitHub profile\n\n- Login: @owner\n- GitHub user ID: 1\n- Canonical URL: https://github.com/owner\n- Provenance: github_profile\n- Name: Owner\n- Bio (user-provided): Builds things\n- Location (user-provided): Earth\n- Website (user-provided): https://example.com\n"
	for range 32 {
		documents, err := RenderGitHubDocumentsWithLimits(identity, nil, DefaultAppImportLimits())
		if err != nil {
			t.Fatal(err)
		}
		if len(documents) != 1 || string(documents[0].Markdown) != want {
			t.Fatalf("profile Documents = %+v", documents)
		}
	}
}
