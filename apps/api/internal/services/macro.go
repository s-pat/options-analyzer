package services

import (
	"sync"
	"time"

	"github.com/sohanpatel/options-analyzer/api/internal/models"
	"github.com/sohanpatel/options-analyzer/api/internal/yahoo"
)

// MacroService builds a macro-economic overview that puts options buying
// opportunities in context. It fetches five key market indicators concurrently
// from Yahoo Finance, classifies their regime, and derives an overall
// environment score that options buyers can use alongside individual option scores.
type MacroService struct {
	client *yahoo.Client
}

// NewMacroService creates a MacroService backed by the shared Yahoo Finance client.
func NewMacroService(client *yahoo.Client) *MacroService {
	return &MacroService{client: client}
}

// ── Indicator definitions ─────────────────────────────────────────────────────

type indicatorDef struct {
	symbol string
	name   string
}

var macroSymbols = []indicatorDef{
	{"^VIX", "CBOE VIX"},
	{"TLT", "20+ Yr Treasury (TLT)"},
	{"GLD", "Gold (GLD)"},
	{"UUP", "US Dollar (UUP)"},
	{"SPY", "S&P 500 (SPY)"},
}

// ── GetOverview ───────────────────────────────────────────────────────────────

// GetOverview fetches all five indicators concurrently and returns a fully
// assembled MacroEnvironment.
func (s *MacroService) GetOverview() (*models.MacroEnvironment, error) {
	type result struct {
		idx   int
		price float64
		chg   float64
		chgPct float64
		err   error
	}

	results := make([]result, len(macroSymbols))
	var wg sync.WaitGroup
	for i, def := range macroSymbols {
		wg.Add(1)
		go func(i int, sym string) {
			defer wg.Done()
			q, err := s.client.GetQuote(sym)
			if err != nil {
				results[i] = result{idx: i, err: err}
				return
			}
			results[i] = result{
				idx:    i,
				price:  q.Price,
				chg:    q.Change,
				chgPct: q.ChangePercent,
			}
		}(i, def.symbol)
	}
	wg.Wait()

	// Unpack — any failed fetches fall back to zero values.
	vixPrice   := results[0].price
	tltPrice   := results[1].price; tltChgPct := results[1].chgPct
	gldPrice   := results[2].price; gldChgPct := results[2].chgPct
	uupPrice   := results[3].price; uupChgPct := results[3].chgPct
	spyPrice   := results[4].price; spyChgPct := results[4].chgPct

	// Fall back to a neutral VIX if the fetch failed (^VIX sometimes needs URL encoding)
	if vixPrice == 0 {
		vixPrice = 20.0
	}

	// ── Build individual indicators ───────────────────────────────────────────

	vixInd    := classifyVIX(results[0].price, results[0].chg, results[0].chgPct)
	bondsInd  := classifyBonds(tltPrice, results[1].chg, tltChgPct)
	goldInd   := classifyGold(gldPrice, results[2].chg, gldChgPct)
	dollarInd := classifyDollar(uupPrice, results[3].chg, uupChgPct)
	equitiesInd := classifyEquities(spyPrice, results[4].chg, spyChgPct)

	// ── Risk sentiment composite ──────────────────────────────────────────────
	// Risk-on: bonds neutral/bearish, gold bearish, dollar neutral/bearish, equities bullish
	// Risk-off: bonds bullish (flight to safety), gold bullish, dollar bullish, equities bearish
	riskOnScore := 0
	if bondsInd.Signal == "bearish"  { riskOnScore++ } // rates rising = risk-on for equities
	if goldInd.Signal == "bearish"   { riskOnScore++ } // gold selling = risk-on
	if dollarInd.Signal == "bearish" { riskOnScore++ } // weak dollar = risk-on
	if equitiesInd.Signal == "bullish" { riskOnScore++ }

	riskSentiment := "mixed"
	if riskOnScore >= 3 {
		riskSentiment = "risk-on"
	} else if riskOnScore <= 1 {
		riskSentiment = "risk-off"
	}

	// ── Environment score ─────────────────────────────────────────────────────
	// Weights: VIX 40%, equity trend 30%, risk sentiment 30%
	vixScore    := vixEnvironmentScore(vixPrice)
	trendScore  := trendEnvironmentScore(spyChgPct, equitiesInd.Signal)
	riskScore   := riskSentimentScore(riskOnScore)

	environmentScore := int(float64(vixScore)*0.40 + float64(trendScore)*0.30 + float64(riskScore)*0.30)

	var environmentLabel, environmentSummary string
	switch {
	case environmentScore >= 70:
		environmentLabel   = "Favorable"
		environmentSummary = "Low volatility and risk-on conditions make this a good time to buy options."
	case environmentScore >= 50:
		environmentLabel   = "Neutral"
		environmentSummary = "Mixed signals — be selective with entries and size positions conservatively."
	case environmentScore >= 35:
		environmentLabel   = "Caution"
		environmentSummary = "Elevated volatility or risk-off sentiment; premium is expensive, use tighter strikes."
	default:
		environmentLabel   = "Unfavorable"
		environmentSummary = "High volatility and risk-off conditions — avoid buying premium until conditions improve."
	}

	// ── Options advice bullets ────────────────────────────────────────────────
	advice := buildAdvice(vixPrice, spyChgPct, riskSentiment, tltChgPct, gldChgPct)

	// ── Key risks ─────────────────────────────────────────────────────────────
	risks := buildKeyRisks(vixPrice, riskSentiment, uupChgPct)

	// ── Upcoming events ───────────────────────────────────────────────────────
	events := upcomingEvents()

	return &models.MacroEnvironment{
		GeneratedAt:        time.Now().UTC(),
		EnvironmentScore:   environmentScore,
		EnvironmentLabel:   environmentLabel,
		EnvironmentSummary: environmentSummary,
		VIX:                vixInd,
		Bonds:              bondsInd,
		Gold:               goldInd,
		Dollar:             dollarInd,
		Equities:           equitiesInd,
		RiskSentiment:      riskSentiment,
		OptionsAdvice:      advice,
		KeyRisks:           risks,
		UpcomingEvents:     events,
	}, nil
}

