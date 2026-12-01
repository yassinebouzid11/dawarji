const express = require('express');
const { getLogs, getLogById } = require('../controllers/auditController');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticate);

// Both SUPER_ADMIN and COMPANY_MANAGER can read logs (scoped by role inside controller)
router.get('/',    authorize('SUPER_ADMIN', 'COMPANY_MANAGER'), getLogs);
router.get('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER'), getLogById);

module.exports = router;
