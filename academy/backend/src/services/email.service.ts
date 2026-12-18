import fs from 'fs';
import path from 'path';
import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return cachedTransporter;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface EmailSummaryItem {
  label: string;
  value: string;
}

export interface EmailTemplateOptions {
  kicker?: string;
  title: string;
  greeting?: string;
  paragraphs: string[];
  summaryItems?: EmailSummaryItem[];
  ctaLabel?: string;
  ctaUrl?: string;
  footnote?: string;
}

export function renderWorldClassEmailHtml(opts: EmailTemplateOptions): string {
  const year = new Date().getFullYear();

  const summaryBlock =
    opts.summaryItems && opts.summaryItems.length > 0
      ? `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
        ${opts.summaryItems
          .map(
            (item, idx) => `
          <tr>
            <td style="padding:12px 18px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;width:38%;${
              idx < opts.summaryItems!.length - 1 ? 'border-bottom:1px solid #e2e8f0;' : ''
            }">${escapeHtml(item.label)}</td>
            <td style="padding:12px 18px;font-size:14px;font-weight:700;color:#0a192f;${
              idx < opts.summaryItems!.length - 1 ? 'border-bottom:1px solid #e2e8f0;' : ''
            }">${escapeHtml(item.value)}</td>
          </tr>`
          )
          .join('')}
      </table>`
      : '';

  const ctaBlock =
    opts.ctaLabel && opts.ctaUrl
      ? `
      <table role="presentation" cellspacing="0" cellpadding="0" style="margin:28px 0 12px 0;">
        <tr>
          <td style="border-radius:8px;background-color:#0a192f;">
            <a href="${escapeHtml(opts.ctaUrl)}" target="_blank" style="display:inline-block;padding:14px 28px;font-size:14px;font-weight:700;color:#00ff88;text-decoration:none;letter-spacing:0.01em;border-radius:8px;">
              ${escapeHtml(opts.ctaLabel)}
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:8px 0 0 0;font-size:12px;line-height:1.5;color:#64748b;word-break:break-all;">
        Direct link: <a href="${escapeHtml(opts.ctaUrl)}" style="color:#1e3a5f;text-decoration:underline;">${escapeHtml(opts.ctaUrl)}</a>
      </p>`
      : '';

  const paragraphsHtml = opts.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 15px 0;font-size:15px;line-height:1.7;color:#334155;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(opts.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f2444;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#ffffff;border:1px solid #cbd5e1;border-radius:14px;overflow:hidden;box-shadow:0 4px 20px rgba(10,25,47,0.06);">
          <!-- Institutional Masthead -->
          <tr>
            <td style="background-color:#0a192f;padding:28px 36px;border-bottom:3px solid #00ff88;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <div style="font-size:18px;font-weight:800;letter-spacing:0.03em;color:#ffffff;line-height:1.1;">
                      EXTREME<span style="color:#00ff88;">SOLUTIONS</span>
                    </div>
                    <div style="font-size:10px;letter-spacing:0.24em;text-transform:uppercase;color:#94a3b8;margin-top:5px;">
                      SYSTEMS &amp; SOFTWARE
                    </div>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;padding:5px 10px;border:1px solid rgba(0,255,136,0.35);background-color:rgba(0,255,136,0.08);border-radius:5px;font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#00ff88;">
                      ${escapeHtml(opts.kicker || 'OFFICIAL NOTICE')}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:36px;">
              <h1 style="margin:0 0 18px 0;font-size:23px;font-weight:700;line-height:1.3;color:#0a192f;letter-spacing:-0.01em;">
                ${escapeHtml(opts.title)}
              </h1>
              ${
                opts.greeting
                  ? `<p style="margin:0 0 16px 0;font-size:15px;font-weight:600;color:#0a192f;">${escapeHtml(opts.greeting)}</p>`
                  : ''
              }
              ${paragraphsHtml}
              ${summaryBlock}
              ${ctaBlock}
              ${
                opts.footnote
                  ? `<p style="margin:24px 0 0 0;padding-top:18px;border-top:1px solid #e2e8f0;font-size:13px;line-height:1.6;color:#64748b;">${escapeHtml(opts.footnote)}</p>`
                  : ''
              }
            </td>
          </tr>

          <!-- Institutional Footer -->
          <tr>
            <td style="background-color:#0a192f;padding:24px 36px;color:#94a3b8;font-size:12px;line-height:1.65;">
              <div style="color:#ffffff;font-weight:700;font-size:13px;margin-bottom:4px;">
                ExtremeSolutions Academy
              </div>
              <div>
                Email: <a href="mailto:academy@extremesolutions.com.ng" style="color:#00ff88;text-decoration:none;">academy@extremesolutions.com.ng</a>
                &nbsp;&middot;&nbsp;
                WhatsApp: <a href="https://wa.me/2349052585622" style="color:#00ff88;text-decoration:none;">09052585622</a>
              </div>
              <div style="margin-top:8px;color:#64748b;font-size:11px;">
                &copy; ${year} ExtremeSolutions. All rights reserved.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface SendEmailResult {
  sent: boolean;
  messageId?: string;
  previewPath?: string;
  mode: 'SMTP' | 'LOCAL_PREVIEW';
}

