import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import axios from 'axios';
import { Course, LessonType, VideoStatus } from '@prisma/client';
import { prisma } from '../../../config/prisma';
import { env } from '../../../config/env';
import { mediaService } from '../../media/media.service';

interface ZoomTokenCache {
  accessToken: string;
  expiresAt: number;
}

export class ZoomService {
  private tokenCache: ZoomTokenCache | null = null;

  /**
   * Dynamically retrieves effective Zoom configuration:
   * Checks database SystemSetting ("ZOOM_INTEGRATION") first,
   * falling back to process.env variables if not configured in DB.
   */
  async getEffectiveZoomConfig(): Promise<{
    accountId: string;
    clientId: string;
    clientSecret: string;
    webhookSecretToken: string;
    isEnabled: boolean;
  }> {
    try {
      const setting = await prisma.systemSetting.findUnique({
        where: { key: 'ZOOM_INTEGRATION' },
      });

      if (setting && setting.value && typeof setting.value === 'object') {
        const val = setting.value as any;
        return {
          accountId: val.accountId || env.ZOOM_ACCOUNT_ID || '',
          clientId: val.clientId || env.ZOOM_CLIENT_ID || '',
          clientSecret: val.clientSecret || env.ZOOM_CLIENT_SECRET || '',
          webhookSecretToken: val.webhookSecretToken || env.ZOOM_WEBHOOK_SECRET_TOKEN || '',
          isEnabled: typeof val.isEnabled === 'boolean' ? val.isEnabled : true,
        };
      }
    } catch (err) {
      console.warn('[ZoomService] Could not read system settings from DB, using env fallback:', err);
    }

    return {
      accountId: env.ZOOM_ACCOUNT_ID || '',
      clientId: env.ZOOM_CLIENT_ID || '',
      clientSecret: env.ZOOM_CLIENT_SECRET || '',
      webhookSecretToken: env.ZOOM_WEBHOOK_SECRET_TOKEN || '',
      isEnabled: true,
    };
  }

  clearTokenCache(): void {
    this.tokenCache = null;
  }

  /**
   * Fetches and caches server-to-server OAuth bearer token using:
   * https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${accountId}
   * with HTTP Basic Auth: Buffer.from(clientId + ':' + clientSecret).toString('base64')
   */
  async getZoomAccessToken(): Promise<string> {
    if (this.tokenCache && Date.now() < this.tokenCache.expiresAt) {
      return this.tokenCache.accessToken;
    }

    const config = await this.getEffectiveZoomConfig();

    if (!config.isEnabled) {
      throw new Error('Zoom Integration is currently disabled in System Settings.');
    }

    if (
      !config.accountId ||
      !config.clientId ||
      !config.clientSecret ||
      config.clientId.includes('mock') ||
      config.accountId.includes('mock') ||
      process.env.NODE_ENV === 'test'
    ) {
      console.log('[ZoomService] Using mock OAuth bearer token for local/test environment.');
      return 'mock_zoom_bearer_token_12345';
    }

    try {
      const basicAuth = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');
      const response = await axios.post(
        `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${config.accountId}`,
        null,
        {
          headers: {
            Authorization: `Basic ${basicAuth}`,
          },
        }
      );

      const { access_token, expires_in } = response.data;
      const safetyDeltaSeconds = 60;
      this.tokenCache = {
        accessToken: access_token,
        expiresAt: Date.now() + ((expires_in || 3600) - safetyDeltaSeconds) * 1000,
      };

      return access_token;
    } catch (err: any) {
      console.error('[ZoomService] Failed to obtain Zoom access token:', err?.response?.data || err.message);
      throw new Error(`Failed to obtain Zoom OAuth access token: ${err?.message}`);
    }
  }

  /**
   * Generates the CRC challenge response:
   * Computes HMAC SHA-256 hash of payload.plainToken using the effective webhookSecretToken.
   */
  async handleCrcValidation(plainToken: string): Promise<{ plainToken: string; encryptedToken: string }> {
    const config = await this.getEffectiveZoomConfig();
    const secret = config.webhookSecretToken || env.ZOOM_WEBHOOK_SECRET_TOKEN || '';

    const hash = crypto
      .createHmac('sha256', secret)
      .update(plainToken)
      .digest('hex');

    return {
      plainToken,
      encryptedToken: hash,
    };
  }

