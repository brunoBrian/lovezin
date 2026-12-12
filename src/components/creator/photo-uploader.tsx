"use client";

import Image from "next/image";
import { RotateCw, Upload, AlertTriangle, Check, X } from "lucide-react";
import { startTransition, useId, useRef, useState } from "react";
import {
  registerMediaAction,
  requestUploadUrlAction,
  type MediaRole,
} from "@/actions/story";

export const MIN_RECOMMENDED_WIDTH = 800;
export const LOW_LUMINANCE_THRESHOLD = 55;
export const MAX_OUTPUT_DIMENSION = 1600;

export type CropAspect = "original" | "4:3" | "1:1" | "16:9";
export type RotationDegrees = 0 | 90 | 180 | 270;

export interface PhotoQualityResult {
  lowResolution: boolean;
  darkImage: boolean;
  warnings: string[];
}

export interface ImageAnalysisResult {
  width: number;
  height: number;
  avgLuminance: number | null;
  previewUrl: string;
}

export interface ProcessedImageResult {
  blob: Blob;
  width: number;
  height: number;
}

export interface UploadedPhoto {
  mediaId: string;
  url: string;
  storageKey: string;
  width: number;
  height: number;
}

export interface PhotoUploaderProps {
  storyId: string;
  role: Extract<MediaRole, "GALLERY" | "MOMENT">;
  momentId?: string;
  multiple?: boolean;
  disabled?: boolean;
  label?: string;
  /** Max number of files to accept in a single selection (extras are silently truncated). */
  maxFiles?: number;
  onUploaded?: (photo: UploadedPhoto) => void;
  /** Optional override for image analysis (useful for testing in non-canvas environments). */
  analyzeImage?: (file: File) => Promise<ImageAnalysisResult>;
  /** Optional override for client-side crop/rotate/compress processing. */
  processImage?: (
    file: File,
    options: { rotation: RotationDegrees; aspect: CropAspect }
  ) => Promise<ProcessedImageResult>;
}

/**
 * Pure helper that evaluates image dimensions and average luminance (0–255)
 * and returns gentle, non-blocking quality warnings.
 */
export function analyzeImageQuality(metrics: {
  width: number;
  height: number;
  avgLuminance?: number | null;
}): PhotoQualityResult {
  const warnings: string[] = [];
  const lowResolution = metrics.width > 0 && metrics.width < MIN_RECOMMENDED_WIDTH;
  const darkImage =
    typeof metrics.avgLuminance === "number" &&
    !Number.isNaN(metrics.avgLuminance) &&
    metrics.avgLuminance < LOW_LUMINANCE_THRESHOLD;

  if (lowResolution) {
    warnings.push(
      `Foto com baixa resolução (${metrics.width}px). Para melhor nitidez, prefira fotos com pelo menos ${MIN_RECOMMENDED_WIDTH}px de largura.`
    );
  }
  if (darkImage) {
    warnings.push(
      "Foto um pouco escura. Se possível, escolha uma foto mais iluminada para destacar melhor na página."
    );
  }

  return { lowResolution, darkImage, warnings };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    img.src = src;
  });
}

async function defaultAnalyzeImage(file: File): Promise<ImageAnalysisResult> {
  const previewUrl = URL.createObjectURL(file);
  const img = await loadImageElement(previewUrl);
  let avgLuminance: number | null = null;

  try {
    const sampleSize = 64;
    const canvas = document.createElement("canvas");
    canvas.width = sampleSize;
    canvas.height = sampleSize;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
      const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);
      let total = 0;
      const pixels = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        total += 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!;
      }
      avgLuminance = pixels > 0 ? total / pixels : null;
    }
  } catch {
    avgLuminance = null;
  }

  return {
    width: img.naturalWidth,
    height: img.naturalHeight,
    avgLuminance,
    previewUrl,
  };
}

function getAspectRatioValue(aspect: CropAspect): number | null {
  switch (aspect) {
    case "4:3":
      return 4 / 3;
    case "1:1":
      return 1;
    case "16:9":
      return 16 / 9;
    default:
      return null;
  }
}

