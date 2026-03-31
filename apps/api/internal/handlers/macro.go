package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/sohanpatel/options-analyzer/api/internal/services"
)

// MacroHandler handles macro-economic overview endpoints.
type MacroHandler struct {
	svc *services.MacroService
}

// NewMacroHandler creates a new MacroHandler.
func NewMacroHandler(svc *services.MacroService) *MacroHandler {
	return &MacroHandler{svc: svc}
}

// GetOverview godoc
// GET /api/v1/macro/overview
// Returns macro environment score, VIX regime, risk sentiment,
// indicator signals, options advice, and upcoming event calendar.
func (h *MacroHandler) GetOverview(c *gin.Context) {
	env, err := h.svc.GetOverview()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, env)
}
