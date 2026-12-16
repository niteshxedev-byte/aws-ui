import { memo, useState } from 'react';
import { getPlayerTheme, DEFAULT_PLAYER_THEME_ID } from '../themes/playerThemes';
import { sanitizeCssColor, sanitizeMediaUrl } from '../utils/player';

/**
 * Theme-aware dynamic backdrop for FullScreenPlayer.
 * Renders album artwork, dynamic palette gradients, directional scrims,
 * and subtle anti-banding grain driven by the active ytm-rs theme.
 */
function MeshBackdrop({
  artworkUrl,
  fallbackUrl,
  palette = [],
  isPlaying = true,
  theme = getPlayerTheme(DEFAULT_PLAYER_THEME_ID),
}) {
  const safeFallbackPalette = theme?.fallbackPalette || ['#141416', '#1F1F24', '#2C2C32', '#0D0D10'];
  const c0 = sanitizeCssColor(palette?.[0], safeFallbackPalette[0]);
  const c1 = sanitizeCssColor(palette?.[1], safeFallbackPalette[1]);
  const c2 = sanitizeCssColor(palette?.[2], safeFallbackPalette[2]);
  const c3 = sanitizeCssColor(palette?.[3], safeFallbackPalette[3]);

  const safeArtwork = sanitizeMediaUrl(artworkUrl);
  const safeFallback = sanitizeMediaUrl(fallbackUrl);

  const [failedArtwork, setFailedArtwork] = useState('');
  const [loadedSrc, setLoadedSrc] = useState('');

  const activeSrc =
    safeArtwork && failedArtwork !== safeArtwork ? safeArtwork : safeFallback;
  const isLoaded = Boolean(activeSrc && loadedSrc === activeSrc);

  const variant = theme?.backdrop?.variant || 'warm-canvas';
  const scrimDirection = theme?.backdrop?.scrimDirection || 'radial-vignette';
  const grainOpacity = theme?.backdrop?.grainOpacity ?? 0.1;

  const meshGradient =
    variant === 'mesh-blobs'
      ? `radial-gradient(at 18% 22%, ${c0} 0%, transparent 55%), radial-gradient(at 82% 28%, ${c1} 0%, transparent 55%), radial-gradient(at 32% 84%, ${c2} 0%, transparent 60%), ${c3}`
      : variant === 'vivid-saturated'
      ? `radial-gradient(circle at 24% 48%, ${c1} 0%, ${c0} 48%, ${c3} 100%)`
      : variant === 'tonal-surface'
      ? `linear-gradient(135deg, ${c3} 0%, ${c0} 46%, ${c1} 100%)`
      : variant === 'monochrome'
      ? `radial-gradient(circle at 30% 45%, #262629 0%, #121214 60%, #09090B 100%)`
      : `radial-gradient(circle at 25% 42%, ${c0} 0%, ${c1} 45%, ${c3} 100%)`;

  const scrimGradient =
    scrimDirection === 'horizontal-asymmetric'
      ? 'linear-gradient(90deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.34) 48%, rgba(0,0,0,0.56) 100%)'
      : 'radial-gradient(ellipse at center, rgba(0,0,0,0.10) 0%, rgba(0,0,0,0.34) 58%, rgba(0,0,0,0.68) 100%)';

  return (
    <div
      className="z-0 absolute inset-0 overflow-hidden pointer-events-none select-none"
      style={{ backgroundColor: 'var(--player-bg, #141416)' }}
      aria-hidden="true"
    >
      {/* 1. Dynamic Palette Gradient Mesh */}
      {variant !== 'frosted-glass' && (
        <div
          className="absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none"
          style={{ background: meshGradient }}
        />
      )}

      {/* 2. Downscaled Album Artwork Layer (75% lower GPU fill-rate than full-viewport blur) */}
      {activeSrc && (
        <div
          className={`absolute inset-0 flex items-center justify-center overflow-hidden transition-[opacity,transform] duration-1000 ease-out transform-gpu motion-reduce:transition-none motion-reduce:scale-100 ${
            isPlaying ? 'scale-110' : 'scale-100'
          } ${isLoaded ? (variant === 'frosted-glass' ? 'opacity-100' : 'opacity-80') : 'opacity-45'}`}
        >
          <img
            key={activeSrc}
            src={activeSrc}
            alt=""
            decoding="async"
            onLoad={() => setLoadedSrc(activeSrc)}
            onError={() => {
              if (safeArtwork && activeSrc === safeArtwork) {
                setFailedArtwork(safeArtwork);
              }
            }}
            style={{
              filter:
                'blur(clamp(12px, calc(var(--backdrop-blur, 48px) * 0.4), 26px)) brightness(var(--backdrop-brightness, 0.72)) saturate(var(--backdrop-saturate, 1.35))',
            }}
            className="w-1/2 h-1/2 object-cover scale-[2.25] transform-gpu"
          />
        </div>
      )}

      {/* 2b. Classic SoundWave Frosted Glass Diffusion & Specular Sheen */}
      {variant === 'frosted-glass' && (
        <>
          <div className="absolute inset-0 bg-black/32" />
          <div className="absolute inset-0 bg-gradient-to-b from-white/[0.10] via-transparent to-black/48" />
        </>
      )}

      {/* 3. Theme-matched Directional / Vignette Scrim for WCAG text contrast */}
      <div className="absolute inset-0" style={{ background: scrimGradient }} />

      {/* 4. Lightweight Anti-banding Texture (avoids expensive SVG feTurbulence filter) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          opacity: Math.min(grainOpacity, 0.08),
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.28) 0.5px, transparent 0.5px)',
          backgroundSize: '3px 3px',
        }}
      />
    </div>
  );
}

export default memo(MeshBackdrop);
