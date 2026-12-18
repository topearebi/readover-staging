// #156: the one place Readover hands its theme preferences to the shared
// ui-themes controller (vendor/themes/theme-controller.js).
//
// data-theme is the visual preset, data-mode is the resolved light or dark.
// Book-reader comfort themes (data-reader-theme) are a separate axis and are
// never touched here.
import { applyVisualTheme, isVisualThemeId } from '../vendor/themes/theme-controller.js';

export const DEFAULT_VISUAL_THEME = 'reading-lamp';

/** An unset or unknown preset id becomes Readover's default. */
export function normalizeVisualTheme(id) {
  return isVisualThemeId(id) ? id : DEFAULT_VISUAL_THEME;
}

/**
 * Set data-theme and data-mode on <html> and the theme-color meta tags.
 * @param {{ theme?: string, visualTheme?: string }} prefs theme is 'light' | 'dark' | 'system'
 */
export function applyThemePrefs({ theme, visualTheme } = {}) {
  return applyVisualTheme(normalizeVisualTheme(visualTheme), theme);
}
