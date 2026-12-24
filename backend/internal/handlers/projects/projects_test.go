package projects

import (
	"bytes"
	"encoding/json"
	"log"
	"net/http"
	"net/http/httptest"
	"path"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/alcash55/Portfolio/pkg/config"
	"github.com/gin-gonic/gin"
)

func init() {
	gin.SetMode(gin.TestMode)
}

// --- test fixtures and helpers ---

// fakeClock lets tests move the cache's TTL clock forward deterministically
// instead of sleeping, matching internal/ratelimit's pattern.
type fakeClock struct {
	mu  sync.Mutex
	now time.Time
}

func newFakeClock(start time.Time) *fakeClock {
	return &fakeClock{now: start}
}

func (c *fakeClock) Now() time.Time {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.now
}

func (c *fakeClock) Advance(d time.Duration) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.now = c.now.Add(d)
}

// repoFixture describes how a fake GitHub server should respond for one repo
// name.
type repoFixture struct {
	status int // defaults to http.StatusOK when zero
	body   githubRepo
}

// newFakeGitHub builds an httptest server that serves fixtures keyed by repo
// name (the last path segment of /repos/{owner}/{name}), and returns a
// counter of total requests received across all repos.
func newFakeGitHub(t *testing.T, fixtures map[string]repoFixture) (*httptest.Server, *int32) {
	t.Helper()
	var calls int32

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&calls, 1)

		if got := r.Header.Get("User-Agent"); got == "" {
			t.Errorf("fake GitHub: request for %s missing User-Agent header (GitHub requires one)", r.URL.Path)
		}
		if got, want := r.Header.Get("Accept"), "application/vnd.github+json"; got != want {
			t.Errorf("fake GitHub: request for %s Accept header = %q, want %q", r.URL.Path, got, want)
		}

		name := path.Base(r.URL.Path)
		fx, ok := fixtures[name]
		if !ok {
			t.Fatalf("fake GitHub: unexpected request for repo %q (path %s)", name, r.URL.Path)
		}

		status := fx.status
		if status == 0 {
			status = http.StatusOK
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		if status == http.StatusOK {
			if err := json.NewEncoder(w).Encode(fx.body); err != nil {
				t.Fatalf("fake GitHub: encoding response for %s: %v", name, err)
			}
		}
	}))
	return server, &calls
}

// newTestRouter wires GetProjects into a real gin router, matching how
// contact_test.go tests its handler.
func newTestRouter(h *Handler) *gin.Engine {
	r := gin.New()
	r.GET("/api/v1/projects", h.GetProjects)
	return r
}

func getProjects(t *testing.T, router *gin.Engine) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, "/api/v1/projects", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	return rec
}

func decodeResponse(t *testing.T, rec *httptest.ResponseRecorder) response {
	t.Helper()
	var resp response
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("decoding response body: %v\nbody: %s", err, rec.Body.String())
	}
	return resp
}

// --- happy path & shape ---

// TestGetProjects_OrderMatchesAllowListNotResponseOrder pins the contract's
// ordering rule: the response order comes from cfg.ProjectRepos, not from
// whichever repo's HTTP round-trip happens to finish first. The fake server
// is deliberately wired (via channels, not sleeps) to finish requests in the
// reverse of allow-list order.
func TestGetProjects_OrderMatchesAllowListNotResponseOrder(t *testing.T) {
	bServed := make(chan struct{})
	cServed := make(chan struct{})

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name := path.Base(r.URL.Path)
		switch name {
		case "Repo-A":
			<-bServed // A waits for B
		case "Repo-B":
			<-cServed // B waits for C
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(githubRepo{Name: name, HTMLURL: "https://github.com/alcash55/" + name})

		switch name {
		case "Repo-B":
			close(bServed)
		case "Repo-C":
			close(cServed)
		}
	}))
	defer server.Close()

	cfg := config.Config{ProjectRepos: []string{"Repo-A", "Repo-B", "Repo-C"}}
	h := New(cfg, WithBaseURL(server.URL))
	router := newTestRouter(h)

	rec := getProjects(t, router)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /api/v1/projects: status = %d, want %d; body: %s", rec.Code, http.StatusOK, rec.Body.String())
	}

	resp := decodeResponse(t, rec)
	var gotNames []string
	for _, p := range resp.Projects {
		gotNames = append(gotNames, p.Name)
	}
	want := []string{"Repo-A", "Repo-B", "Repo-C"}
	if !equalStrings(gotNames, want) {
		t.Errorf("response project order = %v, want %v (allow-list order, despite C completing first, then B, then A)", gotNames, want)
	}
}

