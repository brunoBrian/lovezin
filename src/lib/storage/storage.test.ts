import { describe, expect, it, vi } from "vitest";
import {
  ALLOWED_PHOTO_MIMES,
  MAX_PHOTO_BYTES,
  UploadValidationError,
  validateUploadParams,
} from "./adapter";
import { FirebaseStorageAdapter, type FirebaseBucketLike } from "./firebase-storage";

const UUID_REGEX =
  /[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i;

function createMockBucket() {
  const getSignedUrl = vi.fn().mockResolvedValue(["https://storage.example/signed"]);
  const deleteFile = vi.fn().mockResolvedValue([{}]);
  const file = vi.fn().mockReturnValue({
    getSignedUrl,
    delete: deleteFile,
  });

  const bucket: FirebaseBucketLike = {
    name: "recordarme-test-bucket",
    file,
  };

  return { bucket, file, getSignedUrl, deleteFile };
}

describe("StorageAdapter validation & FirebaseStorageAdapter", () => {
  it("exposes expected photo MIME and size constants", () => {
    expect(MAX_PHOTO_BYTES).toBe(10 * 1024 * 1024);
    expect(ALLOWED_PHOTO_MIMES).toContain("image/jpeg");
    expect(ALLOWED_PHOTO_MIMES).toContain("image/png");
    expect(ALLOWED_PHOTO_MIMES).toContain("image/webp");
  });

  it("rejects invalid MIME types before calling storage", async () => {
    const { bucket, file } = createMockBucket();
    const adapter = new FirebaseStorageAdapter(bucket);

    await expect(
      adapter.createUploadUrl({
        storyId: "story_123",
        kind: "PHOTO",
        mimeType: "application/javascript",
        sizeBytes: 1024,
      })
    ).rejects.toThrow(UploadValidationError);

    expect(file).not.toHaveBeenCalled();
  });

  it("rejects files exceeding the maximum allowed size (e.g. > 10 MB for photo)", async () => {
    const { bucket, file } = createMockBucket();
    const adapter = new FirebaseStorageAdapter(bucket);

    await expect(
      adapter.createUploadUrl({
        storyId: "story_123",
        kind: "PHOTO",
        mimeType: "image/jpeg",
        sizeBytes: MAX_PHOTO_BYTES + 1,
      })
    ).rejects.toThrow(UploadValidationError);

    expect(() =>
      validateUploadParams({
        storyId: "story_123",
        kind: "PHOTO",
        mimeType: "image/jpeg",
        sizeBytes: 0,
      })
    ).toThrow(UploadValidationError);

    expect(file).not.toHaveBeenCalled();
  });

  it("returns a non-guessable UUID storageKey and a v4 write signed URL for valid uploads", async () => {
    const { bucket, file, getSignedUrl } = createMockBucket();
    const adapter = new FirebaseStorageAdapter(bucket);

    const first = await adapter.createUploadUrl({
      storyId: "story_123",
      kind: "PHOTO",
      mimeType: "image/webp",
      sizeBytes: 2 * 1024 * 1024,
    });

    const second = await adapter.createUploadUrl({
      storyId: "story_123",
      kind: "PHOTO",
      mimeType: "image/webp",
      sizeBytes: 2 * 1024 * 1024,
    });

    expect(first.uploadUrl).toBe("https://storage.example/signed");
    expect(first.storageKey).toMatch(/^stories\/story_123\/photo\/.+\.webp$/);
    expect(first.storageKey).toMatch(UUID_REGEX);
    expect(first.storageKey).not.toBe(second.storageKey);
    expect(first.requiredHeaders).toEqual({
      "Content-Type": "image/webp",
      "x-goog-content-length-range": `1,${MAX_PHOTO_BYTES}`,
    });

    expect(file).toHaveBeenCalledWith(first.storageKey);
    expect(getSignedUrl).toHaveBeenCalledWith(
      expect.objectContaining({
        version: "v4",
        action: "write",
        contentType: "image/webp",
        extensionHeaders: {
          "x-goog-content-length-range": `1,${MAX_PHOTO_BYTES}`,
        },
      })
    );
  });

  it("supports getPublicUrl, getSignedReadUrl, and delete", async () => {
    const { bucket, file, getSignedUrl, deleteFile } = createMockBucket();
    const adapter = new FirebaseStorageAdapter(bucket);
    const key = "stories/story_123/photo/550e8400-e29b-41d4-a716-446655440000.jpg";

    expect(adapter.getPublicUrl(key)).toBe(
      `https://storage.googleapis.com/recordarme-test-bucket/${key}`
    );

    const readUrl = await adapter.getSignedReadUrl(key, 300);
    expect(readUrl).toBe("https://storage.example/signed");
    expect(getSignedUrl).toHaveBeenCalledWith(
      expect.objectContaining({
        version: "v4",
        action: "read",
      })
    );

    await adapter.delete(key);
    expect(file).toHaveBeenCalledWith(key);
    expect(deleteFile).toHaveBeenCalledWith({ ignoreNotFound: true });
  });
});
