import "server-only";
import { randomUUID } from "node:crypto";

export type UploadMediaKind = "PHOTO" | "AUDIO" | "VIDEO";

export const ALLOWED_PHOTO_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export const ALLOWED_AUDIO_MIMES = [
  "audio/mpeg",
  "audio/mp4",
  "audio/webm",
  "audio/ogg",
  "audio/wav",
] as const;

export const ALLOWED_VIDEO_MIMES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export const ALLOWED_MIMES_BY_KIND: Record<UploadMediaKind, readonly string[]> =
  {
    PHOTO: ALLOWED_PHOTO_MIMES,
    AUDIO: ALLOWED_AUDIO_MIMES,
    VIDEO: ALLOWED_VIDEO_MIMES,
  };

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_AUDIO_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export const MAX_BYTES_BY_KIND: Record<UploadMediaKind, number> = {
  PHOTO: MAX_PHOTO_BYTES,
  AUDIO: MAX_AUDIO_BYTES,
  VIDEO: MAX_VIDEO_BYTES,
};

const MIME_TO_EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

const SAFE_STORY_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export interface UploadUrlParams {
  storyId: string;
  kind: UploadMediaKind;
  mimeType: string;
  sizeBytes: number;
}

export interface UploadUrlResult {
  uploadUrl: string;
  storageKey: string;
  requiredHeaders: Record<string, string>;
}

export interface StorageAdapter {
  createUploadUrl(params: UploadUrlParams): Promise<UploadUrlResult>;
  getPublicUrl(storageKey: string): string;
  getSignedReadUrl(storageKey: string, ttlSeconds: number): Promise<string>;
  delete(storageKey: string): Promise<void>;
}

export class UploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadValidationError";
  }
}

export function normalizeMimeType(mimeType: string): string {
  const base = mimeType.split(";")[0] ?? "";
  return base.trim().toLowerCase();
}

/**
 * Validates storyId, media kind, MIME type, and file size before issuing a
 * presigned upload URL. Shared across all StorageAdapter implementations.
 */
export function validateUploadParams(params: UploadUrlParams): void {
  if (!params.storyId || !SAFE_STORY_ID_REGEX.test(params.storyId)) {
    throw new UploadValidationError("Invalid storyId for storage upload");
  }

  const allowedMimes = ALLOWED_MIMES_BY_KIND[params.kind];
  const maxBytes = MAX_BYTES_BY_KIND[params.kind];
  if (!allowedMimes || !maxBytes) {
    throw new UploadValidationError(
      `Unsupported media kind: ${String(params.kind)}`
    );
  }

  const normalizedMime = normalizeMimeType(params.mimeType);
  if (!allowedMimes.includes(normalizedMime)) {
    throw new UploadValidationError(
      `Unsupported MIME type "${params.mimeType}" for ${params.kind}`
    );
  }

  if (
    !Number.isFinite(params.sizeBytes) ||
    params.sizeBytes <= 0 ||
    params.sizeBytes > maxBytes
  ) {
    throw new UploadValidationError(
      `File size ${params.sizeBytes} bytes is out of bounds for ${params.kind} (max ${maxBytes} bytes)`
    );
  }
}

/**
 * Generates a non-guessable UUID-based storage key scoped to a story and kind.
 */
export function generateStorageKey(
  storyId: string,
  kind: UploadMediaKind,
  mimeType: string
): string {
  const normalizedMime = normalizeMimeType(mimeType);
  const ext = MIME_TO_EXTENSION[normalizedMime] ?? "bin";
  return `stories/${storyId}/${kind.toLowerCase()}/${randomUUID()}.${ext}`;
}