async function defaultProcessImage(
  file: File,
  options: { rotation: RotationDegrees; aspect: CropAspect }
): Promise<ProcessedImageResult> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const isQuarterTurn = options.rotation === 90 || options.rotation === 270;
    const rotatedWidth = isQuarterTurn ? img.naturalHeight : img.naturalWidth;
    const rotatedHeight = isQuarterTurn ? img.naturalWidth : img.naturalHeight;

    // 1. Render rotated image onto an intermediate canvas
    const rotCanvas = document.createElement("canvas");
    rotCanvas.width = rotatedWidth;
    rotCanvas.height = rotatedHeight;
    const rotCtx = rotCanvas.getContext("2d");
    if (!rotCtx) {
      throw new Error("Canvas não disponível neste navegador.");
    }
    rotCtx.translate(rotatedWidth / 2, rotatedHeight / 2);
    rotCtx.rotate((options.rotation * Math.PI) / 180);
    rotCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

    // 2. Compute center crop for chosen aspect ratio
    const targetRatio = getAspectRatioValue(options.aspect);
    let cropX = 0;
    let cropY = 0;
    let cropW = rotatedWidth;
    let cropH = rotatedHeight;

    if (targetRatio !== null) {
      const currentRatio = rotatedWidth / rotatedHeight;
      if (currentRatio > targetRatio) {
        cropW = Math.round(rotatedHeight * targetRatio);
        cropX = Math.round((rotatedWidth - cropW) / 2);
      } else if (currentRatio < targetRatio) {
        cropH = Math.round(rotatedWidth / targetRatio);
        cropY = Math.round((rotatedHeight - cropH) / 2);
      }
    }

    // 3. Scale down so longest side <= MAX_OUTPUT_DIMENSION (1600px)
    const longest = Math.max(cropW, cropH);
    const scale = longest > MAX_OUTPUT_DIMENSION ? MAX_OUTPUT_DIMENSION / longest : 1;
    const outW = Math.max(1, Math.round(cropW * scale));
    const outH = Math.max(1, Math.round(cropH * scale));

    const outCanvas = document.createElement("canvas");
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) {
      throw new Error("Canvas não disponível neste navegador.");
    }
    outCtx.drawImage(rotCanvas, cropX, cropY, cropW, cropH, 0, 0, outW, outH);

    const blob = await new Promise<Blob>((resolve, reject) => {
      outCanvas.toBlob(
        (webpBlob) => {
          if (webpBlob) {
            resolve(webpBlob);
            return;
          }
          outCanvas.toBlob(
            (jpegBlob) => {
              if (jpegBlob) {
                resolve(jpegBlob);
              } else {
                reject(new Error("Falha ao comprimir a imagem."));
              }
            },
            "image/jpeg",
            0.85
          );
        },
        "image/webp",
        0.85
      );
    });

    return { blob, width: outW, height: outH };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface BatchPhotoItem {
  id: string;
  file: File;
  previewUrl: string;
  warnings: string[];
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
}

const ASPECT_OPTIONS: { value: CropAspect; label: string }[] = [
  { value: "original", label: "Original" },
  { value: "4:3", label: "4:3" },
  { value: "1:1", label: "Quadrada" },
  { value: "16:9", label: "16:9" },
];

