const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { getDashboard } = require('../controllers/dashboardController');

const router = express.Router();

// GET /api/dashboard - Get dashboard data based on user role
router.get('/', authenticate, getDashboard);

module.exports = router;