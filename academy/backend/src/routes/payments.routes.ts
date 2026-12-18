import { Router, Request, Response } from 'express';
import { z } from 'zod';
import {
  DiscountType,
  EnrollmentStatus,
  Track,
  TransactionStatus,
  UserRole,
} from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { requireAuth } from '../middleware/auth';
import { generatePaymentReference } from '../utils/crypto';
import {
  initializeMonnifyTransaction,
  verifyMonnifyTransaction,
} from '../services/monnify.service';
import { sendEnrollmentActivationEmail } from '../services/email.service';
import { renderPaymentReceiptHtml } from '../services/receipt.service';

const router = Router();

const couponValidateSchema = z.object({
  couponCode: z.string().min(2).max(64),
});

const initPaymentSchema = z.object({
  couponCode: z.string().max(64).optional().or(z.literal('')),
});

async function resolveValidCoupon(
  rawCode: string,
  baseTuitionNgn: number,
  userTrack: Track
): Promise<
  | {
      ok: true;
      couponId: string;
      code: string;
      description: string | null;
      discountNgn: number;
      finalPayableNgn: number;
    }
  | { ok: false; error: string }
> {
  const code = rawCode.trim().toUpperCase();
  const coupon = await prisma.coupon.findUnique({ where: { code } });

  if (!coupon || !coupon.isActive) {
    return { ok: false, error: 'Coupon code is invalid or inactive.' };
  }
  if (coupon.expiresAt && coupon.expiresAt < new Date()) {
    return { ok: false, error: 'This coupon code has expired.' };
  }
  if (coupon.usedCount >= coupon.maxUses) {
    return { ok: false, error: 'This coupon code has reached its redemption limit.' };
  }
  if (coupon.track && coupon.track !== userTrack) {
    return { ok: false, error: 'This coupon code does not apply to your selected track.' };
  }

  const rawDiscount =
    coupon.discountType === DiscountType.PERCENTAGE
      ? Math.round((baseTuitionNgn * Math.min(100, coupon.discountValue)) / 100)
      : coupon.discountValue;

  const discountNgn = Math.min(baseTuitionNgn, Math.max(0, rawDiscount));
  const finalPayableNgn = Math.max(0, baseTuitionNgn - discountNgn);

  return {
    ok: true,
    couponId: coupon.id,
    code: coupon.code,
    description: coupon.description,
    discountNgn,
    finalPayableNgn,
  };
}

/**
 * Validate a coupon or scholarship code before initializing payment.
 */
router.post('/validate-coupon', requireAuth, async (req: Request, res: Response) => {
  const parsed = couponValidateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid coupon code.' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    include: { cohort: true },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const baseTuitionNgn = user.cohort?.tuitionAmountNgn || env.TUITION_AMOUNT_NGN;
  const resolved = await resolveValidCoupon(parsed.data.couponCode, baseTuitionNgn, user.track);

  if (!resolved.ok) {
    res.status(400).json({ error: resolved.error });
    return;
  }

  res.json({
    valid: true,
    code: resolved.code,
    description: resolved.description,
    baseTuitionNgn,
    discountNgn: resolved.discountNgn,
    finalPayableNgn: resolved.finalPayableNgn,
  });
});

/**
 * Initializes a Monnify tuition checkout session (NGN 150,000 minus any valid coupon),
 * OR immediately activates enrollment if a 100% scholarship coupon brings payable amount to 0.
 */
