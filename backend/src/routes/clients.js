const express = require('express');
const { getClients, getClientById, createClient, updateClient, deleteClient } = require('../controllers/clientController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../middlewares/validation');
const { clientSchema } = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), getClients);
router.get('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR'), getClientById);
router.post('/', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'), validate(clientSchema), createClient);
router.put('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'), updateClient);
router.delete('/:id', authorize('SUPER_ADMIN', 'COMPANY_MANAGER'), deleteClient);

module.exports = router;