// captureLog redirects the standard logger's output into a buffer for the
// duration of the test, restoring the previous output and flags on cleanup.
// This package logs through the standard "log" package (see log.Printf
// calls in projects.go), so this is the only way to assert on what got
// logged and how many times.
func captureLog(t *testing.T) *bytes.Buffer {
	t.Helper()
	var buf bytes.Buffer
	prevOutput := log.Writer()
	prevFlags := log.Flags()
	log.SetOutput(&buf)
	log.SetFlags(0)
	t.Cleanup(func() {
		log.SetOutput(prevOutput)
		log.SetFlags(prevFlags)
	})
	return &buf
}

func equalStrings(a, b []string) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

// TestGetProjects_NullFieldsBecomeContractDefaults proves GitHub's null
// description/homepage/language become "" and a null topics array becomes
// [], never null, because the frontend reads them without null checks.
func TestGetProjects_NullFieldsBecomeContractDefaults(t *testing.T) {
	server, _ := newFakeGitHub(t, map[string]repoFixture{
		"Little-Town": {body: githubRepo{
			Name:            "Little-Town",
			HTMLURL:         "https://github.com/alcash55/Little-Town",
			Description:     nil,
			Homepage:        nil,
			Language:        nil,
			Topics:          nil,
			StargazersCount: 3,
			UpdatedAt:       time.Date(2026, 8, 1, 12, 0, 0, 0, time.UTC),
		}},
	})
	defer server.Close()

	cfg := config.Config{ProjectRepos: []string{"Little-Town"}}
	h := New(cfg, WithBaseURL(server.URL))
	router := newTestRouter(h)

	rec := getProjects(t, router)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d; body: %s", rec.Code, http.StatusOK, rec.Body.String())
	}

	// Assert against the raw JSON, not just the decoded struct, so a
	// null-vs-omitted regression in the JSON tags would actually be caught.
	body := rec.Body.String()
	for _, want := range []string{`"description":""`, `"homepage":""`, `"language":""`, `"topics":[]`} {
		if !strings.Contains(body, want) {
			t.Errorf("response body does not contain %q (null-from-GitHub fields must become contract defaults, never null) - got: %s", want, body)
		}
	}

	resp := decodeResponse(t, rec)
	if resp.Projects[0].Topics == nil {
		t.Error("resp.Projects[0].Topics is nil, want a non-nil empty slice")
	}
}

// TestToProject_NonNullFieldsMapToCorrectFields proves each of
// Description, Homepage, and Language lands in its own response field, not
// one of the other two. Every fixture above either omits these three
// fields or sets them to nil, so nothing before this test exercised the
// three true-branches in toProject - a copy-paste slip during a refactor
// (say, p.Description = *r.Homepage) would compile, pass every other test
// in this file, and still ship. The three values are deliberately distinct
// strings so a swap between any pair shows up as a failure here.
func TestToProject_NonNullFieldsMapToCorrectFields(t *testing.T) {
	description := "a small tool for tracking houseplants"
	homepage := "https://example.com/plant-tracker"
	language := "Go"

	repo := githubRepo{
		Name:            "Plant-Tracker",
		Description:     &description,
		HTMLURL:         "https://github.com/alcash55/Plant-Tracker",
		Homepage:        &homepage,
		Language:        &language,
		StargazersCount: 42,
		Topics:          []string{"cli", "tooling"},
		UpdatedAt:       time.Date(2026, 6, 15, 9, 30, 0, 0, time.UTC),
	}

	got := toProject(repo)

	if got.Description != description {
		t.Errorf("toProject(%+v).Description = %q, want %q", repo, got.Description, description)
	}
	if got.Homepage != homepage {
		t.Errorf("toProject(%+v).Homepage = %q, want %q", repo, got.Homepage, homepage)
	}
	if got.Language != language {
		t.Errorf("toProject(%+v).Language = %q, want %q", repo, got.Language, language)
	}
	if got.Name != repo.Name {
		t.Errorf("toProject(%+v).Name = %q, want %q", repo, got.Name, repo.Name)
	}
	if got.URL != repo.HTMLURL {
		t.Errorf("toProject(%+v).URL = %q, want %q", repo, got.URL, repo.HTMLURL)
	}
	if got.Stars != repo.StargazersCount {
		t.Errorf("toProject(%+v).Stars = %d, want %d", repo, got.Stars, repo.StargazersCount)
	}
	if !got.UpdatedAt.Equal(repo.UpdatedAt) {
		t.Errorf("toProject(%+v).UpdatedAt = %v, want %v", repo, got.UpdatedAt, repo.UpdatedAt)
	}
	if !equalStrings(got.Topics, repo.Topics) {
		t.Errorf("toProject(%+v).Topics = %v, want %v", repo, got.Topics, repo.Topics)
	}
}

