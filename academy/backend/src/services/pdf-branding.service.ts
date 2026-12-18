import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';

// ExtremeSolutions Official Brand Palette
const NAVY = rgb(10 / 255, 25 / 255, 47 / 255); // #0a192f
const SLATE_NAVY = rgb(30 / 255, 58 / 255, 95 / 255); // #1e3a5f
const EMERALD = rgb(0 / 255, 153 / 255, 77 / 255); // #00994d
const BRIGHT_EMERALD = rgb(0 / 255, 255 / 255, 136 / 255); // #00ff88
const WHITE = rgb(1, 1, 1);
const MUTED = rgb(100 / 255, 116 / 255, 139 / 255);
const BORDER = rgb(226 / 255, 232 / 255, 240 / 255);

function cleanTitleFromFilename(originalName?: string): string {
  if (!originalName) return 'Official Course Module';
  const base = path.basename(originalName, path.extname(originalName));
  return base
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90) || 'Official Course Module';
}

function wrapText(text: string, maxCharsPerLine: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length > maxCharsPerLine && current) {
      lines.push(current.trim());
      current = w;
    } else {
      current = (current + ' ' + w).trim();
    }
  }
  if (current) lines.push(current.trim());
  return lines.slice(0, 3);
}

/**
 * Automatically wraps any uploaded PDF inside the official ExtremeSolutions Academy
 * branded template:
 *  - Prepends an ExtremeSolutions Navy/Emerald Cover Page
 *  - Stamps top/bottom institutional frame + subtle diagonal watermark on every content page
 *  - Appends an ExtremeSolutions Closing Page
 */
