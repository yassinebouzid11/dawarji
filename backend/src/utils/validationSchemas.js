const Joi = require('joi');

const userSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  name: Joi.string().required(),
  role: Joi.string().valid('SUPER_ADMIN', 'ADMIN', 'REPARTITEUR', 'TRANSPORTEUR').default('TRANSPORTEUR'),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

const clientSchema = Joi.object({
  name: Joi.string().required(),
  email: Joi.string().email().allow(null, ''),
  phone: Joi.string().allow(null, ''),
  address: Joi.string().allow(null, ''),
});

const commandeSchema = Joi.object({
  clientId: Joi.number().integer().required(),
  transporteurId: Joi.number().integer().required(),
  date: Joi.date().default(() => new Date()),
  status: Joi.string().valid('pending', 'in_progress', 'completed', 'cancelled').default('pending'),
  totalAmount: Joi.number().min(0),
  description: Joi.string().allow(null, ''),
});

const venteSchema = Joi.object({
  commandeId: Joi.number().integer().required(),
  amount: Joi.number().min(0).required(),
  date: Joi.date().default(() => new Date()),
  description: Joi.string().allow(null, ''),
});

const depenseSchema = Joi.object({
  commandeId: Joi.number().integer().allow(null),
  amount: Joi.number().min(0).required(),
  date: Joi.date().default(() => new Date()),
  description: Joi.string().allow(null, ''),
  category: Joi.string().allow(null, ''),
});

const stockSchema = Joi.object({
  productName: Joi.string().required(),
  quantity: Joi.number().integer().min(0).default(0),
  unitPrice: Joi.number().min(0).required(),
  description: Joi.string().allow(null, ''),
});

module.exports = {
  userSchema,
  loginSchema,
  clientSchema,
  commandeSchema,
  venteSchema,
  depenseSchema,
  stockSchema,
};