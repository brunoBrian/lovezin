import "server-only";
import { PDFDocument, type PDFPage, rgb, StandardFonts } from "pdf-lib";
import QRCode from "qrcode";
import { MONOGRAM_R, monogramToSvgPath } from "@/brand/monogram";
import { DISC_PATH, LETTER_SCALE } from "@/brand/seal-disc";

/** Standard A6 portrait dimensions in PDF points (105 mm × 148 mm). */
export const A6_WIDTH_PT = 297.64;
export const A6_HEIGHT_PT = 419.53;

/** Texto do cartão (direção A "Carta lacrada"). */
export const A6_CARD_COPY = {
  brand: "Recordarme",
  title: "Uma carta lacrada para você",
  hint: "Aponte a câmera do celular para abrir",
} as const;

/** Paleta da marca usada no cartão. */
export const A6_CARD_COLORS = {
  paper: "#F3EDE3",
  ink: "#1F2430",
  inkSoft: "#4A4F5C",
  wax: "#8B2635",
  white: "#FFFFFF",
} as const;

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
      dark: A6_CARD_COLORS.ink,
      light: A6_CARD_COLORS.white,
    },
  });

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([A6_WIDTH_PT, A6_HEIGHT_PT]);
  await drawCard(pdfDoc, page, pngBuffer, shortUrl);

  const pdfBytes = await pdfDoc.save();

  return {
    shortUrl,
    pngBuffer,
    pdfA6Buffer: Buffer.from(pdfBytes),
  };
}

function hexToRgb(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}

const SEAL_SIZE = 34;
const SEAL_TOP_OFFSET = 36;

/**
 * Selo R (disco de cera + monograma) com o mesmo desenho do site. O furo do R
 * é pintado de cera por cima da letra, então não depende do sentido do traçado
 * (drawSvgPath preenche com a regra nonzero).
 */
function drawSeal(page: PDFPage, centerX: number, top: number) {
  const scale = SEAL_SIZE / 100;
  const x = centerX - SEAL_SIZE / 2;
  page.drawSvgPath(DISC_PATH, { x, y: top, scale, color: hexToRgb(A6_CARD_COLORS.wax) });

  const offset = 50 - 50 * LETTER_SCALE;
  const letterX = x + offset * scale;
  const letterY = top - offset * scale;
  const letterScale = scale * LETTER_SCALE;
  page.drawSvgPath(monogramToSvgPath({ outline: MONOGRAM_R.outline, holes: [] }), {
    x: letterX,
    y: letterY,
    scale: letterScale,
    color: hexToRgb(A6_CARD_COLORS.paper),
  });
  for (const hole of MONOGRAM_R.holes) {
    page.drawSvgPath(monogramToSvgPath({ outline: hole, holes: [] }), {
      x: letterX,
      y: letterY,
      scale: letterScale,
      color: hexToRgb(A6_CARD_COLORS.wax),
    });
  }
}

async function drawCard(
  pdfDoc: PDFDocument,
  page: PDFPage,
  pngBuffer: Buffer,
  shortUrl: string
) {
  const fontSerifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontSerif = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontSans = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const centerX = A6_WIDTH_PT / 2;

  const drawCentered = (
    text: string,
    y: number,
    size: number,
    font: typeof fontSans,
    color: string
  ) => {
    page.drawText(text, {
      x: centerX - font.widthOfTextAtSize(text, size) / 2,
      y,
      size,
      font,
      color: hexToRgb(color),
    });
  };

  // Papel de fundo e moldura branca com fio de cera
  page.drawRectangle({
    x: 0,
    y: 0,
    width: A6_WIDTH_PT,
    height: A6_HEIGHT_PT,
    color: hexToRgb(A6_CARD_COLORS.paper),
  });
  const margin = 18;
  page.drawRectangle({
    x: margin,
    y: margin,
    width: A6_WIDTH_PT - margin * 2,
    height: A6_HEIGHT_PT - margin * 2,
    borderColor: hexToRgb(A6_CARD_COLORS.wax),
    borderWidth: 1,
    color: hexToRgb(A6_CARD_COLORS.white),
  });

  drawSeal(page, centerX, A6_HEIGHT_PT - SEAL_TOP_OFFSET);
  drawCentered(A6_CARD_COPY.brand, A6_HEIGHT_PT - 90, 13, fontSerifBold, A6_CARD_COLORS.wax);
  drawCentered(A6_CARD_COPY.title, A6_HEIGHT_PT - 112, 15, fontSerif, A6_CARD_COLORS.ink);

  // QR centralizado (base64 evita a checagem de Uint8Array entre realms)
  const pngImage = await pdfDoc.embedPng(pngBuffer.toString("base64"));
  const qrSize = 176;
  const qrY = (A6_HEIGHT_PT - qrSize) / 2 - 14;
  page.drawImage(pngImage, { x: centerX - qrSize / 2, y: qrY, width: qrSize, height: qrSize });

  drawCentered(A6_CARD_COPY.hint, qrY - 26, 10, fontSans, A6_CARD_COLORS.inkSoft);
  drawCentered(shortUrl, 44, 8.5, fontSans, A6_CARD_COLORS.inkSoft);
}
