const { getForecast } = require('../services/forecastService');

/**
 * GET /api/forecast/products
 * Returns AI demand forecasts + reorder recommendations for the caller's company.
 * Query: ?refresh=1 to bypass the cache.
 */
const getProductForecast = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    if (!companyId) {
      return res.status(400).json({ message: 'No company associated with this account' });
    }

    const force  = req.query.refresh === '1' || req.query.refresh === 'true';
    const result = await getForecast(companyId, { force });
    res.status(200).json(result);
  } catch (error) {
    if (error.code === 'NO_API_KEY') {
      return res.status(503).json({ message: 'AI forecasting is not configured (missing GEMINI_API_KEY).' });
    }
    next(error);
  }
};

module.exports = { getProductForecast };
