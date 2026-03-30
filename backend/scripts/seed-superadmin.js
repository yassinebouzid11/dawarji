const { PrismaClient } = require('@prisma/client');
const { hashPassword } = require('../src/utils/auth');
require('dotenv').config();

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_SUPER_ADMIN_EMAIL || 'superadmin@dawarji.local';
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD || 'SuperAdmin123!';
  const name = process.env.SEED_SUPER_ADMIN_NAME || 'Super Admin';

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`SUPER_ADMIN already exists: ${email}`);
    return;
  }

  const hashed = await hashPassword(password);
  const user = await prisma.user.create({
    data: {
      email,
      password: hashed,
      name,
      role: 'SUPER_ADMIN',
    },
  });

  console.log('Created initial SUPER_ADMIN user:', {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });
  console.log('Login credentials:');
  console.log('- email:', email);
  console.log('- password:', password);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