router.post('/initialize', requireAuth, async (req: Request, res: Response) => {
  try {
    const parsed = initPaymentSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payment initialization payload.' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { cohort: true },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (
      user.enrollmentStatus === EnrollmentStatus.ACTIVE ||
      user.enrollmentStatus === EnrollmentStatus.GRADUATED
    ) {
      res.status(409).json({ error: 'Your tuition is already verified and enrollment is active.' });
      return;
    }

    let cohort = user.cohort;
    if (!cohort) {
      cohort = await prisma.cohort.findFirst({
        where: { track: user.track, isActive: true },
        orderBy: { startDate: 'desc' },
      });
      if (!cohort) {
        res.status(400).json({ error: 'No active cohort is currently open for your selected track.' });
        return;
      }
      await prisma.user.update({
        where: { id: user.id },
        data: { cohortId: cohort.id },
      });
    }

    const baseTuitionNgn = cohort.tuitionAmountNgn || env.TUITION_AMOUNT_NGN;
    let discountNgn = 0;
    let finalPayableNgn = baseTuitionNgn;
    let couponId: string | null = null;
    let appliedCode: string | null = null;

    if (parsed.data.couponCode && parsed.data.couponCode.trim()) {
      const resolved = await resolveValidCoupon(parsed.data.couponCode, baseTuitionNgn, user.track);
      if (!resolved.ok) {
        res.status(400).json({ error: resolved.error });
        return;
      }
      discountNgn = resolved.discountNgn;
      finalPayableNgn = resolved.finalPayableNgn;
      couponId = resolved.couponId;
      appliedCode = resolved.code;
    }

    const paymentReference = generatePaymentReference();

    // 100% Scholarship Coupon: activate enrollment immediately without gateway redirect
    if (finalPayableNgn === 0 && couponId) {
      const [transaction] = await prisma.$transaction([
        prisma.transaction.create({
          data: {
            userId: user.id,
            cohortId: cohort.id,
            paymentReference,
            expectedAmountNgn: 0,
            discountAmountNgn: discountNgn,
            couponId,
            amountPaid: 0,
            paymentMethod: 'COUPON_100_SCHOLARSHIP',
            status: TransactionStatus.PAID,
            adminAuditNote: `100% scholarship activated via coupon ${appliedCode}`,
            verifiedAt: new Date(),
          },
        }),
        prisma.coupon.update({
          where: { id: couponId },
          data: { usedCount: { increment: 1 } },
        }),
        prisma.user.update({
          where: { id: user.id },
          data: { enrollmentStatus: EnrollmentStatus.ACTIVE },
        }),
      ]);

      sendEnrollmentActivationEmail({
        to: user.email,
        fullName: user.fullName,
        cohortName: cohort.name,
        paymentReference: transaction.paymentReference,
        amountPaidNgn: 0,
      }).catch((e) => console.error('[Scholarship Activation Email Error]', e));

      res.status(201).json({
        transactionId: transaction.id,
        paymentReference: transaction.paymentReference,
        instantActivated: true,
        amountNgn: 0,
        discountNgn,
      });
      return;
    }

    const monnifyResult = await initializeMonnifyTransaction({
      amount: finalPayableNgn,
      customerName: user.fullName,
      customerEmail: user.email,
      paymentReference,
      paymentDescription: `ExtremeSolutions Academy Tuition — ${cohort.name}`,
      redirectUrl: `${env.APP_URL}/checkout?paymentReference=${encodeURIComponent(paymentReference)}`,
      metadata: {
        userId: user.id,
        cohortId: cohort.id,
        cohortCode: cohort.code,
        ...(appliedCode ? { couponCode: appliedCode } : {}),
      },
    });

    const transaction = await prisma.transaction.create({
      data: {
        userId: user.id,
        cohortId: cohort.id,
        paymentReference,
        monnifyTransactionRef: monnifyResult.transactionReference,
        expectedAmountNgn: finalPayableNgn,
        discountAmountNgn: discountNgn,
        couponId,
        amountPaid: 0,
        status: TransactionStatus.INITIALIZED,
      },
    });

    res.status(201).json({
      transactionId: transaction.id,
      paymentReference: transaction.paymentReference,
      monnifyTransactionRef: monnifyResult.transactionReference,
      checkoutUrl: monnifyResult.checkoutUrl,
      amountNgn: finalPayableNgn,
      discountNgn,
      enabledPaymentMethods: monnifyResult.enabledPaymentMethod,
    });
  } catch (err) {
    console.error('[Payment Initialize Error]', err);
    res.status(502).json({
      error: 'Unable to initialize Monnify checkout right now. Please try again or contact support.',
    });
  }
});

/**
 * List authenticated student's own transactions.
 */
router.get('/my-transactions', requireAuth, async (req: Request, res: Response) => {
  const transactions = await prisma.transaction.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      paymentReference: true,
      monnifyTransactionRef: true,
      expectedAmountNgn: true,
      discountAmountNgn: true,
      amountPaid: true,
      paymentMethod: true,
      status: true,
      verifiedAt: true,
      createdAt: true,
      cohort: {
        select: { name: true, code: true, tuitionAmountNgn: true },
      },
      coupon: {
        select: { code: true },
      },
    },
  });

  res.json({ transactions });
});

