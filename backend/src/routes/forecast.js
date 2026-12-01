const express = require('express');
const { getProductForecast } = require('../controllers/forecastController');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticate);

router.get('/products', authorize('SUPER_ADMIN', 'COMPANY_MANAGER'), getProductForecast);

module.exports = router;
