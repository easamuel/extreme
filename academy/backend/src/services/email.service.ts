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

function formatEmailParagraphHtml(text: string): string {
  // Keep phone numbers like +234 905 258 5622 together on one line, and allow long URLs/emails to wrap cleanly inside mobile cards
  return escapeHtml(text)
    .replace(/\n/g, '<br/>')
    .replace(/(\+234[\s-]?\d{3}[\s-]?\d{3}[\s-]?\d{4})/g, '<span style="white-space:nowrap;">$1</span>');
}

export function renderWorldClassEmailHtml(opts: EmailTemplateOptions): string {
  const year = new Date().getFullYear();

  const summaryBlock =
    opts.summaryItems && opts.summaryItems.length > 0
      ? `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;table-layout:fixed;">
        ${opts.summaryItems
          .map(
            (item, idx) => `
          <tr>
            <td style="padding:11px 14px;font-size:12px;font-weight:600;color:#64748b;width:38%;vertical-align:top;word-break:break-word;${
              idx < opts.summaryItems!.length - 1 ? 'border-bottom:1px solid #e2e8f0;' : ''
            }">${escapeHtml(item.label)}</td>
            <td style="padding:11px 14px;font-size:13px;font-weight:700;color:#0a192f;vertical-align:top;word-break:break-word;overflow-wrap:anywhere;${
              idx < opts.summaryItems!.length - 1 ? 'border-bottom:1px solid #e2e8f0;' : ''
            }">${formatEmailParagraphHtml(item.value)}</td>
          </tr>`
          )
          .join('')}
      </table>`
      : '';

  const ctaBlock =
    opts.ctaLabel && opts.ctaUrl
      ? `
      <table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0 10px 0;">
        <tr>
          <td style="border-radius:8px;background-color:#0a192f;">
            <a href="${escapeHtml(opts.ctaUrl)}" target="_blank" style="display:inline-block;padding:13px 26px;font-size:14px;font-weight:700;color:#00ff88;text-decoration:none;border-radius:8px;">
              ${escapeHtml(opts.ctaLabel)}
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:6px 0 0 0;font-size:12px;line-height:1.5;color:#64748b;word-break:break-all;overflow-wrap:anywhere;">
        <a href="${escapeHtml(opts.ctaUrl)}" style="color:#1e3a5f;text-decoration:underline;word-break:break-all;">${escapeHtml(opts.ctaUrl)}</a>
      </p>`
      : '';

  const paragraphsHtml = opts.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px 0;font-size:14px;line-height:1.65;color:#334155;word-break:break-word;overflow-wrap:break-word;">${formatEmailParagraphHtml(p)}</p>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(opts.title)}</title>
  <style>
    @keyframes logoReveal {
      from { opacity: 0.7; transform: translateY(-2px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .es-logo-anim {
      animation: logoReveal 0.8s ease-out both;
    }
    @media only screen and (max-width: 600px) {
      .es-outer-pad { padding: 16px 10px !important; }
      .es-inner-pad { padding: 22px 18px !important; }
      .es-head-pad { padding: 20px 18px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f2444;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="es-outer-pad" style="background-color:#f1f5f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <!-- Clean Logo-Only Masthead (Zero Circled Badges) -->
          <tr>
            <td class="es-head-pad" style="background-color:#0a192f;padding:24px 32px;border-bottom:3px solid #00ff88;">
              <div class="es-logo-anim" style="display:inline-block;">
                <div style="font-size:18px;font-weight:800;letter-spacing:0.03em;color:#ffffff;line-height:1.1;">
                  EXTREME<span style="color:#00ff88;">SOLUTIONS</span>
                </div>
                <div style="font-size:9px;letter-spacing:0.24em;text-transform:uppercase;color:#94a3b8;margin-top:4px;">
                  SYSTEMS &amp; SOFTWARE
                </div>
              </div>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td class="es-inner-pad" style="padding:32px;">
              <h1 style="margin:0 0 16px 0;font-size:20px;font-weight:700;line-height:1.3;color:#0a192f;">
                ${escapeHtml(opts.title)}
              </h1>
              ${
                opts.greeting
                  ? `<p style="margin:0 0 14px 0;font-size:14px;font-weight:600;color:#0a192f;">${escapeHtml(opts.greeting)}</p>`
                  : ''
              }
              ${paragraphsHtml}
              ${summaryBlock}
              ${ctaBlock}
              ${
                opts.footnote
                  ? `<p style="margin:20px 0 0 0;padding-top:16px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;word-break:break-word;">${formatEmailParagraphHtml(opts.footnote)}</p>`
                  : ''
              }
            </td>
          </tr>

          <!-- Clean Email-Only Footer (No WhatsApp) -->
          <tr>
            <td class="es-inner-pad" style="background-color:#f8fafc;padding:20px 32px;border-top:1px solid #e2e8f0;color:#64748b;font-size:12px;line-height:1.6;word-break:break-word;">
              <div>
                Questions? Reply directly to this email or write to
                <a href="mailto:${escapeHtml(env.SMTP_FROM_EMAIL)}" style="color:#0a192f;font-weight:600;text-decoration:none;word-break:break-all;">${escapeHtml(env.SMTP_FROM_EMAIL)}</a>.
              </div>
              <div style="margin-top:6px;color:#94a3b8;font-size:11px;">
                &copy; ${year} ExtremeSolutions Limited. All rights reserved.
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
    replyTo: env.SMTP_FROM_EMAIL,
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
      title: params.title,
      paragraphs: params.bodyText.split('\n\n').filter(Boolean),
      ctaLabel: 'Open Portal',
      ctaUrl: `${env.APP_URL}/dashboard`,
    },
  });
}

export function formatAcademyStartDate(date: Date): string {
  return (
    new Intl.DateTimeFormat('en-NG', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Africa/Lagos',
    }).format(date) + ' WAT'
  );
}

