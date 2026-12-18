import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '../config/prisma';
import { VIDEOS_UPLOAD_DIR, VIDEO_RETENTION_HOURS } from '../utils/uploads';

const RETENTION_MS = VIDEO_RETENTION_HOURS * 60 * 60 * 1000;

/**
 * Deletes any uploaded class replay video older than 48 hours from disk and clears
 * `replayVideoUrl` on the corresponding Module so only the PDF slides remain.
 */
export async function purgeExpiredClassVideos(): Promise<{
  clearedModules: number;
  deletedFiles: number;
}> {
  const now = new Date();
  let clearedModules = 0;
  let deletedFiles = 0;

  try {
    // 1. Clear expired modules in PostgreSQL & remove their video files from VPS disk
    const expiredModules = await prisma.module.findMany({
      where: {
        replayVideoUrl: { startsWith: '/api/uploads/videos/' },
        replayExpiresAt: { lte: now },
      },
      select: { id: true, replayVideoUrl: true },
    });

    for (const mod of expiredModules) {
      if (mod.replayVideoUrl) {
        const filename = path.basename(mod.replayVideoUrl);
        if (/^[a-zA-Z0-9._-]+$/.test(filename)) {
          const fullPath = path.join(VIDEOS_UPLOAD_DIR, filename);
          try {
            await fs.unlink(fullPath);
            deletedFiles += 1;
          } catch {
            // file may already be gone
          }
        }
      }

      await prisma.module.update({
        where: { id: mod.id },
        data: {
          replayVideoUrl: null,
          replayUploadedAt: null,
          replayExpiresAt: null,
        },
      });
      clearedModules += 1;
    }

    // 1b. Clear expired topic videos as well
    const expiredTopics = await prisma.moduleTopic.findMany({
      where: {
        videoUrl: { startsWith: '/api/uploads/videos/' },
        videoExpiresAt: { lte: now },
      },
      select: { id: true, videoUrl: true },
    });

    for (const topic of expiredTopics) {
      if (topic.videoUrl) {
        const filename = path.basename(topic.videoUrl);
        if (/^[a-zA-Z0-9._-]+$/.test(filename)) {
          const fullPath = path.join(VIDEOS_UPLOAD_DIR, filename);
          try {
            await fs.unlink(fullPath);
            deletedFiles += 1;
          } catch {
            // file may already be gone
          }
        }
      }

      await prisma.moduleTopic.update({
        where: { id: topic.id },
        data: {
          videoUrl: null,
          videoUploadedAt: null,
          videoExpiresAt: null,
        },
      });
      clearedModules += 1;
    }

    // 2. Also sweep any orphaned files in uploads/videos older than 48 hours
    try {
      const entries = await fs.readdir(VIDEOS_UPLOAD_DIR);
      const cutoffMs = Date.now() - RETENTION_MS;
      for (const file of entries) {
        if (!/^[a-zA-Z0-9._-]+$/.test(file)) continue;
        const fullPath = path.join(VIDEOS_UPLOAD_DIR, file);
        try {
          const stat = await fs.stat(fullPath);
          if (stat.isFile() && stat.mtimeMs <= cutoffMs) {
            await fs.unlink(fullPath);
            deletedFiles += 1;
          }
        } catch {
          // ignore
        }
      }
    } catch {
      // directory might not exist yet
    }

    if (clearedModules > 0 || deletedFiles > 0) {
      console.log(
        `[Video 48h Cleanup] Cleared ${clearedModules} module(s), deleted ${deletedFiles} expired video file(s).`
      );
    }
  } catch (err) {
    console.error('[Video 48h Cleanup Error]', err);
  }

  return { clearedModules, deletedFiles };
}

let cleanupInterval: NodeJS.Timeout | null = null;

export function startVideoCleanupScheduler(): void {
  if (cleanupInterval) return;
  void purgeExpiredClassVideos();
  // Run every 30 minutes
  cleanupInterval = setInterval(() => {
    void purgeExpiredClassVideos();
  }, 30 * 60 * 1000);
  cleanupInterval.unref?.();
}
