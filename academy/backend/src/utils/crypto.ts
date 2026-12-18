import crypto from 'crypto';
import argon2 from 'argon2';

/**
 * Hash password using Argon2id (OWASP recommended parameters).
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, {
    type: argon2.argon2id,
    memoryCost: 65536, // 64 MiB
    timeCost: 3,
    parallelism: 4,
  });
}

/**
 * Verify password against Argon2id hash.
 */
export async function verifyPassword(hash: string, plainPassword: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plainPassword);
  } catch {
    return false;
  }
}

/**
 * SHA-256 hex digest (used for storing refresh tokens safely in DB).
 */
export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/**
 * Generate cryptographically secure random hex token.
 */
export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Generate unique Monnify payment reference: ES-ACAD-<timestamp>-<random>
 */
export function generatePaymentReference(): string {
  const rand = crypto.randomBytes(5).toString('hex').toUpperCase();
  const stamp = Date.now().toString(36).toUpperCase();
  return `ES-ACAD-${stamp}-${rand}`;
}

/**
 * Compute HMAC-SHA512 hex signature and compare using constant-time crypto.timingSafeEqual.
 */
export function verifyHmacSha512Signature(
  rawBody: Buffer | string,
  receivedSignature: string | undefined,
  secretKey: string
): boolean {
  if (!receivedSignature || !secretKey) {
    return false;
  }
  const computedHex = crypto
    .createHmac('sha512', secretKey)
    .update(rawBody)
    .digest('hex');

  const computedBuf = Buffer.from(computedHex, 'utf8');
  const receivedBuf = Buffer.from(receivedSignature.trim().toLowerCase(), 'utf8');

  if (computedBuf.length !== receivedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(computedBuf, receivedBuf);
}
