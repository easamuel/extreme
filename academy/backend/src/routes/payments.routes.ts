import { Router, Request, Response } from 'express';
import { z } from 'zod';
import {
  DiscountType,
  EnrollmentStatus,
  SpecialRequestStatus,
  Track,
  TransactionStatus,
  UserRole,
} from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { requireAuth } from '../middleware/auth';
import { generatePaymentReference } from '../utils/crypto';
import { sanitizePlainText } from '../utils/sanitize';
import {
  initializeMonnifyTransaction,
  verifyMonnifyTransaction,
} from '../services/monnify.service';
import {
  sendEnrollmentActivationEmail,
  sendPaymentAdminAlertEmail,
  sendSpecialRequestAdminAlertEmail,
  sendSpecialRequestStudentAckEmail,
} from '../services/email.service';
import { renderPaymentReceiptHtml } from '../services/receipt.service';

const router = Router();

const MIN_FIRST_PAYMENT_NGN = 50_000;
const MAX_INSTALLMENTS = 2;

const couponValidateSchema = z.object({
  couponCode: z.string().min(2).max(64),
});

const initPaymentSchema = z.object({
  couponCode: z.string().max(64).optional().or(z.literal('')),
  customAmountNgn: z
    .coerce
    .number()
    .finite()
    .min(0)
    .transform((n) => Math.round(n))
    .optional(),
  specialRequestId: z.string().min(1).optional(),
});

const specialRequestSchema = z.object({
  requestedAmountNgn: z.number().int().min(1000, 'Minimum request amount is NGN 1,000').max(49999, 'For NGN 50,000 or more, pay directly without special approval'),
  reason: z.string().min(10, 'Please explain your payment situation briefly (at least 10 characters)').max(1500),
});

export async function getStudentBillingSummary(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { cohort: true },
  });
  if (!user) return null;

  let cohort = user.cohort;
  if (!cohort) {
    cohort = await prisma.cohort.findFirst({
      where: { track: user.track, isActive: true },
      orderBy: { startDate: 'desc' },
    });
    if (cohort) {
      await prisma.user.update({ where: { id: user.id }, data: { cohortId: cohort.id } });
    }
  }

  const isScholarshipSeat = Boolean(user.isScholarshipSeat);
  const standardTuitionNgn = cohort?.tuitionAmountNgn || env.TUITION_AMOUNT_NGN;
  const baseTuitionNgn = isScholarshipSeat
    ? (user.scholarshipFeeNgn ?? cohort?.scholarshipFeeNgn ?? 30000)
    : standardTuitionNgn;

  const paidTransactions = await prisma.transaction.findMany({
    where: { userId, status: TransactionStatus.PAID },
    orderBy: { verifiedAt: 'asc' },
    include: { specialRequest: { select: { id: true } } },
  });

  const totalPaidNgn = paidTransactions.reduce((sum, tx) => sum + tx.amountPaid, 0);
  const totalDiscountNgn = paidTransactions.reduce((sum, tx) => sum + tx.discountAmountNgn, 0);
  const netTuitionNgn = Math.max(0, baseTuitionNgn - totalDiscountNgn);
  const remainingBalanceNgn = Math.max(0, netTuitionNgn - totalPaidNgn);
  const paidInstallmentsCount = paidTransactions.length;

  const specialRequests = await prisma.specialPaymentRequest.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      generatedTransaction: {
        select: { id: true, paymentReference: true, expectedAmountNgn: true, status: true },
      },
    },
  });

  const paidSpecialCount = paidTransactions.filter((tx) => Boolean(tx.specialRequest)).length;
  const hasPaidSpecialRequest =
    paidSpecialCount > 0 || specialRequests.some((r) => r.status === SpecialRequestStatus.PAID);
  const paidRegularInstallmentsCount = hasPaidSpecialRequest
    ? Math.max(0, paidTransactions.length - Math.max(1, paidSpecialCount))
    : paidTransactions.length;
  const splitHalfAmountNgn = Math.ceil(remainingBalanceNgn / 2);

  return {
    user,
    cohort,
    isScholarshipSeat,
    standardTuitionNgn,
    baseTuitionNgn,
    totalDiscountNgn,
    netTuitionNgn,
    totalPaidNgn,
    remainingBalanceNgn,
    paidInstallmentsCount,
    paidRegularInstallmentsCount,
    hasPaidSpecialRequest,
    splitHalfAmountNgn,
    canRequestSpecialPayment: !isScholarshipSeat && !hasPaidSpecialRequest && paidTransactions.length === 0,
    maxInstallments: isScholarshipSeat ? 1 : MAX_INSTALLMENTS,
    minFirstPaymentNgn: isScholarshipSeat ? baseTuitionNgn : MIN_FIRST_PAYMENT_NGN,
    isFullyPaid: remainingBalanceNgn === 0 && (totalPaidNgn > 0 || totalDiscountNgn >= baseTuitionNgn),
    specialRequests,
  };
}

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
 * Student billing summary: balance, installments paid (up to 2), and special payment requests.
 */
