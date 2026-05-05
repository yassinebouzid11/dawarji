const prisma = require('../config/database');

const getUsers = async (req, res, next) => {
  try {
    // Role-based visible list
    const roleMap = {
      SUPER_ADMIN: ['COMPANY_MANAGER'],
      COMPANY_MANAGER: ['REPARTITEUR', 'TRANSPORTEUR'],
      REPARTITEUR: ['TRANSPORTEUR'],
    };

    const allowedRoles = roleMap[req.user.role] || [];
    if (allowedRoles.length === 0) {
      return res.status(403).json({ message: 'Insufficient permissions to view users' });
    }

    const where = { role: { in: allowedRoles } };
    
    // Company isolation - COMPANY_MANAGER can only see users in their company
    if (req.user.role === 'COMPANY_MANAGER') {
      where.companyId = req.user.companyId;
    }
    
    console.log('Fetching users with filters:', { allowedRoles });

    const users = await prisma.user.findMany({
      where,
      select: { id: true, email: true, name: true, role: true, companyId: true, createdAt: true, company: { select: { name: true } } },
    });

    res.status(200).json({ users });
  } catch (error) {
    next(error);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await prisma.user.findUnique({
      where: { id: parseInt(id) },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json(user);
  } catch (error) {
    next(error);
  }
};

const createUser = async (req, res, next) => {
  try {
    const { email, password, name, role, companyId } = req.body;

    console.log('Creating user with data:', { email, name, role, companyId });
    // Check if user can create this role
    const creatorRole = req.user.role;
    const allowedRoles = {
      SUPER_ADMIN: ['COMPANY_MANAGER'],
      COMPANY_MANAGER: ['REPARTITEUR', 'TRANSPORTEUR'],
      REPARTITEUR: ['TRANSPORTEUR'],
    };

    if (!allowedRoles[creatorRole]?.includes(role)) {
      return res.status(403).json({ message: 'Insufficient permissions to create this role' });
    }

    // Company isolation - determine which company the user belongs to
    let userCompanyId = null;
    if (creatorRole === 'SUPER_ADMIN') {
      // SUPER_ADMIN can create COMPANY_MANAGER for any company
      userCompanyId = companyId ? parseInt(companyId) : null;
      if (!userCompanyId) {
        return res.status(400).json({ message: 'Company ID required for new Company Manager' });
      }
    } else if (creatorRole === 'COMPANY_MANAGER') {
      // COMPANY_MANAGER can only create users within their own company
      userCompanyId = req.user.companyId;
      if (!userCompanyId) {
        return res.status(400).json({ message: 'Company Manager not assigned to a company' });
      }
    } else {
      // REPARTITEUR cannot create other roles
      return res.status(403).json({ message: 'Insufficient permissions' });
    }

    const { hashPassword } = require('../utils/auth');
    const hashedPassword = await hashPassword(password);

    const user = await prisma.user.create({
      data: { email, password: hashedPassword, name, role, companyId: userCompanyId },
      select: { id: true, email: true, name: true, role: true, companyId: true, createdAt: true },
    });

    res.status(201).json(user);
  } catch (error) {
    next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, email, role, companyId } = req.body;

    // Only SUPER_ADMIN can change companyId
    if (companyId !== undefined && req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ message: 'Only SUPER_ADMIN can assign companies' });
    }

    // Only allow updating own profile or if admin/super
    if (req.user.id !== parseInt(id) && !['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }

    const updateData = { name, email, role };
    if (companyId !== undefined) {
      updateData.companyId = companyId ? parseInt(companyId) : null;
    }

    const user = await prisma.user.update({
      where: { id: parseInt(id) },
      data: updateData,
      select: { id: true, email: true, name: true, role: true, companyId: true, createdAt: true },
    });

    res.status(200).json(user);
  } catch (error) {
    next(error);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    console.log(`Attempting to delete user with id: ${id} by user: ${req.user.id} with role: ${req.user.role}`);

    // Prevent deleting self 
    if (req.user.id === parseInt(id)) {
      console.log(req.user);
      return res.status(400).json({ message: 'Cannot delete your own account' });
    }
    await prisma.user.delete({ where: { id: parseInt(id) } });
    res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getUsers, getUserById, createUser, updateUser, deleteUser };