  /**
   * Verifies the x-zm-signature header using HMAC SHA-256 of:
   * v0:{x-zm-request-timestamp}:{rawBody}
   */
  async verifyWebhookSignature(signature: string, timestamp: string, rawBody: string): Promise<boolean> {
    const config = await this.getEffectiveZoomConfig();
    if (!config.isEnabled) {
      console.warn('❌ [Zoom Webhook] Ingestion is disabled in Super Admin System Settings.');
      return false;
    }

    const secret = config.webhookSecretToken || env.ZOOM_WEBHOOK_SECRET_TOKEN;
    if (!signature || !timestamp || !secret) {
      return false;
    }

    const message = `v0:${timestamp}:${rawBody}`;
    const hash = crypto
      .createHmac('sha256', secret)
      .update(message)
      .digest('hex');

    const expectedSignature = `v0=${hash}`;

    // Support both format with 'v0=' prefix and raw hex hash
    const sigToCompare = signature.startsWith('v0=') ? expectedSignature : hash;

    if (sigToCompare.length !== signature.length) {
      return false;
    }

    try {
      return crypto.timingSafeEqual(Buffer.from(sigToCompare), Buffer.from(signature));
    } catch {
      return false;
    }
  }

  /**
   * Extracts courseCode inside brackets e.g. "[VMAF-TAX-01] Corporate Tax Class 04" -> "VMAF-TAX-01"
   */
  extractCourseCode(topic: string): string | null {
    if (!topic) return null;
    const match = topic.match(/\[(.*?)\]/);
    if (!match || !match[1]) return null;
    const code = match[1].trim();
    return code.length > 0 ? code : null;
  }

  /**
   * Downloads recording MP4 file using Bearer auth token
   */
  async downloadZoomRecording(downloadUrl: string, accessToken: string, targetPath: string): Promise<void> {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Support file:// protocol for local testing or mock environments
    if (downloadUrl.startsWith('file://')) {
      const srcPath = downloadUrl.replace('file://', '');
      fs.copyFileSync(srcPath, targetPath);
      return;
    }

    const response = await axios({
      method: 'GET',
      url: downloadUrl,
      responseType: 'stream',
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      maxRedirects: 5,
    });

    const writer = fs.createWriteStream(targetPath);
    response.data.pipe(writer);

    return new Promise<void>((resolve, reject) => {
      writer.on('finish', () => resolve());
      writer.on('error', (err) => reject(err));
    });
  }

  /**
   * Handles recording.completed webhook payload
   */
  async handleRecordingCompleted(payload: any): Promise<{
    status: 'success' | 'skipped';
    message: string;
    details?: any;
  }> {
    const meetingObject = payload?.object;
    if (!meetingObject) {
      return { status: 'skipped', message: 'Payload missing meeting object' };
    }

    const meetingId = String(meetingObject.id);
    const topic = meetingObject.topic || '';

    // 1. Course Code Parsing
    const courseCode = this.extractCourseCode(topic);
    if (!courseCode) {
      console.warn(`[Zoom Webhook] No course code found in brackets for topic: "${topic}". Skipping.`);
      return {
        status: 'skipped',
        message: `No [COURSE_CODE] identifier detected in meeting topic "${topic}"`,
      };
    }

    const course = await prisma.course.findUnique({
      where: { courseCode },
    });

    if (!course) {
      console.warn(`[Zoom Webhook] Course with courseCode "${courseCode}" not found in database. Skipping.`);
      return {
        status: 'skipped',
        message: `Course with courseCode "${courseCode}" does not exist in database`,
      };
    }

    // 2. Prevent duplicate processing
    const existingAsset = await prisma.videoAsset.findFirst({
      where: { zoomMeetingId: meetingId },
    });

    if (existingAsset && (existingAsset.status === VideoStatus.READY || existingAsset.status === VideoStatus.PROCESSING)) {
      console.log(`[Zoom Webhook] VideoAsset already exists for Zoom meeting ${meetingId} with status ${existingAsset.status}. Skipping.`);
      return {
        status: 'skipped',
        message: `Meeting ${meetingId} has already been processed or is currently transcoding (status: ${existingAsset.status})`,
      };
    }

    // 3. Extract MP4 recording files
    const recordingFiles = meetingObject.recording_files || [];
    const mp4Files = recordingFiles.filter((f: any) => f.file_type === 'MP4');

    if (mp4Files.length === 0) {
      console.warn(`[Zoom Webhook] No MP4 recording files present in meeting ${meetingId}. Skipping.`);
      return {
        status: 'skipped',
        message: 'No MP4 recording files found in Zoom payload',
      };
    }

    // Prefer 'shared_screen_with_speaker_view' -> 'shared_screen' -> 'speaker_view' -> primary MP4
    const preferredFile =
      mp4Files.find((f: any) => f.recording_type === 'shared_screen_with_speaker_view') ||
      mp4Files.find((f: any) => f.recording_type === 'shared_screen') ||
      mp4Files.find((f: any) => f.recording_type === 'speaker_view') ||
      mp4Files[0];

    const downloadUrl = preferredFile.download_url;
    if (!downloadUrl) {
      return { status: 'skipped', message: 'Preferred MP4 file does not have a download_url' };
    }

    // 4. Find or create target module "Live Class Recordings"
    let targetModule = await prisma.module.findFirst({
      where: {
        courseId: course.id,
        title: 'Live Class Recordings',
      },
    });

    if (!targetModule) {
      targetModule = await prisma.module.create({
        data: {
          courseId: course.id,
          title: 'Live Class Recordings',
          orderIndex: 99,
        },
      });
      console.log(`[Zoom Webhook] Created "Live Class Recordings" module for course ${course.title} (ID: ${course.id})`);
    }

    // 5. Asynchronous background pipeline: download & transcode
    const rawDir = path.join(process.cwd(), 'uploads', 'videos', 'raw');
    if (!fs.existsSync(rawDir)) {
      fs.mkdirSync(rawDir, { recursive: true });
    }

    const tempFilename = `zoom_${Date.now()}_${meetingId}.mp4`;
    const localFilePath = path.join(rawDir, tempFilename);

    this.executeBackgroundIngestion({
      course,
      module: targetModule,
      meetingObject,
      downloadUrl,
      localFilePath,
    }).catch((err) => {
      console.error(`[Zoom Webhook] Background ingestion pipeline failed for meeting ${meetingId}:`, err);
    });

    return {
      status: 'success',
      message: 'Zoom recording accepted. Background ingestion and DRM pipeline started.',
      details: {
        courseId: course.id,
        courseCode,
        moduleId: targetModule.id,
        meetingId,
      },
    };
  }

