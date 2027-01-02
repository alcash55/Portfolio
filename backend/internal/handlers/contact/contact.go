package contact

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/alcash55/Portfolio/pkg/config"
	"github.com/gin-gonic/gin"
)

// maxBodyBytes caps how much of an inbound contact request we are willing to
// read, so a large POST can't exhaust memory.
const maxBodyBytes = 64 << 10 // 64 KiB

// invalidSubmissionMessage is returned to the client for any validation
// failure. gin's binding errors (e.g. "Key: 'message.Email' Error:Field
// validation for 'Email' failed on the 'email' tag") are internal detail,
// not user-presentable text, so they are logged server-side instead of sent
// to the client.
const invalidSubmissionMessage = "please check your details and try again"

// message is the contact-form payload accepted by SendMessage. The field caps
// keep the rendered Discord message under that API's 2000-character limit.
type message struct {
	Name    string `json:"name" binding:"required,max=100"`
	Email   string `json:"email" binding:"required,email,max=254"`
	Message string `json:"message" binding:"required,max=1500"`

	// Website is a honeypot: a real form field, hidden from and never filled
	// in by human users, but visible to unsophisticated bots that fill in
	// every field they find. No binding tag - it must never be required and
	// must never block a genuine submission; see the check in SendMessage for
	// what happens when it comes back non-empty.
	Website string `json:"website"`
}

// discordPayload is the shape Discord's webhook API expects.
type discordPayload struct {
	Username        string          `json:"username"`
	Content         string          `json:"content"`
	AllowedMentions allowedMentions `json:"allowed_mentions"`
}

// allowedMentions with an empty Parse list stops a submitted message from
// pinging @everyone or any role when Discord renders it.
type allowedMentions struct {
	Parse []string `json:"parse"`
}

// Handler carries the dependencies the contact endpoints need.
type Handler struct {
	cfg    config.Config
	client *http.Client
}

// New builds a contact handler bound to cfg.
func New(cfg config.Config) *Handler {
	return &Handler{
		cfg:    cfg,
		client: &http.Client{Timeout: 10 * time.Second},
	}
}

func (h *Handler) SendMessage(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBodyBytes)

	var msg message
	if err := c.ShouldBindJSON(&msg); err != nil {
		if _, ok := errors.AsType[*http.MaxBytesError](err); ok {
			c.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "message too large"})
			return
		}
		// The binding error (err) is internal detail - field names, tag
		// names, gin's own message format - so it stays server-side.
		log.Printf("contact: rejecting submission: %v", err)
		c.JSON(http.StatusBadRequest, gin.H{"error": invalidSubmissionMessage})
		return
	}

	// Honeypot: a human never fills in Website, since it's a real input but
	// hidden from view. A bot that filled it in gets told it succeeded (the
	// point is a silent drop indistinguishable from success - a 4xx here
	// would teach the bot to adapt) and is never forwarded to Discord.
	if msg.Website != "" {
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
		return
	}

	// A line break in the name could start a line of its own that reads
	// "email: someone@else.com" above the sender's real one.
	name := strings.Join(strings.Fields(msg.Name), " ")

	// Build the Discord payload from the validated fields rather than
	// forwarding the raw body, so the webhook only ever sees known values.
	payload, err := json.Marshal(discordPayload{
		Username: "Portfolio Bot",
		Content: fmt.Sprintf("%s has sent you a message\nemail: %s\nmessage: %s",
			name, msg.Email, msg.Message),
		AllowedMentions: allowedMentions{Parse: []string{}},
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not encode message"})
		return
	}

	resp, err := h.client.Post(h.cfg.WebhookURL, "application/json", bytes.NewReader(payload))
	if err != nil {
		// The *url.Error from Post carries the webhook URL, which is the
		// credential, so only the fact of the failure is logged.
		log.Print("contact: webhook request failed before a response")
		c.JSON(http.StatusBadGateway, gin.H{"error": "could not reach webhook"})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		log.Printf("contact: webhook returned status %d", resp.StatusCode)
		c.JSON(http.StatusBadGateway, gin.H{"error": "webhook rejected the message"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "ok"})
}
