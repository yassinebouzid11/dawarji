const express = require('express');
const { getProduits, getProduitById, createProduit, updateProduit, deleteProduit } = require('../controllers/produitController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../middlewares/validation');
const { produitSchema } = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), getProduits);
router.get('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), getProduitById);
router.post('/', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'), validate(produitSchema), createProduit);
router.put('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'), updateProduit);
router.delete('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER'), deleteProduit);

module.exports = router;