export async function brandPdfWithExtremeTemplate(
  filePath: string,
  options: { originalName?: string; customTitle?: string; subtitle?: string } = {}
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
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

    const firstSize = existingPages[0].getSize();
    const coverWidth = firstSize.width || 960;
    const coverHeight = firstSize.height || 540;
    const isLandscape = coverWidth >= coverHeight;
    const scale = Math.min(coverWidth / 960, coverHeight / 540);
    const unit = Math.max(0.65, Math.min(1.25, scale));

    // 1. Frame & subtly watermark EVERY original content page
    const totalContentPages = existingPages.length;
    existingPages.forEach((page, idx) => {
      const { width, height } = page.getSize();

      // Top brand bar (navy + emerald right segment)
      page.drawRectangle({
        x: 0,
        y: height - 4,
        width: width * 0.78,
        height: 4,
        color: NAVY,
      });
      page.drawRectangle({
        x: width * 0.78,
        y: height - 4,
        width: width * 0.22,
        height: 4,
        color: EMERALD,
      });

      // Top-right compact brand label
      const headerTag = 'EXTREMESOLUTIONS ACADEMY';
      const tagSize = Math.max(7, Math.round(8 * unit));
      const tagWidth = fontBold.widthOfTextAtSize(headerTag, tagSize);
      page.drawText(headerTag, {
        x: width - tagWidth - 18,
        y: height - 16,
        size: tagSize,
        font: fontBold,
        color: SLATE_NAVY,
        opacity: 0.7,
      });

      // Subtle center diagonal watermark (protects IP without obstructing slide content)
      const wmText = 'EXTREMESOLUTIONS ACADEMY';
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

      // Bottom hairline footer bar
      page.drawLine({
        start: { x: 18, y: 20 },
        end: { x: width - 18, y: 20 },
        thickness: 0.6,
        color: BORDER,
        opacity: 0.9,
      });

      const footerLeft = 'EXTREMESOLUTIONS ACADEMY  |  academy.extremesolutions.com.ng';
      const footerSize = Math.max(6.5, Math.round(7.5 * unit));
      page.drawText(footerLeft, {
        x: 18,
        y: 8,
        size: footerSize,
        font: fontRegular,
        color: MUTED,
        opacity: 0.85,
      });

      const pageLabel = `${idx + 1} / ${totalContentPages}`;
      const pageLabelW = fontBold.widthOfTextAtSize(pageLabel, footerSize);
      page.drawText(pageLabel, {
        x: width - pageLabelW - 18,
        y: 8,
        size: footerSize,
        font: fontBold,
        color: NAVY,
        opacity: 0.85,
      });
    });

    // 2. Insert Official ExtremeSolutions Branded Cover Slide at index 0
    const coverPage = pdfDoc.insertPage(0, [coverWidth, coverHeight]);
    coverPage.drawRectangle({ x: 0, y: 0, width: coverWidth, height: coverHeight, color: NAVY });

    // Top-right geometric ExtremeSolutions brand tiles (matching clean architectural aesthetic)
    const tile = Math.round(Math.min(coverWidth, coverHeight) * 0.13);
    coverPage.drawRectangle({
      x: coverWidth - tile * 3,
      y: coverHeight - tile,
      width: tile,
      height: tile,
      color: SLATE_NAVY,
    });
    coverPage.drawRectangle({
      x: coverWidth - tile * 2,
      y: coverHeight - tile,
      width: tile,
      height: tile,
      color: WHITE,
    });
    coverPage.drawRectangle({
      x: coverWidth - tile,
      y: coverHeight - tile,
      width: tile,
      height: tile,
      color: BRIGHT_EMERALD,
    });
    coverPage.drawRectangle({
      x: coverWidth - tile * 2,
      y: coverHeight - tile * 2,
      width: tile,
      height: tile,
      color: EMERALD,
    });
    coverPage.drawRectangle({
      x: coverWidth - tile,
      y: coverHeight - tile * 3,
      width: tile,
      height: tile,
      color: WHITE,
    });

    const padX = Math.round(coverWidth * 0.065);
    const brandSize = Math.round(13 * unit);
    coverPage.drawText('EXTREMESOLUTIONS', {
      x: padX,
      y: coverHeight - Math.round(coverHeight * 0.13),
      size: brandSize,
      font: fontBold,
      color: WHITE,
    });
    coverPage.drawText('ACADEMY  ·  SYSTEMS & SOFTWARE', {
      x: padX,
      y: coverHeight - Math.round(coverHeight * 0.13) - Math.round(16 * unit),
      size: Math.round(9 * unit),
      font: fontBold,
      color: BRIGHT_EMERALD,
    });

    // Cover Title
    const displayTitle = (options.customTitle || cleanTitleFromFilename(options.originalName)).trim();
    const titleLines = wrapText(displayTitle, isLandscape ? 28 : 20);
    const titleFontSize = Math.round((isLandscape ? 38 : 30) * unit);
    const lineHeight = Math.round(titleFontSize * 1.18);
    let titleY = coverHeight * 0.58;

    for (const line of titleLines) {
      coverPage.drawText(line, {
        x: padX,
        y: titleY,
        size: titleFontSize,
        font: fontBold,
        color: WHITE,
      });
      titleY -= lineHeight;
    }

    // Emerald divider rule
    coverPage.drawRectangle({
      x: padX,
      y: titleY + Math.round(10 * unit),
      width: Math.min(coverWidth * 0.45, 360 * unit),
      height: 3.5,
      color: BRIGHT_EMERALD,
    });

    const subtitleText = options.subtitle || 'Official Cohort Study Material';
    coverPage.drawText(subtitleText, {
      x: padX,
      y: titleY - Math.round(16 * unit),
      size: Math.round(13 * unit),
      font: fontRegular,
      color: WHITE,
      opacity: 0.85,
    });

    coverPage.drawText('academy.extremesolutions.com.ng  ·  Proprietary Course Material', {
      x: padX,
      y: Math.round(coverHeight * 0.08),
      size: Math.round(9.5 * unit),
      font: fontRegular,
      color: WHITE,
      opacity: 0.6,
    });

    // 3. Append Official Closing Slide
    const endPage = pdfDoc.addPage([coverWidth, coverHeight]);
    endPage.drawRectangle({ x: 0, y: 0, width: coverWidth, height: coverHeight, color: NAVY });

    // Bottom-left geometric accent tiles
    endPage.drawRectangle({ x: 0, y: 0, width: tile, height: tile, color: EMERALD });
    endPage.drawRectangle({ x: tile, y: 0, width: tile, height: tile, color: SLATE_NAVY });
    endPage.drawRectangle({ x: 0, y: tile, width: tile, height: tile, color: WHITE });

    const endHeading = 'Questions & Technical Review';
    const endHeadingSize = Math.round(32 * unit);
    const endHeadingW = fontBold.widthOfTextAtSize(endHeading, endHeadingSize);
    endPage.drawText(endHeading, {
      x: (coverWidth - endHeadingW) / 2,
      y: coverHeight * 0.54,
      size: endHeadingSize,
      font: fontBold,
      color: WHITE,
    });

    endPage.drawRectangle({
      x: (coverWidth - 180 * unit) / 2,
      y: coverHeight * 0.54 - 18,
      width: 180 * unit,
      height: 3,
      color: BRIGHT_EMERALD,
    });

    const endSub = 'EXTREMESOLUTIONS ACADEMY  ·  academy.extremesolutions.com.ng';
    const endSubSize = Math.round(11 * unit);
    const endSubW = fontBold.widthOfTextAtSize(endSub, endSubSize);
    endPage.drawText(endSub, {
      x: (coverWidth - endSubW) / 2,
      y: coverHeight * 0.54 - 44,
      size: endSubSize,
      font: fontBold,
      color: BRIGHT_EMERALD,
    });

    const outputBytes = await pdfDoc.save();
    await fs.writeFile(filePath, outputBytes);
    return true;
  } catch (err) {
    console.error('[PDF Branding Service Warning] Serving original PDF:', err);
    return false;
  }
}