// --- caching ---

func fixture(name string) repoFixture {
	return repoFixture{body: githubRepo{
		Name:      name,
		HTMLURL:   "https://github.com/alcash55/" + name,
		UpdatedAt: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
	}}
}

// TestGetProjects_CacheHit_NoAdditionalUpstreamCalls proves a second request
// within the TTL is served entirely from cache: zero additional upstream
// calls.
func TestGetProjects_CacheHit_NoAdditionalUpstreamCalls(t *testing.T) {
	server, calls := newFakeGitHub(t, map[string]repoFixture{
		"Little-Town": fixture("Little-Town"),
		"Portfolio":   fixture("Portfolio"),
	})
	defer server.Close()

	clock := newFakeClock(time.Now())
	cfg := config.Config{ProjectRepos: []string{"Little-Town", "Portfolio"}}
	h := New(cfg, WithBaseURL(server.URL), WithNow(clock.Now))
	router := newTestRouter(h)

	rec1 := getProjects(t, router)
	if rec1.Code != http.StatusOK {
		t.Fatalf("first request: status = %d, want %d; body: %s", rec1.Code, http.StatusOK, rec1.Body.String())
	}
	if got := atomic.LoadInt32(calls); got != 2 {
		t.Fatalf("upstream calls after first request: got %d, want 2 (one per repo)", got)
	}

	rec2 := getProjects(t, router)
	if rec2.Code != http.StatusOK {
		t.Fatalf("second request: status = %d, want %d; body: %s", rec2.Code, http.StatusOK, rec2.Body.String())
	}
	if got := atomic.LoadInt32(calls); got != 2 {
		t.Errorf("upstream calls after second (within-TTL) request: got %d, want still 2 (cache hit, zero additional upstream calls)", got)
	}
	if rec1.Body.String() != rec2.Body.String() {
		t.Errorf("cache hit returned different body than the original fetch:\nfirst:  %s\nsecond: %s", rec1.Body.String(), rec2.Body.String())
	}
}

// TestGetProjects_CacheExpiry_Refetches proves that once the injected clock
// advances past the TTL, the next request triggers a fresh upstream fetch.
func TestGetProjects_CacheExpiry_Refetches(t *testing.T) {
	server, calls := newFakeGitHub(t, map[string]repoFixture{
		"Little-Town": fixture("Little-Town"),
	})
	defer server.Close()

	clock := newFakeClock(time.Now())
	cfg := config.Config{ProjectRepos: []string{"Little-Town"}}
	h := New(cfg, WithBaseURL(server.URL), WithNow(clock.Now))
	router := newTestRouter(h)

	getProjects(t, router)
	if got := atomic.LoadInt32(calls); got != 1 {
		t.Fatalf("upstream calls after first request: got %d, want 1", got)
	}

	// Still within the 1h TTL: no refetch.
	clock.Advance(59 * time.Minute)
	getProjects(t, router)
	if got := atomic.LoadInt32(calls); got != 1 {
		t.Fatalf("upstream calls after advancing 59m (TTL=1h): got %d, want still 1", got)
	}

	// Past the TTL: refetch.
	clock.Advance(2 * time.Minute)
	rec := getProjects(t, router)
	if rec.Code != http.StatusOK {
		t.Fatalf("request after TTL expiry: status = %d, want %d; body: %s", rec.Code, http.StatusOK, rec.Body.String())
	}
	if got := atomic.LoadInt32(calls); got != 2 {
		t.Errorf("upstream calls after advancing past the 1h TTL: got %d, want 2 (a fresh fetch should have happened)", got)
	}
}

