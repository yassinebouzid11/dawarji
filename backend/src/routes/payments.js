const express = require('express');
const { recordPayment, listForCommande } = require('../controllers/paymentController');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();
router.use(authenticate);

router.get('/',  authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), listForCommande);
router.post('/', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), recordPayment);

module.exports = router;
