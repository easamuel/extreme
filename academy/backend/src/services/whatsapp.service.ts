import { env } from '../config/env';
import { buildWhatsAppDeepLink, formatNigerianWhatsAppNumber } from '../utils/sanitize';

export interface WhatsAppDispatchResult {
  mode: 'CLOUD_API' | 'DEEP_LINK';
  deliveryStatus: string;
  externalRef?: string;
  deepLinkUrl: string;
  formattedRecipient: string;
}

/**
 * Dispatches a WhatsApp message via Meta WhatsApp Cloud API if credentials are configured,
 * otherwise returns a structured pre-filled `https://wa.me/234...` deep-link for immediate admin outreach.
 */
export async function dispatchWhatsAppMessage(params: {
  recipientPhone: string;
  messageBody: string;
}): Promise<WhatsAppDispatchResult> {
  const formattedRecipient = formatNigerianWhatsAppNumber(params.recipientPhone);
  const deepLinkUrl = buildWhatsAppDeepLink(formattedRecipient, params.messageBody);

  if (!env.WHATSAPP_PHONE_NUMBER_ID || !env.WHATSAPP_ACCESS_TOKEN) {
    return {
      mode: 'DEEP_LINK',
      deliveryStatus: 'DEEP_LINK_READY',
      deepLinkUrl,
      formattedRecipient,
    };
  }

  const endpoint = `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: formattedRecipient,
      type: 'text',
      text: {
        preview_url: false,
        body: params.messageBody,
      },
    }),
  });

  if (!response.ok) {
    return {
      mode: 'DEEP_LINK',
      deliveryStatus: 'CLOUD_API_FALLBACK_DEEP_LINK',
      deepLinkUrl,
      formattedRecipient,
    };
  }

  const data = (await response.json()) as {
    messages?: Array<{ id: string }>;
  };

  return {
    mode: 'CLOUD_API',
    deliveryStatus: 'SENT_VIA_CLOUD_API',
    externalRef: data.messages?.[0]?.id,
    deepLinkUrl,
    formattedRecipient,
  };
}
