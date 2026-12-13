import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import gsap from 'gsap';
import { RiFocus3Line } from '@remixicon/react';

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
  'linear-gradient(to right, #FFFFFF 0%, #FFFFFF calc(var(--word-pct, 0%) - ' +
  WORD_SWEEP_SOFT_EDGE_PERCENT +
  '%), rgba(255, 255, 255, 0.36) var(--word-pct, 0%), rgba(255, 255, 255, 0.36) 100%)';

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

  if (Array.isArray(line.words) && line.words.length > 0) {
    return line.words.map((wordEntry, wordIndex) => {
      const wordStartTime = Number(wordEntry.start ?? wordEntry.time ?? line.time);
      const nextWord = line.words[wordIndex + 1];
      const nextWordStartTime = nextWord
        ? Number(nextWord.start ?? nextWord.time)
        : wordStartTime + WORD_FALLBACK_DURATION_SEC;

      const wordEndTime = Math.max(
        wordStartTime + WORD_MIN_DURATION_SEC,
        Number(wordEntry.end ?? nextWordStartTime),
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

  const lineStartTime = Number(line.time) || 0;
  const nextLineTimeGap = nextLine ? Number(nextLine.time) - lineStartTime : LINE_FALLBACK_DURATION_SEC;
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

export default function LyricsPanel({
  lyrics = [],
  currentTime = 0,
  isPlaying = false,
  onSeek,
  songTitle = '',
  songArtist = '',
}) {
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

    let rafId;
    const tick = () => {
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

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, activeLineWords]);

  const scrollToActive = useCallback((instant = false) => {
    const container = containerRef.current;
    if (!container) return;

    if (activeIndex < 0) {
      if (instant) {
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

    if (instant) {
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
          <RiFocus3Line className="w-3.5 h-3.5 text-white animate-pulse" />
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

            // Calculate the signed distance (-2, -1, 0, 1, 2, 3...)
            const relativeIndex = lineIndex - activeIndex;

            const isInstrumentalMarker = isInstrumentalLine(line.text);

            const depthTier = getDepthOfFieldTier(relativeIndex);
            const { blur: lineBlur, scale: lineScale, opacity: lineOpacity } = DEPTH_OF_FIELD_TIERS[depthTier];

            const effectiveLineBlur = isHovered && !isActiveLine ? 'blur(0px)' : lineBlur;
            const effectiveLineOpacity = isHovered && !isActiveLine ? 0.9 : lineOpacity;

            return (
              <div
                key={`${lineIndex}-${line.time}`}
                ref={(element) => {
                  if (element) lineRefs.current[lineIndex] = element;
                }}
                onClick={() => {
                  onSeek?.(line.time);
                  isUserInteractingRef.current = false;
                  setIsUserScrolledAway(false);
                }}
                onMouseEnter={() => setHoveredIdx(lineIndex)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{
                  filter: effectiveLineBlur,
                  transform: `${lineScale} translateZ(0)`,
                  opacity: effectiveLineOpacity,
                }}
                className={`group transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer origin-left will-change-[transform,filter,opacity] ${
                  isActiveLine ? 'font-bold' : 'font-medium'
                }`}
              >
                {isInstrumentalMarker ? (
                  <div className="flex items-center space-x-2.5 py-4">
                    <span
                      className={`inline-block rounded-full w-3 h-3 bg-white transition-all duration-300 ${
                        isActiveLine
                          ? 'animate-bounce shadow-[0_0_12px_rgba(255,255,255,0.8)] opacity-100'
                          : 'opacity-30 scale-90'
                      }`}
                      style={{ animationDuration: '1.5s' }}
                    />
                    <span
                      className={`inline-block rounded-full w-3 h-3 bg-white transition-all duration-300 ${
                        isActiveLine
                          ? 'shadow-[0_0_12px_rgba(255,255,255,0.8)] opacity-100'
                          : 'opacity-30 scale-100'
                      }`}
                      style={{ animationDuration: '1.2s', animationDelay: '0.2s' }}
                    />
                    <span
                      className={`inline-block rounded-full w-3 h-3 bg-white transition-all duration-300 ${
                        isActiveLine
                          ? 'animate-bounce shadow-[0_0_12px_rgba(255,255,255,0.8)] opacity-100'
                          : 'opacity-30 scale-90'
                      }`}
                      style={{ animationDuration: '1.2s', animationDelay: '0.4s' }}
                    />
                  </div>
                ) : isActiveLine ? (
                  <p className="flex flex-wrap gap-x-[0.28em] gap-y-1 text-2xl sm:text-3xl md:text-4xl lg:text-[40px] leading-snug tracking-tight select-none drop-shadow-[0_4px_28px_rgba(255,255,255,0.30)]">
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
                        className="inline-block transition-transform duration-150 ease-out will-change-transform"
                      >
                        {wordData.text}
                      </span>
                    ))}
                  </p>
                ) : (
                  <p
                    className={`text-2xl sm:text-3xl md:text-4xl lg:text-[40px] leading-snug tracking-tight select-none transition-transform duration-200 ${
                      isPastLine ? 'text-white/45' : 'text-white/35'
                    } ${isHovered ? 'translate-x-1' : ''}`}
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