router.get('/summary', requireAuth, async (req: Request, res: Response) => {
  const summary = await getStudentBillingSummary(req.user!.id);
  if (!summary) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  res.json({
    emailVerified: Boolean(summary.user.emailVerifiedAt),
    enrollmentStatus: summary.user.enrollmentStatus,
    courseStartDate: summary.user.courseStartDate,
    accessBlockedReason: summary.user.accessBlockedReason,
    isScholarshipSeat: summary.isScholarshipSeat,
    standardTuitionNgn: summary.standardTuitionNgn,
    baseTuitionNgn: summary.baseTuitionNgn,
    totalDiscountNgn: summary.totalDiscountNgn,
    netTuitionNgn: summary.netTuitionNgn,
    totalPaidNgn: summary.totalPaidNgn,
    remainingBalanceNgn: summary.remainingBalanceNgn,
    paidInstallmentsCount: summary.paidInstallmentsCount,
    paidRegularInstallmentsCount: summary.paidRegularInstallmentsCount,
    hasPaidSpecialRequest: summary.hasPaidSpecialRequest,
    splitHalfAmountNgn: summary.splitHalfAmountNgn,
    canRequestSpecialPayment: summary.canRequestSpecialPayment,
    maxInstallments: summary.maxInstallments,
    minFirstPaymentNgn: summary.minFirstPaymentNgn,
    isFullyPaid: summary.isFullyPaid,
    specialRequests: summary.specialRequests,
  });
});

/**
 * Submit a Special Payment Request for amounts below NGN 50,000.
 * Emails both the Student and Admin(s) immediately.
 */
router.post('/special-request', requireAuth, async (req: Request, res: Response) => {
  if (!req.user!.emailVerifiedAt && req.user!.role !== UserRole.ADMIN) {
    res.status(403).json({ error: 'Please verify your email address before submitting a payment request.' });
    return;
  }

  const parsed = specialRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const first = Object.values(fieldErrors).flat().find(Boolean) || 'Invalid request details.';
    res.status(400).json({ error: first });
    return;
  }

  const summary = await getStudentBillingSummary(req.user!.id);
  if (!summary || !summary.cohort) {
    res.status(400).json({ error: 'No active cohort assigned to your account.' });
    return;
  }

  if (summary.paidInstallmentsCount > 0) {
    res.status(409).json({
      error: 'Special initial payment requests are only available before your first installment.',
    });
    return;
  }

  const existingPending = await prisma.specialPaymentRequest.findFirst({
    where: { userId: req.user!.id, status: SpecialRequestStatus.PENDING },
  });
  if (existingPending) {
    res.status(409).json({
      error: 'You already have a pending special payment request awaiting administrator review.',
    });
    return;
  }

  const cleanReason = sanitizePlainText(parsed.data.reason);
  const requestRecord = await prisma.specialPaymentRequest.create({
    data: {
      userId: req.user!.id,
      cohortId: summary.cohort.id,
      requestedAmountNgn: parsed.data.requestedAmountNgn,
      reason: cleanReason,
      status: SpecialRequestStatus.PENDING,
    },
  });

  // Notify student
  sendSpecialRequestStudentAckEmail({
    to: summary.user.email,
    fullName: summary.user.fullName,
    requestedAmountNgn: parsed.data.requestedAmountNgn,
    cohortName: summary.cohort.name,
  }).catch((e) => console.error('[Special Request Student Email Error]', e));

  // Notify all admins
  const admins = await prisma.user.findMany({
    where: { role: UserRole.ADMIN },
    select: { email: true },
  });
  for (const admin of admins) {
    sendSpecialRequestAdminAlertEmail({
      to: admin.email,
      studentName: summary.user.fullName,
      studentEmail: summary.user.email,
      cohortName: summary.cohort.name,
      requestedAmountNgn: parsed.data.requestedAmountNgn,
      reason: cleanReason,
    }).catch((e) => console.error('[Special Request Admin Email Error]', e));
  }

  res.status(201).json({ request: requestRecord });
});

