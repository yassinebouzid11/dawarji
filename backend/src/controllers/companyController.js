const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Get all companies (SUPER_ADMIN only)
const getCompanies = async (req, res) => {
  try {
    // Only SUPER_ADMIN can access all companies
    if (req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Access denied. Only SUPER_ADMIN can view all companies.' });
    }

    const companies = await prisma.company.findMany({
      include: {
        users: {
          select: { id: true, name: true, email: true, role: true }
        },
        _count: {
          select: { users: true, clients: true, commandes: true, ventes: true, depenses: true, produits: true }
        }
      }
    });

    res.json({ companies });
  } catch (error) {
    console.error('Error fetching companies:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get company by ID (SUPER_ADMIN or COMPANY_MANAGER of that company)
const getCompanyById = async (req, res) => {
  try {
    const { id } = req.params;

    const company = await prisma.company.findUnique({
      where: { id: parseInt(id) },
      include: {
        users: {
          select: { id: true, name: true, email: true, role: true }
        },
        _count: {
          select: { users: true, clients: true, commandes: true, ventes: true, depenses: true, produits: true }
        }
      }
    });

    if (!company) {
      return res.status(404).json({ error: 'Company not found' });
    }

    // Only SUPER_ADMIN or COMPANY_MANAGER of this company can view
    if (req.user.role !== 'SUPER_ADMIN' && req.user.companyId !== company.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json({ company });
  } catch (error) {
    console.error('Error fetching company:', error);
    res.status(500).json({ error: error.message });
  }
};

// Create company (SUPER_ADMIN only)
const createCompany = async (req, res) => {
  try {
    // Only SUPER_ADMIN can create companies
    if (req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Access denied. Only SUPER_ADMIN can create companies.' });
    }

    const { name, email, phone, address } = req.body;

    // Check if email already exists
    const existingCompany = await prisma.company.findUnique({
      where: { email }
    });

    if (existingCompany) {
      return res.status(400).json({ error: 'Email already exists' });
    }

    const company = await prisma.company.create({
      data: {
        name,
        email,
        phone: phone || null,
        address: address || null
      }
    });

    res.status(201).json({ company });
  } catch (error) {
    console.error('Error creating company:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update company (SUPER_ADMIN only)
const updateCompany = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, phone, address } = req.body;

    // Only SUPER_ADMIN can update companies
    if (req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Access denied. Only SUPER_ADMIN can update companies.' });
    }

    // Check if company exists
    const company = await prisma.company.findUnique({
      where: { id: parseInt(id) }
    });

    if (!company) {
      return res.status(404).json({ error: 'Company not found' });
    }

    // Check if new email already exists (if email is being changed)
    if (email && email !== company.email) {
      const existingCompany = await prisma.company.findUnique({
        where: { email }
      });

      if (existingCompany) {
        return res.status(400).json({ error: 'Email already exists' });
      }
    }

    const updatedCompany = await prisma.company.update({
      where: { id: parseInt(id) },
      data: {
        ...(name && { name }),
        ...(email && { email }),
        ...(phone !== undefined && { phone }),
        ...(address !== undefined && { address })
      }
    });

    res.json({ company: updatedCompany });
  } catch (error) {
    console.error('Error updating company:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete company (SUPER_ADMIN only)
const deleteCompany = async (req, res) => {
  try {
    const { id } = req.params;

    // Only SUPER_ADMIN can delete companies
    if (req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Access denied. Only SUPER_ADMIN can delete companies.' });
    }

    // Check if company exists
    const company = await prisma.company.findUnique({
      where: { id: parseInt(id) }
    });

    if (!company) {
      return res.status(404).json({ error: 'Company not found' });
    }

    // Delete company (cascade will handle related data)
    await prisma.company.delete({
      where: { id: parseInt(id) }
    });

    res.json({ message: 'Company deleted successfully' });
  } catch (error) {
    console.error('Error deleting company:', error);
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  getCompanies,
  getCompanyById,
  createCompany,
  updateCompany,
  deleteCompany
};