function writeLocalEmailPreview(subject: string, html: string): string {
  const dir = path.resolve(process.cwd(), '.email-previews');
  fs.mkdirSync(dir, { recursive: true });
  const slug = subject
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const filePath = path.join(dir, `${Date.now()}-${slug || 'email'}.html`);
  fs.writeFileSync(filePath, html, 'utf8');
  return filePath;
}

export async function sendStructuredAcademyEmail(params: {
  to: string;
  subject: string;
  template: EmailTemplateOptions;
}): Promise<SendEmailResult> {
  const html = renderWorldClassEmailHtml(params.template);
  const plainText = [
    params.template.title,
    '',
    params.template.greeting || '',
    ...params.template.paragraphs,
    '',
    ...(params.template.summaryItems || []).map((i) => `${i.label}: ${i.value}`),
    '',
    params.template.ctaUrl ? `${params.template.ctaLabel || 'Open'}: ${params.template.ctaUrl}` : '',
    params.template.footnote || '',
  ]
    .filter(Boolean)
    .join('\n');

  const transporter = getTransporter();

  if (!transporter) {
    const previewPath = writeLocalEmailPreview(params.subject, html);
    console.info('[Email Service - LOCAL_PREVIEW]', {
      to: params.to,
      subject: params.subject,
      previewPath,
    });
    return { sent: true, previewPath, mode: 'LOCAL_PREVIEW' };
  }

  const info = await transporter.sendMail({
    from: `"${env.SMTP_FROM_NAME}" <${env.SMTP_FROM_EMAIL}>`,
    to: params.to,
    subject: params.subject,
    text: plainText,
    html,
  });

  return { sent: true, messageId: info.messageId, mode: 'SMTP' };
}

export async function sendAcademyEmail(params: {
  to: string;
  subject: string;
  title: string;
  bodyText: string;
}): Promise<SendEmailResult> {
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: params.subject,
    template: {
      kicker: 'ACADEMY COMMUNICATION',
      title: params.title,
      paragraphs: params.bodyText.split('\n\n').filter(Boolean),
      ctaLabel: 'Open Academy Portal',
      ctaUrl: `${env.APP_URL}/dashboard`,
    },
  });
}

/**
 * Sent immediately when a student creates an account / enrolls in a cohort.
 */
