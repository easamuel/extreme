import crypto from 'node:crypto';
import { env } from '../config/env';
import { getRuntimePaymentConfig } from './payment-config.service';

const FLW_BASE_URL = 'https://api.flutterwave.com/v3';

export interface InitFlutterwavePaymentParams {
  amount: number;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  paymentReference: string;
  paymentDescription: string;
  redirectUrl: string;
  metadata?: Record<string, string>;
}

export interface InitFlutterwavePaymentResult {
  paymentReference: string;
  checkoutUrl: string;
}

/**
 * Initializes a Flutterwave v3 Standard hosted checkout session (Card, Bank Transfer, USSD).
 */
export async function initializeFlutterwaveTransaction(
  params: InitFlutterwavePaymentParams
): Promise<InitFlutterwavePaymentResult> {
  const { flutterwave } = await getRuntimePaymentConfig();
  if (!flutterwave.secretKey) {
    throw new Error('Flutterwave Secret Key is not configured.');
  }

  const payload = {
    tx_ref: params.paymentReference,
    amount: params.amount,
    currency: 'NGN',
    redirect_url: params.redirectUrl,
    payment_options: 'card,banktransfer,ussd',
    customer: {
      email: params.customerEmail,
      name: params.customerName,
      ...(params.customerPhone ? { phonenumber: params.customerPhone } : {}),
    },
    meta: params.metadata ?? {},
    customizations: {
      title: 'ExtremeSolutions Academy',
      description: params.paymentDescription,
      logo: `${env.APP_URL}/images/icon-192.png`,
    },
  };

  const response = await fetch(`${FLW_BASE_URL}/payments`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${flutterwave.secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as {
    status?: string;
    message?: string;
    data?: { link?: string };
  };

  if (!response.ok || data.status !== 'success' || !data.data?.link) {
    throw new Error(data.message || `Flutterwave init failed with status ${response.status}`);
  }

  return {
    paymentReference: params.paymentReference,
    checkoutUrl: data.data.link,
  };
}

export interface FlutterwaveVerifyResult {
  transactionId: string;
  txRef: string;
  amount: number;
  currency: string;
  status: string;
  paymentType?: string;
}

/**
 * Mandatory server-to-server verification by Flutterwave numeric transaction ID.
 */
export async function verifyFlutterwaveById(
  transactionId: string | number
): Promise<FlutterwaveVerifyResult> {
  const { flutterwave } = await getRuntimePaymentConfig();
  if (!flutterwave.secretKey) {
    throw new Error('Flutterwave Secret Key is not configured.');
  }

  const response = await fetch(`${FLW_BASE_URL}/transactions/${encodeURIComponent(String(transactionId))}/verify`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${flutterwave.secretKey}`,
    },
  });

  const body = (await response.json().catch(() => ({}))) as {
    status?: string;
    message?: string;
    data?: {
      id: number | string;
      tx_ref: string;
      amount: number;
      currency: string;
      status: string;
      payment_type?: string;
    };
  };

  if (!response.ok || body.status !== 'success' || !body.data) {
    throw new Error(body.message || `Flutterwave verify failed with status ${response.status}`);
  }

  return {
    transactionId: String(body.data.id),
    txRef: body.data.tx_ref,
    amount: Number(body.data.amount || 0),
    currency: String(body.data.currency || 'NGN'),
    status: String(body.data.status || '').toLowerCase(),
    paymentType: body.data.payment_type,
  };
}

/**
 * Server-to-server verification by our merchant tx_ref (used by sync-pending or reference-only verify).
 */
export async function verifyFlutterwaveByReference(
  txRef: string
): Promise<FlutterwaveVerifyResult> {
  const { flutterwave } = await getRuntimePaymentConfig();
  if (!flutterwave.secretKey) {
    throw new Error('Flutterwave Secret Key is not configured.');
  }

  const response = await fetch(
    `${FLW_BASE_URL}/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${flutterwave.secretKey}`,
      },
    }
  );

  const body = (await response.json().catch(() => ({}))) as {
    status?: string;
    message?: string;
    data?: {
      id: number | string;
      tx_ref: string;
      amount: number;
      currency: string;
      status: string;
      payment_type?: string;
    };
  };

  if (!response.ok || body.status !== 'success' || !body.data) {
    throw new Error(body.message || `Flutterwave verify_by_reference failed with status ${response.status}`);
  }

  return {
    transactionId: String(body.data.id),
    txRef: body.data.tx_ref,
    amount: Number(body.data.amount || 0),
    currency: String(body.data.currency || 'NGN'),
    status: String(body.data.status || '').toLowerCase(),
    paymentType: body.data.payment_type,
  };
}

/**
 * Timing-safe verification of Flutterwave webhook `verif-hash` header.
 */
export async function isValidFlutterwaveWebhookHash(
  headerHash: string | undefined
): Promise<boolean> {
  if (!headerHash) return false;
  const { flutterwave } = await getRuntimePaymentConfig();
  const expected = flutterwave.webhookHash;
  if (!expected) return false;

  const a = Buffer.from(headerHash.trim(), 'utf8');
  const b = Buffer.from(expected.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
