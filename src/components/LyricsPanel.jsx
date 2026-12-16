import { memo, useEffect, useRef, useState, useCallback, useMemo } from 'react';
import gsap from 'gsap';
import { RiFocus3Line } from '@remixicon/react';
import { getPlayerTheme, DEFAULT_PLAYER_THEME_ID } from '../themes/playerThemes';
import { prefersReducedMotion } from '../utils/player';
import { usePlaybackTime } from '../utils/playbackTime';

// -----------------------------------------------------------------------------
// Tuning Constants
// -----------------------------------------------------------------------------
const WORD_MIN_DURATION_SEC           = 0.08;
const WORD_FALLBACK_DURATION_SEC      = 0.45;
const LINE_FALLBACK_DURATION_SEC      = 4.2;
const LINE_MIN_DURATION_SEC           = 0.6;
const SING_TRIM_RATIO                 = 0.08;
const SING_TRIM_MAX_SEC               = 0.32;
const TOKEN_LENGTH_WEIGHT_BONUS       = 1.5;

const WORD_SWEEP_MAX_PERCENT          = 114;
const WORD_SWEEP_SOFT_EDGE_PERCENT    = 14;

const MAX_FRAME_DELTA_SEC             = 0.4;

const ACTIVE_LINE_FOCAL_RATIO         = 0.36;
const SCROLL_ANIMATION_SEC            = 0.82;
const INSTANT_RESET_ANIMATION_SEC     = 0.6;
const AUTO_RESYNC_DELAY_MS            = 3500;

// -----------------------------------------------------------------------------
// Depth of Field Tiers
// -----------------------------------------------------------------------------
const DEPTH_OF_FIELD_TIERS = {
  active: { blur: 'blur(0px)',   scale: 'scale(1.2)', opacity: 1    },
  near:   { blur: 'blur(0.6px)', scale: 'scale(0.9)',   opacity: 0.68 },
  mid:    { blur: 'blur(0.8px)', scale: 'scale(0.8)', opacity: 0.56 },
  far:    { blur: 'blur(1px)',   scale: 'scale(0.7)', opacity: 0.38 },
  hidden: { blur: 'blur(1.2px)',   scale: 'scale(0.6)', opacity: 0.26 }, // Added to hide lines beyond the window
};

const WORD_SWEEP_GRADIENT =
  'linear-gradient(to right, var(--lyric-sweep, #FFFFFF) 0%, var(--lyric-sweep, #FFFFFF) calc(var(--word-pct, 0%) - ' +
  WORD_SWEEP_SOFT_EDGE_PERCENT +
  '%), var(--lyric-upcoming, rgba(255, 255, 255, 0.36)) var(--word-pct, 0%), var(--lyric-upcoming, rgba(255, 255, 255, 0.36)) 100%)';

function getLineVisualStyle(relativeIndex, isHovered, lyricsConfig) {
  const useDof = lyricsConfig?.useDepthOfFieldBlur ?? true;
  const activeScale = lyricsConfig?.activeScale ?? 1.15;

  if (relativeIndex === 0) {
    return {
      blur: 'blur(0px)',
      scale: `scale(${activeScale})`,
      opacity: 1,
    };
  }

  if (useDof) {
    const depthTier = getDepthOfFieldTier(relativeIndex);
    const tier = DEPTH_OF_FIELD_TIERS[depthTier];
    return {
      blur: isHovered ? 'blur(0px)' : tier.blur,
      scale: tier.scale,
      opacity: isHovered ? 0.9 : tier.opacity,
    };
  }

  // Crisp ytm-rs / Material 3 / Spicy / Burn / Expressive / reCover stepped opacity without blur
  const distance = Math.abs(relativeIndex);
  const isAbove = relativeIndex < 0;
  const stepped = lyricsConfig?.steppedOpacity || {
    past: [0.42, 0.28, 0.18],
    upcoming: [0.56, 0.42, 0.30],
  };
  const palette = isAbove ? stepped.past : stepped.upcoming;
  const baseOpacity =
    distance === 1 ? palette[0] : distance === 2 ? palette[1] : palette[2];

  return {
    blur: 'blur(0px)',
    scale: 'scale(1)',
    opacity: isHovered ? 0.92 : baseOpacity,
  };
}

