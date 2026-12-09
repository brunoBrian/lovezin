import "server-only";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import QRCode from "qrcode";

/** Standard A6 portrait dimensions in PDF points (105 mm × 148 mm). */
export const A6_WIDTH_PT = 297.64;
export const A6_HEIGHT_PT = 419.53;

export interface QrAssets {
  shortUrl: string;
  pngBuffer: Buffer;
  pdfA6Buffer: Buffer;
}

function normalizeDomain(domain: string): string {
  return domain
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
}

/**
 * Generates the canonical short URL (`https://<domain>/q/<shortCode>`),
 * a high-resolution PNG QR code, and a printable A6 PDF card embedding it.
 */
export async function generateQrAssets(
  shortCode: string,
  domain: string
): Promise<QrAssets> {
  const cleanCode = shortCode.trim();
  const cleanDomain = normalizeDomain(domain);

  if (!cleanCode) {
    throw new Error("shortCode is required to generate QR assets");
  }
  if (!cleanDomain) {
    throw new Error("domain is required to generate QR assets");
  }

  const shortUrl = `https://${cleanDomain}/q/${cleanCode}`;

  const pngBuffer = await QRCode.toBuffer(shortUrl, {
    type: "png",
    width: 600,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#1C1917",
      light: "#FFFFFF",
    },
  });

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([A6_WIDTH_PT, A6_HEIGHT_PT]);

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Warm cream background matching Recordarme visual identity
  page.drawRectangle({
    x: 0,
    y: 0,
    width: A6_WIDTH_PT,
    height: A6_HEIGHT_PT,
    color: rgb(0.98, 0.965, 0.945),
  });

  // Subtle decorative border
  const margin = 18;
  page.drawRectangle({
    x: margin,
    y: margin,
    width: A6_WIDTH_PT - margin * 2,
    height: A6_HEIGHT_PT - margin * 2,
    borderColor: rgb(0.706, 0.325, 0.035),
    borderWidth: 1,
    color: rgb(1, 1, 1),
  });

  // Brand label
  const brandText = "RECORDARME";
  const brandSize = 11;
  const brandWidth = fontBold.widthOfTextAtSize(brandText, brandSize);
  page.drawText(brandText, {
    x: (A6_WIDTH_PT - brandWidth) / 2,
    y: A6_HEIGHT_PT - 54,
    size: brandSize,
    font: fontBold,
    color: rgb(0.706, 0.325, 0.035),
  });

  // Heading
  const titleText = "Uma história especial para você";
  const titleSize = 13;
  const titleWidth = fontBold.widthOfTextAtSize(titleText, titleSize);
  page.drawText(titleText, {
    x: (A6_WIDTH_PT - titleWidth) / 2,
    y: A6_HEIGHT_PT - 80,
    size: titleSize,
    font: fontBold,
    color: rgb(0.11, 0.098, 0.09),
  });

  // Embedded QR Code PNG centered on the card (base64 avoids cross-realm Uint8Array checks)
  const pngImage = await pdfDoc.embedPng(pngBuffer.toString("base64"));
  const qrSize = 176;
  const qrX = (A6_WIDTH_PT - qrSize) / 2;
  const qrY = (A6_HEIGHT_PT - qrSize) / 2 - 4;

  page.drawImage(pngImage, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  // Instruction copy
  const hintText = "Aponte a câmera do celular para abrir";
  const hintSize = 10;
  const hintWidth = fontRegular.widthOfTextAtSize(hintText, hintSize);
  page.drawText(hintText, {
    x: (A6_WIDTH_PT - hintWidth) / 2,
    y: qrY - 26,
    size: hintSize,
    font: fontRegular,
    color: rgb(0.34, 0.325, 0.306),
  });

  // Canonical short URL footer
  const urlSize = 8.5;
  const urlWidth = fontRegular.widthOfTextAtSize(shortUrl, urlSize);
  page.drawText(shortUrl, {
    x: (A6_WIDTH_PT - urlWidth) / 2,
    y: 44,
    size: urlSize,
    font: fontRegular,
    color: rgb(0.47, 0.44, 0.42),
  });

  const pdfBytes = await pdfDoc.save();

  return {
    shortUrl,
    pngBuffer,
    pdfA6Buffer: Buffer.from(pdfBytes),
  };
}