export async function sendRegistrationWelcomeEmail(params: {
  to: string;
  fullName: string;
  trackLabel: string;
  cohortName: string;
  cohortCode: string;
  tuitionAmountNgn: number;
}): Promise<SendEmailResult> {
  const formattedTuition = `NGN ${new Intl.NumberFormat('en-NG').format(params.tuitionAmountNgn)}`;
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: `Welcome to ExtremeSolutions Academy — Complete Your ${params.trackLabel} Enrollment`,
    template: {
      kicker: 'ENROLLMENT RECEIVED',
      title: 'Your Academy Student Account Is Ready',
      greeting: `Hello ${params.fullName},`,
      paragraphs: [
        'Thank you for enrolling in ExtremeSolutions Academy. Your student profile has been created and reserved in the upcoming cohort.',
        'To unlock your full student console—including live Zoom sessions, weekly replay recordings, mentor-graded assignments, and proctored assessments—complete your tuition settlement using the checkout button below.',
      ],
      summaryItems: [
        { label: 'Student Name', value: params.fullName },
        { label: 'Program Track', value: params.trackLabel },
        { label: 'Assigned Cohort', value: `${params.cohortName} (${params.cohortCode})` },
        { label: 'Tuition Fee', value: formattedTuition },
        { label: 'Account Status', value: 'Pending Tuition Settlement' },
      ],
      ctaLabel: 'Complete Tuition Checkout',
      ctaUrl: `${env.APP_URL}/checkout`,
      footnote:
        'Need help with Card, Bank Transfer, or USSD payment? Reply directly to this email or message our admissions desk on WhatsApp at 09052585622.',
    },
  });
}

/**
 * Sent immediately once tuition payment is verified (via Monnify webhook, verify endpoint, or admin manual override).
 */
export async function sendEnrollmentActivationEmail(params: {
  to: string;
  fullName: string;
  cohortName: string;
  paymentReference: string;
  amountPaidNgn: number;
}): Promise<SendEmailResult> {
  const formattedAmount = `NGN ${new Intl.NumberFormat('en-NG').format(params.amountPaidNgn)}`;
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: `Enrollment Confirmed — ${params.cohortName}`,
    template: {
      kicker: 'TUITION CONFIRMED',
      title: 'Welcome to the Cohort — Your Portal Is Active',
      greeting: `Hello ${params.fullName},`,
      paragraphs: [
        'Your tuition settlement has been verified and your enrollment is now officially ACTIVE.',
        'You now have full access to your Student Console, including scheduled live Zoom engineering classes, the Class Replay Vault, cohort announcements, weekly deliverables, and proctored checkpoint exams.',
      ],
      summaryItems: [
        { label: 'Student Name', value: params.fullName },
        { label: 'Cohort', value: params.cohortName },
        { label: 'Amount Paid', value: formattedAmount },
        { label: 'Payment Reference', value: params.paymentReference },
        { label: 'Enrollment Status', value: 'ACTIVE' },
      ],
      ctaLabel: 'Enter Student Console',
      ctaUrl: `${env.APP_URL}/dashboard`,
      footnote:
        'Your official electronic payment receipt is available anytime inside your billing history. We look forward to building with you.',
    },
  });
}

/**
 * Email verification link sent immediately after registration (required before payment).
 */
export async function sendEmailVerificationEmail(params: {
  to: string;
  fullName: string;
  verifyUrl: string;
  trackLabel: string;
}): Promise<SendEmailResult> {
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: 'Verify Your Email Address — ExtremeSolutions Academy',
    template: {
      kicker: 'EMAIL VERIFICATION',
      title: 'Confirm Your Email to Continue to Tuition Checkout',
      greeting: `Hello ${params.fullName},`,
      paragraphs: [
        `Thank you for registering for ${params.trackLabel} at ExtremeSolutions Academy.`,
        'Before proceeding to tuition payment, please verify your email address using the button below. Even if you open this link on your phone or another tab, your checkout screen will automatically update.',
      ],
      summaryItems: [
        { label: 'Student Name', value: params.fullName },
        { label: 'Selected Programme', value: params.trackLabel },
        { label: 'Link Validity', value: '24 Hours' },
      ],
      ctaLabel: 'Verify Email Address',
      ctaUrl: params.verifyUrl,
      footnote:
        'If you did not create an ExtremeSolutions Academy account, you may safely ignore this email.',
    },
  });
}

/**
 * Confirmation email to student when they submit a special payment request (< NGN 50,000).
 */
