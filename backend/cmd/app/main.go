package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/alcash55/Portfolio/internal/routes"
	"github.com/alcash55/Portfolio/pkg/config"
)

const shutdownTimeout = 5 * time.Second

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("config: %v", err)
	}

	srv := newServer(cfg.Port, routes.New(cfg).Handler())

	go func() {
		// service connections
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("listen: %s\n", err)
		}
	}()

	waitForInterrupt()
	shutdown(srv)
}

// newServer builds the HTTP server. The zero http.Server has no timeouts, so
// one client that opens a connection and sends headers a byte at a time holds
// a goroutine and a file descriptor for as long as it likes.
func newServer(port int, handler http.Handler) *http.Server {
	return &http.Server{
		Addr:              fmt.Sprintf(":%d", port),
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		IdleTimeout:       120 * time.Second,
		// No WriteTimeout: it covers the whole response, and the Golem
		// route streams a file of about 51 MB that a slow link needs longer
		// than any short limit to finish.
	}
}

// waitForInterrupt blocks until the process is asked to stop.
func waitForInterrupt() {
	quit := make(chan os.Signal, 1)
	// kill (no params) by default sends syscall.SIGTERM
	// kill -2 is syscall.SIGINT
	// kill -9 is syscall.SIGKILL but can't be caught, so don't need add it
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("Shutdown Server ...")
}

// shutdown gives in-flight requests shutdownTimeout to finish before the
// process exits.
func shutdown(srv *http.Server) {
	ctx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Println("Server Shutdown:", err)
	}
	log.Println("Server exiting")
}
