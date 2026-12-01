const express = require('express');
const { listClientsCredit, getClientCredit } = require('../controllers/creditController');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();
router.use(authenticate);

router.get('/clients',     authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), listClientsCredit);
router.get('/clients/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), getClientCredit);

module.exports = router;
