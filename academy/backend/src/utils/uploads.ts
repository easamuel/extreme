import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';

export const SLIDES_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'slides');
export const VIDEOS_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'videos');
export const IMAGES_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'images');
export const VIDEO_RETENTION_HOURS = 48;

if (!fs.existsSync(SLIDES_UPLOAD_DIR)) {
  fs.mkdirSync(SLIDES_UPLOAD_DIR, { recursive: true });
}
if (!fs.existsSync(VIDEOS_UPLOAD_DIR)) {
  fs.mkdirSync(VIDEOS_UPLOAD_DIR, { recursive: true });
}
if (!fs.existsSync(IMAGES_UPLOAD_DIR)) {
  fs.mkdirSync(IMAGES_UPLOAD_DIR, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.ppt', '.pptx']);
const ALLOWED_MIME_TYPES = new Set([
  '',
  'application/pdf',
  'application/x-pdf',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/octet-stream',
]);

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    if (!fs.existsSync(SLIDES_UPLOAD_DIR)) {
      fs.mkdirSync(SLIDES_UPLOAD_DIR, { recursive: true });
    }
    cb(null, SLIDES_UPLOAD_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.pdf';
    const rand = crypto.randomBytes(8).toString('hex');
    cb(null, `slide-${Date.now()}-${rand}${safeExt}`);
  },
});

export const slideUploadMiddleware = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB max
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('Only PDF, PPT, or PPTX slide files are allowed.'));
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Invalid file MIME type. Please upload a PDF or PowerPoint file.'));
      return;
    }
    cb(null, true);
  },
});

const ALLOWED_VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v']);
const ALLOWED_VIDEO_MIME_TYPES = new Set([
  '',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'application/octet-stream',
]);

const videoStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    if (!fs.existsSync(VIDEOS_UPLOAD_DIR)) {
      fs.mkdirSync(VIDEOS_UPLOAD_DIR, { recursive: true });
    }
    cb(null, VIDEOS_UPLOAD_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_VIDEO_EXTENSIONS.has(ext) ? ext : '.mp4';
    const rand = crypto.randomBytes(8).toString('hex');
    cb(null, `class-${Date.now()}-${rand}${safeExt}`);
  },
});

export const videoUploadMiddleware = multer({
  storage: videoStorage,
  limits: {
    fileSize: 500 * 1024 * 1024, // 500 MB max per class replay video
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_VIDEO_EXTENSIONS.has(ext)) {
      cb(new Error('Only MP4, WebM, MOV, or M4V class videos are allowed.'));
      return;
    }
    if (!ALLOWED_VIDEO_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Invalid video MIME type. Please upload an MP4 or WebM video file.'));
      return;
    }
    cb(null, true);
  },
});

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  '',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/octet-stream',
]);

const imageStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    if (!fs.existsSync(IMAGES_UPLOAD_DIR)) {
      fs.mkdirSync(IMAGES_UPLOAD_DIR, { recursive: true });
    }
    cb(null, IMAGES_UPLOAD_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_IMAGE_EXTENSIONS.has(ext) ? ext : '.png';
    const rand = crypto.randomBytes(8).toString('hex');
    cb(null, `slide-img-${Date.now()}-${rand}${safeExt}`);
  },
});

export const imageUploadMiddleware = multer({
  storage: imageStorage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max per slide image
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
      cb(new Error('Only PNG, JPG, JPEG, WebP, or GIF slide images are allowed.'));
      return;
    }
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Invalid image MIME type. Please upload a PNG, JPG, or WebP image.'));
      return;
    }
    cb(null, true);
  },
});