export async function sendEnrollmentActivationEmail(params: {
  to: string;
  fullName: string;
  cohortName: string;
  paymentReference: string;
  amountPaidNgn: number;
  courseStartDate?: Date | null;
  advisorName?: string | null;
}): Promise<SendEmailResult> {
  const formattedAmount = `NGN ${new Intl.NumberFormat('en-NG').format(params.amountPaidNgn)}`;
  const startDateLabel = params.courseStartDate
    ? formatAcademyStartDate(params.courseStartDate)
    : formatAcademyStartDate(new Date(Date.now() + 72 * 60 * 60 * 1000));

  const summaryItems: EmailSummaryItem[] = [
    { label: 'Cohort', value: params.cohortName },
    { label: 'Course Start Date', value: startDateLabel },
    ...(params.advisorName ? [{ label: 'Assigned Advisor', value: params.advisorName }] : []),
    { label: 'Amount Paid', value: formattedAmount },
    { label: 'Reference', value: params.paymentReference },
  ];

  return sendStructuredAcademyEmail({
    to: params.to,
    subject: `Enrollment Confirmed — Starts ${new Intl.DateTimeFormat('en-NG', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Africa/Lagos' }).format(params.courseStartDate ?? new Date(Date.now() + 72 * 60 * 60 * 1000))}`,
    template: {
      title: 'Your Enrollment Is Active',
      greeting: `Hello ${params.fullName},`,
      paragraphs: [
        'Your tuition payment has been verified and your student portal is now active.',
        `Your scheduled course start date is ${startDateLabel}. Our team is preparing your personal learning roadmap so you begin with full clarity and stay aligned with your cohort.`,
      ],
      summaryItems,
      ctaLabel: 'Open Student Portal',
      ctaUrl: `${env.APP_URL}/dashboard`,
      footnote:
        'You can sign in to your dashboard now to view your start countdown, cohort announcements, and assigned course advisor.',
    },
  });
}

