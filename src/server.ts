import app from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { Role, UserStatus } from '@prisma/client';
import { hashPassword } from './utils/hashing';
import { startReminderCron } from './modules/notifications/reminder.cron';

const PORT = env.PORT;

const ensureRootSuperAdmin = async () => {
  try {
    const superAdminEmail = process.env.SUPER_ADMIN_EMAIL || 'superadmin@admin.com';
    const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD || 'superadmin123@';

    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { email: superAdminEmail },
          { role: Role.SUPER_ADMIN },
        ],
      },
    });

    if (!existing) {
      const hashedPassword = await hashPassword(superAdminPassword);
      const created = await prisma.user.create({
        data: {
          email: superAdminEmail,
          passwordHash: hashedPassword,
          fullName: 'Root Super Administrator',
          role: Role.SUPER_ADMIN,
          status: UserStatus.ACTIVE,
          isActive: true,
        },
      });
      console.log(`👑 Root Super Admin initialized: ${created.email} (${created.role})`);
    } else {
      console.log(`👑 Super Admin account verified: ${existing.email}`);
    }
  } catch (err) {
    console.warn('⚠️  Could not verify/seed root Super Admin on startup:', err);
  }
};

const server = app.listen(PORT, async () => {
  console.log(`🚀 LMS Backend Server running in ${env.NODE_ENV} mode on port ${PORT}`);
  console.log(`📌 API Endpoint Base: http://localhost:${PORT}/api/v1`);
  await ensureRootSuperAdmin();
  startReminderCron();
});

const gracefulShutdown = async (signal: string) => {
  console.log(`\n⚠️  Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    console.log('🔌 HTTP server closed.');
    await prisma.$disconnect();
    console.log('📦 Database connection disconnected.');
    process.exit(0);
  });
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
