const express = require('express');
const { getMine, listAll, extend, cancel, startTrial } = require('../controllers/subscriptionController');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticate);

// Own subscription (any authenticated user)
router.get('/me', getMine);

// Super-admin only — manage everyone
router.get('/',             authorize('SUPER_ADMIN'), listAll);
router.post('/start-trial', authorize('SUPER_ADMIN'), startTrial);
router.post('/extend',      authorize('SUPER_ADMIN'), extend);
router.patch('/:id/cancel', authorize('SUPER_ADMIN'), cancel);

module.exports = router;
