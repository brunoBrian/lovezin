"use client";

import { Play } from "lucide-react";
import Image from "next/image";
import { startTransition, useState } from "react";
import {
  getYoutubeEmbedUrl,
  getYoutubeThumbnailUrl,
  parseYoutubeVideoId,
} from "@/lib/youtube";

export interface YoutubeMusicFacadeProps {
  url: string;
  title?: string;
}

/**
 * Click-to-play YouTube music facade.
 * Renders a lightweight thumbnail + accessible button on initial load (zero
 * iframe / zero autoplay). Only mounts the `youtube-nocookie.com` iframe after
 * an explicit user click.
 */
export function YoutubeMusicFacade({
  url,
  title = "Nossa música no YouTube",
}: YoutubeMusicFacadeProps) {
  const videoId = parseYoutubeVideoId(url);
  const [isPlaying, setIsPlaying] = useState(false);

  if (!videoId) {
    return null;
  }

  const handlePlay = () => {
    startTransition(() => {
      setIsPlaying(true);
    });
  };

  return (
    <section
      aria-label="Trilha sonora da história"
      className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] shadow-sm"
    >
      {isPlaying ? (
        <div className="relative aspect-video w-full">
          <iframe
            src={getYoutubeEmbedUrl(videoId)}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        </div>
      ) : (
        <div className="relative aspect-video w-full overflow-hidden">
          <Image
            src={getYoutubeThumbnailUrl(videoId)}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, 640px"
            className="object-cover"
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-4">
            <button
              type="button"
              onClick={handlePlay}
              aria-label="Tocar nossa música"
              className="inline-flex items-center gap-2.5 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent-fg)] shadow-lg transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Tocar nossa música</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