// -----------------------------------------------------------------------------
// Helper Functions
// -----------------------------------------------------------------------------

function findActiveLineIndex(lyrics, currentTime) {
  let lastReachedLineIndex = -1;
  for (let lineIndex = 0; lineIndex < lyrics.length; lineIndex++) {
    if (currentTime >= lyrics[lineIndex].time) {
      lastReachedLineIndex = lineIndex;
    } else {
      break;
    }
  }
  return lastReachedLineIndex;
}

/**
 * Determines the visual tier based on how far the line is from the active line.
 * Negative relativeIndex = above active, Positive = below active.
 */
function getDepthOfFieldTier(relativeIndex) {
  if (relativeIndex === 0) return 'active';

  const distance = Math.abs(relativeIndex);
  const isAbove = relativeIndex < 0;

  // The user wants exactly 2 lines visible ABOVE, and 6 lines visible BELOW
  if (isAbove && distance > 2) return 'hidden';
  if (!isAbove && distance > 6) return 'hidden';

  if (distance === 1) return 'near';
  if (distance === 2) return 'mid';

  // Distances 3, 4, 5, and 6 below will use the 'far' tier
  return 'far';
}

function isInstrumentalLine(lineText) {
  return lineText === '•••' || lineText === '...' || lineText === '[Instrumental]';
}

function calculateScrollPosition(viewportHeight, lineTopOffset, lineHeight) {
  return Math.max(
    0,
    lineTopOffset - viewportHeight * ACTIVE_LINE_FOCAL_RATIO + lineHeight * 0.5
  );
}

function calculateWordSweepState(projectedAudioTime, wordTiming) {
  if (projectedAudioTime >= wordTiming.end) {
    return { sweepPercent: WORD_SWEEP_MAX_PERCENT.toFixed(1), isWordBeingSung: false };
  }

  if (projectedAudioTime <= wordTiming.start) {
    return { sweepPercent: '0.0', isWordBeingSung: false };
  }

  const wordProgress =
    (projectedAudioTime - wordTiming.start) /
    Math.max(WORD_MIN_DURATION_SEC, wordTiming.end - wordTiming.start);

  return {
    sweepPercent: (Math.min(1, Math.max(0, wordProgress)) * WORD_SWEEP_MAX_PERCENT).toFixed(1),
    isWordBeingSung: true,
  };
}

function resolveSeekedLineIndex(lyrics, currentLineIndex, projectedTime) {
  let nextLineIndex = currentLineIndex;

  if (currentLineIndex + 1 < lyrics.length && projectedTime >= lyrics[currentLineIndex + 1].time) {
    while (nextLineIndex + 1 < lyrics.length && projectedTime >= lyrics[nextLineIndex + 1].time) {
      nextLineIndex++;
    }
  } else if (currentLineIndex >= 0 && projectedTime < lyrics[currentLineIndex]?.time) {
    while (nextLineIndex >= 0 && projectedTime < lyrics[nextLineIndex]?.time) {
      nextLineIndex--;
    }
  }

  return nextLineIndex;
}

