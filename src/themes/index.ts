import { getPlan, type PlanId } from "@/lib/plans";
import { getOccasion, type OccasionId } from "@/occasions";
import {
  BACKGROUND_ANIMATIONS,
  THEMES,
  THEME_IDS,
  type BackgroundAnimation,
  type ThemeConfig,
  type ThemeId,
} from "./tokens";

export {
  THEMES,
  THEME_IDS,
  BACKGROUND_ANIMATIONS,
  BACKGROUND_ANIMATION_OPTIONS,
  type ThemeId,
  type ThemeConfig,
  type ThemeCssVars,
  type ThemeFontMeta,
  type TimelineStyle,
  type BackgroundAnimation,
  type BackgroundAnimationOption,
} from "./tokens";

/**
 * Safely parses a persisted background animation string, returning `null` if unset or unknown.
 */
export function parseBackgroundAnimation(
  value: string | null | undefined
): BackgroundAnimation | null {
  if (!value) return null;
  return (BACKGROUND_ANIMATIONS as readonly string[]).includes(value)
    ? (value as BackgroundAnimation)
    : null;
}

/**
 * Returns the visual theme configuration for a given `ThemeId`, throwing if unknown.
 */
export function getTheme(id: ThemeId): ThemeConfig {
  const theme = THEMES[id];
  if (!theme) {
    throw new Error(`Unknown theme id: ${String(id)}`);
  }
  return theme;
}

/**
 * Lists all named themes defined in the system.
 */
export function listThemes(): ThemeConfig[] {
  return THEME_IDS.map((id) => THEMES[id]);
}

/**
 * Returns the themes allowed for a given occasion under a given plan.
 * Plans with `maxThemes !== null` (e.g. `essencial`) unlock only the first N
 * themes configured for that occasion; unlimited plans unlock all of them.
 */
export function getAllowedThemes(
  occasionId: OccasionId,
  planId: PlanId
): ThemeConfig[] {
  const occasion = getOccasion(occasionId);
  if (!occasion) {
    throw new Error(`Unknown occasion id: ${String(occasionId)}`);
  }

  const plan = getPlan(planId);
  const allowedIds =
    plan.maxThemes === null
      ? occasion.themes
      : occasion.themes.slice(0, plan.maxThemes);

  return allowedIds.map((themeId) => getTheme(themeId));
}
