import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { getTheme, type BackgroundAnimation, type ThemeId } from "@/themes";

export interface ThemeWrapperProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "style"> {
  themeId: ThemeId;
  /** Optional user-selected override for the theme's default background animation. */
  backgroundAnimation?: BackgroundAnimation | null;
  children?: ReactNode;
  style?: CSSProperties;
}

/**
 * Applies a named theme's CSS custom properties and metadata attributes to a
 * story subtree, while enforcing `prefers-reduced-motion` safeguards.
 */
export function ThemeWrapper({
  themeId,
  backgroundAnimation,
  children,
  className,
  style,
  ...rest
}: ThemeWrapperProps) {
  const theme = getTheme(themeId);
  const effectiveBgAnimation = backgroundAnimation ?? theme.backgroundAnimation;

  const mergedStyle: CSSProperties = {
    ...(theme.cssVars as CSSProperties),
    fontFamily: "var(--font-body)",
    ...style,
  };

  const baseClasses =
    "bg-[var(--bg)] text-[var(--fg)] font-[family-name:var(--font-body)] motion-reduce:animate-none motion-reduce:transition-none [&_*]:motion-reduce:animate-none [&_*]:motion-reduce:transition-none";

  return (
    <div
      data-theme={theme.id}
      data-color-scheme={theme.colorScheme}
      data-timeline-style={theme.timelineStyle}
      data-bg-animation={effectiveBgAnimation}
      style={mergedStyle}
      className={className ? `${baseClasses} ${className}` : baseClasses}
      {...rest}
    >
      {children}
    </div>
  );
}
