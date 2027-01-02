// Package githubapi holds the request headers and status handling every
// handler that calls GitHub shares.
package githubapi

import (
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"
)

// UserAgent identifies this service to GitHub, which rejects requests that
// send no User-Agent at all.
const UserAgent = "alcash55-portfolio-backend"

// Accept values for the two kinds of GitHub response this service reads.
const (
	AcceptJSON   = "application/vnd.github+json"
	AcceptBinary = "application/octet-stream"
)

// ErrTokenRejected marks a 401, or a 403 with no sign of a rate limit.
// Handlers do not retry without the token, so the log names the cause.
var ErrTokenRejected = errors.New("GitHub rejected the token: it is expired, revoked or missing a scope")

// ErrRateLimited marks a request GitHub refused for its rate limit. The token
// is fine and the next refresh can succeed.
var ErrRateLimited = errors.New("GitHub rate limit reached")

// SetHeaders sets Accept, User-Agent and, when token is not empty,
// Authorization. An empty token sends no Authorization header at all, since
// GitHub rejects an empty bearer token but serves public data without one.
func SetHeaders(req *http.Request, accept, token string) {
	if accept != "" {
		req.Header.Set("Accept", accept)
	}
	req.Header.Set("User-Agent", UserAgent)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
}

// Do sends a release-asset request. GitHub redirects a download to a storage
// URL whose query is a signed credential, and the *url.Error from a failed
// request quotes that URL. Errors reach the logs, so the query is cut off.
func Do(client *http.Client, req *http.Request) (*http.Response, error) {
	resp, err := client.Do(req)
	if urlErr, ok := errors.AsType[*url.Error](err); ok {
		urlErr.URL, _, _ = strings.Cut(urlErr.URL, "?")
	}
	return resp, err
}

// CheckStatus returns nil for a 200 and an error naming the status for
// anything else. GitHub's error body is never read into the error, since
// errors reach the logs.
func CheckStatus(resp *http.Response) error {
	switch resp.StatusCode {
	case http.StatusOK:
		return nil
	case http.StatusTooManyRequests:
		return fmt.Errorf("%w (status %d)", ErrRateLimited, resp.StatusCode)
	case http.StatusForbidden:
		if rateLimited(resp.Header) {
			return fmt.Errorf("%w (status %d)", ErrRateLimited, resp.StatusCode)
		}
		return fmt.Errorf("%w (status %d)", ErrTokenRejected, resp.StatusCode)
	case http.StatusUnauthorized:
		return fmt.Errorf("%w (status %d)", ErrTokenRejected, resp.StatusCode)
	default:
		return fmt.Errorf("unexpected status %d", resp.StatusCode)
	}
}

// rateLimited tells a rate-limit 403 from a permission one. GitHub sends
// X-RateLimit-Remaining: 0 for the hourly limit and Retry-After for the
// secondary one.
func rateLimited(h http.Header) bool {
	return h.Get("X-RateLimit-Remaining") == "0" || h.Get("Retry-After") != ""
}
