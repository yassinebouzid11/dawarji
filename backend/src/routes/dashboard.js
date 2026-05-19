const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth');
const { getDashboard } = require('../controllers/dashboardController');

const router = express.Router();

// GET /api/dashboard - Get dashboard data based on user role
router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'COMPANY_MANAGER'), getDashboard);

module.exports = router;