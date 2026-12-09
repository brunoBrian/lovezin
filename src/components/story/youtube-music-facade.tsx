"use client";

import { Music, Play } from "lucide-react";
import { useState } from "react";
import {
  getYoutubeEmbedUrl,
  getYoutubeThumbnailUrl,
  parseYoutubeVideoId,
} from "@/lib/youtube";

export interface YoutubeMusicFacadeProps {
  url: string;
  title?: string;
  compact?: boolean;
}

/**
 * YouTube music player with click-to-play facade.
 * User interaction before loading the iframe is required so browsers
 * allow autoplay with sound (autoplay without interaction is blocked).
 * After click, the full YouTube video is shown with controls.
 */
export function YoutubeMusicFacade({
  url,
  title = "Nossa música no YouTube",
  compact = false,
}: YoutubeMusicFacadeProps) {
  const videoId = parseYoutubeVideoId(url);
  const [loaded, setLoaded] = useState(false);

  if (!videoId) {
    return null;
  }

  const embedUrl = getYoutubeEmbedUrl(videoId);
  const thumbnailUrl = getYoutubeThumbnailUrl(videoId);

  if (compact) {
    if (loaded) {
      return (
        <section
          aria-label="Trilha sonora"
          className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] shadow-sm"
        >
          <iframe
            src={embedUrl}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="aspect-video w-full border-0"
          />
        </section>
      );
    }

    return (
      <section
        aria-label="Trilha sonora"
        className="overflow-hidden rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] shadow-sm"
      >
        <button
          type="button"
          onClick={() => setLoaded(true)}
          aria-label="Tocar nossa música"
          className="flex w-full items-center gap-3 px-5 py-3 transition hover:opacity-90"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)]">
            <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-col text-left">
            <span className="text-sm font-semibold">Trilha sonora</span>
            <span className="truncate text-xs text-[var(--fg-muted)]">
              Toque para ouvir
            </span>
          </span>
          <Music
            className="ml-auto h-4 w-4 shrink-0 text-[var(--fg-muted)]"
            aria-hidden="true"
          />
        </button>
      </section>
    );
  }

  // Full player mode
  if (loaded) {
    return (
      <section
        aria-label="Trilha sonora da história"
        className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] shadow-sm"
      >
        <iframe
          src={embedUrl}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="aspect-video w-full border-0"
        />
      </section>
    );
  }

  return (
    <section
      aria-label="Trilha sonora da história"
      className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] shadow-sm"
    >
      <button
        type="button"
        onClick={() => setLoaded(true)}
        aria-label="Tocar nossa música"
        className="group relative flex w-full items-center gap-4 p-4 text-left transition hover:bg-[var(--bg-elevated)]/80"
      >
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-black/10 sm:h-24 sm:w-24">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumbnailUrl}
            alt=""
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
            <Play
              className="h-8 w-8 text-white drop-shadow-md"
              aria-hidden="true"
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="font-[family-name:var(--font-display)] text-lg font-semibold">
            Nossa música
          </span>
          <span className="text-sm text-[var(--fg-muted)]">
            Toque para ouvir no YouTube
          </span>
        </div>
        <Music
          className="ml-auto h-5 w-5 shrink-0 text-[var(--fg-muted)] transition group-hover:text-[var(--accent)]"
          aria-hidden="true"
        />
      </button>
    </section>
  );
}