export async function sendOnboardingScheduleUpdateEmail(params: {
  to: string;
  fullName: string;
  cohortName: string;
  courseStartDate?: Date | null;
  advisorName?: string | null;
  advisorEmail?: string | null;
  note?: string | null;
}): Promise<SendEmailResult> {
  const summaryItems: EmailSummaryItem[] = [{ label: 'Cohort', value: params.cohortName }];
  if (params.courseStartDate) {
    summaryItems.push({
      label: 'Course Start Date',
      value: formatAcademyStartDate(params.courseStartDate),
    });
  }
  if (params.advisorName) {
    summaryItems.push({
      label: 'Assigned Tutor / Advisor',
      value: params.advisorEmail ? `${params.advisorName} (${params.advisorEmail})` : params.advisorName,
    });
  }

  const paragraphs: string[] = [
    'Your onboarding schedule at ExtremeSolutions Academy has been updated by the academy team.',
  ];
  if (params.courseStartDate) {
    paragraphs.push(
      `Your confirmed course start date is ${formatAcademyStartDate(params.courseStartDate)}. Your roadmap is aligned so you stay on track with your cohort.`
    );
  }
  if (params.advisorName) {
    paragraphs.push(
      `${params.advisorName} has been assigned as your dedicated 1-on-1 Tutor / Course Advisor to review your work and guide your progress.`
    );
  }
  if (params.note && params.note.trim()) {
    paragraphs.push(params.note.trim());
  }

  return sendStructuredAcademyEmail({
    to: params.to,
    subject: `Your Course Start Date & Advisor — ${params.cohortName}`,
    template: {
      title: 'Your Onboarding Plan Is Ready',
      greeting: `Hello ${params.fullName},`,
      paragraphs,
      summaryItems,
      ctaLabel: 'View My Dashboard',
      ctaUrl: `${env.APP_URL}/dashboard`,
    },
  });
}

export async function sendPaymentAdminAlertEmail(params: {
  to: string;
  studentName: string;
  studentEmail: string;
  cohortName: string;
  paymentReference: string;
  amountPaidNgn: number;
  paymentMethod: string;
}): Promise<SendEmailResult> {
  const formattedAmount = `NGN ${new Intl.NumberFormat('en-NG').format(params.amountPaidNgn)}`;
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: `Payment Received (${formattedAmount}) — ${params.studentName}`,
    template: {
      title: 'Tuition Payment Received',
      paragraphs: [
        `${params.studentName} (${params.studentEmail}) completed a verified tuition payment.`,
      ],
      summaryItems: [
        { label: 'Student', value: params.studentName },
        { label: 'Cohort', value: params.cohortName },
        { label: 'Amount Paid', value: formattedAmount },
        { label: 'Method', value: params.paymentMethod },
        { label: 'Reference', value: params.paymentReference },
      ],
      ctaLabel: 'Open Financial Ledger',
      ctaUrl: `${env.APP_URL}/admin`,
    },
  });
}

export async function sendEmailVerificationEmail(params: {
  to: string;
  fullName: string;
  verifyUrl: string;
  trackLabel: string;
}): Promise<SendEmailResult> {
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: 'Verify Your Email — ExtremeSolutions Academy',
    template: {
      title: 'Verify Your Email Address',
      greeting: `Hello ${params.fullName},`,
      paragraphs: [
        `Click the button below to verify your email for ${params.trackLabel} and continue to tuition checkout.`,
      ],
      ctaLabel: 'Verify Email',
      ctaUrl: params.verifyUrl,
      footnote: 'This link expires in 24 hours. Reply directly to this email if you need help.',
    },
  });
}

