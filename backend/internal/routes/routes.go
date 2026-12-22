package routes

import (
	"net/http"
	"net/url"
	"slices"
	"time"

	"github.com/alcash55/Portfolio/internal/handlers/ciactions"
	"github.com/alcash55/Portfolio/internal/handlers/contact"
	"github.com/alcash55/Portfolio/internal/handlers/contributions"
	"github.com/alcash55/Portfolio/internal/handlers/golem"
	"github.com/alcash55/Portfolio/internal/handlers/projects"
	"github.com/alcash55/Portfolio/internal/handlers/resume"
	"github.com/alcash55/Portfolio/internal/ratelimit"
	"github.com/alcash55/Portfolio/pkg/config"
	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

// contactRateLimit is the budget for POST /api/v1/contact: a human sends one
// message, so 5 requests/minute per IP with a burst of 5 never throttles
// real traffic while bounding how fast this endpoint can post to Discord.
const (
	contactRateLimit      = 5
	contactRateWindow     = time.Minute
	contactRateBurst      = 5
	contactRateStaleAfter = 10 * time.Minute // well past one full refill (1 window); safe to forget an idle IP after this
	contactRateSweepEvery = 256              // lazy eviction on ordinary traffic; no ticker goroutine needed
)

// isLocalhost reports whether origin points at the local machine, on any port.
func isLocalhost(origin string) bool {
	u, err := url.Parse(origin)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") {
		return false
	}

	switch u.Hostname() {
	case "localhost", "127.0.0.1", "::1":
		return true
	default:
		return false
	}
}

// New builds the application router with all middleware and routes attached.
func New(cfg config.Config) *gin.Engine {
	router := gin.Default()

	// No SetTrustedProxies call: Render's proxy has no stable range to pin,
	// so gin keeps its trust-all default and ClientIP() returns the leftmost
	// X-Forwarded-For entry, which the client controls. Nothing that matters
	// reads ClientIP(). The rate limiter takes the rightmost entry itself
	// (ratelimit.clientKey), and only gin's access log uses ClientIP().

	// The site sends only simple GETs and a JSON POST with no cookies or
	// Authorization header, so the policy allows nothing more.
	corsConfig := cors.Config{
		AllowOrigins:  cfg.AllowedOrigins,
		AllowMethods:  []string{"GET", "POST", "OPTIONS"},
		AllowHeaders:  []string{"Content-Type"},
		ExposeHeaders: []string{"Content-Length"},
		MaxAge:        12 * time.Hour,
	}

	// Local development only - see Config.AllowAnyLocalhost.
	if cfg.AllowAnyLocalhost {
		corsConfig.AllowOriginFunc = func(origin string) bool {
			return isLocalhost(origin) || slices.Contains(cfg.AllowedOrigins, origin)
		}
	}

	router.Use(cors.New(corsConfig))

	router.GET("/", func(c *gin.Context) {
		c.String(http.StatusOK, "Welcome the portfolio server")
	})

	router.GET("/healthz", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})

	contactHandler := contact.New(cfg)
	projectsHandler := projects.New(cfg)
	ciActionsHandler := ciactions.New(cfg)
	contributionsHandler := contributions.New(cfg)
	resumeHandler := resume.New(cfg)
	golemHandler := golem.New(cfg)

	// One instance on Render, so an in-process limiter needs no shared
	// store. Built per router so tests get independent buckets.
	contactLimiter := ratelimit.New(ratelimit.Config{
		Rate:       contactRateLimit,
		Burst:      contactRateBurst,
		Window:     contactRateWindow,
		StaleAfter: contactRateStaleAfter,
		SweepEvery: contactRateSweepEvery,
	})

	api := router.Group("/api")
	{
		// /api/v1
		v1 := api.Group("/v1")
		{
			// Only /contact is rate limited, because each request posts to
			// Discord. /healthz stays unlimited so the keep-alive ping can
			// never draw a 429.
			contactRoutes := v1.Group("/contact")
			contactRoutes.POST("", ratelimit.Middleware(contactLimiter), contactHandler.SendMessage)

			// The GitHub-backed reads are unlimited: each handler's cache
			// single-flights refreshes, so request volume does not reach
			// GitHub. A fresh entry costs nothing, and a failed refresh is
			// retried at most once a minute. Refresh cadence is the TTL:
			// an hour for projects, ci-actions and contributions, ten
			// minutes per resume variant.
			v1.GET("/projects", projectsHandler.GetProjects)
			v1.GET("/ci-actions", ciActionsHandler.GetCIActions)
			v1.GET("/contributions", contributionsHandler.GetContributions)

			// /status is registered before /:variant so gin resolves it as
			// the static route rather than treating "status" as a variant.
			resumeRoutes := v1.Group("/resume")
			resumeRoutes.GET("", resumeHandler.GetResume)
			resumeRoutes.GET("/status", resumeHandler.GetResumeStatus)
			resumeRoutes.GET("/:variant", resumeHandler.GetResumeVariant)

			// /api/v1/golem-miners - the Worker is the only intended caller.
			// /latest costs at most one GitHub call a minute. /builds/:tag/:file
			// serves files from disk, and the Worker caches them for a year
			// under the tag in the URL, so Render sends each file about once
			// per build. A per-IP limiter would not help here: every Worker
			// request arrives from a shared Cloudflare address, and a direct
			// caller can already pull whole files in one request. Bounding
			// direct callers needs a secret shared with the Worker.
			golemRoutes := v1.Group("/golem-miners")
			golemRoutes.GET("/latest", golemHandler.GetLatest)
			golemRoutes.GET("/builds/:tag/:file", golemHandler.GetFile)
		}
	}

	return router
}