/**
 * Student redirect verification endpoint (IDOR-protected + server-to-server Monnify query).
 */
router.post('/verify/:reference', requireAuth, async (req: Request, res: Response) => {
  try {
    const paymentReference = String(req.params.reference);
    const tx = await prisma.transaction.findUnique({
      where: { paymentReference },
      include: { user: true, cohort: true },
    });

    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }

    // IDOR check
    if (req.user!.role !== UserRole.ADMIN && tx.userId !== req.user!.id) {
      res.status(403).json({ error: 'Forbidden: cannot verify another student transaction.' });
      return;
    }

    // Idempotent return
    if (tx.status === TransactionStatus.PAID) {
      res.json({ status: 'PAID', verified: true, transactionId: tx.id });
      return;
    }

    if (!tx.monnifyTransactionRef) {
      res.status(400).json({ error: 'Transaction reference has not been initialized with Monnify.' });
      return;
    }

    const queryResult = await verifyMonnifyTransaction(tx.monnifyTransactionRef);
    const expectedAmount = tx.expectedAmountNgn ?? (tx.cohort.tuitionAmountNgn || env.TUITION_AMOUNT_NGN);

    if (queryResult.paymentStatus === 'PAID' && Number(queryResult.amountPaid) >= expectedAmount) {
      await prisma.$transaction([
        prisma.transaction.update({
          where: { id: tx.id },
          data: {
            status: TransactionStatus.PAID,
            amountPaid: Math.round(Number(queryResult.amountPaid)),
            paymentMethod: queryResult.paymentMethod || 'MONNIFY',
            verifiedAt: new Date(),
          },
        }),
        prisma.user.update({
          where: { id: tx.userId },
          data: { enrollmentStatus: EnrollmentStatus.ACTIVE },
        }),
        ...(tx.couponId
          ? [
              prisma.coupon.update({
                where: { id: tx.couponId },
                data: { usedCount: { increment: 1 } },
              }),
            ]
          : []),
      ]);

      sendEnrollmentActivationEmail({
        to: tx.user.email,
        fullName: tx.user.fullName,
        cohortName: tx.cohort.name,
        paymentReference: tx.paymentReference,
        amountPaidNgn: Math.round(Number(queryResult.amountPaid)),
      }).catch((e) => console.error('[Activation Email Error]', e));

      res.json({ status: 'PAID', verified: true, transactionId: tx.id });
      return;
    }

    res.json({
      status: queryResult.paymentStatus || 'PENDING',
      verified: false,
    });
  } catch (err) {
    console.error('[Payment Verify Error]', err);
    res.status(502).json({ error: 'Unable to verify transaction with payment gateway.' });
  }
});

/**
 * IDOR-protected HTML payment receipt endpoint.
 */
router.get('/:id/receipt', requireAuth, async (req: Request, res: Response) => {
  const tx = await prisma.transaction.findUnique({
    where: { id: String(req.params.id) },
    include: { user: true, cohort: true },
  });

  if (!tx) {
    res.status(404).json({ error: 'Receipt not found.' });
    return;
  }

  if (req.user!.role !== UserRole.ADMIN && tx.userId !== req.user!.id) {
    res.status(403).json({ error: 'Forbidden: cannot access another student receipt.' });
    return;
  }

  if (tx.status !== TransactionStatus.PAID || !tx.verifiedAt) {
    res.status(400).json({ error: 'Receipt is only available for verified paid transactions.' });
    return;
  }

  const html = renderPaymentReceiptHtml({
    paymentReference: tx.paymentReference,
    monnifyTransactionRef: tx.monnifyTransactionRef,
    studentName: tx.user.fullName,
    studentEmail: tx.user.email,
    cohortName: tx.cohort.name,
    cohortCode: tx.cohort.code,
    track: tx.cohort.track,
    amountPaid: tx.amountPaid,
    paymentMethod: tx.paymentMethod,
    verifiedAt: tx.verifiedAt,
  });

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(html);
});

export default router;