export async function sendSpecialRequestStudentAckEmail(params: {
  to: string;
  fullName: string;
  requestedAmountNgn: number;
  cohortName: string;
}): Promise<SendEmailResult> {
  const formatted = `NGN ${new Intl.NumberFormat('en-NG').format(params.requestedAmountNgn)}`;
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: 'Special Payment Request Received',
    template: {
      title: 'Payment Request Received',
      greeting: `Hello ${params.fullName},`,
      paragraphs: [
        `We received your request to start ${params.cohortName} with ${formatted}. We will email you as soon as an administrator reviews it.`,
      ],
      summaryItems: [
        { label: 'Requested Amount', value: formatted },
        { label: 'Status', value: 'Pending Review' },
      ],
      ctaLabel: 'View Checkout',
      ctaUrl: `${env.APP_URL}/checkout`,
    },
  });
}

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
    subject: `Special Payment Request (${formatted}) — ${params.studentName}`,
    template: {
      title: 'New Special Payment Request',
      paragraphs: [
        `${params.studentName} (${params.studentEmail}) requested an initial payment of ${formatted} for ${params.cohortName}.`,
        `Note: ${params.reason}`,
      ],
      ctaLabel: 'Review in Admin Console',
      ctaUrl: `${env.APP_URL}/admin`,
    },
  });
}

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
      ? `Approved: Special Payment (${formatted})`
      : 'Update on Your Special Payment Request',
    template: {
      title: params.approved ? 'Special Payment Approved' : 'Special Payment Not Approved',
      greeting: `Hello ${params.fullName},`,
      paragraphs: params.approved
        ? [
            `Your request to start ${params.cohortName} with ${formatted} has been approved. A payment invoice for this amount is ready on your checkout page.`,
            ...(params.adminNote ? [`Admin Note: ${params.adminNote}`] : []),
          ]
        : [
            `Your request for ${formatted} on ${params.cohortName} was not approved.`,
            ...(params.adminNote ? [`Admin Note: ${params.adminNote}`] : []),
          ],
      ctaLabel: params.approved ? `Pay ${formatted} Now` : 'Open Checkout',
      ctaUrl: `${env.APP_URL}/checkout`,
    },
  });
}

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
    subject: params.blocked ? 'Portal Access Restricted — Tuition Due' : 'Portal Access Restored',
    template: {
      title: params.blocked ? 'Portal Access Restricted' : 'Portal Access Restored',
      greeting: `Hello ${params.fullName},`,
      paragraphs: params.blocked
        ? [
            `Your student portal access has been restricted. ${params.reason}`,
            ...(params.remainingBalanceNgn > 0
              ? [`Outstanding balance: ${formattedBal}. Settle your balance to restore access.`]
              : []),
          ]
        : [
            'Your student portal access is active again.',
            ...(params.reason ? [`Note: ${params.reason}`] : []),
          ],
      ctaLabel: params.blocked ? 'Pay Balance' : 'Open Portal',
      ctaUrl: params.blocked ? `${env.APP_URL}/checkout` : `${env.APP_URL}/dashboard`,
    },
  });
}

export async function sendTutorInviteEmail(params: {
  to: string;
  fullName: string;
  cohortNames: string[];
  inviteUrl: string;
}): Promise<SendEmailResult> {
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: 'You Have Been Invited as a Tutor — ExtremeSolutions Academy',
    template: {
      title: 'Tutor Account Invitation',
      greeting: `Hello ${params.fullName},`,
      paragraphs: [
        'You have been invited by the ExtremeSolutions Academy administration to join as a Cohort Tutor.',
        'Click the button below to set your password and access your Tutor Dashboard.',
      ],
      summaryItems: [
        {
          label: 'Assigned Courses',
          value: params.cohortNames.length > 0 ? params.cohortNames.join(', ') : 'Assigned upon onboarding',
        },
        { label: 'Invite Link Expires', value: '72 Hours' },
      ],
      ctaLabel: 'Accept Invitation & Set Password',
      ctaUrl: params.inviteUrl,
    },
  });
}

export async function sendTrackChangeStudentAckEmail(params: {
  to: string;
  fullName: string;
  fromTrackLabel: string;
  toTrackLabel: string;
}): Promise<SendEmailResult> {
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: `Programme Change Request Received — ${params.toTrackLabel}`,
    template: {
      title: 'Programme Change Request Received',
      greeting: `Hello ${params.fullName},`,
      paragraphs: [
        `We have received your request to change your programme from ${params.fromTrackLabel} to ${params.toTrackLabel}.`,
        'An ExtremeSolutions Academy administrator will review your request and notify you by email once a decision is made.',
      ],
      summaryItems: [
        { label: 'Current Programme', value: params.fromTrackLabel },
        { label: 'Requested Programme', value: params.toTrackLabel },
        { label: 'Status', value: 'Pending Admin Review' },
      ],
      ctaLabel: 'Open Student Portal',
      ctaUrl: `${env.APP_URL}/dashboard`,
    },
  });
}

export async function sendTrackChangeAdminAlertEmail(params: {
  to: string;
  studentName: string;
  studentEmail: string;
  fromTrackLabel: string;
  toTrackLabel: string;
  reason: string;
}): Promise<SendEmailResult> {
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: `Programme Change Request — ${params.studentName} (${params.toTrackLabel})`,
    template: {
      title: 'New Programme Change Request',
      paragraphs: [
        `${params.studentName} (${params.studentEmail}) has requested to switch programmes before starting coursework.`,
      ],
      summaryItems: [
        { label: 'Student', value: params.studentName },
        { label: 'From', value: params.fromTrackLabel },
        { label: 'Requested', value: params.toTrackLabel },
        { label: 'Reason', value: params.reason },
      ],
      ctaLabel: 'Review in Admin Dashboard',
      ctaUrl: `${env.APP_URL}/admin`,
    },
  });
}

