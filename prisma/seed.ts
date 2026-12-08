import { PrismaClient, Role, UserStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

export async function seedRootSuperAdmin(prismaClient: PrismaClient = prisma) {
  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL || 'superadmin@admin.com';
  const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD || 'superadmin123@';
  const hashedPassword = await bcrypt.hash(superAdminPassword, 10);

  const superAdmin = await prismaClient.user.upsert({
    where: { email: superAdminEmail },
    update: {
      role: Role.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
      isActive: true,
      passwordHash: hashedPassword,
    },
    create: {
      email: superAdminEmail,
      passwordHash: hashedPassword,
      fullName: 'Super Administrator',
      role: Role.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
      isActive: true,
    },
  });

  return superAdmin;
}

async function main() {
  console.log('🌱 Seeding Super Admin and Admin accounts...');

  // 1. Create or update root Super Admin
  const superAdmin = await seedRootSuperAdmin(prisma);
  console.log(`  ✅ Root Super Admin created/updated: ${superAdmin.email} (Role: ${superAdmin.role})`);

  // 2. Create or update default Operational Admin
  const adminHashedPassword = await bcrypt.hash('Password123!', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@lms.test' },
    update: {
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
      isActive: true,
      passwordHash: adminHashedPassword,
    },
    create: {
      email: 'admin@lms.test',
      passwordHash: adminHashedPassword,
      fullName: 'System Administrator',
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
      isActive: true,
    },
  });

  console.log(`  ✅ Admin created/updated: ${admin.email} (Role: ${admin.role})`);
  console.log('🎉 Seeding complete!');
}

if (require.main === module) {
  main()
    .catch((e) => {
      console.error('❌ Seeding failed:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