function buildLineWords(line, nextLine) {
  if (!line || !line.text) return [];

  const fallbackLineStart = Number.isFinite(Number(line.time)) ? Number(line.time) : 0;

  if (Array.isArray(line.words) && line.words.length > 0) {
    return line.words.map((wordEntry, wordIndex) => {
      const rawStart = Number(wordEntry.start ?? wordEntry.time);
      const wordStartTime = Number.isFinite(rawStart) ? rawStart : fallbackLineStart;
      const nextWord = line.words[wordIndex + 1];
      const rawNextStart = nextWord ? Number(nextWord.start ?? nextWord.time) : NaN;
      const nextWordStartTime = Number.isFinite(rawNextStart)
        ? rawNextStart
        : wordStartTime + WORD_FALLBACK_DURATION_SEC;

      const rawEnd = Number(wordEntry.end);
      const wordEndTime = Math.max(
        wordStartTime + WORD_MIN_DURATION_SEC,
        Number.isFinite(rawEnd) ? rawEnd : nextWordStartTime,
      );

      return {
        text: wordEntry.text ?? wordEntry.word ?? '',
        start: wordStartTime,
        end: wordEndTime,
      };
    });
  }

  const tokens = line.text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const lineStartTime = fallbackLineStart;
  const rawNextLineTime = nextLine ? Number(nextLine.time) : NaN;
  const nextLineTimeGap = Number.isFinite(rawNextLineTime)
    ? rawNextLineTime - lineStartTime
    : LINE_FALLBACK_DURATION_SEC;
  const lineDuration = Math.max(LINE_MIN_DURATION_SEC, nextLineTimeGap);
  const singingDuration = lineDuration - Math.min(SING_TRIM_MAX_SEC, lineDuration * SING_TRIM_RATIO);

  const tokenWeights = tokens.map((token) => token.length + TOKEN_LENGTH_WEIGHT_BONUS);
  const totalTokenWeight = tokenWeights.reduce((sum, weight) => sum + weight, 0);

  let playheadTime = lineStartTime;
  return tokens.map((token, tokenIndex) => {
    const wordDuration = (tokenWeights[tokenIndex] / totalTokenWeight) * singingDuration;
    const wordStartTime = playheadTime;
    const wordEndTime = wordStartTime + Math.max(WORD_MIN_DURATION_SEC, wordDuration);
    playheadTime = wordEndTime;
    return { text: token, start: wordStartTime, end: wordEndTime };
  });
}


// -----------------------------------------------------------------------------
// Component
// -----------------------------------------------------------------------------

