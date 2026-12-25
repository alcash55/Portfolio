package main

import (
	"net"
	"net/http"
	"testing"
	"time"
)

// A client that never finishes its request headers must be cut off. Without
// ReadHeaderTimeout it holds the connection open indefinitely.
func TestNewServer_ClosesAConnectionThatStallsInTheHeaders(t *testing.T) {
	srv := newServer(0, http.NotFoundHandler())
	if srv.ReadHeaderTimeout <= 0 {
		t.Fatalf("ReadHeaderTimeout = %v, want a positive limit", srv.ReadHeaderTimeout)
	}

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	// Shrink the limit so the test does not wait the production 10 seconds.
	srv.ReadHeaderTimeout = 200 * time.Millisecond
	go srv.Serve(ln)
	defer srv.Close()

	conn, err := net.Dial("tcp", ln.Addr().String())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	if _, err := conn.Write([]byte("GET / HTTP/1.1\r\nHost: x\r\nX-Slow: ")); err != nil {
		t.Fatal(err)
	}

	conn.SetReadDeadline(time.Now().Add(3 * time.Second))
	buf := make([]byte, 512)
	_, err = conn.Read(buf)
	if ne, ok := err.(net.Error); ok && ne.Timeout() {
		t.Fatal("server still held a stalled-header connection open after 3s")
	}
}

func TestNewServer_SetsIdleAndBodyReadLimits(t *testing.T) {
	srv := newServer(8080, http.NotFoundHandler())
	if srv.IdleTimeout <= 0 {
		t.Errorf("IdleTimeout = %v, want a positive limit", srv.IdleTimeout)
	}
	if srv.ReadTimeout <= 0 {
		t.Errorf("ReadTimeout = %v, want a positive limit", srv.ReadTimeout)
	}
	if srv.Addr != ":8080" {
		t.Errorf("Addr = %q, want :8080", srv.Addr)
	}
}