// ── Classifier helpers ────────────────────────────────────────────────────────

func classifyVIX(price, chg, chgPct float64) models.MacroIndicator {
	var level, signal, implication string
	switch {
	case price < 12:
		level      = "Ultra-Low"
		signal     = "bullish"
		implication = "Options are extremely cheap — strong buying opportunity for mid-DTE calls."
	case price < 17:
		level      = "Low"
		signal     = "bullish"
		implication = "IV is below average; options are cheap to buy. Favorable for call buyers."
	case price < 22:
		level      = "Normal"
		signal     = "neutral"
		implication = "Balanced IV environment. Standard sizing rules apply."
	case price < 28:
		level      = "Elevated"
		signal     = "neutral"
		implication = "Options are getting expensive. Be selective; prefer defined-risk structures."
	case price < 35:
		level      = "High"
		signal     = "bearish"
		implication = "Premium is expensive. Avoid chasing; wait for a VIX spike to fade before buying."
	default:
		level      = "Crisis"
		signal     = "bearish"
		implication = "Extreme volatility — premium is very expensive. Selling premium may be preferred."
	}
	return models.MacroIndicator{
		Symbol:      "^VIX",
		Name:        "CBOE Volatility Index",
		Price:       price,
		Change:      chg,
		ChangePercent: chgPct,
		Level:       level,
		Signal:      signal,
		Implication: implication,
	}
}

func classifyBonds(price, chg, chgPct float64) models.MacroIndicator {
	var signal, implication string
	if chgPct > 0.3 {
		signal     = "bullish"  // TLT rising = rates falling = flight to safety
		implication = "Treasuries rallying (rates falling) — defensive positioning may cap equity upside."
	} else if chgPct < -0.3 {
		signal     = "bearish"  // TLT falling = rates rising
		implication = "Rates rising — potential headwind for high-multiple tech; watch duration risk."
	} else {
		signal     = "neutral"
		implication = "Bond market stable; no material rate signal today."
	}
	return models.MacroIndicator{
		Symbol:      "TLT",
		Name:        "20+ Year Treasury Bond",
		Price:       price,
		Change:      chg,
		ChangePercent: chgPct,
		Level:       "—",
		Signal:      signal,
		Implication: implication,
	}
}

func classifyGold(price, chg, chgPct float64) models.MacroIndicator {
	var signal, implication string
	if chgPct > 0.5 {
		signal     = "bullish"  // gold up = risk-off, uncertainty
		implication = "Gold rallying — risk-off signal. Uncertainty may weigh on equity calls."
	} else if chgPct < -0.5 {
		signal     = "bearish"  // gold down = risk-on
		implication = "Gold declining — risk-on signal. Favorable backdrop for equity call buyers."
	} else {
		signal     = "neutral"
		implication = "Gold stable; no clear safe-haven flow today."
	}
	return models.MacroIndicator{
		Symbol:      "GLD",
		Name:        "Gold (SPDR GLD ETF)",
		Price:       price,
		Change:      chg,
		ChangePercent: chgPct,
		Level:       "—",
		Signal:      signal,
		Implication: implication,
	}
}

