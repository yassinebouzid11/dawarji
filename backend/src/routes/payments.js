const express = require('express');
const { recordPayment, recordBulkPayment, listForCommande } = require('../controllers/paymentController');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();
router.use(authenticate);

router.get('/',      authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), listForCommande);
router.post('/',     authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), recordPayment);
router.post('/bulk', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), recordBulkPayment);

module.exports = router;
