const prisma = require('../config/database');
const { hashPassword, comparePassword, generateToken } = require('../utils/auth');
const { log } = require('./auditService');

const register = async (userData) => {
  const { email, password, name, role, companyId } = userData;

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) throw new Error('User already exists');

  const hashedPassword = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      email,
      password    : hashedPassword,
      name,
      role        : role || 'TRANSPORTEUR',
      companyId   : companyId ? parseInt(companyId) : null,
    },
  });

  const token = generateToken(user);
  return {
    user : { id: user.id, email: user.email, name: user.name, role: user.role, companyId: user.companyId },
    token,
  };
};

const login = async (email, password, ip) => {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error('Invalid credentials');

  const isPasswordValid = await comparePassword(password, user.password);
  if (!isPasswordValid) throw new Error('Invalid credentials');

  // Update lastLoginAt — best effort, fire-and-forget. A transient DB
  // lock on this row must never prevent the user from logging in.
  prisma.user
    .update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
    .catch(err => console.error('[Auth] lastLoginAt update failed:', err.message));

  // Audit log — already swallows its own errors; don't block login on it.
  log({
    user  : { id: user.id, name: user.name, role: user.role, companyId: user.companyId },
    action: 'LOGIN',
    entity: 'Auth',
    after : { email: user.email },
    ip,
  });

  const token = generateToken(user);
  return {
    user : { id: user.id, email: user.email, name: user.name, role: user.role, companyId: user.companyId },
    token,
  };
};

module.exports = { register, login };