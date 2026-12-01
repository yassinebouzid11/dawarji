const { GoogleGenerativeAI, SchemaType } = require('@google/generative-ai');
const prisma = require('../config/database');


const HISTORY_DAYS = 90;       
const MAX_PRODUITS  = 50;      
const CACHE_TTL_MS  = 6 * 60 * 60 * 1000; // 6h Gemini free tier is rate-limited

const MODEL = process.env.GEMINI_MODEL;
const FALLBACK_MODELS = ['gemini-3-flash', 'gemini-2.5-flash'];


const cache = new Map(); // companyId -> { at: number, data: [...] }


const dayKey   = (d) => d.toISOString().slice(0, 10);
const round    = (n, p = 2) => parseFloat(Number(n || 0).toFixed(p));
const daysAgo  = (n) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(0, 0, 0, 0); return d; };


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

function getModelCandidates() {
  const configured = process.env.GEMINI_MODEL
    ? process.env.GEMINI_MODEL.split(',').map((m) => m.trim()).filter(Boolean)
    : [];
  return [...new Set([...configured, MODEL, ...FALLBACK_MODELS])];
}

function isTransientGeminiError(error) {
  const status = error?.status || error?.response?.status || error?.cause?.status;
  const message = String(error?.message || '');
  return [429, 500, 503].includes(status) || /high demand|temporarily|unavailable|timeout/i.test(message);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function weightedAverageDemand(stats) {
  const totalWeight = stats.weeklySeries.reduce((sum, value, index) => sum + value * (index + 1), 0);
  const weightSum = stats.weeklySeries.reduce((sum, _value, index) => sum + (index + 1), 0);
  return weightSum > 0 ? totalWeight / weightSum / 7 : 0;
}

function deriveTrend(stats, demandPerDay) {
  const recentWeeks = stats.weeklySeries.slice(-4).reduce((sum, value) => sum + value, 0);
  const olderWeeks = stats.weeklySeries.slice(0, 8).reduce((sum, value) => sum + value, 0);
  if (demandPerDay <= 0.01 || recentWeeks === 0) return 'stable';
  if (recentWeeks > olderWeeks * 1.15) return 'up';
  if (recentWeeks < olderWeeks * 0.85) return 'down';
  return 'stable';
}

function deriveConfidence(stats) {
  if (stats.soldLast90 >= 20 && stats.activeDays >= 10) return 'high';
  if (stats.soldLast90 >= 8 && stats.activeDays >= 5) return 'medium';
  return 'low';
}

function buildFallbackPredictions(stats) {
  return stats.map((s) => {
    const avgDailyDemand = round(Math.max(weightedAverageDemand(s), s.soldLast30 / 30, s.soldLast90 / 90), 3);
    const predicted7d = round(avgDailyDemand * 7, 0);
    const predicted30d = round(avgDailyDemand * 30, 0);
    const hasDemand = avgDailyDemand > 0.01;
    const daysUntilStockout = hasDemand ? round(s.available / avgDailyDemand, 0) : -1;
    const reorderQuantity = Math.max(0, Math.round(predicted30d - s.available));
    const trend = deriveTrend(s, avgDailyDemand);
    const confidence = deriveConfidence(s);
    const reason = hasDemand
      ? `Demande estimee localement, stockout dans ~${daysUntilStockout} jours, recommander ${reorderQuantity} unites.`
      : "Demande negligeable sur l'historique recent, aucune commande urgente.";

    return {
      produitId: s.produitId,
      avgDailyDemand,
      predicted7d,
      predicted30d,
      daysUntilStockout,
      reorderQuantity,
      trend,
      confidence,
      reason,
    };
  });
}

async function callGemini(stats) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured');
    err.code = 'NO_API_KEY';
    throw err;
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const prompt = buildPrompt(stats);
  let lastError = null;

  for (const modelName of getModelCandidates()) {
    const model = genAI.getGenerativeModel({
      model: modelName,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema  : forecastSchema,
        temperature     : 0,
        thinkingConfig  : { thinkingBudget: 0 },
      },
    });

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        return JSON.parse(text);
      } catch (error) {
        lastError = error;
        if (!isTransientGeminiError(error) || attempt === 2) {
          break;
        }
        await sleep(250 * attempt);
      }
    }
  }

  const fallbackError = new Error('Gemini forecast unavailable after retries');
  fallbackError.code = 'AI_FORECAST_UNAVAILABLE';
  fallbackError.cause = lastError;
  throw fallbackError;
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

  let predictions;
  try {
    predictions = await callGemini(stats);
  } catch (error) {
    predictions = buildFallbackPredictions(stats);
  }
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

  products.sort((a, b) => {
    const av = a.daysUntilStockout ?? Infinity;
    const bv = b.daysUntilStockout ?? Infinity;
    return av - bv;
  });

  cache.set(companyId, { at: Date.now(), data: products });
  return { generatedAt: new Date().toISOString(), cached: false, products };
}

module.exports = { getForecast };