func classifyDollar(price, chg, chgPct float64) models.MacroIndicator {
	var signal, implication string
	if chgPct > 0.3 {
		signal     = "bullish"  // strong dollar = risk-off for EM, headwind for multinationals
		implication = "Dollar strengthening — headwind for multinationals and commodities; risk-off tilt."
	} else if chgPct < -0.3 {
		signal     = "bearish"
		implication = "Dollar weakening — tailwind for commodity exporters; broadly risk-on."
	} else {
		signal     = "neutral"
		implication = "Dollar stable; no significant FX-driven macro signal."
	}
	return models.MacroIndicator{
		Symbol:      "UUP",
		Name:        "US Dollar Index (UUP)",
		Price:       price,
		Change:      chg,
		ChangePercent: chgPct,
		Level:       "—",
		Signal:      signal,
		Implication: implication,
	}
}

func classifyEquities(price, chg, chgPct float64) models.MacroIndicator {
	var signal, implication string
	if chgPct > 0.3 {
		signal     = "bullish"
		implication = "Broad equities trending up — calls have directional tailwind."
	} else if chgPct < -0.3 {
		signal     = "bearish"
		implication = "Broad equities under pressure — consider puts or reduce call exposure."
	} else {
		signal     = "neutral"
		implication = "Market in consolidation — directionless day; favor shorter DTE or wait for clarity."
	}
	return models.MacroIndicator{
		Symbol:      "SPY",
		Name:        "S&P 500 ETF (SPY)",
		Price:       price,
		Change:      chg,
		ChangePercent: chgPct,
		Level:       "—",
		Signal:      signal,
		Implication: implication,
	}
}

// ── Scoring helpers ───────────────────────────────────────────────────────────

// vixEnvironmentScore converts VIX level to a 0-100 score for buying options.
// Lower VIX = higher score (cheaper premium = better buying conditions).
func vixEnvironmentScore(vix float64) int {
	switch {
	case vix < 12:
		return 95
	case vix < 17:
		return 82
	case vix < 22:
		return 65
	case vix < 28:
		return 45
	case vix < 35:
		return 25
	default:
		return 10
	}
}

func trendEnvironmentScore(spyChgPct float64, signal string) int {
	switch signal {
	case "bullish":
		if spyChgPct > 1.0 {
			return 80
		}
		return 70
	case "bearish":
		if spyChgPct < -1.0 {
			return 30
		}
		return 40
	default:
		return 55
	}
}

func riskSentimentScore(riskOnScore int) int {
	switch riskOnScore {
	case 4:
		return 90
	case 3:
		return 72
	case 2:
		return 50
	case 1:
		return 30
	default:
		return 15
	}
}

// ── Advice & risk builders ────────────────────────────────────────────────────

func buildAdvice(vix, spyChgPct float64, riskSentiment string, tltChgPct, gldChgPct float64) []string {
	var bullets []string

	// VIX-based premium advice
	switch {
	case vix < 17:
		bullets = append(bullets, "VIX is low — options are cheap. This is an ideal window for buying mid-DTE calls on strong setups.")
	case vix < 22:
		bullets = append(bullets, "VIX in normal range — standard position sizing. Focus on high-conviction setups with clear catalysts.")
	case vix < 28:
		bullets = append(bullets, "VIX elevated — premium is pricier. Size down by 20–30% and prefer strikes closer to ATM to reduce cost.")
	default:
		bullets = append(bullets, "VIX is high — avoid chasing premium. Wait for a volatility spike to fade or use spreads to cap cost.")
	}

	// Trend directional advice
	switch {
	case spyChgPct > 0.5:
		bullets = append(bullets, "Broad market is up today — calls on trend-following names have directional tailwind.")
	case spyChgPct < -0.5:
		bullets = append(bullets, "Broad market selling off — consider put plays or reduce new call entries until stabilization.")
	default:
		bullets = append(bullets, "Market is rangebound today — wait for a clear trend break before entering directional options.")
	}

	// Risk sentiment
	if riskSentiment == "risk-on" {
		bullets = append(bullets, "Risk-on conditions across bonds/gold/dollar — growth and tech calls may outperform.")
	} else if riskSentiment == "risk-off" {
		bullets = append(bullets, "Risk-off flow detected — defensive sectors and puts on growth names may be more resilient.")
	} else {
		bullets = append(bullets, "Mixed macro signals — stick to single-stock catalysts (earnings, upgrades) over macro plays.")
	}

	// Rate/bond context for mid-DTE
	if tltChgPct < -0.5 {
		bullets = append(bullets, "Rising rates (TLT falling) pressure high-multiple tech. Be cautious on long-DTE tech calls; prefer shorter tenor.")
	} else if tltChgPct > 0.5 && gldChgPct > 0.5 {
		bullets = append(bullets, "Flight-to-safety flow in bonds + gold — macro uncertainty is elevated; tighten stops on open positions.")
	}

	return bullets
}

