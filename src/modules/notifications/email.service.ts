import { Resend } from 'resend';

export interface EmailRecipient {
  email?: string | null;
  fullName: string;
  studentId?: string | null;
}

export interface EmailCourseInfo {
  id: string;
  title: string;
  courseCode?: string | null;
}

export interface EmailEnrollmentInfo {
  expiresAt?: Date | string | null;
}

export interface EmailLessonInfo {
  id: string;
  title: string;
  type?: string;
}

export interface EmailLiveSessionInfo {
  id: string;
  title: string;
  scheduledAt?: Date | string | null;
  startedAt?: Date | string | null;
}

const EMAIL_FROM = process.env.EMAIL_FROM || 'VMAFINTAX LMS <onboarding@resend.dev>';

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatDateTime = (value?: Date | string | null): string => {
  if (!value) return 'Lifetime / Unlimited Access';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-US', {
    dateStyle: 'full',
    timeStyle: 'short',
  });
};

const renderTemplate = (options: {
  preheader: string;
  badge: string;
  heading: string;
  greeting: string;
  bodyHtml: string;
  calloutHtml?: string;
  footerNote?: string;
}): string => {
  const { preheader, badge, heading, greeting, bodyHtml, calloutHtml, footerNote } = options;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F1F5F9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 4px 16px rgba(15,23,42,0.06);">
          <tr>
            <td style="background-color:#0F172A;padding:24px 32px;border-bottom:4px solid #4F46E5;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <span style="display:inline-block;font-size:18px;font-weight:700;letter-spacing:0.4px;color:#FFFFFF;">VMAFINTAX <span style="color:#818CF8;">LMS</span></span>
                  </td>
                  <td align="right">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#4F46E5;color:#FFFFFF;font-size:11px;font-weight:600;letter-spacing:0.5px;text-transform:uppercase;">${escapeHtml(badge)}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:700;color:#0F172A;">${escapeHtml(heading)}</h1>
              <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">${greeting}</p>
              <div style="font-size:15px;line-height:1.65;color:#334155;">
                ${bodyHtml}
              </div>
              ${
                calloutHtml
                  ? `<div style="margin:24px 0 0;padding:16px 20px;border-radius:10px;background-color:#F8FAFC;border-left:4px solid #4F46E5;color:#0F172A;font-size:14px;line-height:1.6;">${calloutHtml}</div>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="background-color:#F8FAFC;padding:20px 32px;border-top:1px solid #E2E8F0;">
              <p style="margin:0;font-size:12px;line-height:1.5;color:#64748B;">
                ${footerNote || 'This is an automated notification from VMAFINTAX LMS. Please do not reply directly to this email.'}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

class EmailService {
  private resend: Resend | null = null;

  private getClient(): Resend | null {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      return null;
    }
    if (!this.resend) {
      this.resend = new Resend(apiKey);
    }
    return this.resend;
  }

  private async dispatchEmail(params: {
    to: string;
    subject: string;
    html: string;
    summary: string;
  }): Promise<void> {
    const client = this.getClient();

    if (!client) {
      console.log(
        `[EmailService][DEV-NO-KEY] To: ${params.to} | Subject: "${params.subject}" | Summary: ${params.summary}`
      );
      return;
    }

    try {
      const { error } = await client.emails.send({
        from: EMAIL_FROM,
        to: params.to,
        subject: params.subject,
        html: params.html,
      });

      if (error) {
        console.error(`[EmailService] Resend API error for ${params.to}:`, error);
      }
    } catch (err) {
      console.error(`[EmailService] Failed to send email to ${params.to}:`, err);
    }
  }

  async sendStudentEnrollmentEmail(
    student: EmailRecipient,
    course: EmailCourseInfo,
    enrollment?: EmailEnrollmentInfo
  ): Promise<void> {
    if (!student.email?.trim()) return;

    const expiryLabel = enrollment?.expiresAt
      ? formatDateTime(enrollment.expiresAt)
      : 'Unlimited / No Expiration';

    const html = renderTemplate({
      preheader: `You have been enrolled in ${course.title}`,
      badge: 'Course Enrollment',
      heading: `Welcome to ${course.title}`,
      greeting: `Hello <strong>${escapeHtml(student.fullName)}</strong>,`,
      bodyHtml: `
        <p style="margin:0 0 12px;">You have been enrolled in <strong>${escapeHtml(course.title)}</strong>${
        course.courseCode ? ` (${escapeHtml(course.courseCode)})` : ''
      }.</p>
        <p style="margin:0 0 12px;"><strong>Access Duration / Expiry:</strong> ${escapeHtml(expiryLabel)}</p>
        <p style="margin:0;">To access your lectures, resources, and live classes, please launch the <strong>VMAFINTAX Windows Desktop Application</strong> and sign in using your <strong>Student ID</strong>${
          student.studentId ? ` (<code>${escapeHtml(student.studentId)}</code>)` : ''
        } and password.</p>
      `,
      calloutHtml:
        '<strong>Reminder:</strong> Student accounts can only be accessed through the official VMAFINTAX Windows Desktop App using your Student ID.',
    });

    await this.dispatchEmail({
      to: student.email.trim(),
      subject: `Enrolled in ${course.title} — VMAFINTAX LMS`,
      html,
      summary: `Student enrollment for ${student.fullName} in "${course.title}" (expires: ${expiryLabel})`,
    });
  }

  async sendInstructorEnrollmentAlert(
    instructor: EmailRecipient,
    student: EmailRecipient,
    course: EmailCourseInfo
  ): Promise<void> {
    if (!instructor.email?.trim()) return;

    const html = renderTemplate({
      preheader: `New student enrolled in ${course.title}`,
      badge: 'Instructor Alert',
      heading: 'New Student Enrollment',
      greeting: `Hello <strong>${escapeHtml(instructor.fullName)}</strong>,`,
      bodyHtml: `
        <p style="margin:0 0 12px;">A new student has been enrolled in your course <strong>${escapeHtml(course.title)}</strong>.</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;border:1px solid #E2E8F0;border-radius:8px;background-color:#F8FAFC;">
          <tr>
            <td style="padding:12px 16px;font-size:14px;color:#0F172A;">
              <div><strong>Student Name:</strong> ${escapeHtml(student.fullName)}</div>
              ${
                student.studentId
                  ? `<div style="margin-top:4px;"><strong>Student ID:</strong> ${escapeHtml(student.studentId)}</div>`
                  : ''
              }
            </td>
          </tr>
        </table>
      `,
    });

    await this.dispatchEmail({
      to: instructor.email.trim(),
      subject: `New Enrollment in ${course.title} — ${student.fullName}`,
      html,
      summary: `Instructor alert to ${instructor.fullName}: student ${student.fullName} enrolled in "${course.title}"`,
    });
  }

  async sendNewLessonEmail(
    students: EmailRecipient[],
    course: EmailCourseInfo,
    lesson: EmailLessonInfo
  ): Promise<void> {
    const validStudents = students.filter((s) => !!s.email?.trim());
    if (validStudents.length === 0) return;

    await Promise.allSettled(
      validStudents.map((student) => {
        const html = renderTemplate({
          preheader: `New lesson added to ${course.title}: ${lesson.title}`,
          badge: 'New Lesson',
          heading: 'New Lesson Published',
          greeting: `Hello <strong>${escapeHtml(student.fullName)}</strong>,`,
          bodyHtml: `
            <p style="margin:0 0 12px;">A new lesson has been added to <strong>${escapeHtml(course.title)}</strong>:</p>
            <p style="margin:0 0 12px;font-size:16px;font-weight:600;color:#4F46E5;">${escapeHtml(lesson.title)}</p>
            <p style="margin:0;">Open the <strong>VMAFINTAX Windows Desktop Application</strong> to view the new lesson materials.</p>
          `,
        });

        return this.dispatchEmail({
          to: student.email!.trim(),
          subject: `New Lesson in ${course.title}: ${lesson.title}`,
          html,
          summary: `New lesson "${lesson.title}" in "${course.title}" sent to ${student.fullName}`,
        });
      })
    );
  }

  async sendLiveClassScheduledEmail(
    students: EmailRecipient[],
    course: EmailCourseInfo,
    session: EmailLiveSessionInfo
  ): Promise<void> {
    const validStudents = students.filter((s) => !!s.email?.trim());
    if (validStudents.length === 0) return;

    const scheduledLabel = formatDateTime(session.scheduledAt);

    await Promise.allSettled(
      validStudents.map((student) => {
        const html = renderTemplate({
          preheader: `Live class scheduled for ${course.title}`,
          badge: 'Live Class Scheduled',
          heading: session.title,
          greeting: `Hello <strong>${escapeHtml(student.fullName)}</strong>,`,
          bodyHtml: `
            <p style="margin:0 0 12px;">A live class has been scheduled for <strong>${escapeHtml(course.title)}</strong>.</p>
            <p style="margin:0 0 8px;"><strong>Session:</strong> ${escapeHtml(session.title)}</p>
            <p style="margin:0 0 12px;"><strong>Scheduled Date &amp; Time:</strong> ${escapeHtml(scheduledLabel)}</p>
            <p style="margin:0;">Please open the <strong>VMAFINTAX Windows Desktop Application</strong> a few minutes before the session begins to join.</p>
          `,
        });

        return this.dispatchEmail({
          to: student.email!.trim(),
          subject: `Live Class Scheduled: ${session.title} (${course.title})`,
          html,
          summary: `Live class "${session.title}" scheduled at ${scheduledLabel} for "${course.title}"`,
        });
      })
    );
  }

  async sendLiveClassReminderEmail(
    students: EmailRecipient[],
    instructor: EmailRecipient | null,
    course: EmailCourseInfo,
    session: EmailLiveSessionInfo
  ): Promise<void> {
    const scheduledLabel = formatDateTime(session.scheduledAt);
    const recipients: Array<{ person: EmailRecipient; roleLabel: string }> = [];

    for (const student of students) {
      if (student.email?.trim()) {
        recipients.push({ person: student, roleLabel: 'Student' });
      }
    }
    if (instructor?.email?.trim()) {
      recipients.push({ person: instructor, roleLabel: 'Instructor' });
    }

    if (recipients.length === 0) return;

    await Promise.allSettled(
      recipients.map(({ person, roleLabel }) => {
        const html = renderTemplate({
          preheader: `Reminder: ${session.title} starts in less than 1 hour`,
          badge: '1-Hour Reminder',
          heading: `Starting Soon: ${session.title}`,
          greeting: `Hello <strong>${escapeHtml(person.fullName)}</strong>,`,
          bodyHtml: `
            <p style="margin:0 0 12px;">This is a 1-hour reminder for the upcoming live class in <strong>${escapeHtml(course.title)}</strong>.</p>
            <p style="margin:0 0 8px;"><strong>Session:</strong> ${escapeHtml(session.title)}</p>
            <p style="margin:0 0 12px;"><strong>Scheduled Time:</strong> ${escapeHtml(scheduledLabel)}</p>
            <p style="margin:0;">${
              roleLabel === 'Instructor'
                ? 'Please log in to the Instructor Studio to launch the live classroom on time.'
                : 'Please open the <strong>VMAFINTAX Windows Desktop Application</strong> to join once the instructor goes live.'
            }</p>
          `,
        });

        return this.dispatchEmail({
          to: person.email!.trim(),
          subject: `Reminder (1 Hour): ${session.title} — ${course.title}`,
          html,
          summary: `1-hour reminder for "${session.title}" (${course.title}) to ${roleLabel} ${person.fullName}`,
        });
      })
    );
  }

  async sendLiveClassStartedEmail(
    students: EmailRecipient[],
    course: EmailCourseInfo,
    session: EmailLiveSessionInfo
  ): Promise<void> {
    const validStudents = students.filter((s) => !!s.email?.trim());
    if (validStudents.length === 0) return;

    await Promise.allSettled(
      validStudents.map((student) => {
        const html = renderTemplate({
          preheader: `Live now: ${session.title} (${course.title})`,
          badge: 'Live Now',
          heading: `Live Class Started: ${session.title}`,
          greeting: `Hello <strong>${escapeHtml(student.fullName)}</strong>,`,
          bodyHtml: `
            <p style="margin:0 0 12px;">Your instructor has started the live class <strong>${escapeHtml(session.title)}</strong> for <strong>${escapeHtml(course.title)}</strong>.</p>
            <p style="margin:0;">Open the <strong>VMAFINTAX Windows Desktop Application</strong> now and click <strong>Join Live Classroom</strong>.</p>
          `,
          calloutHtml: 'The classroom is currently <strong>LIVE</strong>.',
        });

        return this.dispatchEmail({
          to: student.email!.trim(),
          subject: `LIVE NOW: ${session.title} — ${course.title}`,
          html,
          summary: `Live class started notification for "${session.title}" (${course.title}) to ${student.fullName}`,
        });
      })
    );
  }
}

export const emailService = new EmailService();
