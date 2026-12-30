import crypto from 'node:crypto';
import { PaymentGateway } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';

const CONFIG_ID = 'default';

function getEncryptionKey(): Buffer {
  return crypto.createHash('sha256').update(env.JWT_SECRET).digest();
}

export function encryptSecret(plain: string): string {
  const trimmed = plain.trim();
  if (!trimmed) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(stored: string | null | undefined): string {
  if (!stored) return '';
  const parts = stored.split(':');
  if (parts.length !== 3) return '';
  try {
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const encrypted = Buffer.from(parts[2], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function maskSecret(value: string): string {
  if (!value) return '';
  if (value.length <= 8) return '****';
  return `${value.slice(0, 8)}****${value.slice(-4)}`;
}

export interface RuntimePaymentConfig {
  activeGateway: PaymentGateway;
  flutterwave: {
    publicKey: string;
    secretKey: string;
    webhookHash: string;
  };
  monnify: {
    apiKey: string;
    secretKey: string;
    contractCode: string;
    baseUrl: string;
  };
}

export async function getRuntimePaymentConfig(): Promise<RuntimePaymentConfig> {
  const row = await prisma.paymentGatewayConfig.findUnique({ where: { id: CONFIG_ID } });

  const flwPub = decryptSecret(row?.flutterwavePublicKeyEnc) || env.FLUTTERWAVE_PUBLIC_KEY;
  const flwSec = decryptSecret(row?.flutterwaveSecretKeyEnc) || env.FLUTTERWAVE_SECRET_KEY;
  const flwHash = decryptSecret(row?.flutterwaveWebhookHashEnc) || env.FLUTTERWAVE_WEBHOOK_HASH;

  const monApi = decryptSecret(row?.monnifyApiKeyEnc) || env.MONNIFY_API_KEY;
  const monSec = decryptSecret(row?.monnifySecretKeyEnc) || env.MONNIFY_SECRET_KEY;
  const monContract = (row?.monnifyContractCode || '').trim() || env.MONNIFY_CONTRACT_CODE;
  const monBaseUrl = (row?.monnifyBaseUrl || '').trim() || env.MONNIFY_BASE_URL;

  return {
    activeGateway: row?.activeGateway ?? PaymentGateway.MONNIFY,
    flutterwave: {
      publicKey: flwPub,
      secretKey: flwSec,
      webhookHash: flwHash,
    },
    monnify: {
      apiKey: monApi,
      secretKey: monSec,
      contractCode: monContract,
      baseUrl: monBaseUrl,
    },
  };
}

export async function getAdminPaymentGatewayView() {
  const runtime = await getRuntimePaymentConfig();
  const row = await prisma.paymentGatewayConfig.findUnique({ where: { id: CONFIG_ID } });

  const flwReady = Boolean(runtime.flutterwave.secretKey);
  const monReady = Boolean(
    runtime.monnify.apiKey && runtime.monnify.secretKey && runtime.monnify.contractCode
  );

  return {
    activeGateway: runtime.activeGateway,
    updatedAt: row?.updatedAt ?? null,
    flutterwave: {
      configured: flwReady,
      hasPublicKey: Boolean(runtime.flutterwave.publicKey),
      hasSecretKey: Boolean(runtime.flutterwave.secretKey),
      hasWebhookHash: Boolean(runtime.flutterwave.webhookHash),
      publicKeyMasked: maskSecret(runtime.flutterwave.publicKey),
      secretKeyMasked: maskSecret(runtime.flutterwave.secretKey),
      webhookHashMasked: maskSecret(runtime.flutterwave.webhookHash),
      webhookUrl: `${env.APP_URL}/api/webhooks/flutterwave`,
    },
    monnify: {
      configured: monReady,
      hasApiKey: Boolean(runtime.monnify.apiKey),
      hasSecretKey: Boolean(runtime.monnify.secretKey),
      contractCode: runtime.monnify.contractCode,
      baseUrl: runtime.monnify.baseUrl,
      apiKeyMasked: maskSecret(runtime.monnify.apiKey),
      secretKeyMasked: maskSecret(runtime.monnify.secretKey),
      webhookUrl: `${env.APP_URL}/api/webhooks/monnify`,
    },
  };
}

export interface UpdatePaymentGatewayInput {
  activeGateway?: PaymentGateway;
  flutterwavePublicKey?: string;
  flutterwaveSecretKey?: string;
  flutterwaveWebhookHash?: string;
  monnifyApiKey?: string;
  monnifySecretKey?: string;
  monnifyContractCode?: string;
  monnifyBaseUrl?: string;
  adminId: string;
}

export async function updatePaymentGatewayConfig(input: UpdatePaymentGatewayInput) {
  const existing = await prisma.paymentGatewayConfig.findUnique({ where: { id: CONFIG_ID } });
  const data: Record<string, unknown> = {
    updatedByAdminId: input.adminId,
  };

  if (input.activeGateway) {
    data.activeGateway = input.activeGateway;
  }
  if (input.flutterwavePublicKey && input.flutterwavePublicKey.trim()) {
    data.flutterwavePublicKeyEnc = encryptSecret(input.flutterwavePublicKey);
  }
  if (input.flutterwaveSecretKey && input.flutterwaveSecretKey.trim()) {
    data.flutterwaveSecretKeyEnc = encryptSecret(input.flutterwaveSecretKey);
  }
  if (input.flutterwaveWebhookHash && input.flutterwaveWebhookHash.trim()) {
    data.flutterwaveWebhookHashEnc = encryptSecret(input.flutterwaveWebhookHash);
  }
  if (input.monnifyApiKey && input.monnifyApiKey.trim()) {
    data.monnifyApiKeyEnc = encryptSecret(input.monnifyApiKey);
  }
  if (input.monnifySecretKey && input.monnifySecretKey.trim()) {
    data.monnifySecretKeyEnc = encryptSecret(input.monnifySecretKey);
  }
  if (typeof input.monnifyContractCode === 'string' && input.monnifyContractCode.trim()) {
    data.monnifyContractCode = input.monnifyContractCode.trim();
  }
  if (typeof input.monnifyBaseUrl === 'string' && input.monnifyBaseUrl.trim()) {
    data.monnifyBaseUrl = input.monnifyBaseUrl.trim().replace(/\/+$/, '');
  }

  if (existing) {
    await prisma.paymentGatewayConfig.update({
      where: { id: CONFIG_ID },
      data,
    });
  } else {
    await prisma.paymentGatewayConfig.create({
      data: {
        id: CONFIG_ID,
        activeGateway: input.activeGateway ?? PaymentGateway.MONNIFY,
        ...data,
      },
    });
  }

  return getAdminPaymentGatewayView();
}
