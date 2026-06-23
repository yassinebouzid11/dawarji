const { GoogleGenerativeAI, SchemaType } = require('@google/generative-ai');
const prisma = require('../config/database');

// ── Config ──────────────────────────────────────────────────────────────────
const HISTORY_DAYS = 90;       // how far back we look for sales
const MAX_PRODUITS  = 50;      // cap per request to keep the prompt + rate-limit sane
const CACHE_TTL_MS  = 6 * 60 * 60 * 1000; // 6h — Gemini free tier is rate-limited

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

// In-memory cache keyed by companyId. Good enough for a single-instance backend.
const cache = new Map(); // companyId -> { at: number, data: [...] }

// ── Helpers ───────────────────────────────────────────────────────────────────
const dayKey   = (d) => d.toISOString().slice(0, 10);
const round    = (n, p = 2) => parseFloat(Number(n || 0).toFixed(p));
const daysAgo  = (n) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(0, 0, 0, 0); return d; };

/**
 * Builds, per product, a deterministic sales picture over the last HISTORY_DAYS:
 * total units sold (completed commandes + ventes), a 12-week weekly series, last-sale recency,
 * and current available stock. This is the factual ground the LLM reasons over.
 */
async function buildProductStats(companyId) {
  const since = daysAgo(HISTORY_DAYS);

  const [produits, commandeLines, venteLines] = await Promise.all([
    prisma.produit.findMany({
      where : { companyId },
      select: { id: true, productName: true, quantity: true, quantityInProgress: true, unitPrice: true },
    }),
    prisma.commandeProduit.findMany({
      where : { commande: { companyId, status: 'completed', date: { gte: since } } },
      select: { produitId: true, quantity: true, commande: { select: { date: true } } },
    }),
    prisma.venteProduit.findMany({
      where : { vente: { companyId, date: { gte: since } } },
      select: { produitId: true, quantity: true, vente: { select: { date: true } } },
    }),
  ]);

  // produitId -> { total, byDay: Map<dayKey, qty>, lastSale: Date }
  const acc = new Map();
  const bump = (produitId, qty, date) => {
    if (!produitId || !date) return;
    let e = acc.get(produitId);
    if (!e) { e = { total: 0, byDay: new Map(), lastSale: null }; acc.set(produitId, e); }
    e.total += qty;
    const k = dayKey(date);
    e.byDay.set(k, (e.byDay.get(k) || 0) + qty);
    if (!e.lastSale || date > e.lastSale) e.lastSale = date;
  };
  for (const l of commandeLines) bump(l.produitId, l.quantity, l.commande?.date);
  for (const l of venteLines)    bump(l.produitId, l.quantity, l.vente?.date);

  // Build 12 weekly buckets (most recent last) from the daily map.
  const weeklySeries = (byDay) => {
    const weeks = new Array(12).fill(0);
    const now = new Date();
    for (const [k, qty] of byDay) {
      const diffDays = Math.floor((now - new Date(k)) / 86400000);
      const wi = 11 - Math.floor(diffDays / 7);
      if (wi >= 0 && wi < 12) weeks[wi] += qty;
    }
    return weeks;
  };

  return produits.map((p) => {
    const e        = acc.get(p.id) || { total: 0, byDay: new Map(), lastSale: null };
    const available = Math.max(p.quantity - p.quantityInProgress, 0);
    const last30 = [...e.byDay].reduce((s, [k, q]) => s + (new Date(k) >= daysAgo(30) ? q : 0), 0);
    return {
      produitId        : p.id,
      productName      : p.productName,
      unitPrice        : round(p.unitPrice, 3),
      available,
      soldLast90       : e.total,
      soldLast30       : last30,
      activeDays       : e.byDay.size,
      lastSaleDaysAgo  : e.lastSale ? Math.floor((Date.now() - e.lastSale.getTime()) / 86400000) : null,
      weeklySeries     : weeklySeries(e.byDay),
    };
  });
}

// ── Gemini ────────────────────────────────────────────────────────────────────
const forecastSchema = {
  type : SchemaType.ARRAY,
  items: {
    type      : SchemaType.OBJECT,
    properties: {
      produitId        : { type: SchemaType.NUMBER },
      avgDailyDemand   : { type: SchemaType.NUMBER, description: 'estimated average units sold per day' },
      predicted7d      : { type: SchemaType.NUMBER, description: 'predicted units sold in next 7 days' },
      predicted30d     : { type: SchemaType.NUMBER, description: 'predicted units sold in next 30 days' },
      daysUntilStockout: { type: SchemaType.NUMBER, description: 'days until available stock reaches 0; use -1 if no/negligible demand' },
      reorderQuantity  : { type: SchemaType.NUMBER, description: 'suggested units to reorder to cover ~30 days; 0 if not needed' },
      trend            : { type: SchemaType.STRING, format: 'enum', enum: ['up', 'down', 'stable'] },
      confidence       : { type: SchemaType.STRING, format: 'enum', enum: ['low', 'medium', 'high'] },
      reason           : { type: SchemaType.STRING, description: 'one short sentence in English explaining the recommendation' },
    },
    required: ['produitId', 'avgDailyDemand', 'predicted7d', 'predicted30d', 'daysUntilStockout', 'reorderQuantity', 'trend', 'confidence', 'reason'],
  },
};

