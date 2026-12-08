import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import ffprobeInstaller from '@ffprobe-installer/ffprobe';
import { Role, VideoStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';
import { checkCourseAccess } from '../../utils/enrollmentCheck';
import { checkPrerequisiteAccess } from '../../utils/prerequisiteCheck';
import { signToken, verifyToken } from '../../utils/jwt';
import { UpdateProgressInput } from './media.schema';

if (ffmpegInstaller && ffmpegInstaller.path) {
  ffmpeg.setFfmpegPath(ffmpegInstaller.path);
}
if (ffprobeInstaller && ffprobeInstaller.path) {
  ffmpeg.setFfprobePath(ffprobeInstaller.path);
}

export class MediaService {
  async uploadVideoAsset(
    lessonId: string,
    file: Express.Multer.File,
    userId: string,
    role: Role
  ) {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        module: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!lesson) {
      throw new AppError('Lesson not found', 404);
    }

    if (role !== Role.SUPER_ADMIN && lesson.module.course.instructorId !== userId) {
      throw new AppError('Forbidden: You can only upload video assets to your own course lessons', 403);
    }

    const rawUrl = `/uploads/videos/raw/${file.filename}`;

    const videoAsset = await prisma.videoAsset.upsert({
      where: { lessonId },
      update: {
        rawUrl,
        status: VideoStatus.PROCESSING,
        hlsManifestUrl: null,
      },
      create: {
        lessonId,
        rawUrl,
        status: VideoStatus.PROCESSING,
      },
    });

    this.processVideoEncryption(videoAsset.id, file.path).catch((err) => {
      console.error(`[FFmpeg Background Error] Failed processing videoAssetId ${videoAsset.id}:`, err);
    });

    return {
      videoAssetId: videoAsset.id,
      status: VideoStatus.PROCESSING,
      message: 'Video upload received. Transcoding and encryption pipeline started.',
    };
  }

  async processVideoEncryption(videoAssetId: string, inputPath: string): Promise<void> {
    const hlsBaseDir = path.join(process.cwd(), 'uploads', 'videos', 'hls', videoAssetId);

    if (!fs.existsSync(hlsBaseDir)) {
      fs.mkdirSync(hlsBaseDir, { recursive: true });
    }

    const keyBuffer = crypto.randomBytes(16);
    const ivBuffer = crypto.randomBytes(16);

    const keyHex = keyBuffer.toString('hex');
    const ivHex = ivBuffer.toString('hex');

    const encryptionKey = await prisma.videoEncryptionKey.upsert({
      where: { videoAssetId },
      update: {
        keyHex,
        ivHex,
      },
      create: {
        videoAssetId,
        keyHex,
        ivHex,
      },
    });

    await prisma.videoAsset.update({
      where: { id: videoAssetId },
      data: { encryptionKeyId: encryptionKey.id },
    });

    const encKeyPath = path.join(hlsBaseDir, 'enc.key');
    const keyInfoPath = path.join(hlsBaseDir, 'key_info.file');

    fs.writeFileSync(encKeyPath, keyBuffer);

    const keyUri = `/api/v1/media/keys/${encryptionKey.id}`;
    const keyInfoContent = `${keyUri}\n${encKeyPath}\n${ivHex}`;
    fs.writeFileSync(keyInfoPath, keyInfoContent);

    const manifestPath = path.join(hlsBaseDir, 'master.m3u8');

    return new Promise<void>((resolve, reject) => {
      ffmpeg(inputPath)
        .outputOptions([
          '-hls_time 6',
          '-hls_playlist_type vod',
          `-hls_key_info_file ${keyInfoPath}`,
          `-hls_segment_filename ${path.join(hlsBaseDir, 'segment_%03d.ts')}`,
        ])
        .output(manifestPath)
        .on('end', async () => {
          console.log(`✅ HLS AES-128 Transcode completed for videoAssetId: ${videoAssetId}`);
          
          const hlsManifestUrl = `/uploads/videos/hls/${videoAssetId}/master.m3u8`;

          await prisma.videoAsset.update({
            where: { id: videoAssetId },
            data: {
              status: VideoStatus.READY,
              hlsManifestUrl,
            },
          });
          resolve();
        })
        .on('error', async (err) => {
          console.error(`❌ FFmpeg transcoding error for ${videoAssetId}:`, err);
          await prisma.videoAsset.update({
            where: { id: videoAssetId },
            data: { status: VideoStatus.FAILED },
          });
          reject(err);
        })
        .run();
    });
  }

  async generatePlaybackToken(videoAssetId: string, userId: string, role: Role) {
    const videoAsset = await prisma.videoAsset.findUnique({
      where: { id: videoAssetId },
      include: {
        lesson: {
          include: {
            module: true,
          },
        },
      },
    });

    if (!videoAsset) {
      throw new AppError('Video asset not found', 404);
    }

    await checkCourseAccess(userId, role, videoAsset.lesson.module.courseId);
    await checkPrerequisiteAccess(userId, role, videoAsset.lessonId);

    if (videoAsset.status !== VideoStatus.READY) {
      throw new AppError(
        `Video is not ready for playback. Current status: ${videoAsset.status}`,
        400
      );
    }

    if (!videoAsset.encryptionKeyId) {
      throw new AppError('Video encryption key missing', 500);
    }

    const playbackToken = signToken({
      id: userId,
      userId,
      email: `${videoAssetId}@playback.lms`,
      fullName: 'Playback Session',
      role,
    });

    return {
      playbackToken,
      manifestUrl: videoAsset.hlsManifestUrl,
      watermarkConfig: {
        intervalSeconds: 6,
        opacity: 0.35,
        randomPosition: true,
      },
    };
  }

  async updateProgress(userId: string, role: Role, input: UpdateProgressInput) {
    const lesson = await prisma.lesson.findUnique({
      where: { id: input.lessonId },
      include: {
        module: true,
      },
    });

    if (!lesson) {
      throw new AppError('Lesson not found', 404);
    }

    await checkCourseAccess(userId, role, lesson.module.courseId);
    await checkPrerequisiteAccess(userId, role, input.lessonId);

    const existingProgress = await prisma.lessonProgress.findUnique({
      where: {
        userId_lessonId: {
          userId,
          lessonId: input.lessonId,
        },
      },
    });

    const currentTime = Math.floor(input.currentTime);
    const duration = Math.floor(input.duration);

    if (existingProgress && existingProgress.watchSeconds > 0) {
      if (currentTime > existingProgress.watchSeconds + 15) {
        throw new AppError('Invalid progress jump (skipping detected)', 400);
      }
    }

    const watchSeconds = Math.max(existingProgress?.watchSeconds || 0, currentTime);
    const totalSeconds = duration;
    const completed = duration > 0 && watchSeconds >= Math.floor(0.9 * duration);

    const progress = await prisma.lessonProgress.upsert({
      where: {
        userId_lessonId: {
          userId,
          lessonId: input.lessonId,
        },
      },
      update: {
        watchSeconds,
        totalSeconds,
        completed: completed || existingProgress?.completed || false,
        lastWatchedAt: new Date(),
      },
      create: {
        userId,
        lessonId: input.lessonId,
        watchSeconds,
        totalSeconds,
        completed,
      },
    });

    return progress;
  }

  async getDecryptionKey(keyId: string, token?: string, authHeader?: string) {
    let bearerToken = token;

    if (!bearerToken && authHeader && authHeader.startsWith('Bearer ')) {
      bearerToken = authHeader.split(' ')[1];
    }

    if (!bearerToken) {
      throw new AppError('Playback token is required to fetch decryption key', 401);
    }

    try {
      const decoded = verifyToken(bearerToken);
      if (decoded.role === Role.ADMIN) {
        throw new AppError('Access denied. Admins cannot view or modify course content.', 403);
      }
    } catch (err: any) {
      if (err instanceof AppError) throw err;
      throw new AppError('Invalid or expired playback token', 401);
    }

    const keyRecord = await prisma.videoEncryptionKey.findUnique({
      where: { id: keyId },
    });

    if (!keyRecord) {
      throw new AppError('Decryption key not found', 404);
    }

    return Buffer.from(keyRecord.keyHex, 'hex');
  }

  async getWatermarkData(
    videoAssetId: string,
    user: { id: string; fullName: string; role: Role },
    reqIp: string
  ) {
    const videoAsset = await prisma.videoAsset.findUnique({
      where: { id: videoAssetId },
      include: {
        lesson: {
          include: {
            module: true,
          },
        },
      },
    });

    if (!videoAsset) {
      throw new AppError('Video asset not found', 404);
    }

    await checkCourseAccess(user.id, user.role, videoAsset.lesson.module.courseId);

    const clientIp = reqIp.replace('::ffff:', '');

    return {
      text: `${user.fullName} (${user.id.slice(0, 8)})`,
      ip: clientIp || '127.0.0.1',
      timestamp: Date.now(),
      config: {
        intervalSeconds: 6,
        opacity: 0.35,
        position: 'dynamic',
      },
    };
  }

  async getInstructorAssets(userId: string, role: Role) {
    let whereClause: any = {};
    if (role === Role.INSTRUCTOR) {
      whereClause = {
        lesson: {
          module: {
            course: {
              instructorId: userId,
            },
          },
        },
      };
    }

    const assets = await prisma.videoAsset.findMany({
      where: whereClause,
      include: {
        lesson: {
          select: {
            id: true,
            title: true,
            orderIndex: true,
            module: {
              select: {
                id: true,
                title: true,
                course: {
                  select: {
                    id: true,
                    title: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: {
        id: 'desc',
      },
    });

    return assets;
  }

  async deleteVideoAsset(videoAssetId: string, userId: string, role: Role) {
    const asset = await prisma.videoAsset.findUnique({
      where: { id: videoAssetId },
      include: {
        lesson: {
          include: {
            module: {
              include: {
                course: true,
              },
            },
          },
        },
      },
    });

    if (!asset) {
      throw new AppError('Video asset not found', 404);
    }

    if (role !== Role.SUPER_ADMIN && asset.lesson.module.course.instructorId !== userId) {
      throw new AppError('Forbidden: You can only delete video assets from your own courses', 403);
    }

    await prisma.videoAsset.delete({
      where: { id: videoAssetId },
    });

    return { id: videoAssetId, deleted: true };
  }
}

export const mediaService = new MediaService();
