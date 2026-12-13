import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { A6_CARD_COLORS, A6_CARD_COPY, generateQrAssets } from "./generate-a6";

describe("generateQrAssets", () => {
  it("generates shortUrl https://<domain>/q/<shortCode>, valid PNG buffer, and A6 PDF (297.64 x 419.53 pt)", async () => {
    const result = await generateQrAssets("abc123xy", "recordarme.com.br");

    expect(result.shortUrl).toBe("https://recordarme.com.br/q/abc123xy");

    // PNG signature: 89 50 4E 47 0D 0A 1A 0A
    expect(Buffer.isBuffer(result.pngBuffer)).toBe(true);
    expect(result.pngBuffer.subarray(0, 4)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47])
    );

    // PDF signature: %PDF-
    expect(Buffer.isBuffer(result.pdfA6Buffer)).toBe(true);
    expect(result.pdfA6Buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // A6 dimensions in PDF points: 297.64 x 419.53 pt
    const pdfDoc = await PDFDocument.load(result.pdfA6Buffer.toString("base64"));
    expect(pdfDoc.getPageCount()).toBe(1);
    const { width, height } = pdfDoc.getPage(0)!.getSize();
    expect(width).toBeCloseTo(297.64, 1);
    expect(height).toBeCloseTo(419.53, 1);
  });

  it("normalizes domain if protocol or trailing slash is provided", async () => {
    const result = await generateQrAssets("z9y8x7w6", "https://recordarme.com.br/");
    expect(result.shortUrl).toBe("https://recordarme.com.br/q/z9y8x7w6");
  });

  it("uses the brand copy and colors on the card", () => {
    expect(A6_CARD_COPY.title).toBe("Uma carta lacrada para você");
    expect(A6_CARD_COPY.brand).toBe("Recordarme");
    expect(A6_CARD_COLORS).toEqual({
      paper: "#F3EDE3",
      ink: "#1F2430",
      inkSoft: "#4A4F5C",
      wax: "#8B2635",
      white: "#FFFFFF",
    });
    const source = readFileSync(
      join(process.cwd(), "src/lib/qr/generate-a6.ts"),
      "utf8"
    );
    expect(source).not.toContain("0.706, 0.325, 0.035");
    expect(source).not.toContain("#1C1917");
  });
});