function buildPrompt(stats) {
  const lines = stats.map((s) =>
    `#${s.produitId} "${s.productName}" | stock=${s.available} | sold_30d=${s.soldLast30} | sold_90d=${s.soldLast90}` +
    ` | days_with_sales=${s.activeDays} | last_sale_days_ago=${s.lastSaleDaysAgo ?? 'never'}` +
    ` | weekly_sales_12w=[${s.weeklySeries.join(',')}]`
  ).join('\n');

  return (
`You are a demand analyst for a distribution company. For each product below,
estimate future demand from the sales history (completed orders + field sales).

Data (weekly sales cover the last 12 weeks, most recent last):
${lines}

Rules:
- avgDailyDemand: a realistic average of units sold per day, weighting recent weeks more.
- daysUntilStockout = stock / avgDailyDemand (rounded). If demand is negligible, return -1.
- reorderQuantity: units to order to cover ~30 days of demand beyond current stock; 0 if stock is enough.
- trend: compare recent weeks to older weeks.
- reason: ONE short sentence in English (e.g. "Demand rising, stockout in ~5 days, reorder 200 units").
- Return one object per product, keeping the same produitId.`
  );
}

async function callGemini(stats) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured');
    err.code = 'NO_API_KEY';
    throw err;
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: MODEL,
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema  : forecastSchema,
      temperature     : 0,   // deterministic — stops results drifting on regenerate
      // 2.5-flash is a "thinking" model — its internal reasoning adds ~4s of latency.
      // This is a structured estimation task, so disable thinking for a ~5x speed-up.
      thinkingConfig  : { thinkingBudget: 0 },
    },
  });

  const result = await model.generateContent(buildPrompt(stats));
  const text   = result.response.text();
  return JSON.parse(text);
}

/**
 * Returns a forecast list for the company, ordered by urgency (soonest stockout first).
 * Caches results for CACHE_TTL_MS to respect Gemini's free-tier rate limits.
 */
async function getForecast(companyId, { force = false } = {}) {
  const cached = cache.get(companyId);
  if (!force && cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return { generatedAt: new Date(cached.at).toISOString(), cached: true, products: cached.data };
  }

  const allStats = await buildProductStats(companyId);
  // Only forecast products that matter: some history OR some stock on hand.
  const stats = allStats
    .filter((s) => s.soldLast90 > 0 || s.available > 0)
    .slice(0, MAX_PRODUITS);

  if (stats.length === 0) {
    cache.set(companyId, { at: Date.now(), data: [] });
    return { generatedAt: new Date().toISOString(), cached: false, products: [] };
  }

  const predictions = await callGemini(stats);
  const byId = new Map(predictions.map((p) => [p.produitId, p]));

  const products = stats.map((s) => {
    const f = byId.get(s.produitId) || {};
    const daysUntilStockout = typeof f.daysUntilStockout === 'number' && f.daysUntilStockout >= 0
      ? Math.round(f.daysUntilStockout) : null;
    return {
      produitId        : s.produitId,
      productName      : s.productName,
      available        : s.available,
      unitPrice        : s.unitPrice,
      soldLast30       : s.soldLast30,
      soldLast90       : s.soldLast90,
      weeklySeries     : s.weeklySeries,
      avgDailyDemand   : round(f.avgDailyDemand),
      predicted7d      : Math.round(f.predicted7d || 0),
      predicted30d     : Math.round(f.predicted30d || 0),
      daysUntilStockout,
      reorderQuantity  : Math.max(0, Math.round(f.reorderQuantity || 0)),
      trend            : f.trend || 'stable',
      confidence       : f.confidence || 'low',
      reason           : f.reason || '',
    };
  });

  // Urgency: products that will stock out soonest come first; null stockout last.
  products.sort((a, b) => {
    const av = a.daysUntilStockout ?? Infinity;
    const bv = b.daysUntilStockout ?? Infinity;
    return av - bv;
  });

  cache.set(companyId, { at: Date.now(), data: products });
  return { generatedAt: new Date().toISOString(), cached: false, products };
}

module.exports = { getForecast };
