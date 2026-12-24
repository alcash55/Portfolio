// Package githubapi holds the request headers and status handling every
// handler that calls GitHub shares.
package githubapi

import (
	"errors"
	"fmt"
	"net/http"
)

// UserAgent identifies this service to GitHub, which rejects requests that
// send no User-Agent at all.
const UserAgent = "alcash55-portfolio-backend"

// Accept values for the two kinds of GitHub response this service reads.
const (
	AcceptJSON   = "application/vnd.github+json"
	AcceptBinary = "application/octet-stream"
)

// ErrTokenRejected marks a 401 or 403: the token is missing a scope, expired
// or revoked. Handlers do not retry without it, so the log names the cause.
var ErrTokenRejected = errors.New("GitHub rejected the token")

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

// CheckStatus returns nil for a 200 and an error naming the status for
// anything else. GitHub's error body is never read into the error, since
// errors reach the logs.
func CheckStatus(resp *http.Response) error {
	switch resp.StatusCode {
	case http.StatusOK:
		return nil
	case http.StatusUnauthorized, http.StatusForbidden:
		return fmt.Errorf("%w (status %d)", ErrTokenRejected, resp.StatusCode)
	default:
		return fmt.Errorf("unexpected status %d", resp.StatusCode)
	}
}