export async function sendSpecialRequestStudentAckEmail(params: {
  to: string;
  fullName: string;
  requestedAmountNgn: number;
  cohortName: string;
}): Promise<SendEmailResult> {
  const formatted = `NGN ${new Intl.NumberFormat('en-NG').format(params.requestedAmountNgn)}`;
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: 'Special Payment Request Received — ExtremeSolutions Academy',
    template: {
      kicker: 'PAYMENT REQUEST RECEIVED',
      title: 'Your Special First-Payment Request Is Under Review',
      greeting: `Hello ${params.fullName},`,
      paragraphs: [
        `We have received your request to make an initial tuition payment of ${formatted} for ${params.cohortName}.`,
        'Our admissions team is reviewing your request. As soon as a decision is made, you will receive an email notification and, if approved, a dedicated payment link will appear automatically on your checkout page.',
      ],
      summaryItems: [
        { label: 'Requested Initial Amount', value: formatted },
        { label: 'Cohort', value: params.cohortName },
        { label: 'Status', value: 'Pending Admin Review' },
      ],
      ctaLabel: 'View Checkout Status',
      ctaUrl: `${env.APP_URL}/checkout`,
    },
  });
}

/**
 * Alert email to Admin when a student submits a special payment request.
 */
export async function sendSpecialRequestAdminAlertEmail(params: {
  to: string;
  studentName: string;
  studentEmail: string;
  cohortName: string;
  requestedAmountNgn: number;
  reason: string;
}): Promise<SendEmailResult> {
  const formatted = `NGN ${new Intl.NumberFormat('en-NG').format(params.requestedAmountNgn)}`;
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: `[Action Required] Special Payment Request (${formatted}) — ${params.studentName}`,
    template: {
      kicker: 'ADMIN ACTION REQUIRED',
      title: 'New Special First-Payment Request Submitted',
      paragraphs: [
        `${params.studentName} (${params.studentEmail}) has requested approval to start ${params.cohortName} with an initial payment of ${formatted}.`,
        `Student's Note: "${params.reason}"`,
      ],
      summaryItems: [
        { label: 'Student', value: `${params.studentName} (${params.studentEmail})` },
        { label: 'Requested Amount', value: formatted },
        { label: 'Cohort', value: params.cohortName },
      ],
      ctaLabel: 'Review in Admin Console',
      ctaUrl: `${env.APP_URL}/admin`,
    },
  });
}

/**
 * Decision email to student when Admin approves or disapproves a special payment request (always includes Admin note).
 */
export async function sendSpecialRequestDecisionEmail(params: {
  to: string;
  fullName: string;
  approved: boolean;
  requestedAmountNgn: number;
  cohortName: string;
  adminNote: string;
}): Promise<SendEmailResult> {
  const formatted = `NGN ${new Intl.NumberFormat('en-NG').format(params.requestedAmountNgn)}`;
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: params.approved
      ? `Approved: Special First Payment (${formatted}) — ExtremeSolutions Academy`
      : 'Update on Your Special Payment Request — ExtremeSolutions Academy',
    template: {
      kicker: params.approved ? 'REQUEST APPROVED' : 'REQUEST UPDATE',
      title: params.approved
        ? 'Your Special First Payment Has Been Approved'
        : 'Your Special Payment Request Was Not Approved',
      greeting: `Hello ${params.fullName},`,
      paragraphs: params.approved
        ? [
            `Good news — your request to make an initial payment of ${formatted} for ${params.cohortName} has been approved.`,
            'A payment invoice for this exact amount has been generated automatically on your checkout page and will be deducted directly from your total tuition balance.',
            ...(params.adminNote ? [`Administrator Note: ${params.adminNote}`] : []),
          ]
        : [
            `Your request to make an initial payment of ${formatted} for ${params.cohortName} could not be approved at this time.`,
            ...(params.adminNote ? [`Administrator Note: ${params.adminNote}`] : []),
            'You may still proceed with the standard minimum initial payment of NGN 50,000 or submit an updated request.',
          ],
      summaryItems: [
        { label: 'Requested Amount', value: formatted },
        { label: 'Decision', value: params.approved ? 'APPROVED' : 'DISAPPROVED' },
        ...(params.adminNote ? [{ label: 'Admin Message', value: params.adminNote }] : []),
      ],
      ctaLabel: params.approved ? `Pay Approved ${formatted} Now` : 'Open Checkout Page',
      ctaUrl: `${env.APP_URL}/checkout`,
    },
  });
}

