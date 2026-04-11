const express = require('express');
const { getProduits, getProduitById, createProduit, updateProduit, deleteProduit } = require('../controllers/produitController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../middlewares/validation');
const { produitSchema } = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR', 'TRANSPORTEUR'), getProduits);
router.get('/:id', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR', 'TRANSPORTEUR'), getProduitById);
router.post('/', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'), validate(produitSchema), createProduit);
router.put('/:id', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'), updateProduit);
router.delete('/:id', authorize('SUPER_ADMIN', 'ADMIN'), deleteProduit);

module.exports = router;