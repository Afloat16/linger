package composio

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/simplexai-labs/linger/apps/teamhub/internal/emailevidence"
)

func TestAuthoredMailKeepsNonSignatureDashSeparators(t *testing.T) {
	for _, test := range []struct {
		name, mime, body, want string
	}{
		{"bare dashes", "text/plain", "First section\n--\nSecond section", "First section\n--\nSecond section"},
		{"tab after dashes", "text/plain", "First section\n--\t\nSecond section", "First section\n--\nSecond section"},
		{"multiple spaces", "text/plain", "First section\n--  \nSecond section", "First section\n--\nSecond section"},
		{"HTML bare dashes", "text/html", "<p>First section</p><p>--</p><p>Second section</p>", "First section\n--\nSecond section"},
		{"plain signature", "text/plain", "First section\n-- \nSignature", "First section"},
		{"HTML signature", "text/html", "<p>First section</p><p>-- </p><p>Signature</p>", "First section"},
	} {
		t.Run(test.name, func(t *testing.T) {
			got, err := authoredBody(authoredTestPart(test.mime, test.body), 1024)
			if err != nil || got != test.want {
				t.Fatalf("authoredBody = %q, %v; want %q", got, err, test.want)
			}
		})
	}
}

func TestImportedMailRetainsEvidenceAfterDashSeparator(t *testing.T) {
	client := &Client{maxBodyBytes: 64 << 10, maxThreadBytes: 256 << 10}
	body := "Project status\n--\nThe revised deadline is Friday."
	message := importMessage("sections", []string{"SENT"}, map[string]string{"From": "Owner <owner@example.test>"}, body)
	document, err := client.renderImportedMail("gmail", message)
	if err != nil {
		t.Fatal(err)
	}
	var evidence []emailevidence.MessageInput
	if err := json.Unmarshal(document.InsightEvidence, &evidence); err != nil {
		t.Fatal(err)
	}
	if len(evidence) != 1 || evidence[0].Body != body || !strings.Contains(authoredProfileSections(string(document.ProfileMarkdown)), body) {
		t.Fatalf("authored content lost: profile=%q evidence=%s", document.ProfileMarkdown, document.InsightEvidence)
	}
}