// TestGetProjects_SingleFlight_ColdCache drives many concurrent requests at
// a cold cache and proves they collapse onto exactly one upstream fetch per
// repo, not one per concurrent HTTP request. The fake server blocks every
// response on a gate so all callers are guaranteed to overlap while the
// leader's fetch is in flight, forcing the follower-wait path to actually
// run rather than the test passing vacuously.
func TestGetProjects_SingleFlight_ColdCache(t *testing.T) {
	const concurrency = 20
	gate := make(chan struct{})
	var calls int32

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&calls, 1)
		<-gate
		name := path.Base(r.URL.Path)
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(githubRepo{Name: name, HTMLURL: "https://github.com/alcash55/" + name})
	}))
	defer server.Close()

	cfg := config.Config{ProjectRepos: []string{"Little-Town", "Portfolio"}}
	h := New(cfg, WithBaseURL(server.URL))
	router := newTestRouter(h)

	var wg sync.WaitGroup
	recs := make([]*httptest.ResponseRecorder, concurrency)
	for i := 0; i < concurrency; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			recs[i] = getProjects(t, router)
		}(i)
	}

	// Give every goroutine a chance to reach the fake server and block on
	// the gate before releasing it, so the single-flight follower path is
	// actually exercised rather than requests running one at a time.
	deadline := time.After(2 * time.Second)
	for {
		if atomic.LoadInt32(&calls) >= 2 { // one per repo is enough to know the leader is mid-flight
			break
		}
		select {
		case <-deadline:
			t.Fatal("timed out waiting for the leader's upstream requests to start")
		case <-time.After(time.Millisecond):
		}
	}
	close(gate)
	wg.Wait()

	for i, rec := range recs {
		if rec.Code != http.StatusOK {
			t.Errorf("concurrent request #%d: status = %d, want %d; body: %s", i, rec.Code, http.StatusOK, rec.Body.String())
		}
	}
	if got := atomic.LoadInt32(&calls); got != 2 {
		t.Errorf("upstream calls after %d concurrent cold-cache requests: got %d, want 2 (one per repo, single-flighted across all %d callers)", concurrency, got, concurrency)
	}
}

// TestGetProjects_StaleOnFailure primes the cache with a good fetch, expires
// it, then makes the upstream fail entirely, and asserts the handler serves
// the old data with stale:true rather than a 502 - old data beats no data.
func TestGetProjects_StaleOnFailure(t *testing.T) {
	var fail atomic.Bool
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if fail.Load() {
			w.WriteHeader(http.StatusInternalServerError)
			return
		}
		name := path.Base(r.URL.Path)
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(githubRepo{Name: name, HTMLURL: "https://github.com/alcash55/" + name, StargazersCount: 7})
	}))
	defer server.Close()

	clock := newFakeClock(time.Now())
	cfg := config.Config{ProjectRepos: []string{"Little-Town"}}
	h := New(cfg, WithBaseURL(server.URL), WithNow(clock.Now))
	router := newTestRouter(h)

	primeRec := getProjects(t, router)
	if primeRec.Code != http.StatusOK {
		t.Fatalf("priming request: status = %d, want %d; body: %s", primeRec.Code, http.StatusOK, primeRec.Body.String())
	}
	primed := decodeResponse(t, primeRec)
	if primed.Stale {
		t.Fatalf("priming request: stale = true, want false")
	}

	clock.Advance(2 * time.Hour) // past the 1h TTL
	fail.Store(true)

	rec := getProjects(t, router)
	if rec.Code != http.StatusOK {
		t.Fatalf("request with expired cache + failing upstream: status = %d, want %d (stale data, not 502); body: %s", rec.Code, http.StatusOK, rec.Body.String())
	}

	resp := decodeResponse(t, rec)
	if !resp.Stale {
		t.Errorf("request with expired cache + failing upstream: stale = false, want true")
	}
	if len(resp.Projects) != 1 || resp.Projects[0].Stars != 7 {
		t.Errorf("request with expired cache + failing upstream: projects = %+v, want the previously-cached data (stars=7) served as-is", resp.Projects)
	}
}