export async function sendTrackChangeDecisionEmail(params: {
  to: string;
  fullName: string;
  approved: boolean;
  fromTrackLabel: string;
  toTrackLabel: string;
  newCohortName?: string | null;
  adminNote?: string | null;
}): Promise<SendEmailResult> {
  const paragraphs: string[] = params.approved
    ? [
        `Your programme has been updated from ${params.fromTrackLabel} to ${params.toTrackLabel}.`,
        'Your student dashboard and cohort modules now reflect your new programme.',
      ]
    : [
        `Your request to switch from ${params.fromTrackLabel} to ${params.toTrackLabel} was not approved.`,
      ];

  if (params.adminNote && params.adminNote.trim()) {
    paragraphs.push(`Note from Admin: ${params.adminNote.trim()}`);
  }

  return sendStructuredAcademyEmail({
    to: params.to,
    subject: params.approved
      ? `Programme Updated to ${params.toTrackLabel} — ExtremeSolutions Academy`
      : `Programme Change Request Update — ExtremeSolutions Academy`,
    template: {
      title: params.approved ? 'Your Programme Has Been Updated' : 'Programme Change Request Update',
      greeting: `Hello ${params.fullName},`,
      paragraphs,
      summaryItems: [
        { label: 'Previous Programme', value: params.fromTrackLabel },
        { label: params.approved ? 'New Programme' : 'Requested Programme', value: params.toTrackLabel },
        ...(params.approved && params.newCohortName
          ? [{ label: 'Cohort', value: params.newCohortName }]
          : []),
        { label: 'Status', value: params.approved ? 'Approved' : 'Not Approved' },
      ],
      ctaLabel: 'Open Student Portal',
      ctaUrl: `${env.APP_URL}/dashboard`,
    },
  });
}

export async function sendNextCohortScholarshipAckEmail(params: {
  to: string;
  fullName: string;
  trackLabel: string;
}): Promise<SendEmailResult> {
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: 'Next Cohort Scholarship Application Received — ExtremeSolutions Academy',
    template: {
      title: 'Scholarship Application Received',
      greeting: `Hello ${params.fullName},`,
      paragraphs: [
        `Thank you for applying for the ExtremeSolutions Academy partial tuition scholarship for ${params.trackLabel}.`,
        'All 50 scholarship seats for the current cohort have been filled, so your application has been placed in the Next Cohort Scholarship review queue.',
        'Our admissions team will review your application and send you an email as soon as a decision is made. Please do not make any payment until your admission is approved.',
      ],
      summaryItems: [
        { label: 'Programme', value: params.trackLabel },
        { label: 'Intake', value: 'Next Cohort (Scholarship Queue)' },
        { label: 'Status', value: 'Pending Admin Approval' },
      ],
      ctaLabel: 'Explore Programmes',
      ctaUrl: `${env.APP_URL}/programmes`,
      footnote:
        'If you have questions while waiting, reply directly to this email or write to academy@extremesolutions.com.ng.',
    },
  });
}

export async function sendNextCohortScholarshipAdminAlertEmail(params: {
  to: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  trackLabel: string;
  motivation?: string | null;
}): Promise<SendEmailResult> {
  return sendStructuredAcademyEmail({
    to: params.to,
    subject: `Next Cohort Scholarship Application — ${params.applicantName} (${params.trackLabel})`,
    template: {
      title: 'New Next-Cohort Scholarship Application',
      paragraphs: [
        `${params.applicantName} (${params.applicantEmail}) has applied for a scholarship seat in the next cohort after the 50 current-cohort seats filled up.`,
        ...(params.motivation ? [`Applicant Note: ${params.motivation}`] : []),
      ],
      summaryItems: [
        { label: 'Applicant', value: params.applicantName },
        { label: 'Email', value: params.applicantEmail },
        { label: 'Phone', value: params.applicantPhone },
        { label: 'Programme', value: params.trackLabel },
      ],
      ctaLabel: 'Review in Admin Console',
      ctaUrl: `${env.APP_URL}/admin`,
    },
  });
}

