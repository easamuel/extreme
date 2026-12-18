import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { SLIDES_UPLOAD_DIR } from './utils/uploads';
import {
  apiRateLimiter,
  ensureCsrfCookie,
  helmetMiddleware,
  verifyCsrfToken,
} from './middleware/security';
import { errorHandler } from './middleware/auth';
import authRoutes from './routes/auth.routes';
import paymentRoutes from './routes/payments.routes';
import webhookRoutes from './routes/webhooks.routes';
import studentRoutes from './routes/student.routes';
import examRoutes from './routes/exams.routes';
import adminRoutes from './routes/admin.routes';
import tutorRoutes from './routes/tutor.routes';
import chatRoutes from './routes/chat.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmetMiddleware);

  const allowedOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not allowed by CORS policy'));
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    })
  );

  // Raw body parser MUST be mounted before express.json() for Monnify HMAC-SHA512 webhook verification
  app.use('/api/webhooks', express.raw({ type: 'application/json', limit: '256kb' }), webhookRoutes);

  app.use(express.json({ limit: '512kb' }));
  app.use(cookieParser());
  app.use(ensureCsrfCookie);
  app.use(apiRateLimiter);
  app.use(verifyCsrfToken);

  // Health probe
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'academy.extremesolutions.com.ng',
      timestamp: new Date().toISOString(),
    });
  });

  // Public active cohorts listing for registration/landing page
  app.get('/api/public/cohorts', async (_req, res) => {
    const cohorts = await prisma.cohort.findMany({
      where: { isActive: true },
      orderBy: { startDate: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
        track: true,
        tuitionAmountNgn: true,
        startDate: true,
        endDate: true,
      },
    });
    res.json({ cohorts });
  });

  // Secure slide PDF/PPTX file delivery (inline viewer + ?download=1 attachment + same-origin framing)
  app.get('/api/uploads/slides/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9._-]+$/.test(filename) || filename.includes('..')) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const filePath = path.join(SLIDES_UPLOAD_DIR, filename);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Slide file not found.' });
      return;
    }
    const isDownload = req.query.download === '1' || req.query.download === 'true';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; frame-ancestors 'self'; object-src 'self'"
    );
    if (filename.toLowerCase().endsWith('.pdf')) {
      res.setHeader('Content-Type', 'application/pdf');
    }
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="${filename}"`
    );
    res.sendFile(filePath);
  });

  // Core API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/exams', examRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/tutor', tutorRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api', studentRoutes);

  // 404 JSON fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(errorHandler);

  return app;
}
