const express = require('express');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../middlewares/validation');
const {
  getCompanies,
  getCompanyById,
  createCompany,
  updateCompany,
  deleteCompany
} = require('../controllers/companyController');
const { companySchema } = require('../utils/validationSchemas');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN'), getCompanies);
router.get('/:id', getCompanyById);
router.post('/', authorize('SUPER_ADMIN'), validate(companySchema), createCompany);
router.put('/:id', authorize('SUPER_ADMIN'), validate(companySchema), updateCompany);
router.delete('/:id', authorize('SUPER_ADMIN'), deleteCompany);

module.exports = router;
