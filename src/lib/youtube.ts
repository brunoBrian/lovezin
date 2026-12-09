const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_STANDARD_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

const YOUTUBE_SHORT_HOSTS = new Set(["youtu.be", "www.youtu.be"]);

/**
 * Extracts a validated 11-character YouTube video ID from a supported YouTube
 * URL (`youtube.com/watch?v=...`, `youtu.be/...`, `youtube.com/shorts/...`,
 * `/embed/...`, `/live/...`, `/v/...`). Returns `null` for any invalid,
 * non-YouTube, or non-HTTP(S) input.
 */
export function parseYoutubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split("/").filter(Boolean);
  let candidate: string | null = null;

  if (YOUTUBE_SHORT_HOSTS.has(host)) {
    candidate = segments[0] ?? null;
  } else if (YOUTUBE_STANDARD_HOSTS.has(host)) {
    if (segments[0] === "watch" || segments.length === 0) {
      candidate = parsed.searchParams.get("v");
    } else if (
      segments[0] === "shorts" ||
      segments[0] === "embed" ||
      segments[0] === "live" ||
      segments[0] === "v"
    ) {
      candidate = segments[1] ?? null;
    }
  } else {
    return null;
  }

  if (!candidate || !YOUTUBE_VIDEO_ID_REGEX.test(candidate)) {
    return null;
  }

  return candidate;
}

/**
 * Returns the privacy-enhanced YouTube embed URL with autoplay enabled
 * and JS API for play/pause control via postMessage.
 */
export function getYoutubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&enablejsapi=1&origin=${typeof window !== "undefined" ? window.location.origin : ""}`;
}

/**
 * Returns the standard YouTube thumbnail URL for a validated video ID.
 */
export function getYoutubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
