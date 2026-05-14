const express = require('express');
const { getTransporteursDaily, getTransporteurDailyDetails } = require('../controllers/reportController');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticate);

router.get('/transporteurs-daily',
  authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'),
  getTransporteursDaily,
);

router.get('/transporteur-daily/:userId',
  authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'),
  getTransporteurDailyDetails,
);

module.exports = router;
