import crypto from 'crypto';
import request from 'supertest';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { hashPassword, verifyPassword, verifyHmacSha512Signature } from '../src/utils/crypto';
import {
  formatNigerianWhatsAppNumber,
  sanitizeHttpUrl,
  sanitizePlainText,
} from '../src/utils/sanitize';
import { computeExamScore } from '../src/routes/exams.routes';
import { signAccessToken } from '../src/middleware/auth';
import { prisma } from '../src/config/prisma';
import { createApp } from '../src/app';

describe('Security & Core Domain Verification Suite', () => {
  const app = createApp();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('hashes and verifies passwords with Argon2id', async () => {
    const hash = await hashPassword('ExtremeSecure#2026');
    expect(hash).toContain('$argon2id$');
    expect(await verifyPassword(hash, 'ExtremeSecure#2026')).toBe(true);
    expect(await verifyPassword(hash, 'WrongPassword123')).toBe(false);
  });

  it('sanitizes XSS payloads and blocks javascript: URLs', () => {
    expect(sanitizePlainText('<script>alert(1)</script>Clean Note')).toBe('Clean Note');
    expect(sanitizeHttpUrl('javascript:alert(document.cookie)')).toBeNull();
    expect(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeHttpUrl('https://github.com/easamuel/extreme')).toBe(
      'https://github.com/easamuel/extreme'
    );
  });

  it('formats Nigerian phone numbers cleanly into 234 E.164 WhatsApp format', () => {
    expect(formatNigerianWhatsAppNumber('09052585622')).toBe('2349052585622');
    expect(formatNigerianWhatsAppNumber('+234 803 637 5292')).toBe('2348036375292');
    expect(formatNigerianWhatsAppNumber('8036375292')).toBe('2348036375292');
  });

  it('verifies Monnify HMAC-SHA512 signatures with constant-time comparison', () => {
    const secret = 'monnify_test_secret_key_12345';
    const rawBody = Buffer.from(JSON.stringify({ eventType: 'SUCCESSFUL_TRANSACTION' }));
    const validSig = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');

    expect(verifyHmacSha512Signature(rawBody, validSig, secret)).toBe(true);
    expect(verifyHmacSha512Signature(rawBody, 'tampered_signature', secret)).toBe(false);
    expect(verifyHmacSha512Signature(Buffer.from('{"tampered":true}'), validSig, secret)).toBe(
      false
    );
  });

  it('rejects tampered Monnify webhook payloads with 401 Unauthorized', async () => {
    const res = await request(app)
      .post('/api/webhooks/monnify')
      .set('Content-Type', 'application/json')
      .set('monnify-signature', 'invalid_hmac_signature')
      .send(JSON.stringify({ eventType: 'SUCCESSFUL_TRANSACTION', eventData: {} }));

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/Invalid webhook signature/i);
  });

  it('enforces CSRF protection on state-changing API requests', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student@example.com', password: 'Password123' });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/CSRF/i);
  });

  it('enforces RBAC: blocks unauthenticated and STUDENT requests to /api/admin/metrics', async () => {
    const unauth = await request(app).get('/api/admin/metrics');
    expect(unauth.status).toBe(401);

    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: 'student_1',
      email: 'student@example.com',
      fullName: 'Student One',
      role: 'STUDENT',
      enrollmentStatus: 'ACTIVE',
      cohortId: 'cohort_1',
    } as never);

    const studentToken = signAccessToken('student_1', 'STUDENT');
    const forbidden = await request(app)
      .get('/api/admin/metrics')
      .set('Cookie', [`es_access=${studentToken}`]);

    expect(forbidden.status).toBe(403);
  });

  it('enforces IDOR protection on /api/auth/users/:id and /api/submissions/:id', async () => {
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: 'student_1',
      email: 'student1@example.com',
      fullName: 'Student One',
      role: 'STUDENT',
      enrollmentStatus: 'ACTIVE',
      cohortId: 'cohort_1',
    } as never);

    const studentToken = signAccessToken('student_1', 'STUDENT');

    const userIdor = await request(app)
      .get('/api/auth/users/student_2')
      .set('Cookie', [`es_access=${studentToken}`]);
    expect(userIdor.status).toBe(403);

    vi.spyOn(prisma.submission, 'findUnique').mockResolvedValue({
      id: 'sub_99',
      userId: 'student_2',
      assignmentId: 'asg_1',
      status: 'SUBMITTED',
      assignment: { title: 'Week 1', maxScore: 100, deadline: new Date() },
    } as never);

    const subIdor = await request(app)
      .get('/api/submissions/sub_99')
      .set('Cookie', [`es_access=${studentToken}`]);
    expect(subIdor.status).toBe(403);
  });

  it('accurately grades proctored exams server-side', () => {
    const questions = [
      { id: 'q1', correctOptionIndex: 1, points: 5 },
      { id: 'q2', correctOptionIndex: 2, points: 5 },
      { id: 'q3', correctOptionIndex: 0, points: 10 },
    ];
    const graded = computeExamScore(questions, { q1: 1, q2: 0, q3: 0 }, 70);
    expect(graded.earnedPoints).toBe(15);
    expect(graded.totalPoints).toBe(20);
    expect(graded.scorePercent).toBe(75);
    expect(graded.passed).toBe(true);
  });
});
