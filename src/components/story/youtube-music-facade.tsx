"use client";

import { Music, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getYoutubeEmbedUrl,
  parseYoutubeVideoId,
} from "@/lib/youtube";

export interface YoutubeMusicFacadeProps {
  url: string;
  title?: string;
  /** Compact mode shows a small bar instead of a full player. */
  compact?: boolean;
}

/**
 * YouTube music player that auto-loads the iframe for autoplay.
 * Shows a compact bar with play/pause or a full player depending on the mode.
 */
export function YoutubeMusicFacade({
  url,
  title = "Nossa música no YouTube",
  compact = false,
}: YoutubeMusicFacadeProps) {
  const videoId = parseYoutubeVideoId(url);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);

  const togglePlayback = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow) return;

    if (isPlaying) {
      iframe.contentWindow.postMessage(
        JSON.stringify({ event: "command", func: "pauseVideo" }),
        "*"
      );
      setIsPlaying(false);
    } else {
      iframe.contentWindow.postMessage(
        JSON.stringify({ event: "command", func: "playVideo" }),
        "*"
      );
      setIsPlaying(true);
    }
  }, [isPlaying]);

  useEffect(() => {
    function handleMessage(e: MessageEvent) {
      if (
        typeof e.origin === "string" &&
        !e.origin.includes("youtube")
      ) {
        return;
      }
      try {
        const data =
          typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (data?.event === "onStateChange") {
          // YouTube states: 1 = playing, 2 = paused, 0 = ended
          setIsPlaying(data.info === 1);
        }
      } catch {
        // Ignore non-JSON messages
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  if (!videoId) {
    return null;
  }

  const embedUrl = getYoutubeEmbedUrl(videoId);

  if (compact) {
    return (
      <section
        aria-label="Trilha sonora"
        className="overflow-hidden rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] shadow-sm"
      >
        <div className="flex items-center gap-3 px-5 py-3">
          <button
            type="button"
            onClick={togglePlayback}
            aria-label={isPlaying ? "Pausar trilha sonora" : "Tocar trilha sonora"}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] transition hover:opacity-90"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
            ) : (
              <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
            )}
          </button>
          <span className="flex min-w-0 flex-col">
            <span className="text-sm font-semibold">Trilha sonora</span>
            <span className="truncate text-xs text-[var(--fg-muted)]">
              {isPlaying ? "Tocando..." : "Pausado"}
            </span>
          </span>
          <Music
            className="ml-auto h-4 w-4 shrink-0 text-[var(--fg-muted)]"
            aria-hidden="true"
          />
        </div>
        {/* Hidden iframe for audio playback */}
        <iframe
          ref={iframeRef}
          src={embedUrl}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          className="h-0 w-0 border-0"
          aria-hidden="true"
        />
      </section>
    );
  }

  return (
    <section
      aria-label="Trilha sonora da história"
      className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] shadow-sm"
    >
      <div className="relative w-full" style={{ minHeight: "200px" }}>
        <iframe
          ref={iframeRef}
          src={embedUrl}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="h-full min-h-[200px] w-full border-0"
          style={{ aspectRatio: "16 / 9" }}
        />
      </div>
    </section>
  );
}
