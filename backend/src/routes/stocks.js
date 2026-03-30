const express = require('express');
const { getStocks, getStockById, createStock, updateStock, deleteStock } = require('../controllers/stockController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../middlewares/validation');
const { stockSchema } = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR', 'TRANSPORTEUR'), getStocks);
router.get('/:id', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR', 'TRANSPORTEUR'), getStockById);
router.post('/', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'), validate(stockSchema), createStock);
router.put('/:id', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'), updateStock);
router.delete('/:id', authorize('SUPER_ADMIN', 'ADMIN'), deleteStock);

module.exports = router;