/**
 * Validate a coupon or scholarship code before initializing payment.
 */
router.post('/validate-coupon', requireAuth, async (req: Request, res: Response) => {
  const parsed = couponValidateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid coupon code.' });
    return;
  }

  const summary = await getStudentBillingSummary(req.user!.id);
  if (!summary) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const resolved = await resolveValidCoupon(
    parsed.data.couponCode,
    summary.remainingBalanceNgn,
    summary.user.track
  );

  if (!resolved.ok) {
    res.status(400).json({ error: resolved.error });
    return;
  }

  res.json({
    valid: true,
    code: resolved.code,
    description: resolved.description,
    baseTuitionNgn: summary.remainingBalanceNgn,
    discountNgn: resolved.discountNgn,
    finalPayableNgn: resolved.finalPayableNgn,
  });
});

/**
 * Initializes Monnify tuition checkout:
 * - Requires verified email.
 * - Supports 1 or 2 installments (first payment >= NGN 50,000, or Admin-approved special request amount).
 * - Second installment settles exact remaining balance.
 * - 100% scholarship coupon activates immediately.
 */
router.post('/initialize', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!req.user!.emailVerifiedAt && req.user!.role !== UserRole.ADMIN) {
      res.status(403).json({
        error: 'Please verify your email address before proceeding to tuition payment.',
      });
      return;
    }

    const parsed = initPaymentSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payment initialization payload.' });
      return;
    }

    const summary = await getStudentBillingSummary(req.user!.id);
    if (!summary || !summary.cohort) {
      res.status(400).json({ error: 'No active cohort is currently open for your selected track.' });
      return;
    }

    if (summary.isFullyPaid) {
      res.status(409).json({ error: 'Your tuition is already settled in full.' });
      return;
    }

    const { user, cohort } = summary;

    // Case S: Direct One-Time Scholarship Seat Checkout (No Installments, No Coupons, No Special Requests)
    if (summary.isScholarshipSeat) {
      let targetCohort = cohort;
      const waveMatch = targetCohort.code.match(/(C\d{2}|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)$/i);
      const waveSuffix = waveMatch ? waveMatch[1].toUpperCase() : null;
      const sameWaveCohorts = await prisma.cohort.findMany({
        where: {
          isActive: true,
          ...(waveSuffix ? { code: { endsWith: waveSuffix } } : { id: targetCohort.id }),
        },
        select: { id: true },
      });
      const paidInWave = await prisma.user.count({
        where: {
          isScholarshipSeat: true,
          enrollmentStatus: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.GRADUATED] },
          cohortId: { in: sameWaveCohorts.map((c) => c.id) },
        },
      });
      const cap = Math.max(1, targetCohort.scholarshipSeatLimit || 50);
      if (!targetCohort.scholarshipOpen || paidInWave >= cap) {
        const nextCohort = await prisma.cohort.findFirst({
          where: {
            track: user.track,
            isActive: true,
            scholarshipOpen: true,
            id: { not: targetCohort.id },
            startDate: { gt: targetCohort.startDate },
          },
          orderBy: { startDate: 'asc' },
        });
        if (nextCohort) {
          await prisma.user.update({
            where: { id: user.id },
            data: { cohortId: nextCohort.id },
          });
          targetCohort = nextCohort;
        }
      }

      const scholarshipAmount = summary.remainingBalanceNgn;
      const paymentReference = generatePaymentReference();
      const monnifyResult = await initializeMonnifyTransaction({
        amount: scholarshipAmount,
        customerName: user.fullName,
        customerEmail: user.email,
        paymentReference,
        paymentDescription: `ExtremeSolutions Academy Scholarship Seat — ${targetCohort.name}`,
        redirectUrl: `${env.APP_URL}/checkout`,
        metadata: {
          userId: user.id,
          cohortId: targetCohort.id,
          scholarshipSeat: 'true',
        },
      });

      const tx = await prisma.transaction.create({
        data: {
          userId: user.id,
          cohortId: targetCohort.id,
          paymentReference,
          monnifyTransactionRef: monnifyResult.transactionReference,
          expectedAmountNgn: scholarshipAmount,
          discountAmountNgn: 0,
          status: TransactionStatus.INITIALIZED,
          adminAuditNote: 'Partial Scholarship Seat (One-Time Payment)',
        },
      });

      res.status(201).json({
        transactionId: tx.id,
        paymentReference: tx.paymentReference,
        monnifyTransactionRef: monnifyResult.transactionReference,
        checkoutUrl: monnifyResult.checkoutUrl,
        amountNgn: scholarshipAmount,
        discountNgn: 0,
      });
      return;
    }

    // Case A: Paying an Admin-Approved Special Payment Request (auto-generated transaction)
    if (parsed.data.specialRequestId) {
      const specialReq = await prisma.specialPaymentRequest.findUnique({
        where: { id: parsed.data.specialRequestId },
        include: { generatedTransaction: true },
      });

      if (!specialReq || specialReq.userId !== user.id) {
        res.status(404).json({ error: 'Special payment request not found.' });
        return;
      }
      if (specialReq.status !== SpecialRequestStatus.APPROVED || !specialReq.generatedTransaction) {
        res.status(400).json({ error: 'This special payment request is not ready for payment.' });
        return;
      }

      const tx = specialReq.generatedTransaction;
      const monnifyResult = await initializeMonnifyTransaction({
        amount: tx.expectedAmountNgn,
        customerName: user.fullName,
        customerEmail: user.email,
        paymentReference: tx.paymentReference,
        paymentDescription: `ExtremeSolutions Academy Approved Special Payment — ${cohort.name}`,
        redirectUrl: `${env.APP_URL}/checkout`,
        metadata: {
          userId: user.id,
          cohortId: cohort.id,
          specialRequestId: specialReq.id,
        },
      });

      await prisma.transaction.update({
        where: { id: tx.id },
        data: { monnifyTransactionRef: monnifyResult.transactionReference },
      });

      res.status(200).json({
        transactionId: tx.id,
        paymentReference: tx.paymentReference,
        monnifyTransactionRef: monnifyResult.transactionReference,
        checkoutUrl: monnifyResult.checkoutUrl,
        amountNgn: tx.expectedAmountNgn,
        discountNgn: 0,
      });
      return;
    }

    // Case B: Standard Tuition / Installment Payment (with optional Coupon)
    let discountNgn = 0;
    let maxPayableNgn = summary.remainingBalanceNgn;
    let couponId: string | null = null;
    let appliedCode: string | null = null;

    if (parsed.data.couponCode && parsed.data.couponCode.trim()) {
      const resolved = await resolveValidCoupon(
        parsed.data.couponCode,
        summary.remainingBalanceNgn,
        user.track
      );
      if (!resolved.ok) {
        res.status(400).json({ error: resolved.error });
        return;
      }
      discountNgn = resolved.discountNgn;
      maxPayableNgn = resolved.finalPayableNgn;
      couponId = resolved.couponId;
      appliedCode = resolved.code;
    }

    const paymentReference = generatePaymentReference();

    // 100% Scholarship Coupon -> Instant Activation
    if (maxPayableNgn === 0 && couponId) {
      const effectiveStartDate =
        user.courseStartDate ?? new Date(Date.now() + 72 * 60 * 60 * 1000);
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
          data: {
            enrollmentStatus: EnrollmentStatus.ACTIVE,
            accessBlockedReason: null,
            ...(user.courseStartDate ? {} : { courseStartDate: effectiveStartDate }),
          },
        }),
      ]);

      sendEnrollmentActivationEmail({
        to: user.email,
        fullName: user.fullName,
        cohortName: cohort.name,
        paymentReference: transaction.paymentReference,
        amountPaidNgn: 0,
        courseStartDate: effectiveStartDate,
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

    // Determine exact installment amount (if customAmountNgn is omitted or 0 when a balance remains, default to maxPayableNgn)
    let chargeAmountNgn =
      parsed.data.customAmountNgn && parsed.data.customAmountNgn > 0
        ? parsed.data.customAmountNgn
        : maxPayableNgn;

    if (summary.hasPaidSpecialRequest) {
      // After initial special payment: remaining balance can be split into 2 equal installments
      if (summary.paidRegularInstallmentsCount === 0) {
        const halfSplitMin = Math.ceil(maxPayableNgn / 2);
        if (chargeAmountNgn < halfSplitMin) {
          res.status(400).json({
            error: `Your remaining balance can be split into 2 installments. Minimum for this installment is NGN ${new Intl.NumberFormat('en-NG').format(halfSplitMin)} (50% of remaining balance).`,
          });
          return;
        }
        if (chargeAmountNgn > maxPayableNgn) {
          chargeAmountNgn = maxPayableNgn;
        }
      } else {
        if (chargeAmountNgn < maxPayableNgn) {
          res.status(400).json({
            error: `This is your final installment and must settle the remaining balance of NGN ${new Intl.NumberFormat('en-NG').format(maxPayableNgn)}.`,
          });
          return;
        }
        chargeAmountNgn = maxPayableNgn;
      }
    } else if (summary.paidInstallmentsCount === 0) {
      // First installment: minimum NGN 50,000 (or full balance if discounted below 50k)
      const effectiveMin = Math.min(MIN_FIRST_PAYMENT_NGN, maxPayableNgn);
      if (chargeAmountNgn < effectiveMin) {
        res.status(400).json({
          error: `Minimum initial payment is NGN ${new Intl.NumberFormat('en-NG').format(effectiveMin)}. Use "Special Request" if you need to start with a smaller amount.`,
        });
        return;
      }
      if (chargeAmountNgn > maxPayableNgn) {
        chargeAmountNgn = maxPayableNgn;
      }
    } else if (summary.paidInstallmentsCount >= 1) {
      // Second and final installment must settle the full remaining balance
      if (chargeAmountNgn < maxPayableNgn) {
        res.status(400).json({
          error: `Tuition can be paid in at most 2 installments. Your second payment must cover the remaining balance of NGN ${new Intl.NumberFormat('en-NG').format(maxPayableNgn)}.`,
        });
        return;
      }
      chargeAmountNgn = maxPayableNgn;
    }

    const monnifyResult = await initializeMonnifyTransaction({
      amount: chargeAmountNgn,
      customerName: user.fullName,
      customerEmail: user.email,
      paymentReference,
      paymentDescription: `ExtremeSolutions Academy Tuition — ${cohort.name}`,
      redirectUrl: `${env.APP_URL}/checkout`,
      metadata: {
        userId: user.id,
        cohortId: cohort.id,
        cohortCode: cohort.code,
        installmentNumber: String(summary.paidInstallmentsCount + 1),
        ...(appliedCode ? { couponCode: appliedCode } : {}),
      },
    });

    const transaction = await prisma.transaction.create({
      data: {
        userId: user.id,
        cohortId: cohort.id,
        paymentReference,
        monnifyTransactionRef: monnifyResult.transactionReference,
        expectedAmountNgn: chargeAmountNgn,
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
      amountNgn: chargeAmountNgn,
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

async function notifyPaymentConfirmed(params: {
  studentEmail: string;
  studentName: string;
  cohortName: string;
  paymentReference: string;
  amountPaidNgn: number;
  paymentMethod: string;
  courseStartDate?: Date | null;
}) {
  sendEnrollmentActivationEmail({
    to: params.studentEmail,
    fullName: params.studentName,
    cohortName: params.cohortName,
    paymentReference: params.paymentReference,
    amountPaidNgn: params.amountPaidNgn,
    courseStartDate: params.courseStartDate,
  }).catch((e) => console.error('[Activation Email Error]', e));

  const admins = await prisma.user.findMany({
    where: { role: UserRole.ADMIN },
    select: { email: true },
  });
  for (const admin of admins) {
    sendPaymentAdminAlertEmail({
      to: admin.email,
      studentName: params.studentName,
      studentEmail: params.studentEmail,
      cohortName: params.cohortName,
      paymentReference: params.paymentReference,
      amountPaidNgn: params.amountPaidNgn,
      paymentMethod: params.paymentMethod,
    }).catch((e) => console.error('[Admin Payment Alert Email Error]', e));
  }
}

/**
 * Reconciles any pending INITIALIZED transactions for the authenticated student directly with Monnify.
 */
router.post('/sync-pending', requireAuth, async (req: Request, res: Response) => {
  try {
    const pendingTxs = await prisma.transaction.findMany({
      where: {
        userId: req.user!.id,
        status: TransactionStatus.INITIALIZED,
        monnifyTransactionRef: { not: null },
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { user: true, cohort: true, specialRequest: true },
    });

    let verifiedCount = 0;
    for (const tx of pendingTxs) {
      if (!tx.monnifyTransactionRef) continue;
      try {
        const queryResult = await verifyMonnifyTransaction(tx.monnifyTransactionRef);
        const expectedAmount = tx.expectedAmountNgn ?? (tx.cohort.tuitionAmountNgn || env.TUITION_AMOUNT_NGN);
        if (queryResult.paymentStatus === 'PAID' && Number(queryResult.amountPaid) >= expectedAmount) {
          const paidAmt = Math.round(Number(queryResult.amountPaid));
          const method = queryResult.paymentMethod || 'MONNIFY';
          const effectiveStartDate =
            tx.user.courseStartDate ?? new Date(Date.now() + 72 * 60 * 60 * 1000);
          const claimed = await prisma.$transaction(async (db) => {
            const c = await db.transaction.updateMany({
              where: { id: tx.id, status: TransactionStatus.INITIALIZED },
              data: {
                status: TransactionStatus.PAID,
                amountPaid: paidAmt,
                paymentMethod: method,
                verifiedAt: new Date(),
              },
            });
            if (c.count === 0) return false;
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
          if (claimed) {
            verifiedCount += 1;
            void notifyPaymentConfirmed({
              studentEmail: tx.user.email,
              studentName: tx.user.fullName,
              cohortName: tx.cohort.name,
              paymentReference: tx.paymentReference,
              amountPaidNgn: paidAmt,
              paymentMethod: method,
              courseStartDate: effectiveStartDate,
            });
          }
        }
      } catch {
        // continue checking other pending transactions
      }
    }

    res.json({ synced: true, verifiedCount });
  } catch (err) {
    console.error('[Sync Pending Error]', err);
    res.status(502).json({ error: 'Unable to sync pending payments right now.' });
  }
});

/**
 * Student redirect verification endpoint (IDOR-protected + server-to-server Monnify query).
 * Handles clean paymentReference, monnifyTransactionRef, or Monnify double-query-param redirects.
 */
router.post('/verify/:reference', requireAuth, async (req: Request, res: Response) => {
  try {
    const rawParam = decodeURIComponent(String(req.params.reference || '')).trim();
    const cleanRef = rawParam.split('?')[0].split('&')[0].trim();

    let tx = await prisma.transaction.findFirst({
      where: {
        OR: [{ paymentReference: cleanRef }, { monnifyTransactionRef: cleanRef }],
      },
      include: { user: true, cohort: true, specialRequest: true },
    });

    // Fallback: if redirect reference was mangled, check user's latest INITIALIZED transaction
    if (!tx) {
      tx = await prisma.transaction.findFirst({
        where: {
          userId: req.user!.id,
          status: TransactionStatus.INITIALIZED,
          monnifyTransactionRef: { not: null },
        },
        orderBy: { createdAt: 'desc' },
        include: { user: true, cohort: true, specialRequest: true },
      });
    }

    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }

    if (req.user!.role !== UserRole.ADMIN && tx.userId !== req.user!.id) {
      res.status(403).json({ error: 'Forbidden: cannot verify another student transaction.' });
      return;
    }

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
      const paidAmt = Math.round(Number(queryResult.amountPaid));
      const method = queryResult.paymentMethod || 'MONNIFY';
      const effectiveStartDate =
        tx.user.courseStartDate ?? new Date(Date.now() + 72 * 60 * 60 * 1000);

      const claimed = await prisma.$transaction(async (db) => {
        const c = await db.transaction.updateMany({
          where: { id: tx.id, status: TransactionStatus.INITIALIZED },
          data: {
            status: TransactionStatus.PAID,
            amountPaid: paidAmt,
            paymentMethod: method,
            verifiedAt: new Date(),
          },
        });
        if (c.count === 0) return false;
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

      if (claimed) {
        void notifyPaymentConfirmed({
          studentEmail: tx.user.email,
          studentName: tx.user.fullName,
          cohortName: tx.cohort.name,
          paymentReference: tx.paymentReference,
          amountPaidNgn: paidAmt,
          paymentMethod: method,
          courseStartDate: effectiveStartDate,
        });
      }

      res.json({
        status: 'PAID',
        verified: true,
        transactionId: tx.id,
        courseStartDate: effectiveStartDate,
      });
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
