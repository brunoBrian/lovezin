interface ThemedAudioPlayerProps {
  src: string;
  label: string;
}

/**
 * Themed wrapper around the native <audio> element.
 * Uses browser-native controls for reliable playback across all devices
 * (custom JS players break on many mobile browsers due to autoplay
 * policies, CORS, codec, and range-request quirks).
 */
export function ThemedAudioPlayer({ src, label }: ThemedAudioPlayerProps) {
  return (
    <div className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2.5 shadow-sm">
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio
        controls
        preload="metadata"
        playsInline
        src={src}
        aria-label={label}
        className="w-full"
        style={{ height: "36px" }}
      />
    </div>
  );
}
