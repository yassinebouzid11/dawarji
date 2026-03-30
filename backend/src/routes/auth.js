const express = require('express');
const { registerUser, loginUser } = require('../controllers/authController');
const { validate } = require('../middlewares/validation');
const { userSchema, loginSchema } = require('../utils/validationSchemas');

const router = express.Router();

router.post('/register', validate(userSchema), registerUser);
router.post('/login', validate(loginSchema), loginUser);

module.exports = router;