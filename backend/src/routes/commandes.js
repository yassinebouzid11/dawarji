const express = require('express');
const { getCommandes, getCommandeById, createCommande, updateCommande, deleteCommande } = require('../controllers/commandeController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../middlewares/validation');
const { commandeSchema } = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), getCommandes);
router.get('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), getCommandeById);
router.post('/', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'), validate(commandeSchema), createCommande);
router.put('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), updateCommande);
router.delete('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'), deleteCommande);

module.exports = router;