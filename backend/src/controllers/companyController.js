const prisma = require('../config/database');
const { log } = require('../services/auditService');

const getCompanies = async (req, res) => {
  try {
    if (req.user.role !== 'SUPER_ADMIN')
      return res.status(403).json({ error: 'Access denied. Only SUPER_ADMIN can view all companies.' });

    const companies = await prisma.company.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        users: { select: { id: true, name: true, email: true, role: true } },
        _count: { select: { users: true, clients: true, commandes: true, ventes: true, depenses: true, produits: true } },
      },
    });
    res.json({ companies });
  } catch (error) { res.status(500).json({ error: error.message }); }
};

const getCompanyById = async (req, res) => {
  try {
    const company = await prisma.company.findUnique({
      where  : { id: parseInt(req.params.id) },
      include: {
        users: { select: { id: true, name: true, email: true, role: true } },
        _count: { select: { users: true, clients: true, commandes: true, ventes: true, depenses: true, produits: true } },
      },
    });
    if (!company) return res.status(404).json({ error: 'Company not found' });
    if (req.user.role !== 'SUPER_ADMIN' && req.user.companyId !== company.id)
      return res.status(403).json({ error: 'Access denied' });
    res.json({ company });
  } catch (error) { res.status(500).json({ error: error.message }); }
};

const createCompany = async (req, res) => {
  try {
    if (req.user.role !== 'SUPER_ADMIN')
      return res.status(403).json({ error: 'Access denied. Only SUPER_ADMIN can create companies.' });

    const { name, email, phone, address } = req.body;
    const existing = await prisma.company.findUnique({ where: { email } });
    if (existing) return res.status(400).json({ error: 'Email already exists' });

    const company = await prisma.company.create({ data: { name, email, phone: phone || null, address: address || null } });

    await log({
      user    : req.user,
      action  : 'CREATE_COMPANY',
      entity  : 'Company',
      entityId: company.id,
      after   : { name: company.name, email: company.email },
      ip      : req.ip,
    });

    res.status(201).json({ company });
  } catch (error) { res.status(500).json({ error: error.message }); }
};

const updateCompany = async (req, res) => {
  try {
    if (req.user.role !== 'SUPER_ADMIN')
      return res.status(403).json({ error: 'Access denied. Only SUPER_ADMIN can update companies.' });

    const { id } = req.params;
    const { name, email, phone, address } = req.body;

    const existing = await prisma.company.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ error: 'Company not found' });
    if (email && email !== existing.email) {
      const dup = await prisma.company.findUnique({ where: { email } });
      if (dup) return res.status(400).json({ error: 'Email already exists' });
    }

    const company = await prisma.company.update({
      where: { id: parseInt(id) },
      data : {
        ...(name    && { name }),
        ...(email   && { email }),
        ...(phone   !== undefined && { phone }),
        ...(address !== undefined && { address }),
      },
    });

    await log({
      user    : req.user,
      action  : 'UPDATE_COMPANY',
      entity  : 'Company',
      entityId: id,
      before  : { name: existing.name, email: existing.email, phone: existing.phone, address: existing.address },
      after   : { name: company.name,  email: company.email,  phone: company.phone,  address: company.address },
      ip      : req.ip,
    });

    res.json({ company });
  } catch (error) { res.status(500).json({ error: error.message }); }
};

const deleteCompany = async (req, res) => {
  try {
    if (req.user.role !== 'SUPER_ADMIN')
      return res.status(403).json({ error: 'Access denied. Only SUPER_ADMIN can delete companies.' });

    const { id } = req.params;
    const existing = await prisma.company.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ error: 'Company not found' });

    await prisma.company.delete({ where: { id: parseInt(id) } });

    await log({
      user    : req.user,
      action  : 'DELETE_COMPANY',
      entity  : 'Company',
      entityId: id,
      before  : { name: existing.name, email: existing.email },
      ip      : req.ip,
    });

    res.json({ message: 'Company deleted successfully' });
  } catch (error) { res.status(500).json({ error: error.message }); }
};

module.exports = { getCompanies, getCompanyById, createCompany, updateCompany, deleteCompany };