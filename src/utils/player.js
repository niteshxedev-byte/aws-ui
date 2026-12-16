/**
 * Shared track, media URL, and numeric sanitization helpers.
 * Centralizes validation so components do not duplicate fallback logic
 * or interpolate unvalidated IDs into URLs.
 */

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const HEX_COLOR_RE = /^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;
const RGB_HSL_RE = /^(?:rgb|rgba|hsl|hsla|oklch|oklab)\([^;{}<>]+\)$/i;

/**
 * Validates and extracts an 11-character YouTube video ID from a track or raw string.
 */
export function extractYouTubeVideoId(trackOrId) {
  const candidate =
    typeof trackOrId === 'string'
      ? trackOrId
      : trackOrId?.videoId ||
        (typeof trackOrId?.id === 'string' &&
        !trackOrId.id.startsWith('song-') &&
        !trackOrId.id.startsWith('hero-')
          ? trackOrId.id
          : null);

  if (typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  return YOUTUBE_ID_RE.test(trimmed) ? trimmed : null;
}

/**
 * Builds a safe YouTube thumbnail URL for a validated video ID.
 */
export function getYouTubeThumbnailUrl(videoId, quality = 'hqdefault') {
  const validId = extractYouTubeVideoId(videoId);
  if (!validId) return '';
  const safeQuality = ['default', 'mqdefault', 'hqdefault', 'sddefault', 'maxresdefault'].includes(quality)
    ? quality
    : 'hqdefault';
  return `https://i.ytimg.com/vi/${encodeURIComponent(validId)}/${safeQuality}.jpg`;
}

/**
 * Validates that an external image/media URL uses HTTPS (or safe relative path).
 */
export function sanitizeMediaUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

/**
 * Resolves the best display cover URL for a track without hardcoded magic video IDs.
 */
export function resolveTrackCover(track, quality = 'hqdefault') {
  const cover = sanitizeMediaUrl(track?.cover || track?.thumbnailUrl);
  if (cover && !cover.includes('cream-mw2')) {
    return cover;
  }
  return getYouTubeThumbnailUrl(track, quality);
}

/**
 * Validates a CSS color string before applying it to inline styles.
 */
export function sanitizeCssColor(color, fallback = '#141416') {
  if (typeof color !== 'string') return fallback;
  const trimmed = color.trim();
  if (HEX_COLOR_RE.test(trimmed) || RGB_HSL_RE.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

/**
 * Safely decodes a URL route parameter without throwing URIError.
 */
export function safeDecodeURIComponent(value) {
  if (typeof value !== 'string') return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Clamps a finite number into [min, max], returning fallback if non-finite.
 */
export function clampFiniteNumber(value, min, max, fallback = min) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

/**
 * Detects whether the user prefers reduced motion.
 */
export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
