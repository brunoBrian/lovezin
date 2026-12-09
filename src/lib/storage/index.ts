import "server-only";
import type { StorageAdapter } from "./adapter";
import { FirebaseStorageAdapter } from "./firebase-storage";

export {
  ALLOWED_AUDIO_MIMES,
  ALLOWED_MIMES_BY_KIND,
  ALLOWED_PHOTO_MIMES,
  ALLOWED_VIDEO_MIMES,
  MAX_AUDIO_BYTES,
  MAX_BYTES_BY_KIND,
  MAX_PHOTO_BYTES,
  MAX_VIDEO_BYTES,
  UploadValidationError,
  generateStorageKey,
  normalizeMimeType,
  validateUploadParams,
  type StorageAdapter,
  type UploadMediaKind,
  type UploadUrlParams,
  type UploadUrlResult,
} from "./adapter";
export {
  FirebaseStorageAdapter,
  type FirebaseBucketLike,
  type FirebaseFileLike,
} from "./firebase-storage";

let storageInstance: StorageAdapter | undefined;

/**
 * Returns the active StorageAdapter singleton (currently Firebase Storage).
 */
export function getStorage(): StorageAdapter {
  if (!storageInstance) {
    storageInstance = new FirebaseStorageAdapter();
  }
  return storageInstance;
}