  /**
   * Worker task running asynchronously in background
   */
  async executeBackgroundIngestion(params: {
    course: Course;
    module: { id: string };
    meetingObject: any;
    downloadUrl: string;
    localFilePath: string;
  }): Promise<void> {
    const { module, meetingObject, downloadUrl, localFilePath } = params;
    const meetingId = String(meetingObject.id);

    try {
      console.log(`[Zoom Ingestion] Starting MP4 download for meeting ${meetingId}...`);
      const accessToken = await this.getZoomAccessToken();
      await this.downloadZoomRecording(downloadUrl, accessToken, localFilePath);
      console.log(`[Zoom Ingestion] Download finished: ${localFilePath}`);

      // Count existing lessons in module to determine orderIndex
      const existingLessonCount = await prisma.lesson.count({
        where: { moduleId: module.id },
      });

      const lessonTitle =
        meetingObject.topic ||
        `Live Lecture - ${meetingObject.start_time ? new Date(meetingObject.start_time).toLocaleDateString() : new Date().toLocaleDateString()}`;

      // Create Lesson
      const lesson = await prisma.lesson.create({
        data: {
          moduleId: module.id,
          title: lessonTitle,
          type: LessonType.VIDEO,
          orderIndex: existingLessonCount,
        },
      });

      // Create VideoAsset in PROCESSING status
      const videoAsset = await prisma.videoAsset.create({
        data: {
          lessonId: lesson.id,
          status: VideoStatus.PROCESSING,
          zoomMeetingId: meetingId,
          rawUrl: `/uploads/videos/raw/${path.basename(localFilePath)}`,
        },
      });

      console.log(`[Zoom Ingestion] Created Lesson ${lesson.id} and VideoAsset ${videoAsset.id}. Starting DRM encryption pipeline...`);

      // Trigger existing AES-128 HLS transcode pipeline
      await mediaService.processVideoEncryption(videoAsset.id, localFilePath);

      console.log(`[Zoom Ingestion] ✅ Video encryption successfully completed for videoAssetId: ${videoAsset.id}`);

      // Delete raw temporary MP4 file after successful transcode to save disk space
      if (fs.existsSync(localFilePath)) {
        try {
          fs.unlinkSync(localFilePath);
          console.log(`🧹 Cleaned up temporary raw Zoom recording file: ${localFilePath}`);
        } catch (unlinkErr) {
          console.warn(`[Zoom Ingestion] Could not delete temporary file ${localFilePath}:`, unlinkErr);
        }
      }
    } catch (err: any) {
      console.error(`[Zoom Ingestion] ❌ Error in background ingestion for meeting ${meetingId}:`, err);
      // Clean up raw temp file if exists on failure
      if (fs.existsSync(localFilePath)) {
        try {
          fs.unlinkSync(localFilePath);
        } catch {}
      }
      throw err;
    }
  }

  async getRecentIngestions() {
    const assets = await prisma.videoAsset.findMany({
      take: 5,
      orderBy: { id: 'desc' },
      include: {
        lesson: {
          include: {
            module: {
              include: {
                course: {
                  select: {
                    id: true,
                    title: true,
                    courseCode: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    return assets.map((asset) => {
      const course = asset.lesson?.module?.course;
      const durationMins = asset.duration ? Math.round(asset.duration / 60) : null;
      return {
        id: asset.id,
        meetingTitle: asset.lesson?.title || 'Recorded Lecture',
        matchedCourseCode: course?.courseCode || 'N/A',
        courseTitle: course?.title || 'Unknown Course',
        duration: durationMins ? `${durationMins}m` : 'Ready',
        status: asset.status,
        zoomMeetingId: asset.zoomMeetingId || 'Local-Upload',
        timestamp: new Date().toISOString(),
      };
    });
  }
}

export const zoomService = new ZoomService();
