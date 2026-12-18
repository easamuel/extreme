import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';

export const SLIDES_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'slides');

if (!fs.existsSync(SLIDES_UPLOAD_DIR)) {
  fs.mkdirSync(SLIDES_UPLOAD_DIR, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.ppt', '.pptx']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/octet-stream', // fallback when some browsers upload .pptx/.pdf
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
