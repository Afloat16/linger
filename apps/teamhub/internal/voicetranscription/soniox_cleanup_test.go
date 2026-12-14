package voicetranscription

import (
	"context"
	"errors"
	"io"
	"net/http"
	"reflect"
	"strings"
	"testing"
)

func TestSonioxReleasesTerminalArchiveResources(t *testing.T) {
	for _, test := range []struct {
		name          string
		status        string
		transcriptErr bool
		cancelRead    bool
		cleanupStatus int
		wantErr       error
	}{
		{"completed", "completed", false, false, http.StatusNoContent, nil},
		{"failed", "error", false, false, http.StatusNoContent, ErrProviderFailure},
		{"transcript unavailable", "completed", true, false, http.StatusNoContent, ErrProviderFailure},
		{"transcript cancelled", "completed", false, true, http.StatusNoContent, ErrProviderTimeout},
		{"cleanup unavailable", "completed", false, false, http.StatusServiceUnavailable, nil},
	} {
		t.Run(test.name, func(t *testing.T) {
			ctx, cancel := context.WithCancel(t.Context())
			defer cancel()
			var deleted []string
			client := &http.Client{Transport: roundTripFunc(func(request *http.Request) (*http.Response, error) {
				status, body := http.StatusOK, `{}`
				if request.Method == http.MethodDelete {
					deleted = append(deleted, request.URL.Path)
					if _, ok := request.Context().Deadline(); !ok {
						t.Error("cleanup request has no deadline")
					}
					if err := request.Context().Err(); err != nil {
						t.Errorf("cleanup inherited caller cancellation: %v", err)
					}
					status, body = test.cleanupStatus, ""
				} else {
					switch request.URL.Path {
					case "/v1/files":
						body = `{"id":"file-1"}`
					case "/v1/transcriptions":
						body = `{"id":"transcription-1"}`
					case "/v1/transcriptions/transcription-1":
						body = `{"status":"` + test.status + `"}`
					case "/v1/transcriptions/transcription-1/transcript":
						if test.cancelRead {
							cancel()
							return nil, context.Canceled
						}
						body = `{"text":"Ready","tokens":[]}`
						if test.transcriptErr {
							status = http.StatusServiceUnavailable
						}
					default:
						t.Fatalf("unexpected request %s %s", request.Method, request.URL.Path)
					}
				}
				return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(body)), Header: http.Header{}, Request: request}, nil
			})}
			adapter, err := NewSonioxTranscriber(SonioxConfig{APIKey: "test-key", HTTPClient: client})
			if err != nil {
				t.Fatal(err)
			}
			segments, err := adapter.TranscribeArchivePCM(ctx, make([]byte, 3200))
			if !errors.Is(err, test.wantErr) {
				t.Fatalf("transcription error = %v, want %v", err, test.wantErr)
			}
			if err == nil && (len(segments) != 1 || segments[0].Text != "Ready") {
				t.Fatalf("completed transcript changed during cleanup: %#v", segments)
			}
			if want := []string{"/v1/transcriptions/transcription-1", "/v1/files/file-1"}; !reflect.DeepEqual(deleted, want) {
				t.Fatalf("deleted = %#v, want %#v", deleted, want)
			}
		})
	}
}

func TestSonioxLeavesUnconfirmedTranscriptionResources(t *testing.T) {
	var deleted bool
	client := &http.Client{Transport: roundTripFunc(func(request *http.Request) (*http.Response, error) {
		if request.Method == http.MethodDelete {
			deleted = true
		}
		body := `{"id":"file-1"}`
		switch request.URL.Path {
		case "/v1/transcriptions":
			body = `{"id":"transcription-1"}`
		case "/v1/transcriptions/transcription-1":
			return nil, context.Canceled
		}
		return &http.Response{StatusCode: http.StatusOK, Body: io.NopCloser(strings.NewReader(body)), Header: http.Header{}, Request: request}, nil
	})}
	adapter, err := NewSonioxTranscriber(SonioxConfig{APIKey: "test-key", HTTPClient: client})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = adapter.TranscribeArchivePCM(t.Context(), make([]byte, 3200)); !errors.Is(err, ErrProviderTimeout) || deleted {
		t.Fatalf("unconfirmed work was deleted=%v, error=%v", deleted, err)
	}
}