export function PhotoUploader({
  storyId,
  role,
  momentId,
  multiple = false,
  disabled = false,
  label = "Escolher foto",
  maxFiles,
  onUploaded,
  analyzeImage = defaultAnalyzeImage,
  processImage = defaultProcessImage,
}: PhotoUploaderProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [batchItems, setBatchItems] = useState<BatchPhotoItem[]>([]);
  const [rotation, setRotation] = useState<RotationDegrees>(0);
  const [aspect, setAspect] = useState<CropAspect>("4:3");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  function revokePreview(url: string | null | undefined) {
    if (
      url &&
      url.startsWith("blob:") &&
      typeof URL.revokeObjectURL === "function"
    ) {
      URL.revokeObjectURL(url);
    }
  }

  async function uploadSinglePhoto(
    file: File,
    currentPreviewUrl: string | null,
    options: { rotation: RotationDegrees; aspect: CropAspect }
  ): Promise<UploadedPhoto> {
    const processed = await processImage(file, options);
    const mimeType = processed.blob.type || "image/webp";

    const urlResult = await requestUploadUrlAction(storyId, {
      mimeType,
      sizeBytes: processed.blob.size,
      role,
      ...(momentId ? { momentId } : {}),
    });

    if (!urlResult.ok) {
      throw new Error(urlResult.error);
    }

    const { uploadUrl, storageKey, requiredHeaders } = urlResult.data;

    const putResponse = await fetch(uploadUrl, {
      method: "PUT",
      headers: requiredHeaders,
      body: processed.blob,
    });

    if (!putResponse.ok) {
      throw new Error("Falha ao enviar a foto para o armazenamento.");
    }

    const regResult = await registerMediaAction(storyId, {
      storageKey,
      kind: "PHOTO",
      mimeType,
      sizeBytes: processed.blob.size,
      role,
      momentId: momentId ?? null,
      width: processed.width,
      height: processed.height,
    });

    if (!regResult.ok) {
      throw new Error(regResult.error);
    }

    let uploadedUrl = currentPreviewUrl ?? "";
    if (typeof URL.createObjectURL === "function") {
      try {
        uploadedUrl = URL.createObjectURL(processed.blob);
      } catch {
        uploadedUrl = currentPreviewUrl ?? "";
      }
    }
    if (currentPreviewUrl && currentPreviewUrl !== uploadedUrl) {
      revokePreview(currentPreviewUrl);
    }

    return {
      mediaId: regResult.data.mediaId,
      url: uploadedUrl,
      storageKey,
      width: processed.width,
      height: processed.height,
    };
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    let files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    if (maxFiles != null && maxFiles > 0) {
      files = files.slice(0, maxFiles);
    }

    setError(null);
    setSuccessMessage(null);

    try {
      if (multiple && files.length > 1) {
        // Deduplicate by file name + size
        const seen = new Set<string>();
        const uniqueFiles: File[] = [];
        for (const file of files) {
          const fingerprint = `${file.name}::${file.size}`;
          if (!seen.has(fingerprint)) {
            seen.add(fingerprint);
            uniqueFiles.push(file);
          }
        }
        const skipped = files.length - uniqueFiles.length;

        const analyzed = await Promise.all(
          uniqueFiles.map(async (file, index) => {
            const analysis = await analyzeImage(file);
            const quality = analyzeImageQuality({
              width: analysis.width,
              height: analysis.height,
              avgLuminance: analysis.avgLuminance,
            });
            return {
              id: `${file.name}-${file.size}-${index}-${Date.now()}`,
              file,
              previewUrl: analysis.previewUrl,
              warnings: quality.warnings,
              status: "pending" as const,
            };
          })
        );

        if (skipped > 0) {
          setSuccessMessage(
            `${skipped} ${skipped === 1 ? "foto duplicada removida" : "fotos duplicadas removidas"} da seleção.`
          );
        }

        revokePreview(previewUrl);
        batchItems.forEach((item) => revokePreview(item.previewUrl));

        startTransition(() => {
          setSelectedFile(null);
          setPreviewUrl(null);
          setBatchItems(analyzed);
          setRotation(0);
          setAspect("4:3");
          setWarnings([]);
        });
        return;
      }

      const file = files[0]!;
      const analysis = await analyzeImage(file);
      const quality = analyzeImageQuality({
        width: analysis.width,
        height: analysis.height,
        avgLuminance: analysis.avgLuminance,
      });

      batchItems.forEach((item) => revokePreview(item.previewUrl));

      startTransition(() => {
        setBatchItems([]);
        setSelectedFile(file);
        setPreviewUrl(analysis.previewUrl);
        setRotation(0);
        setAspect("4:3");
        setWarnings(quality.warnings);
      });
    } catch (err) {
      startTransition(() => {
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar a foto selecionada."
        );
      });
    }
  }

  function handleRotate() {
    startTransition(() => {
      setRotation((prev) => (((prev + 90) % 360) as RotationDegrees));
    });
  }

  function handleCancel() {
    revokePreview(previewUrl);
    batchItems.forEach((item) => revokePreview(item.previewUrl));
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    startTransition(() => {
      setSelectedFile(null);
      setPreviewUrl(null);
      setBatchItems([]);
      setRotation(0);
      setWarnings([]);
      setError(null);
    });
  }

  function handleRemoveBatchItem(id: string) {
    const target = batchItems.find((item) => item.id === id);
    revokePreview(target?.previewUrl);
    const next = batchItems.filter((item) => item.id !== id);
    if (next.length === 0 && fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    startTransition(() => {
      setBatchItems(next);
    });
  }

  async function handleUpload() {
    if (!selectedFile || uploading || disabled) return;
    setUploading(true);
    setError(null);

    try {
      const uploaded = await uploadSinglePhoto(selectedFile, previewUrl, {
        rotation,
        aspect,
      });
      onUploaded?.(uploaded);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      startTransition(() => {
        setSelectedFile(null);
        setPreviewUrl(null);
        setWarnings([]);
        setUploading(false);
        setSuccessMessage("Foto enviada com sucesso.");
      });
    } catch (err) {
      startTransition(() => {
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível enviar a foto. Tente novamente."
        );
        setUploading(false);
      });
    }
  }

  async function handleBatchUpload() {
    const pending = batchItems.filter((item) => item.status !== "done");
    if (pending.length === 0 || uploading || disabled) return;

    setUploading(true);
    setError(null);

    let successCount = 0;
    let firstError: string | null = null;

    for (const item of pending) {
      startTransition(() => {
        setBatchItems((prev) =>
          prev.map((entry) =>
            entry.id === item.id
              ? { ...entry, status: "uploading", error: undefined }
              : entry
          )
        );
      });

      try {
        const uploaded = await uploadSinglePhoto(item.file, item.previewUrl, {
          rotation: 0,
          aspect: "original",
        });
        onUploaded?.(uploaded);
        successCount += 1;

        startTransition(() => {
          setBatchItems((prev) =>
            prev.map((entry) =>
              entry.id === item.id ? { ...entry, status: "done" } : entry
            )
          );
        });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Não foi possível enviar esta foto.";
        if (!firstError) firstError = message;

        startTransition(() => {
          setBatchItems((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? { ...entry, status: "error", error: message }
                : entry
            )
          );
        });
      }
    }

    if (firstError) {
      startTransition(() => {
        setError(firstError);
        setUploading(false);
      });
      return;
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    startTransition(() => {
      setBatchItems([]);
      setUploading(false);
      setSuccessMessage(
        successCount === 1
          ? "Foto enviada com sucesso."
          : `${successCount} fotos enviadas com sucesso.`
      );
    });
  }

  const remainingBatchCount = batchItems.filter(
    (item) => item.status !== "done"
  ).length;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-neutral-200 bg-neutral-50/70 p-4">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm font-medium text-neutral-800 shadow-xs transition hover:bg-neutral-100"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>{label}</span>
        </label>
        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          multiple={multiple}
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          disabled={disabled || uploading}
          onChange={handleFileChange}
          className="sr-only"
        />
        {successMessage ? (
          <span
            role="status"
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {successMessage}
          </span>
        ) : null}
      </div>

      {previewUrl ? (
        <div className="flex flex-col gap-3">
          <div className="relative mx-auto aspect-[4/3] w-full max-w-sm overflow-hidden rounded-md border border-neutral-200 bg-neutral-900/5">
            <Image
              src={previewUrl}
              alt="Pré-visualização da foto selecionada"
              fill
              unoptimized
              sizes="384px"
              className="object-contain transition-transform"
              style={{ transform: `rotate(${rotation}deg)` }}
            />
          </div>

          {warnings.length > 0 ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-col gap-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
            >
              {warnings.map((warning) => (
                <p key={warning} className="flex items-start gap-2">
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <span>{warning}</span>
                </p>
              ))}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Proporção de corte">
              {ASPECT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => startTransition(() => setAspect(opt.value))}
                  aria-pressed={aspect === opt.value}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    aspect === opt.value
                      ? "bg-neutral-900 text-white"
                      : "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleRotate}
              aria-label="Girar 90 graus"
              className="inline-flex items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              Girar 90°
            </button>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleCancel}
              disabled={uploading}
              className="inline-flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading || disabled}
              className="inline-flex items-center gap-1.5 rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {uploading ? "Enviando..." : "Enviar foto"}
            </button>
          </div>
        </div>
      ) : null}

      {batchItems.length > 0 ? (
        <div className="flex flex-col gap-3">
          <ul
            aria-label="Fotos selecionadas para envio"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3"
          >
            {batchItems.map((item) => (
              <li
                key={item.id}
                className="relative flex flex-col gap-1.5 rounded-md border border-neutral-200 bg-white p-2"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded bg-neutral-900/5">
                  <Image
                    src={item.previewUrl}
                    alt={item.file.name}
                    fill
                    unoptimized
                    sizes="200px"
                    className="object-cover"
                  />
                  {!uploading && item.status !== "done" ? (
                    <button
                      type="button"
                      aria-label={`Remover ${item.file.name} da fila`}
                      onClick={() => handleRemoveBatchItem(item.id)}
                      className="absolute right-1 top-1 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-neutral-700 shadow-xs hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-1"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
                <span className="truncate text-[11px] font-medium text-neutral-700">
                  {item.file.name}
                </span>
                {item.status === "uploading" ? (
                  <span className="text-[11px] text-neutral-500">
                    Enviando...
                  </span>
                ) : item.status === "done" ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Enviada
                  </span>
                ) : item.status === "error" ? (
                  <span className="text-[11px] text-red-700">
                    {item.error ?? "Erro no envio"}
                  </span>
                ) : item.warnings.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-amber-700">
                    <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                    Qualidade baixa
                  </span>
                ) : null}
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleCancel}
              disabled={uploading}
              className="inline-flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleBatchUpload}
              disabled={uploading || disabled || remainingBatchCount === 0}
              className="inline-flex items-center gap-1.5 rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {uploading
                ? "Enviando..."
                : `Enviar ${remainingBatchCount} ${remainingBatchCount === 1 ? "foto" : "fotos"}`}
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
