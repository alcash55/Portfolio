package githubapi

import (
	"errors"
	"net/http"
	"testing"
)

// The log line is how a dead token gets noticed, so a rate limit must not
// read as one, and a dead token must not read as a rate limit.
func TestCheckStatus_TellsARateLimitFromABadToken(t *testing.T) {
	tests := []struct {
		name   string
		status int
		header map[string]string
		want   error
	}{
		{"200", http.StatusOK, nil, nil},
		{"200 that used the last request", http.StatusOK, map[string]string{"X-RateLimit-Remaining": "0"}, nil},
		{"401", http.StatusUnauthorized, nil, ErrTokenRejected},
		{"401 with the limit also spent", http.StatusUnauthorized, map[string]string{"X-RateLimit-Remaining": "0"}, ErrTokenRejected},
		{"403 with requests left", http.StatusForbidden, map[string]string{"X-RateLimit-Remaining": "4999"}, ErrTokenRejected},
		{"403 with no headers", http.StatusForbidden, nil, ErrTokenRejected},
		{"403 primary limit", http.StatusForbidden, map[string]string{"X-RateLimit-Remaining": "0"}, ErrRateLimited},
		{"403 secondary limit", http.StatusForbidden, map[string]string{"X-RateLimit-Remaining": "4000", "Retry-After": "60"}, ErrRateLimited},
		{"429", http.StatusTooManyRequests, nil, ErrRateLimited},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			resp := &http.Response{StatusCode: tt.status, Header: http.Header{}}
			for k, v := range tt.header {
				resp.Header.Set(k, v)
			}
			err := CheckStatus(resp)
			if !errors.Is(err, tt.want) {
				t.Errorf("CheckStatus(%d, %v) = %v, want %v", tt.status, tt.header, err, tt.want)
			}
		})
	}
}
