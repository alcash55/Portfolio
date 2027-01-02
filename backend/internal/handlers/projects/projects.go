// Package projects implements GET /api/v1/projects: a curated allow-list of
// repos, fetched from the GitHub API and cached for an hour.
package projects

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/alcash55/Portfolio/internal/githubapi"
	"github.com/alcash55/Portfolio/internal/ttlcache"
	"github.com/alcash55/Portfolio/pkg/config"
	"github.com/gin-gonic/gin"
)

// repoOwner is the GitHub account every entry in config.Config.ProjectRepos
// belongs to. The allow-list is curated by hand and every entry is this
// account's, so a per-repo owner field would be dead weight.
const repoOwner = "alcash55"

const (
	defaultBaseURL   = "https://api.github.com"
	cacheTTL         = time.Hour
	githubTimeout    = 10 * time.Second
	notLoadedMessage = "could not load projects"
)

// Project is the contract shape for a single entry in the "projects" array
// of GET /api/v1/projects. The json tags are the wire contract: camelCase,
// with topics always an array and homepage/language always strings, never
// null. The site does not call this endpoint today, so a tag change breaks
// only direct callers.
type Project struct {
	Name        string    `json:"name"`
	Description string    `json:"description"`
	URL         string    `json:"url"`
	Homepage    string    `json:"homepage"`
	Language    string    `json:"language"`
	Stars       int       `json:"stars"`
	Topics      []string  `json:"topics"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

// response is the top-level JSON body for GET /api/v1/projects.
type response struct {
	Projects []Project `json:"projects"`
	Stale    bool      `json:"stale"`
}

// githubRepo is the subset of GitHub's repo API response this handler reads.
// description, homepage, and language are all nullable on GitHub's side.
type githubRepo struct {
	Name            string    `json:"name"`
	Description     *string   `json:"description"`
	HTMLURL         string    `json:"html_url"`
	Homepage        *string   `json:"homepage"`
	Language        *string   `json:"language"`
	StargazersCount int       `json:"stargazers_count"`
	Topics          []string  `json:"topics"`
	UpdatedAt       time.Time `json:"updated_at"`
}

// Handler carries the dependencies GET /api/v1/projects needs.
type Handler struct {
	cfg     config.Config
	client  *http.Client
	baseURL string
	cache   *ttlcache.Cache[[]Project]
	now     func() time.Time
}

// Option configures a Handler beyond its config.Config. Production code
// never needs one; tests use them to point at an httptest fake GitHub server
// and an injected clock instead of the real network and wall-clock time.
type Option func(*Handler)

// WithBaseURL overrides the GitHub API base URL (default
// "https://api.github.com").
func WithBaseURL(url string) Option {
	return func(h *Handler) { h.baseURL = url }
}

// WithHTTPClient overrides the HTTP client used to call GitHub.
func WithHTTPClient(client *http.Client) Option {
	return func(h *Handler) { h.client = client }
}

// WithNow overrides the clock the cache uses for its TTL (default
// time.Now), so tests can advance past the TTL without sleeping.
func WithNow(now func() time.Time) Option {
	return func(h *Handler) { h.now = now }
}

// New builds a projects handler bound to cfg.
func New(cfg config.Config, opts ...Option) *Handler {
	h := &Handler{
		cfg:     cfg,
		client:  &http.Client{Timeout: githubTimeout},
		baseURL: defaultBaseURL,
		now:     time.Now,
	}
	for _, opt := range opts {
		opt(h)
	}
	h.cache = ttlcache.New[[]Project](cacheTTL, h.now)
	return h
}

// GetProjects is the gin.HandlerFunc for GET /api/v1/projects.
func (h *Handler) GetProjects(c *gin.Context) {
	// Deliberately not c.Request.Context(): a refresh triggered by this
	// request may be shared (single-flighted) with other concurrent
	// requests via h.cache, so it must not be canceled just because this
	// particular caller disconnects.
	projects, stale, err := h.cache.Get(func() ([]Project, error) {
		return h.fetchAll(context.Background())
	})
	if err != nil {
		// err is a wrapped internal detail (status codes, dial errors) -
		// never GitHub's response body, and never the token. Log it
		// server-side and return the contract's stable, safe message.
		log.Printf("projects: could not load projects: %v", err)
		c.JSON(http.StatusBadGateway, gin.H{"error": notLoadedMessage})
		return
	}

	if projects == nil {
		projects = []Project{}
	}
	c.JSON(http.StatusOK, response{Projects: projects, Stale: stale})
}

// fetchAll fetches every allow-listed repo concurrently and returns them in
// allow-list order (cfg.ProjectRepos), regardless of which HTTP round-trip
// finishes first.
//
// A repo that fails to fetch (404, timeout, malformed response, ...) is
// logged and skipped rather than failing the whole response - a visitor
// still gets the projects that did load. Only when every repo fails does
// fetchAll return an error, which the cache then either serves as stale data
// (if something was cached before) or surfaces as a 502.
func (h *Handler) fetchAll(ctx context.Context) ([]Project, error) {
	repos := h.cfg.ProjectRepos
	results := make([]Project, len(repos))
	errs := make([]error, len(repos))

	var wg sync.WaitGroup
	for i, name := range repos {
		wg.Add(1)
		go func(i int, name string) {
			defer wg.Done()
			p, err := h.fetchRepo(ctx, name)
			results[i] = p
			errs[i] = err
		}(i, name)
	}
	wg.Wait()

	projects := make([]Project, 0, len(repos))
	for i, err := range errs {
		if err != nil {
			log.Printf("projects: fetching %s/%s: %v", repoOwner, repos[i], err)
			continue
		}
		projects = append(projects, results[i])
	}

	if len(projects) == 0 {
		return nil, fmt.Errorf("could not fetch any of %d configured repo(s)", len(repos))
	}
	return projects, nil
}

// fetchRepo fetches and maps a single repo, sending GH_TOKEN if configured.
// Nothing retries. The error tells a rejected token from a rate limit in the
// log while the cache serves the last good list. The returned
// error never contains the token, only the HTTP status or a transport error.
func (h *Handler) fetchRepo(ctx context.Context, name string) (Project, error) {
	url := fmt.Sprintf("%s/repos/%s/%s", h.baseURL, repoOwner, name)

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return Project{}, fmt.Errorf("building request: %w", err)
	}
	githubapi.SetHeaders(req, githubapi.AcceptJSON, h.cfg.GHToken)

	resp, err := h.client.Do(req)
	if err != nil {
		return Project{}, fmt.Errorf("request failed: %w", err)
	}
	defer resp.Body.Close()

	if err := githubapi.CheckStatus(resp); err != nil {
		return Project{}, err
	}

	var repo githubRepo
	if err := json.NewDecoder(resp.Body).Decode(&repo); err != nil {
		return Project{}, fmt.Errorf("decoding response: %w", err)
	}

	return toProject(repo), nil
}

// toProject maps a githubRepo onto the contract's Project shape: GitHub's
// null description/homepage/language become "", and a null topics array
// becomes [], never null, so the frontend needs no null checks.
func toProject(r githubRepo) Project {
	p := Project{
		Name:      r.Name,
		URL:       r.HTMLURL,
		Stars:     r.StargazersCount,
		Topics:    r.Topics,
		UpdatedAt: r.UpdatedAt,
	}
	if r.Description != nil {
		p.Description = *r.Description
	}
	if r.Homepage != nil {
		p.Homepage = *r.Homepage
	}
	if r.Language != nil {
		p.Language = *r.Language
	}
	if p.Topics == nil {
		p.Topics = []string{}
	}
	return p
}
