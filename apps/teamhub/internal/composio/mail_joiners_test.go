package composio

import "testing"

func TestMailBodyPreservesJoinersInsideWordsAndEmoji(t *testing.T) {
	for _, body := range []string{
		"Please keep \u0645\u06cc\u200c\u0631\u0648\u0645 intact.",
		"Assigned to \U0001f469\u200d\U0001f4bb today.",
		"Status: \U0001f3f3\ufe0f\u200d\U0001f308.",
	} {
		for _, html := range []bool{false, true} {
			input := body
			if html {
				input = "<p>" + body + "</p>"
			}
			if got := PollMailBody(input, html); got != body {
				t.Errorf("PollMailBody(%q, %v) = %q, want %q", input, html, got, body)
			}
		}
	}
}

func TestMailBodyDropsStandaloneJoinerPadding(t *testing.T) {
	for _, input := range []string{
		"\u200c\u200d\u200c",
		"\u200b\u200c \u00a0\u200d\n",
	} {
		if got := pollTextBody(input, false); got != "" {
			t.Errorf("standalone padding remained: %q", got)
		}
	}
}
