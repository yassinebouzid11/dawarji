const prisma = require('../config/database');

const getUsers = async (req, res, next) => {
  try {
    // Role-based visible list
    const roleMap = {
      SUPER_ADMIN: ['ADMIN'],
      ADMIN: ['REPARTITEUR', 'TRANSPORTEUR'],
      REPARTITEUR: ['TRANSPORTEUR'],
    };

    const allowedRoles = roleMap[req.user.role] || [];
    if (allowedRoles.length === 0) {
      return res.status(403).json({ message: 'Insufficient permissions to view users' });
    }

    const where = { role: { in: allowedRoles } };
    
    console.log('Fetching users with filters:', { allowedRoles });

    const users = await prisma.user.findMany({
      where,
      select: { id: true, email: true, name: true, role: true, createdAt: true },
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
    const { email, password, name, role } = req.body;

    // Check if user can create this role
    const creatorRole = req.user.role;
    const allowedRoles = {
      SUPER_ADMIN: ['ADMIN'],
      ADMIN: ['REPARTITEUR', 'TRANSPORTEUR'],
      REPARTITEUR: ['TRANSPORTEUR'],
    };

    if (!allowedRoles[creatorRole]?.includes(role)) {
      return res.status(403).json({ message: 'Insufficient permissions to create this role' });
    }

    const { hashPassword, generateToken } = require('../utils/auth');
    const hashedPassword = await hashPassword(password);

    const user = await prisma.user.create({
      data: { email, password: hashedPassword, name, role },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });

    res.status(201).json(user);
  } catch (error) {
    next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, email, role } = req.body;

    // Only allow updating own profile or if admin/super
    if (req.user.id !== parseInt(id) && !['SUPER_ADMIN', 'ADMIN', 'REPARTITEUR'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }

    const user = await prisma.user.update({
      where: { id: parseInt(id) },
      data: { name, email, role },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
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