export async function sendNextCohortScholarshipDecisionEmail(params: {
  to: string;
  fullName: string;
  approved: boolean;
  trackLabel: string;
  cohortName?: string | null;
  scholarshipFeeNgn: number;
  adminNote?: string | null;
}): Promise<SendEmailResult> {
  const formattedFee = `NGN ${new Intl.NumberFormat('en-NG').format(params.scholarshipFeeNgn)}`;

  if (params.approved) {
    return sendStructuredAcademyEmail({
      to: params.to,
      subject: `Scholarship Admission Approved — ${params.trackLabel} (ExtremeSolutions Academy)`,
      template: {
        title: 'Congratulations! Your Scholarship Admission Is Approved',
        greeting: `Hello ${params.fullName},`,
        paragraphs: [
          `We are pleased to let you know that your scholarship application for ${params.trackLabel} at ExtremeSolutions Academy has been approved.`,
          `Your student account is now ready for ${params.cohortName || 'the upcoming cohort'}. Sign in with the email and password you used when applying, then complete your one-time ${formattedFee} scholarship payment on the platform to confirm your seat and unlock your student dashboard.`,
          ...(params.adminNote && params.adminNote.trim()
            ? [`Note from Admissions: ${params.adminNote.trim()}`]
            : []),
        ],
        summaryItems: [
          { label: 'Programme', value: params.trackLabel },
          ...(params.cohortName ? [{ label: 'Assigned Cohort', value: params.cohortName }] : []),
          { label: 'One-Time Scholarship Fee', value: formattedFee },
          { label: 'Status', value: 'Approved — Ready to Enrol' },
        ],
        ctaLabel: 'Sign In & Complete Enrolment',
        ctaUrl: `${env.APP_URL}/login`,
        footnote:
          'Welcome to ExtremeSolutions Academy. Learn and become a solution. Reply to this email if you need any help signing in.',
      },
    });
  }

  return sendStructuredAcademyEmail({
    to: params.to,
    subject: `Update on Your Scholarship Application — ExtremeSolutions Academy`,
    template: {
      title: 'Scholarship Application Update',
      greeting: `Hello ${params.fullName},`,
      paragraphs: [
        `Thank you for applying for the ExtremeSolutions Academy next-cohort scholarship for ${params.trackLabel}.`,
        'We are unable to approve your scholarship request for this intake at this time.',
        ...(params.adminNote && params.adminNote.trim()
          ? [`Note from Admissions: ${params.adminNote.trim()}`]
          : []),
        'You are still welcome to enrol through standard cohort registration with flexible instalment options whenever you are ready.',
      ],
      ctaLabel: 'View Programmes & Tuition',
      ctaUrl: `${env.APP_URL}/pricing`,
    },
  });
}

export const EMAIL_TEMPLATES = {
  TUITION_REMINDER: {
    id: 'TUITION_REMINDER',
    label: 'Tuition Completion Reminder',
    subject: 'Complete Your ExtremeSolutions Academy Enrolment',
    body: (name: string) =>
      `Hello ${name},\n\nYour ExtremeSolutions Academy account is still pending tuition settlement. Sign in at ${env.APP_URL}/checkout to complete your payment.\n\nReply directly to this email if you need any assistance.`,
  },
  MISSING_ASSIGNMENT: {
    id: 'MISSING_ASSIGNMENT',
    label: 'Missing Assignment Check-In',
    subject: 'Pending Assignment Submission',
    body: (name: string) =>
      `Hello ${name},\n\nYou have a pending module assignment. Please sign in to ${env.APP_URL}/dashboard to submit your work for review.\n\nReply directly to this email if you have any blockers.`,
  },
  CAPSTONE_REVIEW: {
    id: 'CAPSTONE_REVIEW',
    label: 'Graduation Readiness Notice',
    subject: 'Final Review & Graduation Readiness',
    body: (name: string) =>
      `Hello ${name},\n\nPlease ensure all required module assignments are approved and your assessment is completed at ${env.APP_URL}/dashboard.\n\nReply directly to this email with any questions.`,
  },
};
