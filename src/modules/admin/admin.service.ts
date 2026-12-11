import axios from 'axios';
import { Role, UserStatus, EnrollmentStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { AppError } from '../../utils/apiResponse';
import { hashPassword } from '../../utils/hashing';
import { zoomService } from '../integrations/zoom/zoom.service';
import { emailService } from '../notifications/email.service';
import {
  CreateStudentInput,
  UpdateUserInput,
  CreateInstructorInput,
  CreateAdminInput,
  AdminEnrollCourseInput,
  AdminEnrollBatchInput,
  UpdateZoomIntegrationInput,
  TestZoomIntegrationInput,
} from './admin.schema';

export class AdminService {
  async createStudent(input: CreateStudentInput) {
    const existing = await prisma.user.findFirst({
      where: { studentId: { equals: input.studentId.trim(), mode: 'insensitive' } },
    });

    if (existing) {
      throw new AppError('Student with this studentId already exists', 409);
    }

    const normalizedEmail = input.email?.trim() ? input.email.trim().toLowerCase() : null;
    if (normalizedEmail) {
      const existingEmail = await prisma.user.findFirst({
        where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
      });
      if (existingEmail) {
        throw new AppError('User with this email already exists', 409);
      }
    }

    const hashedPassword = await hashPassword(input.password);

    const student = await prisma.user.create({
      data: {
        fullName: input.fullName.trim(),
        studentId: input.studentId.trim(),
        phoneNumber: input.phoneNumber.trim(),
        address: input.address?.trim() || null,
        passwordHash: hashedPassword,
        role: Role.STUDENT,
        status: UserStatus.ACTIVE,
        email: normalizedEmail,
      },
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

    return student;
  }

  async updateUser(id: string, input: UpdateUserInput) {
    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    let nextEmail: string | null | undefined = undefined;
    if (input.email !== undefined) {
      const trimmedEmail = input.email.trim().toLowerCase();
      if (trimmedEmail) {
        const existingEmail = await prisma.user.findFirst({
          where: {
            email: { equals: trimmedEmail, mode: 'insensitive' },
            id: { not: id },
          },
        });
        if (existingEmail) {
          throw new AppError('User with this email already exists', 409);
        }
        nextEmail = trimmedEmail;
      } else if (user.role === Role.STUDENT) {
        nextEmail = null;
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        fullName: input.fullName !== undefined ? input.fullName.trim() : undefined,
        email: nextEmail,
        phoneNumber: input.phoneNumber !== undefined ? input.phoneNumber.trim() || null : undefined,
        address: input.address !== undefined ? input.address.trim() || null : undefined,
      },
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

    return updated;
  }

  async createInstructor(input: CreateInstructorInput) {
    const existing = await prisma.user.findFirst({
      where: { email: { equals: input.email.trim(), mode: 'insensitive' } },
    });

    if (existing) {
      throw new AppError('Instructor with this email already exists', 409);
    }

    const hashedPassword = await hashPassword(input.password);

    const instructor = await prisma.user.create({
      data: {
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phoneNumber: input.phoneNumber.trim(),
        passwordHash: hashedPassword,
        bio: input.bio?.trim() || null,
        address: input.address?.trim() || null,
        role: Role.INSTRUCTOR,
        status: UserStatus.ACTIVE,
        studentId: null,
      },
      select: {
        id: true,
        studentId: true,
        email: true,
        fullName: true,
        phoneNumber: true,
        bio: true,
        address: true,
        role: true,
        status: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return instructor;
  }

  async createAdmin(input: CreateAdminInput) {
    const existing = await prisma.user.findFirst({
      where: { email: { equals: input.email.trim(), mode: 'insensitive' } },
    });

    if (existing) {
      throw new AppError('Admin with this email already exists', 409);
    }

    const hashedPassword = await hashPassword(input.password);

    const admin = await prisma.user.create({
      data: {
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phoneNumber: input.phoneNumber.trim(),
        passwordHash: hashedPassword,
        role: Role.ADMIN,
        status: UserStatus.ACTIVE,
        isActive: true,
        studentId: null,
      },
      select: {
        id: true,
        studentId: true,
        email: true,
        fullName: true,
        phoneNumber: true,
        role: true,
        status: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return admin;
  }

  async getAdmins() {
    const admins = await prisma.user.findMany({
      where: { role: Role.ADMIN },
      select: {
        id: true,
        studentId: true,
        email: true,
        fullName: true,
        phoneNumber: true,
        role: true,
        status: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return admins;
  }

  async toggleAdminStatus(id: string, targetStatus?: UserStatus) {
    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new AppError('Admin user not found', 404);
    }

    if (user.role !== Role.ADMIN) {
      throw new AppError('Target user is not an Admin', 400);
    }

    const nextStatus = targetStatus || (user.status === UserStatus.ACTIVE ? UserStatus.SUSPENDED : UserStatus.ACTIVE);

    const updated = await prisma.user.update({
      where: { id },
      data: {
        status: nextStatus,
        isActive: nextStatus === UserStatus.ACTIVE,
      },
      select: {
        id: true,
        studentId: true,
        email: true,
        fullName: true,
        phoneNumber: true,
        role: true,
        status: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (nextStatus === UserStatus.SUSPENDED) {
      await prisma.userSession.deleteMany({
        where: { userId: id },
      });
    }

    return updated;
  }

  async deleteAdmin(id: string, requesterId?: string) {
    if (requesterId && requesterId === id) {
      throw new AppError('Cannot delete your own account', 400);
    }

    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new AppError('Admin user not found', 404);
    }

    if (user.role !== Role.ADMIN) {
      throw new AppError('Only accounts with role ADMIN can be deleted via this endpoint', 400);
    }

    await prisma.userSession.deleteMany({
      where: { userId: id },
    });

    await prisma.user.delete({
      where: { id },
    });

    return {
      id,
      message: `Admin account "${user.fullName}" deleted successfully`,
    };
  }

  async getUsers(params: {
    page?: number;
    limit?: number;
    role?: Role;
    status?: UserStatus;
    search?: string;
    q?: string;
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.max(1, Math.min(100, params.limit || 20));
    const skip = (page - 1) * limit;

    const whereClause: any = {};

    if (params.role) {
      whereClause.role = params.role;
    }

    if (params.status) {
      whereClause.status = params.status;
    }

    const searchTerm = (params.search || params.q)?.trim();
    if (searchTerm) {
      whereClause.OR = [
        { fullName: { contains: searchTerm, mode: 'insensitive' } },
        { studentId: { contains: searchTerm, mode: 'insensitive' } },
        { email: { contains: searchTerm, mode: 'insensitive' } },
        { phoneNumber: { contains: searchTerm, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where: whereClause,
        skip,
        take: limit,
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
          _count: {
            select: {
              devices: true,
              sessions: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.count({ where: whereClause }),
    ]);

    return {
      users: users.map((u) => ({
        id: u.id,
        studentId: u.studentId,
        email: u.email,
        fullName: u.fullName,
        phoneNumber: u.phoneNumber,
        address: u.address,
        bio: u.bio,
        role: u.role,
        status: u.status,
        isActive: u.isActive,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
        deviceCount: u._count.devices,
        activeSessionsCount: u._count.sessions,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // --- Device Governance ---
  async getUserDevices(userIdOrStudentId: string) {
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ id: userIdOrStudentId }, { studentId: userIdOrStudentId }],
      },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const devices = await prisma.registeredDevice.findMany({
      where: { userId: user.id },
      orderBy: { registeredAt: 'desc' },
    });

    return {
      userId: user.id,
      studentId: user.studentId,
      fullName: user.fullName,
      deviceCount: devices.length,
      maxDevices: 2,
      devices,
    };
  }

  async resetUserDevices(userIdOrStudentId: string) {
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ id: userIdOrStudentId }, { studentId: userIdOrStudentId }],
      },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const deleted = await prisma.registeredDevice.deleteMany({
      where: { userId: user.id },
    });

    return {
      userId: user.id,
      studentId: user.studentId,
      resetCount: deleted.count,
      message: `Reset all device slots (${deleted.count} devices removed). Student can now bind up to 2 new devices.`,
    };
  }

  async removeUserDevice(userIdOrStudentId: string, deviceId: string) {
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ id: userIdOrStudentId }, { studentId: userIdOrStudentId }],
      },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const device = await prisma.registeredDevice.findFirst({
      where: {
        id: deviceId,
        userId: user.id,
      },
    });

    if (!device) {
      throw new AppError('Registered device not found for this user', 404);
    }

    await prisma.registeredDevice.delete({
      where: { id: deviceId },
    });

    return {
      userId: user.id,
      deviceId,
      message: 'Registered device removed successfully',
    };
  }

  // --- Course Enrollment Governance ---
  async enrollStudentInCourse(courseId: string, input: AdminEnrollCourseInput) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        instructor: {
          select: {
            email: true,
            fullName: true,
          },
        },
      },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    const studentIdentifier = (input.studentId || input.userId)!.trim();
    const student = await prisma.user.findFirst({
      where: {
        OR: [
          { id: studentIdentifier },
          { studentId: studentIdentifier },
          { email: { equals: studentIdentifier, mode: 'insensitive' } },
        ],
      },
    });

    if (!student) {
      throw new AppError('Student not found', 404);
    }

    let expiresAt: Date | null = null;
    if (input.customExpiresAt) {
      expiresAt = new Date(input.customExpiresAt);
      if (isNaN(expiresAt.getTime())) {
        throw new AppError('Invalid customExpiresAt format', 400);
      }
    } else if (input.durationMonths !== undefined && input.durationMonths !== null) {
      expiresAt = new Date(Date.now() + input.durationMonths * 30 * 24 * 60 * 60 * 1000);
    }

    const enrollment = await prisma.enrollment.upsert({
      where: {
        userId_courseId: {
          userId: student.id,
          courseId: course.id,
        },
      },
      update: {
        status: EnrollmentStatus.ACTIVE,
        expiresAt,
        enrolledAt: new Date(),
      },
      create: {
        userId: student.id,
        courseId: course.id,
        status: EnrollmentStatus.ACTIVE,
        expiresAt,
      },
      include: {
        user: {
          select: {
            id: true,
            studentId: true,
            fullName: true,
            email: true,
          },
        },
        course: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });

    void Promise.allSettled([
      emailService.sendStudentEnrollmentEmail(student, course, enrollment),
      emailService.sendInstructorEnrollmentAlert(course.instructor, student, course),
    ]);

    return enrollment;
  }

  async enrollBatchInCourse(courseId: string, input: AdminEnrollBatchInput) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        instructor: {
          select: {
            email: true,
            fullName: true,
          },
        },
      },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    let expiresAt: Date | null = null;
    if (input.customExpiresAt) {
      expiresAt = new Date(input.customExpiresAt);
      if (isNaN(expiresAt.getTime())) {
        throw new AppError('Invalid customExpiresAt format', 400);
      }
    } else if (input.durationMonths !== undefined && input.durationMonths !== null) {
      expiresAt = new Date(Date.now() + input.durationMonths * 30 * 24 * 60 * 60 * 1000);
    }

    const identifiers = (input.studentIds || input.userIds || []).map((s) => s.trim());

    const students = await prisma.user.findMany({
      where: {
        OR: [
          { id: { in: identifiers } },
          { studentId: { in: identifiers } },
          { email: { in: identifiers } },
        ],
      },
    });

    const foundIdentifiers = new Set<string>();
    const results = await prisma.$transaction(
      students.map((student) => {
        foundIdentifiers.add(student.id);
        if (student.studentId) foundIdentifiers.add(student.studentId);
        if (student.email) foundIdentifiers.add(student.email);

        return prisma.enrollment.upsert({
          where: {
            userId_courseId: {
              userId: student.id,
              courseId: course.id,
            },
          },
          update: {
            status: EnrollmentStatus.ACTIVE,
            expiresAt,
            enrolledAt: new Date(),
          },
          create: {
            userId: student.id,
            courseId: course.id,
            status: EnrollmentStatus.ACTIVE,
            expiresAt,
          },
          include: {
            user: {
              select: {
                id: true,
                studentId: true,
                fullName: true,
              },
            },
          },
        });
      })
    );

    const skipped = identifiers.filter((id) => !foundIdentifiers.has(id));

    void Promise.allSettled(
      students.flatMap((student) => [
        emailService.sendStudentEnrollmentEmail(student, course, { expiresAt }),
        emailService.sendInstructorEnrollmentAlert(course.instructor, student, course),
      ])
    );

    return {
      courseId: course.id,
      courseTitle: course.title,
      enrolledCount: results.length,
      expiresAt,
      enrolledStudents: results.map((r) => ({
        id: r.user.id,
        studentId: r.user.studentId,
        fullName: r.user.fullName,
        enrolledAt: r.enrolledAt,
        expiresAt: r.expiresAt,
        status: r.status,
      })),
      skipped,
    };
  }

  async revokeCourseEnrollment(courseId: string, studentIdOrUserId: string) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw new AppError('Course not found', 404);
    }

    const student = await prisma.user.findFirst({
      where: {
        OR: [
          { id: studentIdOrUserId },
          { studentId: studentIdOrUserId },
          { email: { equals: studentIdOrUserId, mode: 'insensitive' } },
        ],
      },
    });

    if (!student) {
      throw new AppError('Student not found', 404);
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId: student.id,
          courseId: course.id,
        },
      },
    });

    if (!enrollment) {
      throw new AppError('Enrollment record not found', 404);
    }

    const updated = await prisma.enrollment.update({
      where: {
        userId_courseId: {
          userId: student.id,
          courseId: course.id,
        },
      },
      data: {
        status: EnrollmentStatus.REVOKED,
      },
    });

    return {
      courseId: course.id,
      studentId: student.studentId || student.id,
      status: updated.status,
      message: 'Enrollment revoked successfully',
    };
  }

  async updateUserStatus(userId: string, status: UserStatus) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        status,
        isActive: status === UserStatus.ACTIVE,
      },
      select: {
        id: true,
        studentId: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        isActive: true,
        updatedAt: true,
      },
    });

    // If suspended, force terminate sessions
    if (status === UserStatus.SUSPENDED) {
      await prisma.userSession.deleteMany({
        where: { userId },
      });
    }

    return updatedUser;
  }

  async updateUserRole(targetUserId: string, newRole: Role, requesterRole: Role) {
    if (requesterRole !== Role.SUPER_ADMIN) {
      throw new AppError('Forbidden: Only SUPER_ADMIN can change user roles', 403);
    }

    const user = await prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const updatedUser = await prisma.user.update({
      where: { id: targetUserId },
      data: { role: newRole },
      select: {
        id: true,
        studentId: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        updatedAt: true,
      },
    });

    return updatedUser;
  }

  async revokeUserSessions(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const deleted = await prisma.userSession.deleteMany({
      where: { userId },
    });

    return {
      userId,
      revokedSessionsCount: deleted.count,
      message: `Force logged out user ${user.email || user.studentId} across all devices.`,
    };
  }

  async getPendingInstructors() {
    return [];
  }

  async reviewInstructorApplication(userId: string, status: UserStatus, notes?: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { status, isActive: status === UserStatus.ACTIVE },
      select: {
        id: true,
        studentId: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        updatedAt: true,
      },
    });

    return { ...updatedUser, notes };
  }

  async getEnrollments(params: { courseId?: string; q?: string }) {
    const whereClause: any = {};

    if (params.courseId) {
      whereClause.courseId = params.courseId;
    }

    if (params.q) {
      whereClause.OR = [
        { user: { email: { contains: params.q, mode: 'insensitive' } } },
        { user: { studentId: { contains: params.q, mode: 'insensitive' } } },
        { user: { fullName: { contains: params.q, mode: 'insensitive' } } },
        { course: { title: { contains: params.q, mode: 'insensitive' } } },
      ];
    }

    const [enrollments, courses, students] = await Promise.all([
      prisma.enrollment.findMany({
        where: whereClause,
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              studentId: true,
            },
          },
          course: {
            select: {
              id: true,
              title: true,
              accessType: true,
              status: true,
            },
          },
        },
        orderBy: { enrolledAt: 'desc' },
      }),
      prisma.course.findMany({
        select: {
          id: true,
          courseCode: true,
          title: true,
          accessType: true,
          status: true,
          _count: {
            select: { enrollments: true },
          },
        },
        orderBy: { title: 'asc' },
      }),
      prisma.user.findMany({
        where: { role: Role.STUDENT, status: UserStatus.ACTIVE },
        select: {
          id: true,
          fullName: true,
          email: true,
          studentId: true,
        },
        orderBy: { fullName: 'asc' },
      }),
    ]);

    const formattedEnrollments = enrollments.map((e) => ({
      id: e.id,
      userId: e.userId,
      studentName: e.user.fullName,
      studentEmail: e.user.email,
      studentId: e.user.studentId,
      courseId: e.courseId,
      courseTitle: e.course.title,
      courseStatus: e.course.status,
      enrollmentStatus: e.status,
      enrolledAt: e.enrolledAt,
      expiresAt: e.expiresAt,
    }));

    const formattedCourses = courses.map((c) => ({
      id: c.id,
      courseCode: c.courseCode,
      title: c.title,
      accessType: c.accessType,
      status: c.status,
      totalEnrolled: c._count.enrollments,
    }));

    return {
      enrollments: formattedEnrollments,
      courses: formattedCourses,
      students,
      total: formattedEnrollments.length,
    };
  }

  async getZoomSettings() {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: 'ZOOM_INTEGRATION' },
    });

    const val = (setting?.value as any) || {};
    const accountId = val.accountId || env.ZOOM_ACCOUNT_ID || '';
    const clientId = val.clientId || env.ZOOM_CLIENT_ID || '';
    const clientSecret = val.clientSecret || env.ZOOM_CLIENT_SECRET || '';
    const webhookSecretToken = val.webhookSecretToken || env.ZOOM_WEBHOOK_SECRET_TOKEN || '';
    const isEnabled = typeof val.isEnabled === 'boolean' ? val.isEnabled : true;
    const isConfigured = Boolean(accountId && clientId && clientSecret && webhookSecretToken);

    return {
      accountId,
      clientId,
      clientSecret: this.maskSecret(clientSecret),
      webhookSecretToken: this.maskSecret(webhookSecretToken),
      isEnabled,
      isConfigured,
      hasRealSecret: Boolean(clientSecret),
      hasRealWebhookToken: Boolean(webhookSecretToken),
      updatedAt: setting?.updatedAt || null,
    };
  }

  async updateZoomSettings(userId: string, input: UpdateZoomIntegrationInput) {
    const existing = await prisma.systemSetting.findUnique({
      where: { key: 'ZOOM_INTEGRATION' },
    });
    const existingVal = (existing?.value as any) || {};

    let clientSecret = input.clientSecret;
    if (clientSecret.startsWith('••••') || clientSecret.includes('••••')) {
      clientSecret = existingVal.clientSecret || env.ZOOM_CLIENT_SECRET || '';
    }

    let webhookSecretToken = input.webhookSecretToken;
    if (webhookSecretToken.startsWith('••••') || webhookSecretToken.includes('••••')) {
      webhookSecretToken = existingVal.webhookSecretToken || env.ZOOM_WEBHOOK_SECRET_TOKEN || '';
    }

    const payload = {
      accountId: input.accountId.trim(),
      clientId: input.clientId.trim(),
      clientSecret: clientSecret.trim(),
      webhookSecretToken: webhookSecretToken.trim(),
      isEnabled: input.isEnabled,
    };

    const setting = await prisma.systemSetting.upsert({
      where: { key: 'ZOOM_INTEGRATION' },
      create: {
        key: 'ZOOM_INTEGRATION',
        value: payload,
        updatedByUserId: userId,
      },
      update: {
        value: payload,
        updatedByUserId: userId,
      },
    });

    zoomService.clearTokenCache();

    return {
      accountId: payload.accountId,
      clientId: payload.clientId,
      clientSecret: this.maskSecret(payload.clientSecret),
      webhookSecretToken: this.maskSecret(payload.webhookSecretToken),
      isEnabled: payload.isEnabled,
      isConfigured: Boolean(
        payload.accountId && payload.clientId && payload.clientSecret && payload.webhookSecretToken
      ),
      updatedAt: setting.updatedAt,
    };
  }

  async testZoomSettings(input?: TestZoomIntegrationInput) {
    const existing = await prisma.systemSetting.findUnique({
      where: { key: 'ZOOM_INTEGRATION' },
    });
    const existingVal = (existing?.value as any) || {};

    const accountId = input?.accountId?.trim() || existingVal.accountId || env.ZOOM_ACCOUNT_ID || '';
    const clientId = input?.clientId?.trim() || existingVal.clientId || env.ZOOM_CLIENT_ID || '';
    let clientSecret =
      input?.clientSecret?.trim() || existingVal.clientSecret || env.ZOOM_CLIENT_SECRET || '';

    if (clientSecret.startsWith('••••')) {
      clientSecret = existingVal.clientSecret || env.ZOOM_CLIENT_SECRET || '';
    }

    if (!accountId || !clientId || !clientSecret) {
      throw new AppError(
        'Incomplete Zoom credentials: Account ID, Client ID, and Client Secret are required.',
        400
      );
    }

    if (
      clientId.includes('mock') ||
      accountId.includes('mock') ||
      clientSecret.includes('mock') ||
      process.env.NODE_ENV === 'test'
    ) {
      return {
        success: true,
        message: 'Handshake successful. Mock Zoom Account connection verified.',
        accountId,
      };
    }

    try {
      const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      const response = await axios.post(
        `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${accountId}`,
        null,
        {
          headers: {
            Authorization: `Basic ${basicAuth}`,
          },
          timeout: 10000,
        }
      );

      if (response.status === 200 && response.data?.access_token) {
        return {
          success: true,
          message: 'Handshake successful. Connected to Zoom Account.',
          accountId,
          tokenType: response.data.token_type,
          scope: response.data.scope,
        };
      } else {
        throw new AppError('Unexpected response from Zoom OAuth server', 400);
      }
    } catch (err: any) {
      const reason =
        err.response?.data?.reason ||
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Authentication failed';
      throw new AppError(`Zoom Handshake Failed: ${reason}`, 400);
    }
  }

  private maskSecret(secret?: string | null): string {
    if (!secret) return '';
    if (secret.length <= 4) return '••••' + secret;
    return '••••••••' + secret.slice(-4);
  }
}

export const adminService = new AdminService();
