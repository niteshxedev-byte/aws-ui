import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import gsap from 'gsap';
import { RiFocus3Line } from '@remixicon/react';

function buildLineWords(line, nextLine) {
  if (!line || !line.text) return [];
  if (Array.isArray(line.words) && line.words.length > 0) {
    return line.words.map((w, idx) => {
      const start = Number(w.start ?? w.time ?? line.time);
      const nextWord = line.words[idx + 1];
      const fallbackEnd = nextWord ? Number(nextWord.start ?? nextWord.time) : start + 0.45;
      const end = Math.max(start + 0.08, Number(w.end ?? fallbackEnd));
      return { text: w.text ?? w.word ?? '', start, end };
    });
  }

  const tokens = line.text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const lineStart = Number(line.time) || 0;
  const rawDuration = nextLine ? Number(nextLine.time) - lineStart : 4.2;
  const lineDuration = Math.max(0.6, rawDuration);
  const singDuration = lineDuration - Math.min(0.32, lineDuration * 0.08);

  const weights = tokens.map((t) => t.length + 1.5);
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  let cursor = lineStart;
  return tokens.map((token, idx) => {
    const dur = (weights[idx] / totalWeight) * singDuration;
    const start = cursor;
    const end = start + Math.max(0.08, dur);
    cursor = end;
    return { text: token, start, end };
  });
}

/**
 * LyricsPanel — Apple Music Ultra-Smooth Time-Synced Karaoke Lyrics
 * 
 * Performance & Animation Architecture (Inspired by BitChord & Apple Music):
 * 1. ZERO React re-renders per frame: The liquid text gradient wipe is steered directly
 *    onto the active DOM element's CSS custom property (--sweep-pct) via requestAnimationFrame.
 * 2. GSAP kinetic scrolling: Auto-centering uses GSAP's power3.out physics curve, eliminating
 *    browser-default scroll jank and interruptions.
 * 3. Optical Depth-of-Field: Multi-tier Gaussian blur, scale, and opacity falloff.
 * 4. Touch inertia & auto-snap resume timer with a floating "Sync to Current" pill.
 * 5. Interactive tap-to-seek feedback.
 */
