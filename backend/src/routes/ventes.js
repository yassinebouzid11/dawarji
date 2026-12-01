const express = require('express');
const { getVentes, getVenteById, createVente, updateVente, deleteVente } = require('../controllers/venteController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../middlewares/validation');
const { venteSchema } = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate);

router.get('/',    authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), getVentes);
router.get('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), getVenteById);
router.post('/',   authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), validate(venteSchema), createVente);
router.put('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'), updateVente);
router.delete('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER','REPARTITEUR', 'TRANSPORTEUR'), deleteVente);

module.exports = router;