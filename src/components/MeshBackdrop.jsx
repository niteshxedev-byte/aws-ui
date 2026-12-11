import { useState, useEffect } from 'react';

/**
 * Image-based Frosted Glass Backdrop for FullScreenPlayer.
 * Renders the track's album cover artwork full-bleed behind a hardware-accelerated
 * frosted glass layer with subtle fluid breathing motion, specular glass sheen,
 * and Apple Music style vignette for crisp lyrics & UI readability.
 */
export default function MeshBackdrop({
  artworkUrl,
  fallbackUrl,
  palette = [],
  isPlaying = true,
}) {
  const fallbackColor = Array.isArray(palette) && palette.length > 0 ? palette[0] : '#141416';
  const initialSrc = artworkUrl || fallbackUrl;
  const [activeSrc, setActiveSrc] = useState(initialSrc);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const nextSrc = artworkUrl || fallbackUrl;
    if (nextSrc && nextSrc !== activeSrc) {
      setActiveSrc(nextSrc);
      setIsLoaded(false);
    }
  }, [artworkUrl, fallbackUrl]);

  return (
    <div
      className="z-0 absolute inset-0 bg-black overflow-hidden pointer-events-none select-none"
      style={{ backgroundColor: fallbackColor }}
      aria-hidden="true"
    >
      {/* 1. Full-bleed Album Artwork Image Layer behind the glass */}
      {activeSrc && (
        <div className="absolute inset-0 overflow-hidden">
          <img
            key={activeSrc}
            src={activeSrc}
            alt=""
            onLoad={() => setIsLoaded(true)}
            onError={() => {
              if (fallbackUrl && activeSrc !== fallbackUrl) {
                setActiveSrc(fallbackUrl);
              }
            }}
            className={`absolute inset-0 w-full h-full object-cover filter blur-[10px] sm:blur-[16px] brightness-[0.96] contrast-[1.06] saturate-[1.35] transition-all duration-1000 ease-out transform-gpu ${
              isPlaying ? 'scale-110' : 'scale-100'
            } ${isLoaded ? 'opacity-100' : 'opacity-65'}`}
          />
        </div>
      )}

      {/* 2. Frosted Glass Diffusion & Balanced Tint Overlay */}
      <div className="absolute inset-0 bg-black/28 backdrop-blur-md sm:backdrop-blur-lg" />

      {/* 3. Specular Glass Lighting & Reflection */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/[0.10] via-transparent to-black/48" />

      {/* 4. Subtle Radial Contrast Vignette (keeps album colors vibrant while preserving text readability) */}
      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.3) 58%, rgba(0,0,0,0.64) 100%)',
        }}
      />

      {/* 5. Organic Anti-banding Frosted Grain Texture */}
      <div
        className="absolute inset-0 opacity-[0.135] pointer-events-none mix-blend-overlay"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  );
}
