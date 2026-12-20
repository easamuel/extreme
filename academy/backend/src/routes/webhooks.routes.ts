import { Router, Request, Response } from 'express';
import { EnrollmentStatus, SpecialRequestStatus, TransactionStatus, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import {
  isValidMonnifyWebhookSignature,
  verifyMonnifyTransaction,
} from '../services/monnify.service';
import {
  sendEnrollmentActivationEmail,
  sendPaymentAdminAlertEmail,
} from '../services/email.service';
import { webhookRateLimiter } from '../middleware/security';

const router = Router();

interface MonnifyWebhookBody {
  eventType?: string;
  eventData?: {
    transactionReference?: string;
    paymentReference?: string;
    amountPaid?: number;
    paymentStatus?: string;
    paymentMethod?: string;
  };
}

/**
 * Production-grade Monnify Webhook handler.
 * Mounted with express.raw({ type: 'application/json' }) so req.body is the exact raw Buffer.
 */
router.post('/monnify', webhookRateLimiter, async (req: Request, res: Response) => {
  try {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}));

    const signatureHeader = req.header('monnify-signature');
    if (!isValidMonnifyWebhookSignature(rawBody, signatureHeader)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    let payload: MonnifyWebhookBody;
    try {
      payload = JSON.parse(rawBody.toString('utf8')) as MonnifyWebhookBody;
    } catch {
      res.status(400).json({ error: 'Malformed JSON payload.' });
      return;
    }

    if (payload.eventType !== 'SUCCESSFUL_TRANSACTION' || !payload.eventData) {
      res.status(200).json({ received: true, ignored: true });
      return;
    }

    const { paymentReference, transactionReference } = payload.eventData;
    if (!paymentReference || !transactionReference) {
      res.status(400).json({ error: 'Missing transaction identifiers.' });
      return;
    }

    const tx = await prisma.transaction.findUnique({
      where: { paymentReference },
      include: { user: true, cohort: true, specialRequest: true },
    });

    if (!tx) {
      res.status(404).json({ error: 'Referenced transaction not found.' });
      return;
    }

    // Strict idempotency: already PAID -> return 200 OK without duplicate side effects
    if (tx.status === TransactionStatus.PAID) {
      res.status(200).json({ received: true, idempotent: true });
      return;
    }

    // Mandatory server-to-server re-query to Monnify API
    const verified = await verifyMonnifyTransaction(transactionReference);
    const requiredAmount = tx.expectedAmountNgn ?? (tx.cohort.tuitionAmountNgn || env.TUITION_AMOUNT_NGN);

    if (verified.paymentStatus !== 'PAID' || Number(verified.amountPaid) < requiredAmount) {
      await prisma.transaction.update({
        where: { id: tx.id },
        data: {
          status: TransactionStatus.FAILED,
          rawWebhookPayload: payload as unknown as object,
        },
      });
      res.status(200).json({ received: true, verified: false });
      return;
    }

    const paidAmt = Math.round(Number(verified.amountPaid));
    const method = verified.paymentMethod || payload.eventData.paymentMethod || 'MONNIFY';
    const effectiveStartDate =
      tx.user.courseStartDate ?? new Date(Date.now() + 72 * 60 * 60 * 1000);

    const activated = await prisma.$transaction(async (db) => {
      const claim = await db.transaction.updateMany({
        where: { id: tx.id, status: TransactionStatus.INITIALIZED },
        data: {
          monnifyTransactionRef: verified.transactionReference,
          amountPaid: paidAmt,
          paymentMethod: method,
          status: TransactionStatus.PAID,
          rawWebhookPayload: payload as unknown as object,
          verifiedAt: new Date(),
        },
      });
      if (claim.count === 0) return false;

      await db.user.update({
        where: { id: tx.userId },
        data: {
          enrollmentStatus: EnrollmentStatus.ACTIVE,
          accessBlockedReason: null,
          ...(tx.user.courseStartDate ? {} : { courseStartDate: effectiveStartDate }),
        },
      });
      if (tx.couponId) {
        await db.coupon.update({
          where: { id: tx.couponId },
          data: { usedCount: { increment: 1 } },
        });
      }
      if (tx.specialRequest) {
        await db.specialPaymentRequest.update({
          where: { id: tx.specialRequest.id },
          data: { status: SpecialRequestStatus.PAID },
        });
      }
      return true;
    });

    if (!activated) {
      res.status(200).json({ received: true, idempotent: true });
      return;
    }

    // Dispatch welcome & payment confirmation email to Student + Alert to Admin
    sendEnrollmentActivationEmail({
      to: tx.user.email,
      fullName: tx.user.fullName,
      cohortName: tx.cohort.name,
      paymentReference: tx.paymentReference,
      amountPaidNgn: paidAmt,
      courseStartDate: effectiveStartDate,
    }).catch((err) => console.error('[Webhook Welcome Email Error]', err));

    const admins = await prisma.user.findMany({
      where: { role: UserRole.ADMIN },
      select: { email: true },
    });
    for (const admin of admins) {
      sendPaymentAdminAlertEmail({
        to: admin.email,
        studentName: tx.user.fullName,
        studentEmail: tx.user.email,
        cohortName: tx.cohort.name,
        paymentReference: tx.paymentReference,
        amountPaidNgn: paidAmt,
        paymentMethod: method,
      }).catch((err) => console.error('[Webhook Admin Email Error]', err));
    }

    res.status(200).json({ received: true, activated: true });
  } catch (err) {
    console.error('[Monnify Webhook Error]', err);
    res.status(500).json({ error: 'Webhook processing failed.' });
  }
});

export default router;
