const { register, login } = require('../services/authService');

const registerUser = async (req, res, next) => {
  try {
    const result = await register(req.body);
    console.log('User registered successfully:', result);
    res.status(201).json(result);
  } catch (error) {
    console.error('Error registering user:', error); 
    next(error);
  }
};

const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await login(email, password);
    console.log('User logged in successfully:', result);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

module.exports = { registerUser, loginUser };