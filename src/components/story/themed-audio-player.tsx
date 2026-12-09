"use client";

import { startTransition, useEffect, useRef, useState } from "react";

interface ThemedAudioPlayerProps {
  src: string;
  label: string;
}

/**
 * Themed wrapper around the native <audio> element.
 * Uses browser-native controls without fixed height clipping so iOS Safari's
 * ~54px controls render cleanly and reload reliably when signed URLs change.
 */
export function ThemedAudioPlayer({ src, label }: ThemedAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const prevSrcRef = useRef(src);
  const [playbackError, setPlaybackError] = useState(false);

  useEffect(() => {
    if (prevSrcRef.current === src) return;
    prevSrcRef.current = src;
    startTransition(() => setPlaybackError(false));
    const el = audioRef.current;
    if (el && typeof el.load === "function") {
      el.load();
    }
  }, [src]);

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2.5 shadow-sm">
      <audio
        ref={audioRef}
        controls
        preload="auto"
        playsInline
        src={src}
        aria-label={label}
        onError={() => startTransition(() => setPlaybackError(true))}
        onCanPlay={() => startTransition(() => setPlaybackError(false))}
        className="min-h-[44px] w-full"
      />
      {playbackError ? (
        <p role="alert" className="text-xs text-[var(--fg-muted)]">
          Não foi possível reproduzir este áudio neste dispositivo. Se foi
          gravado anteriormente em formato WebM, regrave o áudio para garantir
          compatibilidade com iPhone/iOS.
        </p>
      ) : null}
    </div>
  );
}
