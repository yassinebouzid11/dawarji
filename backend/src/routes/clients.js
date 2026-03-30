const express = require('express');
const { getClients, getClientById, createClient, updateClient, deleteClient } = require('../controllers/clientController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../middlewares/validation');
const { clientSchema } = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR', 'TRANSPORTEUR'), getClients);
router.get('/:id', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR', 'TRANSPORTEUR'), getClientById);
router.post('/', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'), validate(clientSchema), createClient);
router.put('/:id', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'), updateClient);
router.delete('/:id', authorize('SUPER_ADMIN', 'ADMIN'), deleteClient);

module.exports = router;