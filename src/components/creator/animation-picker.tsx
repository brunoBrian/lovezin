"use client";

import {
  Check,
  Flame,
  Flower2,
  Heart,
  MoonStar,
  PartyPopper,
  Snowflake,
  Sparkles,
  Sun,
  Wand2,
} from "lucide-react";
import type { CSSProperties } from "react";
import { startTransition } from "react";
import {
  BACKGROUND_ANIMATION_OPTIONS,
  getTheme,
  type BackgroundAnimation,
  type ThemeId,
} from "@/themes";

export interface AnimationPickerProps {
  selectedThemeId: ThemeId;
  selectedAnimation: BackgroundAnimation | null;
  disabled?: boolean;
  onSelectAnimation: (animation: BackgroundAnimation | null) => void;
}

function AnimationOptionIcon({
  id,
  className,
}: {
  id: BackgroundAnimation | "auto";
  className?: string;
}) {
  switch (id) {
    case "auto":
      return <Wand2 className={className} aria-hidden="true" />;
    case "floating-hearts":
      return <Heart className={className} aria-hidden="true" />;
    case "falling-petals":
      return <Flower2 className={className} aria-hidden="true" />;
    case "golden-sparkles":
      return <Sparkles className={className} aria-hidden="true" />;
    case "soft-glow":
      return <Sun className={className} aria-hidden="true" />;
    case "starfield":
      return <MoonStar className={className} aria-hidden="true" />;
    case "snowfall":
      return <Snowflake className={className} aria-hidden="true" />;
    case "confetti-rain":
      return <PartyPopper className={className} aria-hidden="true" />;
    case "fireflies":
      return <Flame className={className} aria-hidden="true" />;
    default:
      return <Sparkles className={className} aria-hidden="true" />;
  }
}

export function AnimationPicker({
  selectedThemeId,
  selectedAnimation,
  disabled = false,
  onSelectAnimation,
}: AnimationPickerProps) {
  const theme = getTheme(selectedThemeId);

  function handleSelect(id: BackgroundAnimation | "auto") {
    if (disabled) return;
    startTransition(() => {
      onSelectAnimation(id === "auto" ? null : id);
    });
  }

  return (
    <div
      role="group"
      aria-label="Escolha a animação de fundo da história"
      className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
    >
      {BACKGROUND_ANIMATION_OPTIONS.map((option) => {
        const isSelected =
          option.id === "auto"
            ? selectedAnimation === null
            : selectedAnimation === option.id;
        const previewAnimation =
          option.id === "auto" ? theme.backgroundAnimation : option.id;

        return (
          <button
            key={option.id}
            type="button"
            disabled={disabled}
            aria-pressed={isSelected}
            onClick={() => handleSelect(option.id)}
            className={`group flex flex-col overflow-hidden rounded-xl border text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ${
              isSelected
                ? "border-neutral-900 bg-neutral-50 ring-2 ring-neutral-900"
                : "border-neutral-200 bg-white hover:border-neutral-400"
            } ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
          >
            {/* Live mini animated preview using the active theme's palette */}
            <div
              className="relative h-12 w-full overflow-hidden"
              data-color-scheme={theme.colorScheme}
              data-bg-animation={previewAnimation}
              style={{
                ...(theme.cssVars as CSSProperties),
                backgroundColor: theme.cssVars["--bg"],
                color: theme.cssVars["--fg"],
              }}
              aria-hidden="true"
            >
              <div className="relative z-10 flex h-full items-center justify-between px-3">
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-black/10 bg-white/80 text-neutral-800 shadow-2xs"
                  style={{ color: theme.cssVars["--accent"] }}
                >
                  <AnimationOptionIcon id={option.id} className="h-3.5 w-3.5" />
                </span>
                {isSelected ? (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-neutral-900 px-2 py-0.5 text-[10px] font-medium text-white shadow-xs">
                    <Check className="h-2.5 w-2.5" aria-hidden="true" />
                    Ativo
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex flex-col gap-0.5 p-3">
              <span className="text-xs font-semibold text-neutral-900">
                {option.label}
              </span>
              <span className="text-[11px] leading-snug text-neutral-600">
                {option.description}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
