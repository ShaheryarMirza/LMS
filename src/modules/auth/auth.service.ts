import crypto from 'crypto';
import { Role, UserStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { comparePassword } from '../../utils/hashing';
import { signToken } from '../../utils/jwt';
import { AppError } from '../../utils/apiResponse';
import { LoginInput } from './auth.schema';

export class AuthService {
  async login(
    input: LoginInput,
    meta?: {
      ipAddress?: string;
      userAgent?: string;
      deviceFingerprint?: string;
      headers?: Record<string, any>;
    }
  ) {
    const rawIdentifier = (input.identifier || input.email)!.trim();

    // Check if identifier is email or studentId
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawIdentifier);

    let user = null;
    if (isEmail) {
      user = await prisma.user.findFirst({
        where: { email: { equals: rawIdentifier, mode: 'insensitive' } },
      });
    } else {
      user = await prisma.user.findFirst({
        where: { studentId: { equals: rawIdentifier, mode: 'insensitive' } },
      });
    }

    if (!user) {
      throw new AppError('Invalid credentials', 401);
    }

    // CRITICAL: Students must authenticate strictly via Student ID, never via email
    if (isEmail && user.role === Role.STUDENT) {
      throw new AppError(
        'Students must log in using their Student ID, not an email address.',
        403
      );
    }

    // Inspect incoming user-agent for official Windows Desktop Client signature
    const userAgent = (meta?.userAgent || '').toString();
    const isDesktopClient = userAgent.includes('VMAFINTAX-Desktop-Client');

    // Strict Native Blackout Container Gate:
    // Students MUST ONLY access via the official Windows Desktop Client.
    // Standard web browser login is strictly prohibited for students.
    // Instructors and Admins bypass this check.
    if (user.role === Role.STUDENT && !isDesktopClient) {
      throw new AppError(
        'Browser access is disabled for students. Please download and launch the official VMAFINTAX Windows Desktop Application (.exe) to access your lectures.',
        403
      );
    }

    const isPasswordValid = await comparePassword(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new AppError('Invalid credentials', 401);
    }

    if (user.status === UserStatus.SUSPENDED) {
      throw new AppError('Account is suspended. Please contact system administrator.', 403);
    }

    if (!user.isActive) {
      throw new AppError('Account is deactivated', 403);
    }

    // Strict Device Binding Enforcement for Students
    if (user.role === Role.STUDENT) {
      if (!input.deviceInfo || !input.deviceInfo.deviceHash) {
        throw new AppError(
          'Device information (deviceHash, deviceName, deviceType) is required for student login.',
          400
        );
      }

      const existingDevices = await prisma.registeredDevice.findMany({
        where: { userId: user.id },
      });

      const matchedDevice = existingDevices.find(
        (d) => d.deviceHash === input.deviceInfo!.deviceHash
      );

      if (matchedDevice) {
        // Case A (Device already registered): update lastLoginAt, allow login
        await prisma.registeredDevice.update({
          where: { id: matchedDevice.id },
          data: {
            lastLoginAt: new Date(),
            deviceName: input.deviceInfo.deviceName || matchedDevice.deviceName,
            deviceType: input.deviceInfo.deviceType || matchedDevice.deviceType,
          },
        });
      } else if (existingDevices.length < 2) {
        // Case B (New device & deviceCount < 2): insert new row, allow login
        await prisma.registeredDevice.create({
          data: {
            userId: user.id,
            deviceHash: input.deviceInfo.deviceHash,
            deviceName: input.deviceInfo.deviceName,
            deviceType: input.deviceInfo.deviceType,
            lastLoginAt: new Date(),
          },
        });
      } else {
        // Case C (New device & deviceCount >= 2): reject with 403 Forbidden
        throw new AppError(
          'Device limit reached (Max 2 devices allowed). Your account is bound to your registered devices. Contact Administrator to reset your device slots.',
          403
        );
      }
    } else if (input.deviceInfo) {
      // Non-students (Instructors, Admins) - record/update device if provided without 2-device cap
      await prisma.registeredDevice.upsert({
        where: {
          userId_deviceHash: {
            userId: user.id,
            deviceHash: input.deviceInfo.deviceHash,
          },
        },
        update: {
          lastLoginAt: new Date(),
          deviceName: input.deviceInfo.deviceName,
          deviceType: input.deviceInfo.deviceType,
        },
        create: {
          userId: user.id,
          deviceHash: input.deviceInfo.deviceHash,
          deviceName: input.deviceInfo.deviceName,
          deviceType: input.deviceInfo.deviceType,
          lastLoginAt: new Date(),
        },
      });
    }

    const token = signToken({
      id: user.id,
      userId: user.id, // backward compatibility
      role: user.role,
      studentId: user.studentId,
      email: user.email,
      fullName: user.fullName,
    });

    // Track user session (max 2 active concurrent sessions)
    const refreshToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.userSession.create({
      data: {
        userId: user.id,
        refreshToken,
        deviceFingerprint: meta?.deviceFingerprint || input.deviceInfo?.deviceHash || null,
        ipAddress: meta?.ipAddress || null,
        userAgent: meta?.userAgent || input.deviceInfo?.deviceName || null,
        expiresAt,
      },
    });

    // Enforce max 2 concurrent active sessions per user
    const activeSessions = await prisma.userSession.findMany({
      where: {
        userId: user.id,
        expiresAt: { gt: new Date() },
      },
      orderBy: { lastActiveAt: 'asc' },
    });

    if (activeSessions.length > 2) {
      const sessionsToDelete = activeSessions.slice(0, activeSessions.length - 2);
      await prisma.userSession.deleteMany({
        where: {
          id: { in: sessionsToDelete.map((s) => s.id) },
        },
      });
    }

    const { passwordHash, ...userWithoutPassword } = user;

    return { user: userWithoutPassword, token };
  }

  async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        studentId: true,
        email: true,
        fullName: true,
        phoneNumber: true,
        address: true,
        bio: true,
        role: true,
        status: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    return user;
  }
}

export const authService = new AuthService();