function LyricsPanel({
  lyrics = [],
  isPlaying = false,
  onSeek,
  songTitle = '',
  songArtist = '',
  theme = getPlayerTheme(DEFAULT_PLAYER_THEME_ID),
}) {
  const currentTime = usePlaybackTime();
  const containerRef         = useRef(null);
  const lineRefs             = useRef({});
  const activeWordRefs       = useRef([]);
  const activeWordsRef       = useRef([]);
  const isUserInteractingRef = useRef(false);
  const userScrollTimeoutRef = useRef(null);

  const [isUserScrolledAway, setIsUserScrolledAway] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const [activeIndex, setActiveIndex] = useState(() => findActiveLineIndex(lyrics, currentTime));

  const lastAudioRef   = useRef(null);
  const lyricsRef      = useRef(lyrics);
  const activeIndexRef = useRef(activeIndex);

  const [previousSongKey, setPreviousSongKey] = useState(`${songTitle}-${songArtist}`);
  const currentSongKey = `${songTitle}-${songArtist}`;

  if (previousSongKey !== currentSongKey) {
    setPreviousSongKey(currentSongKey);
    setIsUserScrolledAway(false);
  }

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

  useEffect(() => {
    const container = containerRef.current;
    return () => {
      if (userScrollTimeoutRef.current) {
        clearTimeout(userScrollTimeoutRef.current);
        userScrollTimeoutRef.current = null;
      }
      if (container) {
        gsap.killTweensOf(container);
      }
    };
  }, []);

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

  useEffect(() => {
    lastAudioRef.current = { audioTime: currentTime, timestamp: performance.now() };

    const newActiveIndex = findActiveLineIndex(lyrics, currentTime);

    if (newActiveIndex !== activeIndexRef.current) {
      activeIndexRef.current = newActiveIndex;
      setActiveIndex(newActiveIndex);
    }
  }, [currentTime, lyrics]);

  useEffect(() => {
    const applyWordSweep = (projectedAudioTime) => {
      const wordTimings = activeWordsRef.current;

      for (let wordIndex = 0; wordIndex < wordTimings.length; wordIndex++) {
        const wordElement = activeWordRefs.current[wordIndex];
        if (!wordElement) continue;

        const wordTiming = wordTimings[wordIndex];
        const { sweepPercent } = calculateWordSweepState(projectedAudioTime, wordTiming);

        wordElement.style.setProperty('--word-pct', `${sweepPercent}%`);
        wordElement.style.transform = 'translateY(0px)';
      }
    };

    if (!isPlaying) {
      if (lastAudioRef.current) applyWordSweep(lastAudioRef.current.audioTime);
      return;
    }

    let rafId = null;
    const tick = () => {
      if (document.visibilityState !== 'visible') {
        rafId = null;
        return;
      }
      if (!lastAudioRef.current) return;

      const frameTimestamp = performance.now();
      const elapsedSinceLastFrame = (frameTimestamp - lastAudioRef.current.timestamp) / 1000;
      const projectedAudioTime = lastAudioRef.current.audioTime + Math.min(elapsedSinceLastFrame, MAX_FRAME_DELTA_SEC);

      const currentLyricsList = lyricsRef.current;
      const currentLineIndex = activeIndexRef.current;

      const nextLineIndex = resolveSeekedLineIndex(currentLyricsList, currentLineIndex, projectedAudioTime);

      if (nextLineIndex !== currentLineIndex) {
        activeIndexRef.current = nextLineIndex;
        setActiveIndex(nextLineIndex);
      }

      if (activeIndexRef.current >= 0 && activeIndexRef.current < currentLyricsList.length) {
        applyWordSweep(projectedAudioTime);
      }

      rafId = requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && rafId === null) {
        rafId = requestAnimationFrame(tick);
      } else if (document.visibilityState !== 'visible' && rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    if (document.visibilityState === 'visible') {
      rafId = requestAnimationFrame(tick);
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isPlaying, activeLineWords]);

  const scrollToActive = useCallback((instant = false) => {
    const container = containerRef.current;
    if (!container) return;
    const shouldSkipAnimation = instant || prefersReducedMotion();

    if (activeIndex < 0) {
      if (shouldSkipAnimation) {
        container.scrollTop = 0;
      } else {
        gsap.to(container, {
          scrollTop: 0,
          duration: INSTANT_RESET_ANIMATION_SEC,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }
      return;
    }

    const activeLineElement = lineRefs.current[activeIndex];
    if (!activeLineElement) return;

    const viewportHeight = container.clientHeight;
    const lineTopOffset = activeLineElement.offsetTop;
    const lineHeight = activeLineElement.clientHeight;

    const targetScrollPosition = calculateScrollPosition(viewportHeight, lineTopOffset, lineHeight);

    if (shouldSkipAnimation) {
      container.scrollTop = targetScrollPosition;
    } else {
      gsap.to(container, {
        scrollTop: targetScrollPosition,
        duration: SCROLL_ANIMATION_SEC,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    }
  }, [activeIndex]);

  useEffect(() => {
    if (!isUserInteractingRef.current) scrollToActive(false);
  }, [activeIndex, scrollToActive]);

  const handleUserInteraction = () => {
    isUserInteractingRef.current = true;
    setIsUserScrolledAway(true);

    if (userScrollTimeoutRef.current) clearTimeout(userScrollTimeoutRef.current);
    userScrollTimeoutRef.current = setTimeout(() => {
      isUserInteractingRef.current = false;
      setIsUserScrolledAway(false);
      scrollToActive(false);
    }, AUTO_RESYNC_DELAY_MS);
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
          <RiFocus3Line className="w-3.5 h-3.5 text-white animate-pulse motion-reduce:animate-none" />
          <span>Sync to Current</span>
        </button>
      </div>

      <div
        ref={containerRef}
        onWheel={handleUserInteraction}
        onTouchStart={handleUserInteraction}
        onTouchMove={handleUserInteraction}
        className="w-full h-full overflow-y-auto px-4 sm:px-8 md:px-12 scrollbar-none select-none [mask-image:linear-gradient(to_bottom,transparent_0%,black_14%,black_86%,transparent_100%)]"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        <div className="flex flex-col space-y-6 sm:space-y-8 pt-[26vh] pb-[40vh]">
          {lyrics.map((line, lineIndex) => {
            const isActiveLine = lineIndex === activeIndex;
            const isPastLine = lineIndex < activeIndex;
            const isHovered = hoveredIdx === lineIndex;

            const relativeIndex = lineIndex - activeIndex;
            const isInstrumentalMarker = isInstrumentalLine(line.text);
            const { blur: effectiveLineBlur, scale: lineScale, opacity: effectiveLineOpacity } =
              getLineVisualStyle(relativeIndex, isHovered, theme?.lyrics);
            const useActivePill = Boolean(theme?.lyrics?.activePill) && isActiveLine && !isInstrumentalMarker;

            const handleActivateLine = () => {
              const targetTime = Number(line.time);
              if (Number.isFinite(targetTime) && targetTime >= 0) {
                onSeek?.(targetTime);
              }
              isUserInteractingRef.current = false;
              setIsUserScrolledAway(false);
            };

            return (
              <div
                key={`${lineIndex}-${line.time}`}
                ref={(element) => {
                  if (element) lineRefs.current[lineIndex] = element;
                  else delete lineRefs.current[lineIndex];
                }}
                role="button"
                tabIndex={0}
                onClick={handleActivateLine}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleActivateLine();
                  }
                }}
                onMouseEnter={() => setHoveredIdx(lineIndex)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{
                  filter: effectiveLineBlur,
                  transform: lineScale,
                  opacity: effectiveLineOpacity,
                }}
                className={`group transition-[transform,opacity,filter] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none cursor-pointer origin-left ${
                  Math.abs(relativeIndex) <= 2 ? 'will-change-transform' : ''
                } focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-2xl ${
                  isActiveLine ? 'font-bold' : 'font-medium'
                } ${useActivePill ? 'px-4 py-2.5 bg-white/[0.08] border border-white/[0.10]' : ''}`}
              >
                {isInstrumentalMarker ? (
                  <div className="flex items-center space-x-2.5 py-4">
                    <span
                      className={`inline-block rounded-full w-3 h-3 bg-[var(--lyric-active,#FFFFFF)] transition-all duration-300 motion-reduce:animate-none ${
                        isActiveLine
                          ? 'animate-bounce shadow-[0_0_12px_var(--lyric-glow,rgba(255,255,255,0.8))] opacity-100'
                          : 'opacity-30 scale-90'
                      }`}
                      style={{ animationDuration: '1.5s' }}
                    />
                    <span
                      className={`inline-block rounded-full w-3 h-3 bg-[var(--lyric-active,#FFFFFF)] transition-all duration-300 ${
                        isActiveLine
                          ? 'shadow-[0_0_12px_var(--lyric-glow,rgba(255,255,255,0.8))] opacity-100'
                          : 'opacity-30 scale-100'
                      }`}
                      style={{ animationDuration: '1.2s', animationDelay: '0.2s' }}
                    />
                    <span
                      className={`inline-block rounded-full w-3 h-3 bg-[var(--lyric-active,#FFFFFF)] transition-all duration-300 motion-reduce:animate-none ${
                        isActiveLine
                          ? 'animate-bounce shadow-[0_0_12px_var(--lyric-glow,rgba(255,255,255,0.8))] opacity-100'
                          : 'opacity-30 scale-90'
                      }`}
                      style={{ animationDuration: '1.2s', animationDelay: '0.4s' }}
                    />
                  </div>
                ) : isActiveLine ? (
                  <p
                    className="flex flex-wrap gap-x-[0.28em] gap-y-1 text-2xl sm:text-3xl md:text-4xl lg:text-[40px] leading-snug tracking-tight select-none"
                    style={{
                      filter: 'drop-shadow(0 4px 24px var(--lyric-glow, rgba(255,255,255,0.28)))',
                    }}
                  >
                    {activeLineWords.map((wordData, wordIndex) => (
                      <span
                        key={`${lineIndex}-word-${wordIndex}`}
                        ref={(element) => {
                          activeWordRefs.current[wordIndex] = element;
                        }}
                        style={{
                          backgroundImage: WORD_SWEEP_GRADIENT,
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                        }}
                        className="inline-block transition-transform duration-150 ease-out"
                      >
                        {wordData.text}
                      </span>
                    ))}
                  </p>
                ) : (
                  <p
                    className="text-2xl sm:text-3xl md:text-4xl lg:text-[40px] leading-snug tracking-tight select-none transition-transform duration-200 motion-reduce:transition-none"
                    style={{
                      color: isPastLine ? 'var(--lyric-past, rgba(255,255,255,0.40))' : 'var(--lyric-inactive, rgba(255,255,255,0.44))',
                      transform: isHovered ? 'translateX(4px)' : undefined,
                    }}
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

export default memo(LyricsPanel);