// TestGetProjects_ColdCacheUpstream401 pins today's real production state:
// GH_TOKEN is dead, so every repo request comes back 401. With nothing ever
// cached, that must surface as 502 with the stable error body - and the
// token must never appear anywhere in the response.
func TestGetProjects_ColdCacheUpstream401(t *testing.T) {
	const token = "ghp_definitelyASecretToken"
	server, _ := newFakeGitHub(t, map[string]repoFixture{
		"Little-Town": {status: http.StatusUnauthorized},
		"Portfolio":   {status: http.StatusUnauthorized},
	})
	defer server.Close()

	cfg := config.Config{ProjectRepos: []string{"Little-Town", "Portfolio"}, GHToken: token}
	h := New(cfg, WithBaseURL(server.URL))
	router := newTestRouter(h)

	rec := getProjects(t, router)

	if rec.Code != http.StatusBadGateway {
		t.Fatalf("cold cache + 401 from every repo: status = %d, want %d; body: %s", rec.Code, http.StatusBadGateway, rec.Body.String())
	}
	const wantBody = `{"error":"could not load projects"}`
	if got := rec.Body.String(); got != wantBody {
		t.Errorf("cold cache + 401 from every repo: body = %q, want %q", got, wantBody)
	}
	if strings.Contains(rec.Body.String(), token) {
		t.Errorf("cold cache + 401 from every repo: response body leaked the GH_TOKEN value. Got: %s", rec.Body.String())
	}
}

// TestGetProjects_OneRepo404_SkipsThatRepo pins the behavior for a single bad
// repo in the allow-list: skip it and serve everything that did load, in
// allow-list order, rather than failing the whole response. Partial data beats none, matching the stale-on-failure
// philosophy elsewhere in this handler.
func TestGetProjects_OneRepo404_SkipsThatRepo(t *testing.T) {
	server, _ := newFakeGitHub(t, map[string]repoFixture{
		"Little-Town":  fixture("Little-Town"),
		"Deleted-Repo": {status: http.StatusNotFound},
		"Portfolio":    fixture("Portfolio"),
	})
	defer server.Close()

	cfg := config.Config{ProjectRepos: []string{"Little-Town", "Deleted-Repo", "Portfolio"}}
	h := New(cfg, WithBaseURL(server.URL))
	router := newTestRouter(h)

	rec := getProjects(t, router)
	if rec.Code != http.StatusOK {
		t.Fatalf("one repo 404s, others succeed: status = %d, want %d (partial success, not a failed response); body: %s", rec.Code, http.StatusOK, rec.Body.String())
	}

	resp := decodeResponse(t, rec)
	var gotNames []string
	for _, p := range resp.Projects {
		gotNames = append(gotNames, p.Name)
	}
	want := []string{"Little-Town", "Portfolio"}
	if !equalStrings(gotNames, want) {
		t.Errorf("one repo 404s: projects = %v, want %v (the 404ing repo skipped, remaining repos in allow-list order)", gotNames, want)
	}
	if resp.Stale {
		t.Errorf("one repo 404s, others succeed: stale = true, want false (this is a successful fresh fetch, just a partial one)")
	}
}

// --- Authorization header ---

// TestGetProjects_AuthorizationHeader pins the rule that the header is sent
// only when the token is non-empty, and absent entirely (not merely empty)
// when it is -- GitHub rejects an empty bearer outright, while omitting the
// header is a valid unauthenticated request.
func TestGetProjects_AuthorizationHeader(t *testing.T) {
	t.Run("token configured", func(t *testing.T) {
		var gotHeader string
		var headerPresent bool
		server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			gotHeader = r.Header.Get("Authorization")
			_, headerPresent = r.Header["Authorization"]
			json.NewEncoder(w).Encode(githubRepo{Name: "Little-Town", HTMLURL: "https://github.com/alcash55/Little-Town"})
		}))
		defer server.Close()

		cfg := config.Config{ProjectRepos: []string{"Little-Town"}, GHToken: "sekrit-token"}
		h := New(cfg, WithBaseURL(server.URL))
		router := newTestRouter(h)

		rec := getProjects(t, router)
		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d; body: %s", rec.Code, http.StatusOK, rec.Body.String())
		}
		if !headerPresent {
			t.Fatal("Authorization header absent, want present when GHToken is configured")
		}
		if want := "Bearer sekrit-token"; gotHeader != want {
			t.Errorf("Authorization header = %q, want %q", gotHeader, want)
		}
	})

	t.Run("token empty", func(t *testing.T) {
		var headerPresent bool
		server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			_, headerPresent = r.Header["Authorization"]
			json.NewEncoder(w).Encode(githubRepo{Name: "Little-Town", HTMLURL: "https://github.com/alcash55/Little-Town"})
		}))
		defer server.Close()

		cfg := config.Config{ProjectRepos: []string{"Little-Town"}, GHToken: ""}
		h := New(cfg, WithBaseURL(server.URL))
		router := newTestRouter(h)

		rec := getProjects(t, router)
		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d; body: %s", rec.Code, http.StatusOK, rec.Body.String())
		}
		if headerPresent {
			t.Error("Authorization header present with an empty GHToken, want it entirely absent (an empty bearer token is rejected by GitHub, whereas no header is a valid unauthenticated request)")
		}
	})
}

