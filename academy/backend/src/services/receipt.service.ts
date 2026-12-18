function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ReceiptData {
  paymentReference: string;
  monnifyTransactionRef?: string | null;
  studentName: string;
  studentEmail: string;
  cohortName: string;
  cohortCode: string;
  track: string;
  amountPaid: number;
  paymentMethod?: string | null;
  verifiedAt: Date;
}

export function renderPaymentReceiptHtml(data: ReceiptData): string {
  const amountFormatted = new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(data.amountPaid);

  const paidDate = data.verifiedAt.toISOString().split('T')[0];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Payment Receipt — ${escapeHtml(data.paymentReference)}</title>
  <style>
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; color: #0f2444; background: #f8fafc; margin: 0; padding: 32px; }
    .sheet { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden; }
    .hdr { background: #0a192f; color: #fff; padding: 28px 36px; display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #00ff88; }
    .brand { font-size: 18px; font-weight: 700; letter-spacing: 0.02em; }
    .brand span { color: #00ff88; }
    .sub { font-size: 10px; letter-spacing: 0.22em; text-transform: uppercase; color: #94a3b8; margin-top: 4px; }
    .badge { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; background: rgba(0,255,136,0.12); color: #00ff88; border: 1px solid rgba(0,255,136,0.35); padding: 6px 12px; border-radius: 6px; }
    .body { padding: 36px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 28px; }
    .lbl { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; margin-bottom: 4px; }
    .val { font-size: 14px; font-weight: 600; color: #0a192f; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { text-align: left; padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
    th { background: #f8fafc; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; }
    .total { font-size: 18px; font-weight: 700; color: #0a192f; }
    .ftr { background: #f8fafc; padding: 20px 36px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; display: flex; justify-content: space-between; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="hdr">
      <div>
        <div class="brand">EXTREME<span>SOLUTIONS</span></div>
        <div class="sub">Academy · Official Tuition Receipt</div>
      </div>
      <div class="badge">PAID &amp; VERIFIED</div>
    </div>
    <div class="body">
      <div class="grid">
        <div>
          <div class="lbl">Billed To</div>
          <div class="val">${escapeHtml(data.studentName)}</div>
          <div style="font-size:13px;color:#475569;margin-top:2px;">${escapeHtml(data.studentEmail)}</div>
        </div>
        <div>
          <div class="lbl">Receipt Metadata</div>
          <div class="val">${escapeHtml(data.paymentReference)}</div>
          <div style="font-size:13px;color:#475569;margin-top:2px;">Date: ${escapeHtml(paidDate)} · Method: ${escapeHtml(data.paymentMethod || 'MONNIFY')}</div>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Program Description</th>
            <th>Cohort Code</th>
            <th style="text-align:right;">Amount (NGN)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>${escapeHtml(data.cohortName)}</strong><br/><span style="font-size:12px;color:#64748b;">Track: ${escapeHtml(data.track.replace('_', ' '))}</span></td>
            <td>${escapeHtml(data.cohortCode)}</td>
            <td style="text-align:right;" class="total">NGN ${amountFormatted}</td>
          </tr>
        </tbody>
      </table>
      ${data.monnifyTransactionRef ? `<p style="margin-top:20px;font-size:12px;color:#64748b;">Gateway Reference: ${escapeHtml(data.monnifyTransactionRef)}</p>` : ''}
    </div>
    <div class="ftr">
      <span>ExtremeSolutions · academy.extremesolutions.com.ng</span>
      <span>Verified Electronic Receipt</span>
    </div>
  </div>
</body>
</html>`;
}
