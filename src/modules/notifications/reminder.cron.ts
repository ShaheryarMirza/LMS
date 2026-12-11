import cron, { ScheduledTask } from 'node-cron';
import { EnrollmentStatus, LiveSessionStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { emailService } from './email.service';

let reminderTask: ScheduledTask | null = null;

export const processUpcomingLiveClassReminders = async (): Promise<void> => {
  const now = new Date();
  const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);

  const sessions = await prisma.liveSession.findMany({
    where: {
      status: LiveSessionStatus.SCHEDULED,
      reminderSent: false,
      scheduledAt: {
        gt: now,
        lte: oneHourFromNow,
      },
    },
    include: {
      instructor: {
        select: {
          email: true,
          fullName: true,
        },
      },
      course: {
        select: {
          id: true,
          title: true,
          courseCode: true,
          enrollments: {
            where: {
              status: EnrollmentStatus.ACTIVE,
              OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            },
            include: {
              user: {
                select: {
                  email: true,
                  fullName: true,
                  studentId: true,
                },
              },
            },
          },
        },
      },
    },
  });

  for (const session of sessions) {
    try {
      const students = session.course.enrollments
        .map((e) => e.user)
        .filter((u) => !!u.email);

      await emailService.sendLiveClassReminderEmail(
        students,
        session.instructor,
        {
          id: session.course.id,
          title: session.course.title,
          courseCode: session.course.courseCode,
        },
        {
          id: session.id,
          title: session.title,
          scheduledAt: session.scheduledAt,
        }
      );

      await prisma.liveSession.update({
        where: { id: session.id },
        data: { reminderSent: true },
      });
    } catch (err) {
      console.error(`[ReminderCron] Failed to process reminder for session ${session.id}:`, err);
    }
  }
};

export const startReminderCron = (): void => {
  if (reminderTask) return;

  reminderTask = cron.schedule('* * * * *', () => {
    void processUpcomingLiveClassReminders();
  });

  console.log('⏰ Live class 1-hour reminder cron started (* * * * *)');
};
