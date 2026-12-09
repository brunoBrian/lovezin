import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getStorage as getAdminStorage } from "firebase-admin/storage";
import {
  MAX_BYTES_BY_KIND,
  generateStorageKey,
  normalizeMimeType,
  validateUploadParams,
  type StorageAdapter,
  type UploadUrlParams,
  type UploadUrlResult,
} from "./adapter";

const UPLOAD_URL_TTL_MS = 15 * 60 * 1000; // 15 minutes

export interface FirebaseFileLike {
  getSignedUrl(config: {
    version: "v2" | "v4";
    action: "read" | "write";
    expires: number;
    contentType?: string;
    extensionHeaders?: Record<string, string>;
  }): Promise<[string]>;
  delete(options?: { ignoreNotFound?: boolean }): Promise<unknown>;
}

export interface FirebaseBucketLike {
  name: string;
  file(name: string): FirebaseFileLike;
}

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(`${name} environment variable is required`);
  }
  return value;
}

function getDefaultFirebaseBucket(): FirebaseBucketLike {
  if (getApps().length === 0) {
    const projectId = getRequiredEnv("FIREBASE_PROJECT_ID");
    const clientEmail = getRequiredEnv("FIREBASE_CLIENT_EMAIL");
    const privateKey = getRequiredEnv("FIREBASE_PRIVATE_KEY").replace(
      /\\n/g,
      "\n"
    );
    const storageBucket = getRequiredEnv("FIREBASE_STORAGE_BUCKET");

    initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      storageBucket,
    });
  }

  const bucketName = getRequiredEnv("FIREBASE_STORAGE_BUCKET");
  return getAdminStorage().bucket(bucketName) as unknown as FirebaseBucketLike;
}

export class FirebaseStorageAdapter implements StorageAdapter {
  private bucketInstance: FirebaseBucketLike | undefined;

  constructor(bucket?: FirebaseBucketLike) {
    this.bucketInstance = bucket;
  }

  private getBucket(): FirebaseBucketLike {
    if (!this.bucketInstance) {
      this.bucketInstance = getDefaultFirebaseBucket();
    }
    return this.bucketInstance;
  }

  async createUploadUrl(params: UploadUrlParams): Promise<UploadUrlResult> {
    validateUploadParams(params);

    const storageKey = generateStorageKey(
      params.storyId,
      params.kind,
      params.mimeType
    );
    const contentType = normalizeMimeType(params.mimeType);
    const maxBytes = MAX_BYTES_BY_KIND[params.kind];
    const contentLengthRange = `1,${maxBytes}`;
    const extensionHeaders = {
      "x-goog-content-length-range": contentLengthRange,
    };

    const bucket = this.getBucket();
    const [uploadUrl] = await bucket.file(storageKey).getSignedUrl({
      version: "v4",
      action: "write",
      expires: Date.now() + UPLOAD_URL_TTL_MS,
      contentType,
      extensionHeaders,
    });

    return {
      uploadUrl,
      storageKey,
      requiredHeaders: {
        "Content-Type": contentType,
        "x-goog-content-length-range": contentLengthRange,
      },
    };
  }

  getPublicUrl(storageKey: string): string {
    const bucket = this.getBucket();
    const encodedKey = storageKey
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
    return `https://storage.googleapis.com/${bucket.name}/${encodedKey}`;
  }

  async getSignedReadUrl(
    storageKey: string,
    ttlSeconds: number
  ): Promise<string> {
    if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) {
      throw new Error("ttlSeconds must be a positive number");
    }

    const bucket = this.getBucket();
    // Use V2 signed URLs for reads — no 7-day cap, so media links stay valid
    // as long as the TTL allows.
    const [signedUrl] = await bucket.file(storageKey).getSignedUrl({
      version: "v2",
      action: "read",
      expires: Date.now() + ttlSeconds * 1000,
    });

    return signedUrl;
  }

  async delete(storageKey: string): Promise<void> {
    const bucket = this.getBucket();
    await bucket.file(storageKey).delete({ ignoreNotFound: true });
  }
}