func buildKeyRisks(vix float64, riskSentiment string, uupChgPct float64) []string {
	var risks []string

	if vix > 25 {
		risks = append(risks, "Elevated VIX means high premium cost; a vol crush after an event can erase gains even if direction is right.")
	} else {
		risks = append(risks, "Low VIX can spike quickly on unexpected macro news; have stop levels defined before entering.")
	}

	if riskSentiment == "risk-off" {
		risks = append(risks, "Risk-off positioning can accelerate — correlated selling across sectors reduces stock-picking alpha.")
	} else {
		risks = append(risks, "Risk-on environments can reverse sharply on Fed surprises or geopolitical headlines.")
	}

	if uupChgPct > 0.5 {
		risks = append(risks, "Dollar strength may dampen multinational earnings expectations — watch FX exposure in tech and industrials.")
	} else {
		risks = append(risks, "Watch for FOMC or CPI surprises that can reprice rate expectations and spike VIX abruptly.")
	}

	return risks
}

// ── Economic calendar ─────────────────────────────────────────────────────────

// upcomingEvents returns the next ~60 days of major macro events relative to today.
// Dates are approximate and based on typical scheduling patterns for 2026.
func upcomingEvents() []models.MacroEvent {
	type rawEvent struct {
		date        string // YYYY-MM-DD
		event       string
		impact      string
		description string
	}

	// Q1–Q2 2026 approximate macro calendar
	calendar := []rawEvent{
		{"2026-04-03", "NFP (March Jobs)", "high",
			"Non-Farm Payrolls — a strong beat can push rate-cut bets lower, spiking yields and pressuring equities."},
		{"2026-04-10", "CPI (March Inflation)", "high",
			"Core CPI above 3% will reduce FOMC cut probability; watch for IV expansion into release."},
		{"2026-04-17", "Retail Sales (March)", "medium",
			"Gauges consumer health; a miss can trigger defensive rotation."},
		{"2026-04-29", "FOMC Decision", "high",
			"Fed rate decision — expect IV crush in broad index options the day after the announcement."},
		{"2026-04-30", "PCE Inflation (March)", "high",
			"The Fed's preferred inflation gauge. Inline or below = positive for equities and call buyers."},
		{"2026-05-01", "NFP (April Jobs)", "high",
			"First Friday jobs print post-FOMC. Markets sensitive to any labor market softening."},
		{"2026-05-13", "CPI (April Inflation)", "high",
			"Second consecutive hot print could delay cuts — watch tech/growth calls ahead of release."},
		{"2026-05-29", "PCE Inflation (April)", "high",
			"Pre-June FOMC PCE read. Strong data may reduce odds of summer cuts."},
		{"2026-06-05", "NFP (May Jobs)", "high",
			"Key labor data before June FOMC. Weak print would boost rate-cut expectations."},
		{"2026-06-11", "CPI (May Inflation)", "high",
			"Last major inflation print before June FOMC decision. High impact on rate path pricing."},
		{"2026-06-17", "FOMC Decision (June)", "high",
			"June FOMC — potential rate decision. Summer meetings historically have higher market impact."},
	}

	now := time.Now().UTC().Truncate(24 * time.Hour)
	cutoff := now.Add(60 * 24 * time.Hour)

	var events []models.MacroEvent
	for _, raw := range calendar {
		t, err := time.Parse("2006-01-02", raw.date)
		if err != nil {
			continue
		}
		if t.Before(now) || t.After(cutoff) {
			continue
		}
		daysUntil := int(t.Sub(now).Hours() / 24)
		events = append(events, models.MacroEvent{
			Date:        raw.date,
			Event:       raw.event,
			Impact:      raw.impact,
			Description: raw.description,
			DaysUntil:   daysUntil,
		})
	}
	return events
}
