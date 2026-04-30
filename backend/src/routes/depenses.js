const express = require('express');
const { getDepenses, getDepenseById, createDepense, updateDepense, deleteDepense } = require('../controllers/depenseController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../middlewares/validation');
const { depenseSchema } = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), getDepenses);
router.get('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), getDepenseById);
router.post('/', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), validate(depenseSchema), createDepense);
router.put('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR','TRANSPORTEUR'), updateDepense);
router.delete('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER'), deleteDepense);

module.exports = router;