const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findUnique({ where: { email: 'admin@edustream.com' } });
  console.log("User:", user);
  if (user) {
    const isValid = await bcrypt.compare('password123', user.password);
    console.log("Is password valid?", isValid);
  }
}

main().finally(() => prisma.$disconnect());
