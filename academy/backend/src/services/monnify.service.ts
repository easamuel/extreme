import { env } from '../config/env';
import { verifyHmacSha512Signature } from '../utils/crypto';

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

let cachedToken: CachedToken | null = null;

/**
 * Fetches and caches Monnify OAuth Bearer token in memory until 60 seconds before expiry.
 */
export async function getMonnifyAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedToken && now < cachedToken.expiresAtMs - 60_000) {
    return cachedToken.accessToken;
  }

  if (!env.MONNIFY_API_KEY || !env.MONNIFY_SECRET_KEY) {
    throw new Error('Monnify credentials are not configured.');
  }

  const basicAuth = Buffer.from(`${env.MONNIFY_API_KEY}:${env.MONNIFY_SECRET_KEY}`).toString('base64');
  const response = await fetch(`${env.MONNIFY_BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Monnify auth failed with status ${response.status}`);
  }

  const data = (await response.json()) as {
    requestSuccessful: boolean;
    responseBody?: { accessToken: string; expiresIn: number };
  };

  if (!data.requestSuccessful || !data.responseBody?.accessToken) {
    throw new Error('Monnify auth response did not contain an access token.');
  }

  const expiresInSec = Number(data.responseBody.expiresIn || 3600);
  cachedToken = {
    accessToken: data.responseBody.accessToken,
    expiresAtMs: Date.now() + expiresInSec * 1000,
  };

  return cachedToken.accessToken;
}

/**
 * Reset cached token (useful for tests or 401 retry).
 */
export function clearMonnifyTokenCache(): void {
  cachedToken = null;
}

export interface InitMonnifyPaymentParams {
  amount: number;
  customerName: string;
  customerEmail: string;
  paymentReference: string;
  paymentDescription: string;
  redirectUrl: string;
  metadata?: Record<string, string>;
}

export interface InitMonnifyPaymentResult {
  transactionReference: string;
  paymentReference: string;
  checkoutUrl: string;
  enabledPaymentMethod: string[];
}

/**
 * Initializes a Monnify checkout transaction supporting Card, Bank Transfer (Dynamic Virtual Account), and USSD.
 */
export async function initializeMonnifyTransaction(
  params: InitMonnifyPaymentParams
): Promise<InitMonnifyPaymentResult> {
  const token = await getMonnifyAccessToken();

  const payload = {
    amount: params.amount,
    customerName: params.customerName,
    customerEmail: params.customerEmail,
    paymentReference: params.paymentReference,
    paymentDescription: params.paymentDescription,
    currencyCode: 'NGN',
    contractCode: env.MONNIFY_CONTRACT_CODE,
    redirectUrl: params.redirectUrl,
    paymentMethods: ['CARD', 'ACCOUNT_TRANSFER', 'USSD'],
    metaData: params.metadata ?? {},
  };

  const response = await fetch(`${env.MONNIFY_BASE_URL}/api/v1/merchant/transactions/init-transaction`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Monnify init-transaction failed with status ${response.status}`);
  }

  const data = (await response.json()) as {
    requestSuccessful: boolean;
    responseMessage?: string;
    responseBody?: {
      transactionReference: string;
      paymentReference: string;
      checkoutUrl: string;
      enabledPaymentMethod: string[];
    };
  };

  if (!data.requestSuccessful || !data.responseBody?.checkoutUrl) {
    throw new Error(data.responseMessage || 'Monnify transaction initialization failed.');
  }

  return data.responseBody;
}

export interface MonnifyQueryResult {
  transactionReference: string;
  paymentReference: string;
  amountPaid: number;
  totalPayable: number;
  paymentStatus: string;
  paymentMethod?: string;
  paidOn?: string;
}

/**
 * Mandatory server-to-server transaction verification against Monnify v2 query endpoint.
 */
export async function verifyMonnifyTransaction(
  transactionReference: string
): Promise<MonnifyQueryResult> {
  const token = await getMonnifyAccessToken();
  const encodedRef = encodeURIComponent(transactionReference);

  const response = await fetch(
    `${env.MONNIFY_BASE_URL}/api/v2/merchant/transactions/query?transactionReference=${encodedRef}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Monnify transaction query failed with status ${response.status}`);
  }

  const data = (await response.json()) as {
    requestSuccessful: boolean;
    responseBody?: MonnifyQueryResult;
  };

  if (!data.requestSuccessful || !data.responseBody) {
    throw new Error('Monnify transaction query returned unsuccessful status.');
  }

  return data.responseBody;
}

/**
 * Verifies the `monnify-signature` header using HMAC-SHA512 + crypto.timingSafeEqual.
 */
export function isValidMonnifyWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined
): boolean {
  return verifyHmacSha512Signature(rawBody, signatureHeader, env.MONNIFY_SECRET_KEY);
}