/**
 * Notification email when Admin restricts (fee due) or restores portal access.
 */
export async function sendAccessStatusEmail(params: {
  to: string;
  fullName: string;
  blocked: boolean;
  reason: string;
  remainingBalanceNgn: number;
}): Promise<SendEmailResult> {
  const formattedBal = `NGN ${new Intl.NumberFormat('en-NG').format(params.remainingBalanceNgn)}`;
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: params.blocked
      ? 'Action Required: Student Portal Access Restricted — Tuition Balance Due'
      : 'Student Portal Access Restored — ExtremeSolutions Academy',
    template: {
      kicker: params.blocked ? 'ACCESS RESTRICTED' : 'ACCESS RESTORED',
      title: params.blocked
        ? 'Your Student Portal Access Has Been Temporarily Restricted'
        : 'Your Student Portal Access Is Active Again',
      greeting: `Hello ${params.fullName},`,
      paragraphs: params.blocked
        ? [
            'Your access to the ExtremeSolutions Academy Student Portal has been temporarily restricted by administration.',
            `Administrator Note: ${params.reason}`,
            params.remainingBalanceNgn > 0
              ? `Your current outstanding tuition balance is ${formattedBal}. Settle your balance on the checkout page to restore uninterrupted access.`
              : 'Please reply to this email or contact admissions on WhatsApp at 09052585622 for clarification.',
          ]
        : [
            'Your ExtremeSolutions Academy Student Portal access has been restored.',
            ...(params.reason ? [`Administrator Note: ${params.reason}`] : []),
          ],
      ctaLabel: params.blocked ? 'Settle Balance on Checkout' : 'Open Student Portal',
      ctaUrl: params.blocked ? `${env.APP_URL}/checkout` : `${env.APP_URL}/dashboard`,
    },
  });
}

export const EMAIL_TEMPLATES = {
  TUITION_REMINDER: {
    id: 'TUITION_REMINDER',
    label: 'Tuition Completion Reminder',
    subject: 'Complete Your ExtremeSolutions Academy Enrollment',
    body: (name: string) =>
      `Hello ${name},\n\nWe noticed your ExtremeSolutions Academy account is still pending tuition confirmation (NGN 150,000). Cohort seats are capped to preserve direct mentor code reviews.\n\nSign in at ${env.APP_URL}/checkout to complete your enrollment via Card, Bank Transfer, or USSD.\n\nIf you need assistance or are making a direct corporate transfer, reply to this email or message us on WhatsApp at 09052585622.\n\nRegards,\nExtremeSolutions Academy`,
  },
  MISSING_ASSIGNMENT: {
    id: 'MISSING_ASSIGNMENT',
    label: 'Missing Assignment Check-In',
    subject: 'Action Required: Pending Cohort Assignment Submission',
    body: (name: string) =>
      `Hello ${name},\n\nOur cohort tracker indicates you have an overdue or unsubmitted module assignment. Consistent weekly delivery is required to remain eligible for your Certificate of Proficiency.\n\nPlease sign in to ${env.APP_URL}/dashboard to submit your GitHub repository, live deployment URL, or technical specification.\n\nRegards,\nExtremeSolutions Academy`,
  },
  CAPSTONE_REVIEW: {
    id: 'CAPSTONE_REVIEW',
    label: 'Capstone Review Notice',
    subject: 'Capstone Architecture Review & Graduation Readiness',
    body: (name: string) =>
      `Hello ${name},\n\nYour capstone review window is approaching. Ensure your production deployment is live, your repository README documents architecture and setup cleanly, and all required module assignments are approved.\n\nSign in at ${env.APP_URL}/dashboard to check your graduation eligibility status.\n\nRegards,\nExtremeSolutions Academy`,
  },
};
