const express = require('express');
const { getUsers, getUserById, createUser, updateUser, deleteUser } = require('../controllers/userController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../middlewares/validation');
const { userSchema } = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'), getUsers);
router.get('/:id', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'), getUserById);
router.post('/', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'), validate(userSchema), createUser);
router.put('/:id', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'), updateUser);
router.delete('/:id', authorize('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'), deleteUser);

module.exports = router;