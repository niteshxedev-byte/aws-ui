import { memo, useState, useEffect, useRef, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import gsap from 'gsap';
import {
  RiCloseLine,
  RiFullscreenLine,
  RiFullscreenExitLine,
  RiStarLine,
  RiStarFill,
  RiMoreFill,
  RiShuffleLine,
  RiSkipBackFill,
  RiPlayFill,
  RiPauseFill,
  RiSkipForwardFill,
  RiRepeatLine,
  RiRepeatOneLine,
  RiChat1Line,
  RiPlayListLine,
  RiVolumeUpLine,
  RiVolumeMuteLine,
  RiMovieLine,
  RiMovieFill,
  RiAspectRatioLine,
  RiPaletteLine,
  RiCheckLine,
} from '@remixicon/react';
import MeshBackdrop from './MeshBackdrop';
import LyricsPanel from './LyricsPanel';
import { selectPlayerTheme, setPlayerTheme } from '../store/slices/uiSlice';
import { PLAYER_THEME_LIST } from '../themes/playerThemes';
import {
  extractYouTubeVideoId,
  getYouTubeThumbnailUrl,
  resolveTrackCover,
  clampFiniteNumber,
} from '../utils/player';
import { usePlaybackTime, getPlaybackTime } from '../utils/playbackTime';

const FullScreenDockScrubber = memo(function FullScreenDockScrubber({ duration, onDockSeek, formatTime }) {
  const currentTime = usePlaybackTime();
  const ratio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  return (
    <div className="flex flex-col flex-1 justify-center pr-1 min-w-0">
      <div className="group/scrub relative flex items-center w-full h-3 cursor-pointer">
        <div className="relative bg-white/25 rounded-full w-full h-1 sm:h-1.5 group-hover/scrub:h-2 overflow-hidden transition-[height] duration-150">
          <div
            className="bg-white rounded-full w-full h-full origin-left"
            style={{ transform: `scaleX(${ratio})` }}
          />
        </div>

        <div
          className="top-1/2 absolute bg-white opacity-0 group-hover/scrub:opacity-100 shadow-md -ml-1 rounded-full w-2.5 sm:w-3 h-2.5 sm:h-3 transition-opacity -translate-y-1/2 pointer-events-none"
          style={{ left: `${ratio * 100}%` }}
        />

        <input
          type="range"
          min="0"
          max={duration || 100}
          value={currentTime}
          onChange={onDockSeek}
          className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
          aria-label="Seek track time"
        />
      </div>

      <div className="flex justify-between items-center -mt-0.5 font-mono tabular-nums text-[9px] text-white/50 sm:text-[10px] select-none">
        <span>{formatTime ? formatTime(currentTime) : currentTime}</span>
        <span>
          -{formatTime ? formatTime(Math.max(0, duration - currentTime)) : 0}
        </span>
      </div>
    </div>
  );
});

function FullScreenPlayer({
  isOpen,
  onClose,
  currentTrack,
  isPlaying,
  isFavorited,
  isShuffle,
  isRepeat,
  duration,
  volume,
  isMuted,
  queue = [],
  onTogglePlay,
  onToggleFavorite,
  onToggleShuffle,
  onToggleRepeat,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onPlayTrack,
  onVideoModeChange,
  formatTime,
}) {
  const dispatch = useDispatch();
  const playerTheme = useSelector(selectPlayerTheme);

  const [panelMode, setPanelMode] = useState('lyrics'); // 'lyrics' | 'queue' | null
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const [isBrowserFullScreen, setIsBrowserFullScreen] = useState(false);
  const [isVolumeHovered, setIsVolumeHovered] = useState(false);
  const [isDraggingVolume, setIsDraggingVolume] = useState(false);
  const [isVideoMode, setIsVideoMode] = useState(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState(true);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isTheaterQueueOpen, setIsTheaterQueueOpen] = useState(false);
  const [isControlsVisible, setIsControlsVisible] = useState(true);
  const [isYtApiLoaded, setIsYtApiLoaded] = useState(() => typeof window !== 'undefined' && !!(window.YT && window.YT.Player));

  const containerRef = useRef(null);
  const rightColRef = useRef(null);
  const leftColRef = useRef(null);
  const artCardRef = useRef(null);
  const leftMetaRef = useRef(null);
  const toolbarRef = useRef(null);
  const isClosingRef = useRef(false);
  const controlsTimeoutRef = useRef(null);

  const videoStartTimeRef = useRef(0);
  const wasPlayingBeforeVideoRef = useRef(false);
  const ytPlayerRef = useRef(null);
  const ytSlotContainerRef = useRef(null);
  const videoSyncIntervalRef = useRef(null);

  const trackVideoId = extractYouTubeVideoId(currentTrack);
  const prevTrackVideoIdRef = useRef(trackVideoId);
  const onSeekRef = useRef(onSeek);
  onSeekRef.current = onSeek;
  const flipRafRef = useRef(null);
  const fallbackCover = getYouTubeThumbnailUrl(trackVideoId);
  const displayCover = resolveTrackCover(currentTrack) || fallbackCover;

  // Bootstrap YouTube IFrame Player API lazily only when Video Mode is requested
  useEffect(() => {
    if (!isOpen || !isVideoMode || typeof window === 'undefined') return;
    if (window.YT && window.YT.Player) {
      setIsYtApiLoaded(true);
      return;
    }
    const prevReady = window.onYouTubeIframeAPIReady;
    const handleReady = () => {
      if (typeof prevReady === 'function') prevReady();
      setIsYtApiLoaded(true);
    };
    window.onYouTubeIframeAPIReady = handleReady;
    if (!document.getElementById('bitchord-yt-api-script')) {
      const script = document.createElement('script');
      script.id = 'bitchord-yt-api-script';
      script.src = 'https://www.youtube.com/iframe_api';
      document.body.appendChild(script);
    }
    return () => {
      if (window.onYouTubeIframeAPIReady === handleReady) {
        window.onYouTubeIframeAPIReady = prevReady;
      }
    };
  }, [isOpen, isVideoMode]);

  // Auto-hide controls in Theater Mode after 3.2 seconds of mouse inactivity (disabled while music list or volume dragging is active)
  const handleMouseMove = useCallback(() => {
    setIsControlsVisible(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    if (isTheaterMode && isVideoMode && isVideoPlaying && !isTheaterQueueOpen && !isDraggingVolume && !isVolumeHovered) {
      controlsTimeoutRef.current = setTimeout(() => {
        setIsControlsVisible(false);
      }, 3200);
    }
  }, [isTheaterMode, isVideoMode, isVideoPlaying, isTheaterQueueOpen, isDraggingVolume, isVolumeHovered]);

  useEffect(() => {
    if (!isTheaterMode || !isVideoMode || !isVideoPlaying || isTheaterQueueOpen || isDraggingVolume || isVolumeHovered) {
      setIsControlsVisible(true);
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    } else {
      controlsTimeoutRef.current = setTimeout(() => {
        setIsControlsVisible(false);
      }, 3200);
    }
    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, [isTheaterMode, isVideoMode, isVideoPlaying, isTheaterQueueOpen, isDraggingVolume, isVolumeHovered]);

  // Synchronized Audio <-> Music Video switcher
  const handleSetVideoMode = useCallback((enable) => {
    const nextState = typeof enable === 'boolean' ? enable : !isVideoMode;
    if (nextState === isVideoMode) return;

    const liveTime = getPlaybackTime();
    if (nextState) {
      videoStartTimeRef.current = liveTime;
      wasPlayingBeforeVideoRef.current = isPlaying;
      setIsVideoPlaying(true);
      setIsVideoMode(true);
      onVideoModeChange?.(true);
    } else {
      let resumeTime = liveTime;
      if (ytPlayerRef.current && typeof ytPlayerRef.current.getCurrentTime === 'function') {
        try {
          const cur = ytPlayerRef.current.getCurrentTime();
          if (typeof cur === 'number' && !isNaN(cur) && cur >= 0) {
            resumeTime = cur;
          }
        } catch { }
      }

      if (videoSyncIntervalRef.current) {
        clearInterval(videoSyncIntervalRef.current);
        videoSyncIntervalRef.current = null;
      }
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch { }
        ytPlayerRef.current = null;
      }

      setIsTheaterMode(false);
      setIsTheaterQueueOpen(false);
      setIsVideoMode(false);
      onVideoModeChange?.(false, resumeTime, true);
      onSeekRef.current?.({ target: { value: resumeTime } });
    }
  }, [isVideoMode, isPlaying, onVideoModeChange]);

  // Dedicated dock controls for video mode (no YT controls needed)
  const handleDockPlayPause = useCallback(() => {
    if (isVideoMode) {
      if (ytPlayerRef.current) {
        try {
          const state = typeof ytPlayerRef.current.getPlayerState === 'function' ? ytPlayerRef.current.getPlayerState() : -1;
          if (state === 1) { // playing -> pause
            ytPlayerRef.current.pauseVideo();
            setIsVideoPlaying(false);
          } else { // paused -> play
            ytPlayerRef.current.playVideo();
            setIsVideoPlaying(true);
          }
        } catch (e) {
          setIsVideoPlaying((p) => !p);
        }
      } else {
        setIsVideoPlaying((p) => !p);
      }
    } else {
      onTogglePlay?.();
    }
  }, [isVideoMode, onTogglePlay]);

  const handleDockSeek = useCallback((e) => {
    const val = clampFiniteNumber(e?.target?.value, 0, Math.max(duration || 36000, 100), 0);
    if (isVideoMode && ytPlayerRef.current && typeof ytPlayerRef.current.seekTo === 'function') {
      try {
        ytPlayerRef.current.seekTo(val, true);
      } catch { /* ignore */ }
    }
    onSeek?.(e);
  }, [isVideoMode, duration, onSeek]);

  const handleDockVolumeChange = useCallback((e) => {
    e?.stopPropagation?.();
    const val = clampFiniteNumber(e?.target?.value, 0, 100, volume);
    if (isVideoMode && ytPlayerRef.current) {
      try {
        if (typeof ytPlayerRef.current.setVolume === 'function') {
          ytPlayerRef.current.setVolume(val);
        }
        if (val === 0 && typeof ytPlayerRef.current.mute === 'function') {
          ytPlayerRef.current.mute();
        } else if (val > 0 && typeof ytPlayerRef.current.unMute === 'function') {
          ytPlayerRef.current.unMute();
        }
      } catch { /* ignore */ }
    }
    onVolumeChange?.(e);
  }, [isVideoMode, volume, onVolumeChange]);

  const handleDockToggleMute = useCallback((e) => {
    e?.stopPropagation?.();
    if (isVideoMode && ytPlayerRef.current) {
      try {
        if (isMuted) {
          ytPlayerRef.current.unMute();
          if (volume > 0 && typeof ytPlayerRef.current.setVolume === 'function') {
            ytPlayerRef.current.setVolume(volume);
          }
        } else {
          ytPlayerRef.current.mute();
        }
      } catch (err) { }
    }
    onToggleMute?.();
  }, [isVideoMode, isMuted, volume, onToggleMute]);

  // Setup YouTube player instance without YT controls strictly at 00:00 and without captions
  const setupPlayer = useCallback(() => {
    if (!isVideoMode || !trackVideoId || !window.YT || !window.YT.Player) return;

    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.destroy();
      } catch (e) {  }
      ytPlayerRef.current = null;
    }

    let slot = document.getElementById('bitchord-yt-player-slot');
    if (!slot && ytSlotContainerRef.current) {
      ytSlotContainerRef.current.replaceChildren();
      slot = document.createElement('div');
      slot.id = 'bitchord-yt-player-slot';
      slot.style.width = '100%';
      slot.style.height = '100%';
      ytSlotContainerRef.current.appendChild(slot);
    }
    if (!slot) return;

    const startSec = Math.floor(videoStartTimeRef.current || currentTimeRef.current || 0);

    try {
      ytPlayerRef.current = new window.YT.Player('bitchord-yt-player-slot', {
        width: '100%',
        height: '100%',
        videoId: trackVideoId,
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          autoplay: 1,
          start: startSec,
          controls: 0,       // HIDE YOUTUBE CONTROLS
          disablekb: 1,      // DISABLE YOUTUBE KEYBOARD CONTROLS
          fs: 0,             // HIDE YOUTUBE FULLSCREEN BUTTON
          iv_load_policy: 3, // HIDE ANNOTATIONS
          modestbranding: 1, // HIDE YOUTUBE LOGO
          rel: 0,            // NO RELATED VIDEOS
          playsinline: 1,
          cc_load_policy: 0, // HIDE CLOSED CAPTIONS & SUBTITLES
          cc_lang_pref: 'invalid',
        },
        events: {
          onReady: (e) => {
            if (startSec > 0) {
              try {
                e.target.seekTo(startSec, true);
              } catch (err) { }
            }
            e.target.playVideo();
            setIsVideoPlaying(true);
            videoStartTimeRef.current = 0;
            try {
              if (typeof e.target.unloadModule === 'function') {
                e.target.unloadModule('captions');
                e.target.unloadModule('cc');
              }
              if (typeof e.target.setOption === 'function') {
                e.target.setOption('captions', 'track', {});
                e.target.setOption('cc', 'track', {});
              }
            } catch (err) { }
          },
          onApiChange: (e) => {
            try {
              if (typeof e.target.unloadModule === 'function') {
                e.target.unloadModule('captions');
                e.target.unloadModule('cc');
              }
              if (typeof e.target.setOption === 'function') {
                e.target.setOption('captions', 'track', {});
                e.target.setOption('cc', 'track', {});
              }
            } catch (err) { }
          },
          onStateChange: (e) => {
            try {
              if (typeof e.target.unloadModule === 'function') {
                e.target.unloadModule('captions');
                e.target.unloadModule('cc');
              }
            } catch (err) { }
            if (e.data === 1) { // PLAYING
              setIsVideoPlaying(true);
              if (videoSyncIntervalRef.current) clearInterval(videoSyncIntervalRef.current);
              videoSyncIntervalRef.current = setInterval(() => {
                if (ytPlayerRef.current && typeof ytPlayerRef.current.getCurrentTime === 'function') {
                  const cur = ytPlayerRef.current.getCurrentTime();
                  if (typeof cur === 'number' && !isNaN(cur) && cur >= 0) {
                    onSeekRef.current?.({ target: { value: cur } });
                  }
                }
              }, 500);
            } else if (e.data === 2) { // PAUSED
              setIsVideoPlaying(false);
              if (videoSyncIntervalRef.current) {
                clearInterval(videoSyncIntervalRef.current);
                videoSyncIntervalRef.current = null;
              }
            } else {
              if (videoSyncIntervalRef.current) {
                clearInterval(videoSyncIntervalRef.current);
                videoSyncIntervalRef.current = null;
              }
            }
          },
        },
      });
    } catch {
      // Ignore YT.Player initialization errors
    }
  }, [isVideoMode, trackVideoId]);

  // Mount player when entering video mode, clean up on exit
  useEffect(() => {
    if (!isVideoMode) {
      if (videoSyncIntervalRef.current) {
        clearInterval(videoSyncIntervalRef.current);
        videoSyncIntervalRef.current = null;
      }
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch (e) { }
        ytPlayerRef.current = null;
      }
      return;
    }

    const timer = setTimeout(setupPlayer, 150);
    return () => {
      clearTimeout(timer);
    };
  }, [isVideoMode, isYtApiLoaded, setupPlayer]);

  // When track ACTUALLY changes to a DIFFERENT song while video is active, load new video seamlessly starting at 00:00
  useEffect(() => {
    if (!trackVideoId) return;

    if (prevTrackVideoIdRef.current !== trackVideoId) {
      prevTrackVideoIdRef.current = trackVideoId;

      if (isVideoMode) {
        videoStartTimeRef.current = 0;
        onSeekRef.current?.({ target: { value: 0 } });

        if (ytPlayerRef.current && typeof ytPlayerRef.current.loadVideoById === 'function') {
          try {
            ytPlayerRef.current.loadVideoById({
              videoId: trackVideoId,
              startSeconds: 0,
            });
            ytPlayerRef.current.seekTo(0, true);
            ytPlayerRef.current.playVideo();
            setIsVideoPlaying(true);
            if (typeof ytPlayerRef.current.unloadModule === 'function') {
              ytPlayerRef.current.unloadModule('captions');
              ytPlayerRef.current.unloadModule('cc');
            }
          } catch {
            setupPlayer();
          }
        } else {
          setupPlayer();
        }
      }
    }
  }, [trackVideoId, isVideoMode, setupPlayer]);

  // Centralized track selector ensuring seamless video loading & 00:00 start
  const handleSelectTrack = useCallback((track) => {
    videoStartTimeRef.current = 0;
    onSeekRef.current?.({ target: { value: 0 } });
    const targetVid = track?.videoId || (track?.id && !track.id.startsWith('song-') && !track.id.startsWith('hero-') ? track.id : null);
    if (isVideoMode && targetVid && ytPlayerRef.current && typeof ytPlayerRef.current.loadVideoById === 'function') {
      try {
        ytPlayerRef.current.loadVideoById({
          videoId: targetVid,
          startSeconds: 0,
        });
        ytPlayerRef.current.seekTo(0, true);
        ytPlayerRef.current.playVideo();
        setIsVideoPlaying(true);
        if (typeof ytPlayerRef.current.unloadModule === 'function') {
          ytPlayerRef.current.unloadModule('captions');
          ytPlayerRef.current.unloadModule('cc');
        }
      } catch (e) { }
    }
    onPlayTrack?.(track);
  }, [isVideoMode, onSeek, onPlayTrack]);

  // Smooth FLIP animation for Left Column when panel opens/closes
  const flipLeftCol = (action) => {
    if (!leftColRef.current) {
      action();
      return;
    }
    const firstRect = leftColRef.current.getBoundingClientRect();
    action();
    if (flipRafRef.current) cancelAnimationFrame(flipRafRef.current);
    flipRafRef.current = requestAnimationFrame(() => {
      flipRafRef.current = null;
      if (!leftColRef.current) return;
      const lastRect = leftColRef.current.getBoundingClientRect();
      const deltaX = firstRect.left - lastRect.left;
      if (Math.abs(deltaX) > 2) {
        gsap.fromTo(
          leftColRef.current,
          { x: deltaX },
          { x: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' }
        );
      }
    });
  };

  // Reverse GSAP exit animation when closing Lyrics or Up Next
  const closeRightPanel = () => {
    if (isClosingRef.current || !rightColRef.current) {
      flipLeftCol(() => setPanelMode(null));
      return;
    }

    isClosingRef.current = true;

    // Smoothly reverse the animation: fade out and slide right
    gsap.to(rightColRef.current, {
      opacity: 0,
      x: 40,
      scale: 0.96,
      duration: 0.2,
      ease: 'power2.in',
      onComplete: () => {
        flipLeftCol(() => {
          setPanelMode(null);
          isClosingRef.current = false;
        });
      },
    });
  };

  const openRightPanel = (targetMode) => {
    if (isClosingRef.current) return;
    flipLeftCol(() => {
      setPanelMode(targetMode);
    });
  };

  // GSAP Entrance animation when right column opens
  useEffect(() => {
    if (panelMode !== null && rightColRef.current && !isClosingRef.current) {
      gsap.fromTo(
        rightColRef.current,
        { opacity: 0, x: 40, scale: 0.96 },
        {
          opacity: 1,
          x: 0,
          scale: 1,
          duration: 0.38,
          ease: 'power2.out',
          clearProps: 'transform',
        }
      );
    }
  }, [panelMode]);

  // Sync browser fullscreen status only while player is open
  useEffect(() => {
    if (!isOpen) return;
    const handleFsChange = () => {
      setIsBrowserFullScreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, [isOpen]);

  // Unmount cleanup for YT player, polling interval, rAF, and GSAP tweens
  useEffect(() => {
    const container = containerRef.current;
    const rightCol = rightColRef.current;
    const leftCol = leftColRef.current;
    return () => {
      if (videoSyncIntervalRef.current) {
        clearInterval(videoSyncIntervalRef.current);
        videoSyncIntervalRef.current = null;
      }
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch { }
        ytPlayerRef.current = null;
      }
      if (flipRafRef.current) {
        cancelAnimationFrame(flipRafRef.current);
        flipRafRef.current = null;
      }
      if (container) gsap.killTweensOf(container);
      if (rightCol) gsap.killTweensOf(rightCol);
      if (leftCol) gsap.killTweensOf(leftCol);
    };
  }, []);

  const handleClosePlayer = useCallback(() => {
    if (isVideoMode) {
      handleSetVideoMode(false);
    }
    if (containerRef.current) {
      gsap.to(containerRef.current, {
        opacity: 0,
        y: 60,
        scale: 0.94,
        duration: 0.35,
        ease: 'power3.in',
        onComplete: onClose,
      });
    } else {
      onClose?.();
    }
  }, [onClose, isVideoMode, handleSetVideoMode]);

  // Keyboard shortcut: Escape to exit Theater Mode or close FullScreenPlayer, Space to toggle play
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (document.fullscreenElement) {
          try {
            document.exitFullscreen();
          } catch (err) { }
          return;
        }
        if (isTheaterMode && isVideoMode && isTheaterQueueOpen) {
          setIsTheaterQueueOpen(false);
        } else if (isTheaterMode && isVideoMode) {
          setIsTheaterMode(false);
          setIsTheaterQueueOpen(false);
        } else {
          handleClosePlayer();
        }
      } else if (e.code === 'Space' && e.target.tagName !== 'INPUT') {
        e.preventDefault();
        handleDockPlayPause();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isTheaterMode, isVideoMode, isTheaterQueueOpen, handleDockPlayPause, handleClosePlayer]);

  // Signature Apple Music entrance animation with GSAP Timeline
  useEffect(() => {
    if (isOpen && containerRef.current) {
      const tl = gsap.timeline();

      // 1. Fullscreen modal rises and expands smoothly
      tl.fromTo(
        containerRef.current,
        { opacity: 0, y: 60, scale: 0.94 },
        { opacity: 1, y: 0, scale: 1, duration: 0.52, ease: 'power3.out', clearProps: 'transform' }
      );

      // 2. Artwork springs into view
      if (artCardRef.current) {
        tl.fromTo(
          artCardRef.current,
          { opacity: 0, scale: 0.8, y: 28 },
          { opacity: 1, scale: 1, y: 0, duration: 0.58, ease: 'back.out(1.4)', clearProps: 'transform' },
          '-=0.42'
        );
      }

      // 3. Track metadata, Scrubber, Transport stagger in
      if (leftMetaRef.current && leftMetaRef.current.children) {
        tl.fromTo(
          leftMetaRef.current.children,
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 0.45, stagger: 0.07, ease: 'power3.out', clearProps: 'transform,opacity' },
          '-=0.46'
        );
      }

      // 4. Right column (Lyrics or Up Next) glides in from the right
      if (rightColRef.current) {
        tl.fromTo(
          rightColRef.current,
          { opacity: 0, x: 45 },
          { opacity: 1, x: 0, duration: 0.5, ease: 'power3.out', clearProps: 'transform,opacity' },
          '-=0.44'
        );
      }

      // 5. Bottom toolbar floats upward into place
      if (toolbarRef.current) {
        tl.fromTo(
          toolbarRef.current,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', clearProps: 'transform,opacity' },
          '-=0.36'
        );
      }
    }
  }, [isOpen]);

  const toggleBrowserFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => { });
    } else {
      document.exitFullscreen?.().catch(() => { });
    }
  };

  const handleToggleLyrics = () => {
    if (isClosingRef.current) return;
    if (panelMode === 'lyrics') {
      closeRightPanel();
    } else if (panelMode === null) {
      openRightPanel('lyrics');
    } else {
      // Switch from queue to lyrics
      if (rightColRef.current) {
        gsap.fromTo(
          rightColRef.current,
          { opacity: 0.35, y: 12 },
          { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }
        );
      }
      setPanelMode('lyrics');
    }
  };

  const handleToggleQueue = () => {
    if (isClosingRef.current) return;
    if (isTheaterMode && isVideoMode) {
      setIsTheaterQueueOpen((prev) => !prev);
      return;
    }
    if (panelMode === 'queue') {
      closeRightPanel();
    } else if (panelMode === null) {
      openRightPanel('queue');
    } else {
      // Switch from lyrics to queue
      if (rightColRef.current) {
        gsap.fromTo(
          rightColRef.current,
          { opacity: 0.35, y: 12 },
          { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }
        );
      }
      setPanelMode('queue');
    }
  };

  if (!isOpen || !currentTrack) return null;

  const showRightColumn = panelMode !== null && !isTheaterMode;

  return (
    <div
      ref={containerRef}
      data-player-theme={playerTheme.id}
      style={playerTheme.cssTokens}
      onMouseMove={handleMouseMove}
      className={`z-[60] fixed inset-0 flex flex-col justify-between bg-[var(--player-bg,#0A0A0C)] overflow-hidden text-[var(--text-primary,#FFFFFF)] transition-all duration-300 motion-reduce:transition-none select-none ${isTheaterMode && isVideoMode && !isControlsVisible ? 'cursor-none' : 'cursor-default'
        }`}
      role="dialog"
      aria-modal="true"
      aria-label="Now Playing Full Screen"
    >
      {/* 1. Dynamic Animated Ambient Artwork Image Backdrop Behind Frosted Glass */}
      <MeshBackdrop
        artworkUrl={displayCover}
        fallbackUrl={fallbackCover}
        palette={currentTrack.palette || playerTheme.fallbackPalette}
        isPlaying={isPlaying}
        theme={playerTheme}
      />

      {/* 2. THEATER MODE FLOATING TOP HEADER OVERLAY (100vw × 100vh) */}
      {isTheaterMode && isVideoMode &&
        <header
          className={`fixed top-0 inset-x-0 z-50 flex items-center justify-between px-4 sm:px-8 lg:px-12 py-4 bg-gradient-to-b from-black/90 via-black/50 to-transparent transition-all duration-300 pointer-events-auto ${isControlsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3 pointer-events-none'
            }`}  >
          {/* Left: Track Info & Theater Badge */}
          <div className="flex items-center space-x-3 min-w-0">
            <img
              src={displayCover}
              alt={currentTrack.title}
              className="shadow-md border border-white/20 rounded-lg w-10 h-10 object-cover shrink-0"
              onError={(e) => {
                const safeThumb = getYouTubeThumbnailUrl(trackVideoId);
                if (safeThumb && e.currentTarget.src !== safeThumb) {
                  e.currentTarget.src = safeThumb;
                }
              }}
            />
            <div className="flex flex-col justify-center min-w-0">
              <h3
                className="max-w-[260px] sm:max-w-md lg:max-w-xl font-display font-bold text-white text-sm sm:text-base lg:text-lg truncate leading-tight tracking-tight"
                style={{ fontFamily: "'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif" }}
                title={currentTrack.title}
              >
                {currentTrack.title}
              </h3>
              {currentTrack.artist && (
                <p className="font-medium text-white/60 text-xs sm:text-sm truncate leading-normal">
                  {currentTrack.artist}
                </p>
              )}
            </div>
          </div>

        </header>
      }

      {/* 2b. THEATER MODE FLOATING MUSIC LIST (IN FRONT OF VIDEO PLAYER WITH DULLED BACKDROP) */}
      {isTheaterMode && isVideoMode && isTheaterQueueOpen && (
        <>
          {/* Dulled Screen Dimmer Backdrop */}
          <div
            onClick={() => setIsTheaterQueueOpen(false)}
            className="z-40 fixed inset-0 bg-black/65 backdrop-blur-sm transition-opacity duration-300 cursor-pointer"
            title="Click to dismiss Music List and return to clear video"
          />

          {/* Floating Music List Drawer in Front of Video */}
          <aside
            className="top-0 right-0 bottom-0 z-50 fixed flex flex-col bg-[#141416]/95 shadow-[-20px_0_60px_rgba(0,0,0,0.9)] backdrop-blur-2xl px-5 sm:px-6 pt-5 pb-6 border-white/15 border-l w-full sm:max-w-md md:max-w-lg transition-all duration-300 select-none"
            aria-label="Music List"
          >
            {/* Drawer Header */}
            <div className="flex justify-between items-center pb-4 border-white/10 border-b shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="bg-[#FA2D48]/15 p-2 border border-[#FA2D48]/30 rounded-xl text-[#FA2D48]">
                  <RiPlayListLine className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h2 className="font-bold text-white text-base tracking-tight">Music List</h2>
                    <span className="bg-white/10 px-2 py-0.5 border border-white/10 rounded-full font-semibold text-[11px] text-white/70">
                      {queue.length} songs
                    </span>
                  </div>
                  <p className="text-white/50 text-xs">Pick a track to stream live video</p>
                </div>
              </div>

              <button
                onClick={() => setIsTheaterQueueOpen(false)}
                className="bg-white/10 hover:bg-white/20 p-2 rounded-full text-white/70 hover:text-white active:scale-95 transition-all cursor-pointer"
                title="Close Music List (Esc)"
                aria-label="Close Music List"
              >
                <RiCloseLine className="w-5 h-5" />
              </button>
            </div>

            {/* Now Playing Mini Card */}
            {currentTrack && (
              <div className="flex items-center space-x-3 bg-white/[0.07] mt-4 p-3 border border-white/15 rounded-xl shrink-0">
                <img
                  src={displayCover}
                  alt={currentTrack.title}
                  className="shadow-md border border-white/20 rounded-lg w-11 h-11 object-cover shrink-0"
                  onError={(e) => {
                    if (trackVideoId) {
                      e.currentTarget.src = `https://i.ytimg.com/vi/${trackVideoId}/hqdefault.jpg`;
                    }
                  }}
                />
                <div className="flex-1 min-w-0">
                  <span className="flex items-center font-bold text-[#FA2D48] text-[10px] uppercase tracking-wider">
                    <span className="inline-block bg-[#FA2D48] mr-1.5 rounded-full w-1.5 h-1.5 animate-pulse" />
                    Now Playing
                  </span>
                  <p className="font-bold text-white text-sm truncate">{currentTrack.title}</p>
                  <p className="text-white/60 text-xs truncate">{currentTrack.artist}</p>
                </div>
              </div>
            )}

            {/* Track List Section Header */}
            <div className="flex justify-between items-center mt-4 px-1 font-semibold text-white/50 text-xs shrink-0">
              <span>Up Next Queue</span>
              <span>Click to play</span>
            </div>

            {/* Scrollable Track Items */}
            <div className="flex-1 space-y-1.5 mt-2 pr-1 overflow-y-auto">
              {queue.map((track, idx) => {
                const trackVid = track.videoId || (track.id && !track.id.startsWith('song-') ? track.id : null);
                const itemCover = track.cover && !track.cover.includes('cream-mw2')
                  ? track.cover
                  : (trackVid ? `https://i.ytimg.com/vi/${trackVid}/hqdefault.jpg` : 'https://i.ytimg.com/vi/QWfHUU4tz5c/hqdefault.jpg');
                const isCurrent = (track.id || track.videoId) === (currentTrack?.id || currentTrack?.videoId);

                return (
                  <div
                    key={track.id || track.videoId || idx}
                    onClick={() => {
                      handleSelectTrack(track);
                    }}
                    className={`flex items-center space-x-3 p-2.5 rounded-xl cursor-pointer transition-all duration-150 ${isCurrent
                      ? 'bg-[#FA2D48]/20 border border-[#FA2D48]/40 text-white shadow-md'
                      : 'hover:bg-white/10 text-white/80 hover:text-white border border-transparent'
                      }`}
                  >
                    <div className="relative border border-white/10 rounded-lg w-10 h-10 overflow-hidden shrink-0">
                      <img
                        src={itemCover}
                        alt={track.title}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          if (trackVid) {
                            e.currentTarget.src = `https://i.ytimg.com/vi/${trackVid}/hqdefault.jpg`;
                          }
                        }}
                      />
                      {isCurrent && (
                        <div className="absolute inset-0 flex justify-center items-center bg-black/40">
                          <RiPlayFill className="fill-[#FA2D48] w-4 h-4" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className={`text-sm truncate font-medium ${isCurrent ? 'text-white font-bold' : 'text-white/90'}`}>
                        {track.title}
                      </p>
                      <p className="text-white/50 text-xs truncate">
                        {track.artist}
                      </p>
                    </div>

                    <span className="font-mono tabular-nums text-white/40 text-xs shrink-0">
                      {track.duration || '3:30'}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Drawer Footer Tip */}
            <div className="flex justify-between items-center mt-3 pt-3 border-white/10 border-t text-white/40 text-xs shrink-0">
              <span>Click backdrop or press Esc to close</span>
              <button
                onClick={() => setIsTheaterQueueOpen(false)}
                className="font-medium text-white/70 hover:text-white underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </aside>
        </>
      )}

      {/* 3. MAIN CONTENT: Left Player Column + Right Lyrics/Queue Column */}
      <main
        className={`transition-all duration-500 ${isTheaterMode && isVideoMode
          ? 'fixed inset-0 z-30 w-screen h-screen m-0 p-0 overflow-hidden bg-black flex items-center justify-center'
          : 'z-10 relative flex flex-1 justify-center items-center px-4 sm:px-8 md:px-12 lg:px-16 pt-4 sm:pt-6 pb-1 min-h-0'
          }`}
      >
        <div
          className={`w-full h-full transition-all duration-500 items-center ${isTheaterMode && isVideoMode
            ? 'w-screen h-screen max-w-none m-0 p-0 flex items-center justify-center'
            : `max-w-7xl grid gap-6 md:gap-8 lg:gap-12 ${showRightColumn
              ? isVideoMode
                ? 'grid-cols-1 md:grid-cols-[minmax(340px,520px)_1fr]'
                : 'grid-cols-1 md:grid-cols-[minmax(260px,360px)_1fr]'
              : 'grid-cols-1 max-w-2xl mx-auto'
            }`
            }`}
        >
          {/* LEFT COLUMN: Large Artwork / Music Video, Track Details, Scrubber, Transport */}
          <section
            ref={leftColRef}
            className={`w-full transition-all duration-500 min-w-0 ${isTheaterMode && isVideoMode
              ? 'w-screen h-screen max-w-none m-0 p-0 flex items-center justify-center'
              : `flex flex-col justify-center mx-auto shrink-0 ${isVideoMode
                ? 'max-w-[460px] lg:max-w-[520px]'
                : 'max-w-[340px] md:max-w-[360px] lg:max-w-[380px]'
              } ${showRightColumn && !isTheaterMode ? 'hidden md:flex' : 'flex'}`
              }`}
          >

            {/* Album Artwork / Music Video Card with Glow */}
            <div
              ref={artCardRef}
              className={`transition-all duration-500 ${isTheaterMode && isVideoMode
                ? 'fixed inset-0 w-screen h-screen max-w-none max-h-none rounded-none aspect-auto bg-black flex items-center justify-center m-0 p-0 z-20'
                : `relative mx-auto w-full ${isVideoMode
                  ? 'max-w-full aspect-video max-h-[min(48vh,380px)]'
                  : 'max-w-[min(100%,calc(100dvh-260px),340px)] max-h-[min(45vh,340px)] aspect-square'
                }`
                }`}
            >
              {/* Lightweight Radiosity Ambient Glow */}
              <div
                aria-hidden="true"
                className={`-z-10 absolute -inset-6 opacity-55 rounded-3xl pointer-events-none ${isTheaterMode && isVideoMode ? 'hidden' : 'block'}`}
                style={{
                  background: `radial-gradient(circle at 50% 50%, ${currentTrack?.palette?.[0] || 'rgba(250,45,72,0.35)'} 0%, transparent 70%)`,
                }}
              />

              {!isVideoMode ? (
                /* Main Artwork (themed per ytm-rs preset) */
                <div className={playerTheme.artwork.containerClass || ''}>
                  <div
                    style={{ boxShadow: 'var(--art-shadow, 0 20px 50px rgba(0,0,0,0.65))' }}
                    className={`relative w-full aspect-square ${playerTheme.artwork.radiusClass} overflow-hidden border border-white/10 transition-transform duration-500 motion-reduce:transition-none ease-[cubic-bezier(0.34,1.3,0.64,1)] ${
                      playerTheme.artwork.shape === 'circle'
                        ? `vinyl-spin ${isPlaying ? 'vinyl-spin--playing' : ''}`
                        : isPlaying
                        ? 'scale-100'
                        : 'scale-[0.94]'
                    }`}
                  >
                    <img
                      src={displayCover}
                      alt={currentTrack?.title || 'Track Artwork'}
                      className={`w-full h-full object-cover ${
                        playerTheme.artwork.grayscale ? 'grayscale contrast-110' : ''
                      }`}
                      onError={(e) => {
                        const safeThumb = getYouTubeThumbnailUrl(trackVideoId);
                        if (safeThumb && e.currentTarget.src !== safeThumb) {
                          e.currentTarget.src = safeThumb;
                        }
                      }}
                    />
                    {playerTheme.artwork.showVinylSpindle && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 flex items-center justify-center"
                      >
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/75 border-2 border-white/25 shadow-inner flex items-center justify-center">
                          <div className="w-3.5 h-3.5 rounded-full bg-[#141416] border border-white/30" />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Official Music Video Screen (NO YT CONTROLS) */
                <div
                  className={`group/video relative bg-black select-none transition-all duration-500 [&_iframe]:w-full [&_iframe]:h-full [&_iframe]:border-0 ${isTheaterMode && isVideoMode
                    ? 'w-screen h-screen rounded-none border-0 shadow-none flex items-center justify-center'
                    : 'w-full h-full rounded-2xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden'
                    }`}
                >
                  {isYtApiLoaded ? (
                    <div ref={ytSlotContainerRef} className="w-full h-full pointer-events-none">
                      <div id="bitchord-yt-player-slot" className="w-full h-full" />
                    </div>
                  ) : trackVideoId ? (
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(trackVideoId)}?autoplay=1&start=0&controls=0&disablekb=1&fs=0&iv_load_policy=3&modestbranding=1&rel=0&playsinline=1&enablejsapi=1&cc_load_policy=0&cc_lang_pref=none`}
                      title={currentTrack?.title || 'Music Video'}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      className="border-0 w-full h-full pointer-events-none"
                    />
                  ) : null}

                  {/* Custom Glass Click-to-Play/Pause Overlay - NO YOUTUBE CONTROLS */}
                  <div
                    onClick={handleDockPlayPause}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setIsTheaterMode((prev) => !prev);
                    }}
                    className="z-10 absolute inset-0 flex justify-center items-center cursor-pointer select-none"
                    title="Click to Play/Pause, Double-click for Theater/Split View"
                  >
                    {/* Floating Play/Pause Ripple Indicator - Hidden in Full Screen & Theater Mode */}
                    {!(isTheaterMode || isBrowserFullScreen) && !isVideoPlaying && (
                      <div
                        className="bg-black/60 opacity-100 shadow-2xl backdrop-blur-md p-3.5 sm:p-4 border border-white/20 rounded-full text-white scale-100 transition-all duration-300 pointer-events-none"
                      >
                        <RiPlayFill className="fill-current ml-0.5 w-7 sm:w-8 h-7 sm:h-8" />
                      </div>
                    )}
                  </div>

                  {/* Top overlay controls in Normal Split View: Theater Mode button */}
                  {!isTheaterMode && (
                    <div className="top-3 right-3 z-20 absolute flex items-center space-x-2 opacity-0 group-hover/video:opacity-100 transition-opacity duration-300 pointer-events-auto">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsTheaterMode(true);
                        }}
                        className="flex items-center space-x-1.5 bg-black/60 hover:bg-black/80 shadow-lg backdrop-blur-md px-2.5 py-1.5 border border-white/20 rounded-lg font-medium text-white text-xs active:scale-95 transition-all cursor-pointer"
                        title="Full Stage Theater Mode (100vw × 100vh)"
                      >
                        <RiAspectRatioLine className="w-3.5 h-3.5" />
                        <span>Theater</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Container for Metadata, Scrubber & Controls (Hidden in Theater Mode) */}
            <div
              ref={leftMetaRef}
              className={`flex-col w-full min-w-0 ${isTheaterMode && isVideoMode ? 'hidden' : 'flex'
                }`}
            >
              {/* Track Title, Explicit Badge, Artists, Album & Action Buttons */}
              <div className="flex justify-between items-center gap-3 mt-4 w-full min-w-0">
                <div className="flex flex-col flex-1 gap-0.5 min-w-0">
                  {/* Single-line Title with Explicit Badge */}
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h1
                      className="min-w-0 font-semibold text-[17px] text-white sm:text-[18px] truncate tracking-tight"
                      title={currentTrack.title}
                    >
                      {currentTrack.title}
                    </h1>
                    {currentTrack.explicit && (
                      <span className="flex justify-center items-center bg-white/20 px-1.5 py-0.5 rounded font-bold text-[10px] text-white/90 shrink-0">
                        E
                      </span>
                    )}
                  </div>

                  {/* Single-line Artist & Album Subtitle */}
                  <p className="min-w-0 font-normal text-[13px] text-white/60 sm:text-[14px] truncate leading-normal">
                    <span>{currentTrack.artist}</span>
                    {currentTrack.album && (
                      <>
                        <span className="mx-1.5 text-white/30">•</span>
                        <span className="text-white/50">{currentTrack.album}</span>
                      </>
                    )}
                  </p>
                </div>

                {/* Compact Action Buttons: Star Favorite & More Options */}
                <div className="flex items-center space-x-1 shrink-0">
                  <button
                    onClick={onToggleFavorite}
                    className={`flex justify-center items-center rounded-full w-8 h-8 transition-all active:scale-90 cursor-pointer ${isFavorited
                      ? 'text-[#FA2D48] bg-white/10'
                      : 'text-white/60 hover:text-white hover:bg-white/10'
                      }`}
                    title={isFavorited ? 'Favorited' : 'Favorite'}
                    aria-label="Favorite"
                  >
                    {isFavorited ? (
                      <RiStarFill className="fill-current w-4 h-4 text-[#FA2D48]" />
                    ) : (
                      <RiStarLine className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    className="flex justify-center items-center hover:bg-white/10 rounded-full w-8 h-8 text-white/60 hover:text-white active:scale-90 transition-all cursor-pointer"
                    title="More Options"
                    aria-label="More Options"
                  >
                    <RiMoreFill className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* RIGHT COLUMN: Time-Synced Karaoke Lyrics or Up Next Queue */}
          {showRightColumn && (
            <section
              ref={rightColRef}
              className="flex flex-col w-full min-w-0 h-[calc(100dvh-130px)] md:h-[75vh] max-h-170"
            >
              {panelMode === 'lyrics' ? (
                <div className="flex flex-col w-full h-full min-h-0">
                  {/* Mobile-Only Header: Artwork thumbnail, Title, Artist, & Artwork toggle */}
                  <div className="md:hidden flex justify-between items-center mb-2 pb-3 border-white/10 border-b shrink-0">
                    <div className="flex items-center space-x-3 min-w-0">
                      <img
                        src={displayCover}
                        alt={currentTrack.title}
                        className="shadow-md border border-white/15 rounded-xl w-10 h-10 object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-white text-sm truncate">
                          {currentTrack.title}
                        </p>
                        <p className="text-white/60 text-xs truncate">
                          {currentTrack.artist}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1.5 shrink-0">
                      <button
                        onClick={() => handleSetVideoMode(!isVideoMode)}
                        className={`flex items-center space-x-1 px-2.5 py-1.5 rounded-full font-medium text-xs active:scale-95 transition-all cursor-pointer ${isVideoMode
                          ? 'bg-[#FA2D48] text-white shadow'
                          : 'bg-white/10 hover:bg-white/20 text-white/80'
                          }`}
                        title="Toggle Video"
                      >
                        <RiMovieFill className="w-3.5 h-3.5" />
                        <span>{isVideoMode ? 'Audio' : 'Video'}</span>
                      </button>
                      <button
                        onClick={handleToggleLyrics}
                        className="flex items-center space-x-1 bg-white/10 hover:bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-full font-medium text-white/80 hover:text-white text-xs active:scale-95 transition-all cursor-pointer shrink-0"
                        title="View Album Artwork"
                      >
                        <span>Artwork</span>
                      </button>
                    </div>
                  </div>

                  {/* Lyrics Body */}
                  <div className="flex-1 w-full min-h-0 overflow-hidden">
                    <LyricsPanel
                      lyrics={currentTrack.lyrics || []}
                      isPlaying={isPlaying}
                      onSeek={(secs) => {
                        const e = { target: { value: secs } };
                        onSeek?.(e);
                      }}
                      songTitle={currentTrack.title}
                      songArtist={currentTrack.artist}
                      theme={playerTheme}
                    />
                  </div>
                </div>
              ) : (
                /* Up Next Queue View */
                <div className="flex flex-col bg-white/[0.04] backdrop-blur-xl p-5 sm:p-6 border border-white/10 rounded-2xl h-full overflow-hidden">
                  {/* Mobile-Only Header in Queue */}
                  <div className="md:hidden flex justify-between items-center mb-2 pb-3 border-white/10 border-b shrink-0">
                    <div className="flex items-center space-x-2.5">
                      <img
                        src={displayCover}
                        alt={currentTrack.title}
                        className="shadow-md border border-white/15 rounded-lg w-8 h-8 object-cover shrink-0"
                        onError={(e) => {
                          if (trackVideoId) {
                            e.currentTarget.src = `https://i.ytimg.com/vi/${trackVideoId}/hqdefault.jpg`;
                          }
                        }}
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-white text-xs truncate">
                          {currentTrack.title}
                        </p>
                        <p className="text-[11px] text-white/60 truncate">
                          {currentTrack.artist}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={handleToggleQueue}
                      className="bg-white/10 hover:bg-white/20 backdrop-blur-md px-2.5 py-1 rounded-full font-medium text-white/80 text-xs active:scale-95 cursor-pointer shrink-0"
                    >
                      Close
                    </button>
                  </div>

                  <h2 className="flex justify-between items-center mb-4 font-bold text-white text-lg tracking-tight shrink-0">
                    <span>Up Next</span>
                    <span className="font-normal text-white/40 text-xs">
                      {queue.length} songs
                    </span>
                  </h2>

                  <div className="flex-1 space-y-2 pr-2 overflow-y-auto scrollbar-none">
                    {queue.length === 0 ? (
                      <div className="flex flex-col justify-center items-center space-y-1 h-48 text-white/40 text-xs text-center">
                        <p>No upcoming tracks.</p>
                        <p className="text-[11px] text-white/30">Recommendations will populate as music plays.</p>
                      </div>
                    ) : (
                      queue.map((track, i) => {
                        const trackVid = extractYouTubeVideoId(track);
                        const itemCover = resolveTrackCover(track);
                        const isCurrent = (track.id || track.videoId) === (currentTrack.id || currentTrack.videoId);
                        return (
                          <div
                            key={track.id || track.videoId || i}
                            onClick={() => handleSelectTrack(track)}
                            className={`flex items-center space-x-3.5 p-2.5 rounded-xl cursor-pointer transition-colors ${isCurrent
                              ? 'bg-white/15 text-white font-semibold'
                              : 'hover:bg-white/10 text-white/70'
                              }`}
                          >
                            <img
                              src={itemCover}
                              alt={track.title}
                              className="border border-white/10 rounded-lg w-10 h-10 object-cover shrink-0"
                              onError={(e) => {
                                const safeThumb = getYouTubeThumbnailUrl(trackVid);
                                if (safeThumb && e.currentTarget.src !== safeThumb) {
                                  e.currentTarget.src = safeThumb;
                                }
                              }}
                            />
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-white text-sm truncate">
                                {track.title}
                              </p>
                              <p className="text-white/50 text-xs truncate">
                                {track.artist}
                              </p>
                            </div>
                            <span className="font-mono tabular-nums text-white/40 text-xs shrink-0">
                              {track.duration}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {/* 4. BOTTOM BAR CHROME: Floating Music Controls Bar */}
      <footer
        ref={toolbarRef}
        className={`select-none transition-all duration-300 ${isTheaterMode && isVideoMode
          ? `fixed bottom-0 inset-x-0 z-50 flex justify-between items-center gap-2 sm:gap-4 px-4 sm:px-10 pt-10 pb-5 bg-gradient-to-t from-black/95 via-black/60 to-transparent ${isControlsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'
          }`
          : 'z-20 relative flex justify-between items-center gap-2 sm:gap-4 px-3 sm:px-8 lg:px-10 py-2 sm:py-3.5 w-full shrink-0'
          }`}
      >
        {/* SEPARATE FLOATING MUSIC CONTROLS + SCRUBBER DOCK (Matches right buttons: bg-white/10 backdrop-blur-md) */}
        <div className="flex items-center bg-white/10 hover:bg-white/15 backdrop-blur-md px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-full w-full min-w-0 max-w-md sm:max-w-xl lg:max-w-2xl h-10 sm:h-11 transition-all duration-300">
          {/* Left: Transport Buttons */}
          <div className="flex items-center space-x-1 sm:space-x-2.5 shrink-0">
            {/* Shuffle */}
            <button
              onClick={onToggleShuffle}
              className={`p-1 rounded-full transition-all active:scale-90 cursor-pointer ${isShuffle
                ? 'bg-white/25 text-white shadow-sm ring-1 ring-white/30'
                : 'text-white/70 hover:text-white hover:bg-white/15'
                }`}
              title={isShuffle ? 'Shuffle On' : 'Shuffle Off'}
              aria-label="Shuffle"
              aria-pressed={isShuffle}
            >
              <RiShuffleLine className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
            </button>

            {/* Previous Track */}
            <button
              onClick={onPrev}
              className="hover:bg-white/15 p-1 rounded-full text-white/70 hover:text-white active:scale-90 transition-all cursor-pointer"
              title="Previous Track"
              aria-label="Previous Track"
            >
              <RiSkipBackFill className="w-3.5 sm:w-4.5 h-3.5 sm:h-4.5" />
            </button>

            {/* Play / Pause Button (Frosted glass match) */}
            <button
              onClick={handleDockPlayPause}
              className="flex justify-center items-center bg-white/20 hover:bg-white/30 rounded-full w-7 sm:w-8 h-7 sm:h-8 text-white active:scale-95 transition-all cursor-pointer shrink-0"
              title={(isVideoMode ? isVideoPlaying : isPlaying) ? 'Pause' : 'Play'}
              aria-label={(isVideoMode ? isVideoPlaying : isPlaying) ? 'Pause' : 'Play'}
            >

              {(isVideoMode ? isVideoPlaying : isPlaying) ? (
                <RiPauseFill className="fill-current w-3.5 sm:w-4 h-3.5 sm:h-4" />
              ) : (
                <RiPlayFill className="fill-current ml-0.5 w-3.5 sm:w-4 h-3.5 sm:h-4" />
              )}
            </button>

            {/* Next Track */}
            <button
              onClick={onNext}
              className="hover:bg-white/15 p-1 rounded-full text-white/70 hover:text-white active:scale-90 transition-all cursor-pointer"
              title="Next Track"
              aria-label="Next Track"
            >
              <RiSkipForwardFill className="w-3.5 sm:w-4.5 h-3.5 sm:h-4.5" />
            </button>

            {/* Repeat */}
            <button
              onClick={onToggleRepeat}
              className={`p-1 rounded-full transition-all active:scale-90 cursor-pointer ${isRepeat
                ? 'bg-white/25 text-white shadow-sm ring-1 ring-white/30'
                : 'text-white/70 hover:text-white hover:bg-white/15'
                }`}
              title={isRepeat ? 'Repeat On' : 'Repeat Off'}
              aria-label="Repeat"
              aria-pressed={isRepeat}
            >
              {isRepeat ? (
                <RiRepeatOneLine className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
              ) : (
                <RiRepeatLine className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
              )}
            </button>
          </div>

          {/* Elegant Frosted Vertical Divider */}
          <div className="bg-white/20 mx-1.5 sm:mx-3 w-px h-4 shrink-0" aria-hidden="true" />

          {/* Right: Integrated Scrubber Bar */}
          <FullScreenDockScrubber duration={duration} onDockSeek={handleDockSeek} formatTime={formatTime} />
        </div>

        {/* Right Corner: Lyrics, Queue, Volume Slider */}
        <div
          className="flex items-center space-x-1.5 sm:space-x-3 shrink-0"
          onMouseEnter={() => setIsVolumeHovered(true)}
          onMouseLeave={() => setIsVolumeHovered(false)}
        >
          {/* Theme Switcher Button & Popover (9 ytm-rs themes) */}
          <div className="relative">
            <button
              onClick={() => setIsThemeMenuOpen((prev) => !prev)}
              className={`flex justify-center items-center rounded-full w-8 sm:w-9 h-8 sm:h-9 backdrop-blur-md transition-all active:scale-95 cursor-pointer ${
                isThemeMenuOpen
                  ? 'bg-white/25 text-white shadow-sm ring-1 ring-white/30'
                  : 'bg-white/10 text-white/70 hover:text-white hover:bg-white/15'
              }`}
              title={`Theme: ${playerTheme.label}`}
              aria-label="Choose Player Theme"
              aria-expanded={isThemeMenuOpen}
              aria-haspopup="listbox"
            >
              <RiPaletteLine className="w-4 h-4" />
            </button>

            {isThemeMenuOpen && (
              <div
                role="listbox"
                aria-label="Player Themes"
                className="absolute bottom-12 right-0 z-50 w-72 sm:w-80 p-3 rounded-2xl bg-[#141418]/95 backdrop-blur-2xl border border-white/15 shadow-2xl"
              >
                <div className="flex items-center justify-between px-1.5 pb-2 mb-2 border-b border-white/10">
                  <span className="text-xs font-semibold text-white/90">Player Theme</span>
                  <span className="text-[11px] text-white/50">{playerTheme.label}</span>
                </div>
                <div className="grid grid-cols-1 gap-1 max-h-72 overflow-y-auto scrollbar-none">
                  {PLAYER_THEME_LIST.map((themeItem) => {
                    const isSelected = themeItem.id === playerTheme.id;
                    return (
                      <button
                        key={themeItem.id}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          dispatch(setPlayerTheme(themeItem.id));
                          setIsThemeMenuOpen(false);
                        }}
                        className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-white/15 text-white'
                            : 'hover:bg-white/10 text-white/75'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <span
                            aria-hidden="true"
                            className="w-4 h-4 rounded-full shrink-0 border border-white/25"
                            style={{
                              background: `linear-gradient(135deg, ${themeItem.fallbackPalette[0]}, ${themeItem.cssTokens['--accent']})`,
                            }}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{themeItem.label}</p>
                            <p className="text-[10px] text-white/50 truncate">{themeItem.description}</p>
                          </div>
                        </div>
                        {isSelected && <RiCheckLine className="w-4 h-4 text-white shrink-0 ml-2" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Lyrics Button */}
          <button
            onClick={handleToggleLyrics}
            className={`flex justify-center items-center rounded-full w-8 sm:w-9 h-8 sm:h-9 backdrop-blur-md transition-all active:scale-95 cursor-pointer ${panelMode === 'lyrics'
              ? 'bg-white/25 text-white shadow-sm ring-1 ring-white/30'
              : 'bg-white/10 text-white/70 hover:text-white hover:bg-white/15'
              }`}
            title="Toggle Lyrics"
            aria-label="Toggle Lyrics"
            aria-pressed={panelMode === 'lyrics'}
          >
            <RiChat1Line className="w-4 h-4" />
          </button>

          {/* Queue / Music List Button */}
          <button
            onClick={handleToggleQueue}
            className={`flex justify-center items-center rounded-full w-8 sm:w-9 h-8 sm:h-9 backdrop-blur-md transition-all active:scale-95 cursor-pointer ${(isTheaterMode && isVideoMode ? isTheaterQueueOpen : panelMode === 'queue')
              ? 'bg-white/25 text-white shadow-sm ring-1 ring-white/30'
              : 'bg-white/10 text-white/70 hover:text-white hover:bg-white/15'
              }`}
            title={isTheaterMode && isVideoMode ? 'Music List in Front of Video' : 'Up Next Queue'}
            aria-label="Music List / Up Next"
            aria-pressed={isTheaterMode && isVideoMode ? isTheaterQueueOpen : panelMode === 'queue'}
          >
            <RiPlayListLine className="w-4 h-4" />
          </button>

          {/* Music Video Button */}
          <button
            onClick={() => handleSetVideoMode(!isVideoMode)}
            className={`flex justify-center items-center rounded-full w-8 sm:w-9 h-8 sm:h-9 backdrop-blur-md transition-all active:scale-95 cursor-pointer ${isVideoMode
              ? 'bg-[#FA2D48] text-white shadow-lg ring-2 ring-[#FA2D48]/50'
              : 'bg-white/10 text-white/70 hover:text-white hover:bg-white/15'
              }`}
            title={isVideoMode ? 'Switch to Audio' : 'Watch Music Video (Same Timestamp)'}
            aria-label="Toggle Music Video"
            aria-pressed={isVideoMode}
          >
            {isVideoMode ? (
              <RiMovieFill className="w-4 h-4 text-white" />
            ) : (
              <RiMovieLine className="w-4 h-4" />
            )}
          </button>

          {/* Theater Mode Button (Visible when Video Mode is active) */}
          {isVideoMode && (
            <button
              onClick={() => {
                setIsTheaterMode((prev) => {
                  if (prev) setIsTheaterQueueOpen(false);
                  return !prev;
                });
              }}
              className={`flex justify-center items-center rounded-full w-8 sm:w-9 h-8 sm:h-9 backdrop-blur-md transition-all active:scale-95 cursor-pointer ${isTheaterMode
                ? 'bg-white/30 text-white shadow-md ring-2 ring-white/50'
                : 'bg-white/10 text-white/70 hover:text-white hover:bg-white/15'
                }`}
              title={isTheaterMode ? 'Split View with Lyrics' : 'Full Theater Mode (100vw × 100vh)'}
              aria-label="Toggle Theater Mode"
              aria-pressed={isTheaterMode}
            >
              <RiAspectRatioLine className="w-4 h-4" />
            </button>
          )}

          {/* Interactive Volume Control (hidden on mobile, visible on sm+) */}
          <div
            className="hidden sm:flex items-center space-x-2 bg-white/10 hover:bg-white/15 backdrop-blur-md px-3 py-1.5 rounded-full transition-all"
            onMouseEnter={() => setIsVolumeHovered(true)}
            onMouseLeave={() => {
              if (!isDraggingVolume) setIsVolumeHovered(false);
            }}
          >
            <button
              onClick={handleDockToggleMute}
              className="text-white/70 hover:text-white transition-colors cursor-pointer"
              title={isMuted ? 'Unmute' : 'Mute'}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted || volume === 0 ? (
                <RiVolumeMuteLine className="w-4 h-4" />
              ) : (
                <RiVolumeUpLine className="w-4 h-4" />
              )}
            </button>

            {/* Stable Width Slider: never collapses under the cursor while dragging */}
            <div
              className={`relative flex items-center transition-all duration-200 ${
                isVolumeHovered || isDraggingVolume ? 'w-24 sm:w-28 opacity-100' : 'w-20 opacity-80'
              }`}
            >
              <div className="relative bg-white/30 rounded-full w-full h-1 overflow-hidden pointer-events-none">
                <div
                  className="bg-white rounded-full h-full transition-[width] duration-75"
                  style={{ width: `${isMuted ? 0 : volume}%` }}
                />
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={isMuted ? 0 : volume}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsDraggingVolume(true);
                  setIsControlsVisible(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setIsDraggingVolume(false);
                }}
                onPointerCancel={(e) => {
                  e.stopPropagation();
                  setIsDraggingVolume(false);
                }}
                onChange={handleDockVolumeChange}
                onClick={(e) => e.stopPropagation()}
                className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                aria-label="Volume slider"
              />
            </div>
          </div>

          {/* Fullscreen Button (hidden on mobile, visible on sm+) */}
          <button
            onClick={toggleBrowserFullScreen}
            className="hidden sm:flex justify-center items-center bg-white/12 hover:bg-white/22 rounded-full w-8 sm:w-9 h-8 sm:h-9 text-white/75 hover:text-white active:scale-90 transition-[background-color,color,transform] cursor-pointer"
            title={isBrowserFullScreen ? 'Exit Full Screen' : 'Enter Full Screen'}
            aria-label={isBrowserFullScreen ? 'Exit Full Screen' : 'Enter Full Screen'}
          >
            {isBrowserFullScreen ? (
              <RiFullscreenExitLine className="w-4 h-4" />
            ) : (
              <RiFullscreenLine className="w-4 h-4" />
            )}
          </button>

          {/* Close Button (X) */}
          <button
            id="close-player-btn"
            onClick={handleClosePlayer}
            className="flex justify-center items-center bg-white/12 hover:bg-white/22 rounded-full w-8 sm:w-9 h-8 sm:h-9 text-white/75 hover:text-white active:scale-90 transition-[background-color,color,transform] cursor-pointer"
            title="Close (Esc)"
            aria-label="Close Player"
          >
            <RiCloseLine className="w-4 sm:w-5 h-4 sm:h-5" />
          </button>
        </div>
      </footer>
    </div>
  );
}

export default memo(FullScreenPlayer);