// TestGetProjects_HungUpstreamDoesNotHangTheEndpoint proves a hung repo
// request eventually resolves with a 502 rather than blocking the response
// indefinitely, thanks to the client's timeout.
func TestGetProjects_HungUpstreamDoesNotHangTheEndpoint(t *testing.T) {
	const clientTimeout = 20 * time.Millisecond
	// The handler blocks until the test ends. release is closed before
	// server.Close runs (defers run last-in first-out), since Close waits
	// for in-flight handlers.
	release := make(chan struct{})
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		<-release
	}))
	defer server.Close()
	defer close(release)

	cfg := config.Config{ProjectRepos: []string{"Little-Town"}}
	h := New(cfg, WithBaseURL(server.URL), WithHTTPClient(&http.Client{Timeout: clientTimeout}))
	router := newTestRouter(h)

	done := make(chan *httptest.ResponseRecorder, 1)
	go func() { done <- getProjects(t, router) }()

	select {
	case rec := <-done:
		if rec.Code != http.StatusBadGateway {
			t.Errorf("hung upstream: status = %d, want %d; body: %s", rec.Code, http.StatusBadGateway, rec.Body.String())
		}
	case <-time.After(2 * time.Second):
		t.Fatal("GetProjects did not return within 2s of a hung upstream - the client timeout did not bound the request")
	}
}

// TestGetProjects_FetchesReposConcurrently proves the repo fetches overlap.
// The fake server holds every request until all of them have arrived, so a
// sequential fetch never gets past the first repo and the test fails on
// the arrival deadline instead of on a wall-clock budget.
func TestGetProjects_FetchesReposConcurrently(t *testing.T) {
	repos := []string{"Repo-A", "Repo-B", "Repo-C", "Repo-D"}
	var arrived atomic.Int32
	allArrived := make(chan struct{})

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if arrived.Add(1) == int32(len(repos)) {
			close(allArrived)
		}
		select {
		case <-allArrived:
		case <-time.After(5 * time.Second):
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		name := path.Base(r.URL.Path)
		json.NewEncoder(w).Encode(githubRepo{Name: name, HTMLURL: "https://github.com/alcash55/" + name})
	}))
	defer server.Close()

	h := New(config.Config{ProjectRepos: repos}, WithBaseURL(server.URL), WithHTTPClient(&http.Client{Timeout: 10 * time.Second}))
	rec := getProjects(t, newTestRouter(h))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d; body: %s", rec.Code, http.StatusOK, rec.Body.String())
	}
	if got := len(decodeResponse(t, rec).Projects); got != len(repos) {
		t.Errorf("got %d projects, want %d: only %d of %d requests were in flight together, so the fetches ran sequentially", got, len(repos), arrived.Load(), len(repos))
	}
}

// --- a rejected token ---
//
// A 401 or 403 means GH_TOKEN is dead. The handler does not retry without
// it, because an anonymous fallback hides the dead token until the 60/hr
// anonymous limit runs out. The log names the cause and the cache serves
// the last good list.

func TestGetProjects_RejectedTokenIsNotRetriedAndIsLogged(t *testing.T) {
	for _, status := range []int{http.StatusUnauthorized, http.StatusForbidden} {
		t.Run(http.StatusText(status), func(t *testing.T) {
			logs := captureLog(t)
			var calls, unauthed atomic.Int32
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				calls.Add(1)
				if r.Header.Get("Authorization") == "" {
					unauthed.Add(1)
				}
				w.WriteHeader(status)
			}))
			defer server.Close()

			cfg := config.Config{ProjectRepos: []string{"Little-Town"}, GHToken: "stale-token"}
			rec := getProjects(t, newTestRouter(New(cfg, WithBaseURL(server.URL))))

			if rec.Code != http.StatusBadGateway {
				t.Fatalf("cold cache, upstream %d: status = %d, want %d; body: %s", status, rec.Code, http.StatusBadGateway, rec.Body.String())
			}
			if got := calls.Load(); got != 1 {
				t.Errorf("upstream calls for a %d: got %d, want 1 (no retry)", status, got)
			}
			if got := unauthed.Load(); got != 0 {
				t.Errorf("unauthenticated requests: got %d, want 0 (no anonymous fallback)", got)
			}
			if !strings.Contains(logs.String(), "GitHub rejected the token") {
				t.Errorf("log does not name the rejected token. Got:\n%s", logs.String())
			}
			if strings.Contains(logs.String(), "stale-token") || strings.Contains(rec.Body.String(), "stale-token") {
				t.Error("token leaked into the log or the response")
			}
		})
	}
}

