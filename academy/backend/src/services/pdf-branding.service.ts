import fs from 'node:fs/promises';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';

// ExtremeSolutions Official Brand Navy
const NAVY = rgb(10 / 255, 25 / 255, 47 / 255); // #0a192f

/**
 * Applies ONLY a subtle diagonal ExtremeSolutions Academy watermark to each page
 * of an uploaded PDF, preserving the uploaded document's exact pages, cover,
 * design, headers, and footers untouched.
 */
export async function brandPdfWithExtremeTemplate(
  filePath: string,
  _options: { originalName?: string; customTitle?: string; subtitle?: string } = {}
): Promise<boolean> {
  if (!filePath.toLowerCase().endsWith('.pdf')) {
    return false;
  }

  try {
    const rawBytes = await fs.readFile(filePath);
    const pdfDoc = await PDFDocument.load(rawBytes, { ignoreEncryption: true });
    const existingPages = pdfDoc.getPages();
    if (existingPages.length === 0) return false;

    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const wmText = 'EXTREMESOLUTIONS ACADEMY';
    for (const page of existingPages) {
      const { width, height } = page.getSize();
      const wmSize = Math.max(22, Math.round(Math.min(width, height) * 0.068));
      const wmWidth = fontBold.widthOfTextAtSize(wmText, wmSize);

      page.drawText(wmText, {
        x: (width - wmWidth * 0.8) / 2,
        y: height * 0.36,
        size: wmSize,
        font: fontBold,
        color: NAVY,
        opacity: 0.055,
        rotate: degrees(32),
      });
    }

    const outputBytes = await pdfDoc.save();
    await fs.writeFile(filePath, outputBytes);
    return true;
  } catch (err) {
    console.error('[PDF Watermark Service Warning] Serving original PDF:', err);
    return false;
  }
}
