const Joi = require('joi');

const userSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  name: Joi.string().required(),
  role: Joi.string().valid('SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR', 'TRANSPORTEUR').default('TRANSPORTEUR'),
  companyId: Joi.number().integer().allow(null, '').optional(),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

const companySchema = Joi.object({
  name: Joi.string().required(),
  email: Joi.string().email().required(),
  phone: Joi.string().allow(null, ''),
  address: Joi.string().allow(null, ''),
});

const clientSchema = Joi.object({
  name: Joi.string().required(),
  email: Joi.string().email().allow(null, ''),
  phone: Joi.string().allow(null, ''),
  address: Joi.string().allow(null, ''),
  latitude: Joi.number().min(-90).max(90).allow(null),
  longitude: Joi.number().min(-180).max(180).allow(null),
  companyId: Joi.number().integer(),
});

const commandeSchema = Joi.object({
  clientId: Joi.number().integer().required(),
  transporteurId: Joi.number().integer().required(),
  companyId: Joi.number().integer(),
  date: Joi.date().default(() => new Date()),
  status: Joi.string().valid('pending', 'in_progress', 'completed', 'cancelled').default('pending'),
  totalPrice: Joi.number().min(0),
  description: Joi.string().allow(null, ''),
  // 'cash' is settled on delivery; 'credit' is tracked via the payments table.
  // amountPaid / paidAt are server-managed and intentionally NOT accepted here.
  paymentMode: Joi.string().valid('cash', 'credit').default('cash'),
  produits: Joi.array().items(Joi.object({
    produitId: Joi.number().integer().required(),
    quantity: Joi.number().integer().min(1).required(),
  })).min(1).required(),
});

const venteSchema = Joi.object({
  // Optional: if the caller picked an existing client from the search, send
  // its id so the controller doesn't even need to look it up by name.
  clientId      : Joi.number().integer(),
  clientName    : Joi.string().required(),
  clientAddress : Joi.string().allow(null, ''),
  companyId     : Joi.number().integer(),
  date          : Joi.date().default(() => new Date()),
  description   : Joi.string().allow(null, ''),
  produits      : Joi.array().items(
    Joi.object({
      produitId: Joi.number().integer().required(),
      quantity : Joi.number().integer().min(1).required(),
    })
  ).min(1).required(),
});

const depenseSchema = Joi.object({
  amount: Joi.number().min(0).required(),
  companyId: Joi.number().integer(),
  date: Joi.date().default(() => new Date()),
  description: Joi.string().allow(null, ''),
  localisation: Joi.string().allow(null, '').default(''),
  latitude: Joi.number().min(-90).max(90).allow(null),
  longitude: Joi.number().min(-180).max(180).allow(null),
});

const produitSchema = Joi.object({
  productName: Joi.string().required(),
  companyId: Joi.number().integer(),
  quantity: Joi.number().integer().min(0).default(0),
  unitPrice: Joi.number().min(0).required(),
  description: Joi.string().allow(null, ''),
  taxes: Joi.array().items(Joi.object({
    name: Joi.string().trim().min(1).required(),
    rate: Joi.number().min(0).required(),
  })).default([]),
});

module.exports = {
  userSchema,
  loginSchema,
  companySchema,
  clientSchema,
  commandeSchema,
  venteSchema,
  depenseSchema,
  produitSchema,
};