func TestGetProjects_RateLimitIsNotLoggedAsARejectedToken(t *testing.T) {
	logs := captureLog(t)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-RateLimit-Remaining", "0")
		w.WriteHeader(http.StatusForbidden)
	}))
	defer server.Close()

	cfg := config.Config{ProjectRepos: []string{"Little-Town"}, GHToken: "good-token"}
	rec := getProjects(t, newTestRouter(New(cfg, WithBaseURL(server.URL))))

	if rec.Code != http.StatusBadGateway {
		t.Fatalf("cold cache, rate limited: status = %d, want %d; body: %s", rec.Code, http.StatusBadGateway, rec.Body.String())
	}
	if !strings.Contains(logs.String(), "GitHub rate limit reached") || strings.Contains(logs.String(), "rejected the token") {
		t.Errorf("log should name the rate limit and not the token. Got:\n%s", logs.String())
	}
}

// TestGetProjects_Upstream404NotRetried and the 500 case below prove a
// failed repo costs exactly one upstream call.
func TestGetProjects_Upstream404NotRetried(t *testing.T) {
	var calls int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&calls, 1)
		w.WriteHeader(http.StatusNotFound)
	}))
	defer server.Close()

	cfg := config.Config{ProjectRepos: []string{"Little-Town"}, GHToken: "some-token"}
	h := New(cfg, WithBaseURL(server.URL))
	router := newTestRouter(h)

	rec := getProjects(t, router)
	if rec.Code != http.StatusBadGateway {
		t.Fatalf("single repo 404s: status = %d, want %d; body: %s", rec.Code, http.StatusBadGateway, rec.Body.String())
	}
	if got := atomic.LoadInt32(&calls); got != 1 {
		t.Errorf("upstream calls for a 404: got %d, want exactly 1 (404 is not a credential problem and must not be retried)", got)
	}
}

func TestGetProjects_Upstream500NotRetried(t *testing.T) {
	var calls int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&calls, 1)
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer server.Close()

	cfg := config.Config{ProjectRepos: []string{"Little-Town"}, GHToken: "some-token"}
	h := New(cfg, WithBaseURL(server.URL))
	router := newTestRouter(h)

	rec := getProjects(t, router)
	if rec.Code != http.StatusBadGateway {
		t.Fatalf("single repo 500s: status = %d, want %d; body: %s", rec.Code, http.StatusBadGateway, rec.Body.String())
	}
	if got := atomic.LoadInt32(&calls); got != 1 {
		t.Errorf("upstream calls for a 500: got %d, want exactly 1 (5xx is not a credential problem and must not be retried)", got)
	}
}

// TestGetProjects_NoTokenConfigured_NoRetryPath proves that with no
// GH_TOKEN, no Authorization header is sent and a 401 costs one call.
func TestGetProjects_NoTokenConfigured_NoRetryPath(t *testing.T) {
	var calls int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&calls, 1)
		if _, hasAuth := r.Header["Authorization"]; hasAuth {
			t.Error("fake server received an Authorization header with no GH_TOKEN configured")
		}
		w.WriteHeader(http.StatusUnauthorized)
	}))
	defer server.Close()

	cfg := config.Config{ProjectRepos: []string{"Little-Town"}, GHToken: ""}
	h := New(cfg, WithBaseURL(server.URL))
	router := newTestRouter(h)

	rec := getProjects(t, router)
	if rec.Code != http.StatusBadGateway {
		t.Fatalf("no token, upstream 401: status = %d, want %d; body: %s", rec.Code, http.StatusBadGateway, rec.Body.String())
	}
	if got := atomic.LoadInt32(&calls); got != 1 {
		t.Errorf("upstream calls with no GH_TOKEN configured: got %d, want exactly 1 (nothing to retry without - a token was never sent in the first place)", got)
	}
}
