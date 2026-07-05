const prisma = require('../config/database');
const { log } = require('../services/auditService');

const getUsers = async (req, res, next) => {
  try {
    const roleMap = {
      SUPER_ADMIN    : ['COMPANY_MANAGER'],
      COMPANY_MANAGER: ['REPARTITEUR', 'TRANSPORTEUR'],
      REPARTITEUR    : ['TRANSPORTEUR'],
    };

    const allowedRoles = roleMap[req.user.role] || [];
    if (!allowedRoles.length) return res.status(403).json({ message: 'Insufficient permissions to view users' });

    const where = { role: { in: allowedRoles } };
    if (req.user.role === 'COMPANY_MANAGER') where.companyId = req.user.companyId;

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select : { id: true, email: true, name: true, role: true, companyId: true, createdAt: true, company: { select: { name: true } } },
    });

    res.status(200).json({ users });
  } catch (error) { next(error); }
};

const getUserById = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where : { id: parseInt(req.params.id) },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.status(200).json(user);
  } catch (error) { next(error); }
};

const createUser = async (req, res, next) => {
  try {
    const { email, password, name, role, companyId } = req.body;
    const creatorRole = req.user.role;

    const allowedRoles = {
      SUPER_ADMIN    : ['COMPANY_MANAGER'],
      COMPANY_MANAGER: ['REPARTITEUR', 'TRANSPORTEUR'],
      REPARTITEUR    : ['TRANSPORTEUR'],
    };

    if (!allowedRoles[creatorRole]?.includes(role))
      return res.status(403).json({ message: 'Insufficient permissions to create this role' });

    let userCompanyId = null;
    if (creatorRole === 'SUPER_ADMIN') {
      userCompanyId = companyId ? parseInt(companyId) : null;
      if (!userCompanyId) return res.status(400).json({ message: 'Company ID required for new Company Manager' });
    } else if (creatorRole === 'COMPANY_MANAGER') {
      userCompanyId = req.user.companyId;
      if (!userCompanyId) return res.status(400).json({ message: 'Company Manager not assigned to a company' });
    } else {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }

    const { hashPassword } = require('../utils/auth');
    const hashedPassword   = await hashPassword(password);

    let user;
    try {
      user = await prisma.user.create({
        data  : { email, password: hashedPassword, name, role, companyId: userCompanyId },
        select: { id: true, email: true, name: true, role: true, companyId: true, createdAt: true },
      });
    } catch (err) {
      // User.email is globally unique across the platform, so a collision here
      // means the address is already taken by a user in this OR another company.
      // Surface a targeted 409 so the UI can flag the email field directly.
      if (isEmailUniqueViolation(err)) {
        return res.status(409).json({ field: 'email', message: 'This email is already registered on the platform. Please use a different address.' });
      }
      throw err;
    }

    const company = userCompanyId
      ? await prisma.company.findUnique({ where: { id: userCompanyId }, select: { name: true } })
      : null;

    await log({
      user    : req.user,
      action  : 'CREATE_USER',
      entity  : 'User',
      entityId: user.id,
      after   : { name: user.name, email: user.email, role: user.role, company: company?.name ?? '—' },
      ip      : req.ip,
    });

    res.status(201).json(user);
  } catch (error) { next(error); }
};

// Prisma raises P2002 with meta.target listing the offending column(s) when a
// unique index is violated. Shape varies across drivers (array vs string),
// so we probe both.
function isEmailUniqueViolation(err) {
  if (err?.code !== 'P2002') return false;
  const target = err.meta?.target;
  if (Array.isArray(target)) return target.includes('email');
  if (typeof target === 'string') return target.toLowerCase().includes('email');
  return false;
}

const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, email, role, companyId, password, currentPassword } = req.body;

    if (companyId !== undefined && !['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'].includes(req.user.role))
      return res.status(403).json({ message: 'Only SUPER_ADMIN can assign companies' });
    if (req.user.id !== parseInt(id) && !['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'].includes(req.user.role))
      return res.status(403).json({ message: 'Insufficient permissions' });

    // Password reset: only SUPER_ADMIN and COMPANY_MANAGER may change other users' passwords.
    if (password !== undefined && password !== '' &&
        !['SUPER_ADMIN', 'COMPANY_MANAGER', 'REPARTITEUR'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }

    const existing = await prisma.user.findUnique({ where: { id: parseInt(id) }, select: { name: true, email: true, role: true, companyId: true } });

    const updateData = { name, email, role };
    if (companyId !== undefined) updateData.companyId = companyId ? parseInt(companyId) : null;

    let passwordChanged = false;
    if (password !== undefined && password !== '') {
      if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });

      // Self-service password change requires the current password.
      // Admin-initiated resets on other accounts do not.
      if (req.user.id === parseInt(id)) {
        if (!currentPassword) return res.status(400).json({ message: 'Current password is required' });
        const account = await prisma.user.findUnique({ where: { id: parseInt(id) }, select: { password: true } });
        const { comparePassword } = require('../utils/auth');
        const ok = account && await comparePassword(currentPassword, account.password);
        if (!ok) return res.status(400).json({ message: 'Current password is incorrect' });
      }

      const { hashPassword } = require('../utils/auth');
      updateData.password = await hashPassword(password);
      passwordChanged = true;
    }

    let user;
    try {
      user = await prisma.user.update({
        where : { id: parseInt(id) },
        data  : updateData,
        select: { id: true, email: true, name: true, role: true, companyId: true, createdAt: true },
      });
    } catch (err) {
      if (isEmailUniqueViolation(err)) {
        return res.status(409).json({ field: 'email', message: 'This email is already registered on the platform. Please use a different address.' });
      }
      throw err;
    }

    const existingCompany = existing?.companyId
      ? await prisma.company.findUnique({ where: { id: existing.companyId }, select: { name: true } })
      : null;
    const updatedCompany = user.companyId
      ? await prisma.company.findUnique({ where: { id: user.companyId }, select: { name: true } })
      : null;

    await log({
      user    : req.user,
      action  : 'UPDATE_USER',
      entity  : 'User',
      entityId: id,
      before  : { name: existing?.name, email: existing?.email, role: existing?.role, company: existingCompany?.name ?? '—' },
      after   : {
        name: user.name, email: user.email, role: user.role,
        company: updatedCompany?.name ?? '—',
        ...(passwordChanged ? { passwordChanged: true } : {}),
      },
      ip      : req.ip,
    });

    res.status(200).json(user);
  } catch (error) { next(error); }
};

const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (req.user.id === parseInt(id))
      return res.status(400).json({ message: 'Cannot delete your own account' });

    const existing = await prisma.user.findUnique({
      where  : { id: parseInt(id) },
      select : { name: true, email: true, role: true, companyId: true },
    });

    const existingCompany = existing?.companyId
      ? await prisma.company.findUnique({ where: { id: existing.companyId }, select: { name: true } })
      : null;

    await prisma.user.delete({ where: { id: parseInt(id) } });

    await log({
      user    : req.user,
      action  : 'DELETE_USER',
      entity  : 'User',
      entityId: id,
      before  : { name: existing?.name, email: existing?.email, role: existing?.role, company: existingCompany?.name ?? '—' },
      ip      : req.ip,
    });

    res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) { next(error); }
};

module.exports = { getUsers, getUserById, createUser, updateUser, deleteUser };