export default function LyricsPanel({
  lyrics = [],
  currentTime = 0,
  isPlaying = false,
  onSeek,
  songTitle = '',
  songArtist = '',
}) {
  const containerRef = useRef(null);
  const lineRefs = useRef({});
  const activeWordRefs = useRef([]);
  const activeWordsRef = useRef([]);
  const isUserInteractingRef = useRef(false);
  const userScrollTimeoutRef = useRef(null);
  const [isUserScrolledAway, setIsUserScrolledAway] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  // Compute active lyric line index (only changes once every few seconds, not 60x/sec)
  const [activeIndex, setActiveIndex] = useState(() => {
    let idx = -1;
    for (let i = 0; i < lyrics.length; i++) {
      if (currentTime >= lyrics[i].time) idx = i;
      else break;
    }
    return idx;
  });

  const lastAudioRef = useRef(null);
  const lyricsRef = useRef(lyrics);
  const activeIndexRef = useRef(activeIndex);

  const [prevSong, setPrevSong] = useState(`${songTitle}-${songArtist}`);
  if (prevSong !== `${songTitle}-${songArtist}`) {
    setPrevSong(`${songTitle}-${songArtist}`);
    setIsUserScrolledAway(false);
  }

  // Reset interaction & scroll state whenever song changes
  useEffect(() => {
    isUserInteractingRef.current = false;
    if (userScrollTimeoutRef.current) {
      clearTimeout(userScrollTimeoutRef.current);
      userScrollTimeoutRef.current = null;
    }
    lineRefs.current = {};
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [songTitle, songArtist]);

  // Synchronize refs in effect
  useEffect(() => {
    lyricsRef.current = lyrics;
    activeIndexRef.current = activeIndex;
  }, [lyrics, activeIndex]);

  const activeLineWords = useMemo(() => {
    if (activeIndex < 0 || activeIndex >= lyrics.length) return [];
    return buildLineWords(lyrics[activeIndex], lyrics[activeIndex + 1]);
  }, [lyrics, activeIndex]);

  useEffect(() => {
    activeWordsRef.current = activeLineWords;
    activeWordRefs.current = activeWordRefs.current.slice(0, activeLineWords.length);
  }, [activeLineWords]);

  // Track parent audio time updates
  useEffect(() => {
    lastAudioRef.current = { audioTime: currentTime, timestamp: performance.now() };

    // Update active index if needed
    let idx = -1;
    for (let i = 0; i < lyrics.length; i++) {
      if (currentTime >= lyrics[i].time) idx = i;
      else break;
    }
    if (idx !== activeIndexRef.current) {
      activeIndexRef.current = idx;
      setActiveIndex(idx);
    }
  }, [currentTime, lyrics]);

  // Steered high-frequency animation clock — writes straight onto DOM without React state per frame
  useEffect(() => {
    const applyWordProgress = (effectiveAudioTime) => {
      const words = activeWordsRef.current;
      for (let i = 0; i < words.length; i++) {
        const span = activeWordRefs.current[i];
        if (!span) continue;
        const w = words[i];
        let pct;
        let isWordActive = false;

        if (effectiveAudioTime >= w.end) {
          pct = '100.0';
        } else if (effectiveAudioTime <= w.start) {
          pct = '0.0';
        } else {
          isWordActive = true;
          const progress = (effectiveAudioTime - w.start) / Math.max(0.08, w.end - w.start);
          pct = (Math.min(1, Math.max(0, progress)) * 100).toFixed(1);
        }

        span.style.setProperty('--word-pct', `${pct}%`);
        span.style.transform = isWordActive ? 'translateY(-1.5px)' : 'translateY(0px)';
      }
    };

    if (!isPlaying) {
      if (lastAudioRef.current) {
        applyWordProgress(lastAudioRef.current.audioTime);
      }
      return;
    }

    let rafId;
    const tick = () => {
      if (!lastAudioRef.current) return;
      const now = performance.now();
      const dt = (now - lastAudioRef.current.timestamp) / 1000;
      // Cap dt to avoid runaway drift if tab was throttled
      const effectiveAudioTime = lastAudioRef.current.audioTime + Math.min(dt, 0.4);

      const currentLyrics = lyricsRef.current;
      const currIdx = activeIndexRef.current;

      // Check if we advanced to the next lyric line or rewound
      if (currIdx + 1 < currentLyrics.length && effectiveAudioTime >= currentLyrics[currIdx + 1].time) {
        let newIdx = currIdx;
        while (newIdx + 1 < currentLyrics.length && effectiveAudioTime >= currentLyrics[newIdx + 1].time) {
          newIdx++;
        }
        if (newIdx !== currIdx) {
          activeIndexRef.current = newIdx;
          setActiveIndex(newIdx);
        }
      } else if (currIdx >= 0 && effectiveAudioTime < currentLyrics[currIdx]?.time) {
        let newIdx = currIdx;
        while (newIdx >= 0 && effectiveAudioTime < currentLyrics[newIdx]?.time) {
          newIdx--;
        }
        if (newIdx !== currIdx) {
          activeIndexRef.current = newIdx;
          setActiveIndex(newIdx);
        }
      }

      // Update per-word liquid sweep directly on each word's DOM node (60fps/120fps)
      if (activeIndexRef.current >= 0 && activeIndexRef.current < currentLyrics.length) {
        applyWordProgress(effectiveAudioTime);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, activeLineWords]);

  // Velvet kinetic auto-centering using GSAP power3.out easing
  const scrollToActive = useCallback((instant = false) => {
    if (!containerRef.current) return;
    if (activeIndex < 0) {
      if (instant) {
        containerRef.current.scrollTop = 0;
      } else {
        gsap.to(containerRef.current, {
          scrollTop: 0,
          duration: 0.6,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }
      return;
    }

    const activeEl = lineRefs.current[activeIndex];
    if (!activeEl) return;

    const container = containerRef.current;
    const containerH = container.clientHeight;
    const elTop = activeEl.offsetTop;
    const elH = activeEl.clientHeight;

    // Golden ratio focal point: position active line ~36% down from the top
    const targetScrollTop = elTop - (containerH * 0.36) + (elH * 0.5);

    if (instant) {
      container.scrollTop = Math.max(0, targetScrollTop);
    } else {
      gsap.to(container, {
        scrollTop: Math.max(0, targetScrollTop),
        duration: 0.82,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    }
  }, [activeIndex]);

  // Smooth scroll whenever active line transitions, unless user is actively touching
  useEffect(() => {
    if (!isUserInteractingRef.current) {
      scrollToActive(false);
    }
  }, [activeIndex, scrollToActive]);

  // Touch and wheel handling with smooth 3.5s auto-recenter
  const handleUserInteraction = () => {
    isUserInteractingRef.current = true;
    setIsUserScrolledAway(true);

    if (userScrollTimeoutRef.current) clearTimeout(userScrollTimeoutRef.current);
    userScrollTimeoutRef.current = setTimeout(() => {
      isUserInteractingRef.current = false;
      setIsUserScrolledAway(false);
      scrollToActive(false);
    }, 3500);
  };

  const handleSyncToCurrent = () => {
    isUserInteractingRef.current = false;
    setIsUserScrolledAway(false);
    scrollToActive(false);
  };

  if (!lyrics || lyrics.length === 0) {
    return (
      <div className="flex flex-col justify-center items-center h-full text-center px-6 text-white/50 select-none">
        <div className="text-3xl sm:text-4xl font-semibold mb-3 tracking-tight text-white/80">
          Instrumental
        </div>
        <p className="text-sm sm:text-base text-white/40 max-w-sm">
          No time-synced lyrics available for &ldquo;{songTitle}&rdquo;{songArtist ? ` by ${songArtist}` : ''}.
        </p>
      </div>
    );
  }

  return (
    <div className="relative flex-1 w-full h-full min-h-0 overflow-hidden">
      {/* Floating "Sync to Current" Pill when user has scrolled away */}
      <div
        className={`absolute top-4 left-1/2 -translate-x-1/2 z-30 transition-all duration-300 pointer-events-none ${
          isUserScrolledAway ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-2'
        }`}
      >
        <button
          onClick={handleSyncToCurrent}
          className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full bg-white/20 hover:bg-white/30 active:scale-95 backdrop-blur-xl border border-white/25 text-white text-xs font-semibold shadow-lg transition-transform cursor-pointer"
          title="Scroll back to currently playing lyric"
        >
          <RiFocus3Line className="w-3.5 h-3.5 text-white animate-pulse" />
          <span>Sync to Current</span>
        </button>
      </div>

      {/* Main Lyrics Scrollport with Apple Music Edge Gradient Fade */}
      <div
        ref={containerRef}
        onWheel={handleUserInteraction}
        onTouchStart={handleUserInteraction}
        onTouchMove={handleUserInteraction}
        className="w-full h-full overflow-y-auto px-4 sm:px-8 md:px-12 scrollbar-none select-none [mask-image:linear-gradient(to_bottom,transparent_0%,black_14%,black_86%,transparent_100%)]"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {/* Generous top & bottom padding so first and last lines reach golden reading center */}
        <div className="flex flex-col space-y-6 sm:space-y-8 pt-[26vh] pb-[40vh]">
          {lyrics.map((line, idx) => {
            const isActive = idx === activeIndex;
            const isPassed = idx < activeIndex;
            const distance = Math.abs(idx - activeIndex);
            const isInstrumental = line.text === '•••' || line.text === '...' || line.text === '[Instrumental]';

            // Depth of field optics: optical blur, scaling, and opacity falloff
            let lineBlur;
            let lineScale;
            let lineOpacity;

            if (isActive) {
              lineBlur = 'blur(0px)';
              lineScale = 'scale(1.035)';
              lineOpacity = 1;
            } else if (distance === 1) {
              lineBlur = 'blur(0.5px)';
              lineScale = 'scale(0.97)';
              lineOpacity = 0.78;
            } else if (distance === 2) {
              lineBlur = 'blur(1.2px)';
              lineScale = 'scale(0.93)';
              lineOpacity = 0.56;
            } else {
              lineBlur = 'blur(2px)';
              lineScale = 'scale(0.88)';
              lineOpacity = 0.38;
            }

            return (
              <div
                key={`${idx}-${line.time}`}
                ref={(el) => {
                  if (el) lineRefs.current[idx] = el;
                }}
                onClick={() => {
                  onSeek?.(line.time);
                  isUserInteractingRef.current = false;
                  setIsUserScrolledAway(false);
                }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{
                  filter: hoveredIdx === idx && !isActive ? 'blur(0px)' : lineBlur,
                  transform: `${lineScale} translateZ(0)`,
                  opacity: hoveredIdx === idx && !isActive ? 0.9 : lineOpacity,
                }}
                className={`group transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer origin-left will-change-[transform,filter,opacity] ${
                  isActive ? 'font-bold' : 'font-medium'
                }`}
              >
                {isInstrumental ? (
                  /* Apple Music Instrumental 3-dot Rhythm Wave */
                  <div className="flex items-center space-x-2.5 py-4">
                    <span
                      className={`inline-block rounded-full w-3 h-3 bg-white transition-all duration-300 ${
                        isActive
                          ? 'animate-bounce shadow-[0_0_12px_rgba(255,255,255,0.8)] opacity-100'
                          : 'opacity-30 scale-90'
                      }`}
                      style={{ animationDuration: '1.2s' }}
                    />
                    <span
                      className={`inline-block rounded-full w-3 h-3 bg-white transition-all duration-300 ${
                        isActive
                          ? 'animate-bounce shadow-[0_0_12px_rgba(255,255,255,0.8)] opacity-100'
                          : 'opacity-30 scale-90'
                      }`}
                      style={{ animationDuration: '1.2s', animationDelay: '0.2s' }}
                    />
                    <span
                      className={`inline-block rounded-full w-3 h-3 bg-white transition-all duration-300 ${
                        isActive
                          ? 'animate-bounce shadow-[0_0_12px_rgba(255,255,255,0.8)] opacity-100'
                          : 'opacity-30 scale-90'
                      }`}
                      style={{ animationDuration: '1.2s', animationDelay: '0.4s' }}
                    />
                  </div>
                ) : isActive ? (
                  <p className="flex flex-wrap gap-x-[0.28em] gap-y-1 text-2xl sm:text-3xl md:text-4xl lg:text-[40px] leading-snug tracking-tight select-none drop-shadow-[0_4px_28px_rgba(255,255,255,0.30)]">
                    {activeLineWords.map((word, wIdx) => (
                      <span
                        key={`${idx}-w-${wIdx}`}
                        ref={(el) => {
                          activeWordRefs.current[wIdx] = el;
                        }}
                        style={{
                          backgroundImage:
                            'linear-gradient(to right, #FFFFFF 0%, #FFFFFF var(--word-pct, 0%), rgba(255, 255, 255, 0.38) calc(var(--word-pct, 0%) + 14%), rgba(255, 255, 255, 0.34) 100%)',
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                        }}
                        className="inline-block transition-transform duration-150 ease-out will-change-transform"
                      >
                        {word.text}
                      </span>
                    ))}
                  </p>
                ) : (
                  <p
                    className={`text-2xl sm:text-3xl md:text-4xl lg:text-[40px] leading-snug tracking-tight select-none transition-transform duration-200 ${
                      isPassed ? 'text-white/45' : 'text-white/35'
                    } ${hoveredIdx === idx ? 'translate-x-1.5' : ''}`}
                  >
                    {line.text}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
