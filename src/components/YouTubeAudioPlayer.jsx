import { useEffect, useImperativeHandle, useRef } from 'react';

let ytApiPromise = null;

function loadYouTubeIframeApi() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') {
        try {
          prevReady();
        } catch {
          // ignore
        }
      }
      resolve(window.YT);
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });

  return ytApiPromise;
}

function extractVideoId(srcValue) {
  if (!srcValue || typeof srcValue !== 'string') return '';
  if (srcValue.startsWith('yt:')) {
    return decodeURIComponent(srcValue.slice(3));
  }
  const streamMatch = srcValue.match(/\/music\/stream\/([^/?#]+)/);
  if (streamMatch) {
    return decodeURIComponent(streamMatch[1]);
  }
  return srcValue.trim();
}

function isHttpStreamUrl(srcValue) {
  return typeof srcValue === 'string' && (srcValue.startsWith('http://') || srcValue.startsWith('https://') || srcValue.startsWith('/api/'));
}

export default function YouTubeAudioPlayer({
  ref,
  onTimeUpdate,
  onLoadedMetadata,
  onPlay,
  onPause,
  onEnded,
  onError,
}) {
  const htmlAudioRef = useRef(null);
  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const readyRef = useRef(false);
  const callbacksRef = useRef({
    onTimeUpdate,
    onLoadedMetadata,
    onPlay,
    onPause,
    onEnded,
    onError,
  });

  useEffect(() => {
    callbacksRef.current = {
      onTimeUpdate,
      onLoadedMetadata,
      onPlay,
      onPause,
      onEnded,
      onError,
    };
  }, [onTimeUpdate, onLoadedMetadata, onPlay, onPause, onEnded, onError]);

  const stateRef = useRef({
    mode: 'http', // 'http' (musicserver) | 'yt' (YouTube IFrame fallback)
    src: '',
    videoId: '',
    paused: true,
    muted: false,
    volume: 1,
    currentTime: 0,
    duration: 0,
    error: null,
    pendingPlay: false,
    pendingSeek: null,
    loadedVideoId: '',
    needsLoad: false,
    switching: false,
  });

  const ensureYtPlayer = () => {
    if (playerRef.current || !containerRef.current) return;
    let pollTimer = null;

    const startPolling = () => {
      if (pollTimer) return;
      pollTimer = setInterval(() => {
        if (stateRef.current.mode !== 'yt') return;
        const player = playerRef.current;
        if (!player || !readyRef.current || stateRef.current.paused) return;
        try {
          const t = Number(player.getCurrentTime?.() || 0);
          const d = Number(player.getDuration?.() || 0);
          if (d > 0 && d !== stateRef.current.duration) {
            stateRef.current.duration = d;
            callbacksRef.current.onLoadedMetadata?.();
          }
          stateRef.current.currentTime = t;
          callbacksRef.current.onTimeUpdate?.();
        } catch {
          // ignore
        }
      }, 250);
    };

    const stopPolling = () => {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    loadYouTubeIframeApi().then((YT) => {
      if (!containerRef.current || playerRef.current) return;
      const slot = document.createElement('div');
      containerRef.current.innerHTML = '';
      containerRef.current.appendChild(slot);

      playerRef.current = new YT.Player(slot, {
        width: '1',
        height: '1',
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            readyRef.current = true;
            const p = event.target;
            p.setVolume(Math.round(stateRef.current.volume * 100));
            if (stateRef.current.muted) p.mute();
            else p.unMute();

            const vid = stateRef.current.videoId;
            if (stateRef.current.mode === 'yt' && vid) {
              stateRef.current.loadedVideoId = vid;
              stateRef.current.needsLoad = false;
              if (stateRef.current.pendingPlay) {
                stateRef.current.pendingPlay = false;
                stateRef.current.switching = true;
                p.loadVideoById({
                  videoId: vid,
                  startSeconds: stateRef.current.pendingSeek ?? 0,
                });
                stateRef.current.pendingSeek = null;
              } else {
                p.cueVideoById(vid);
              }
            }
          },
          onStateChange: (event) => {
            if (stateRef.current.mode !== 'yt' || !window.YT) return;
            const YTState = window.YT.PlayerState;
            const p = event.target;

            if (event.data === YTState.PLAYING) {
              stateRef.current.paused = false;
              stateRef.current.switching = false;
              stateRef.current.error = null;
              const d = Number(p.getDuration?.() || 0);
              if (d > 0) {
                stateRef.current.duration = d;
                callbacksRef.current.onLoadedMetadata?.();
              }
              if (stateRef.current.pendingSeek !== null) {
                p.seekTo(stateRef.current.pendingSeek, true);
                stateRef.current.currentTime = stateRef.current.pendingSeek;
                stateRef.current.pendingSeek = null;
              }
              startPolling();
              callbacksRef.current.onPlay?.();
            } else if (event.data === YTState.PAUSED) {
              if (stateRef.current.switching) return;
              stateRef.current.paused = true;
              stopPolling();
              callbacksRef.current.onPause?.();
            } else if (event.data === YTState.ENDED) {
              stateRef.current.paused = true;
              stateRef.current.switching = false;
              stopPolling();
              callbacksRef.current.onEnded?.();
            } else if (event.data === YTState.CUED) {
              const d = Number(p.getDuration?.() || 0);
              if (d > 0) {
                stateRef.current.duration = d;
                callbacksRef.current.onLoadedMetadata?.();
              }
            }
          },
          onError: (event) => {
            if (stateRef.current.mode !== 'yt') return;
            stateRef.current.paused = true;
            stateRef.current.switching = false;
            stateRef.current.error = {
              code: 4,
              message: `YouTube Player Error (${event?.data ?? 'unknown'})`,
            };
            stopPolling();
            callbacksRef.current.onError?.();
          },
        },
      });
    });
  };

  useEffect(() => {
    const audioEl = htmlAudioRef.current;
    return () => {
      readyRef.current = false;
      try {
        playerRef.current?.destroy?.();
      } catch {
        // ignore
      }
      playerRef.current = null;
      if (audioEl) {
        audioEl.pause();
        audioEl.removeAttribute('src');
        audioEl.load();
      }
    };
  }, []);

  const fallbackToYtPlayer = () => {
    if (stateRef.current.mode !== 'http') return;
    const vid = stateRef.current.videoId;
    if (!vid) {
      callbacksRef.current.onError?.();
      return;
    }
    console.warn('[Audio] Primary stream failed, falling back to YouTube IFrame for', vid);
    stateRef.current.mode = 'yt';
    stateRef.current.error = null;
    stateRef.current.needsLoad = true;
    stateRef.current.pendingPlay = true;
    ensureYtPlayer();
    if (playerRef.current && readyRef.current) {
      stateRef.current.switching = true;
      stateRef.current.needsLoad = false;
      stateRef.current.loadedVideoId = vid;
      playerRef.current.loadVideoById({
        videoId: vid,
        startSeconds: stateRef.current.currentTime || 0,
      });
    }
  };

  useImperativeHandle(ref, () => ({
    get src() {
      return stateRef.current.src;
    },
    set src(val) {
      const nextSrc = val ? String(val) : '';
      const vid = extractVideoId(nextSrc);
      const isNew = nextSrc !== stateRef.current.src;
      stateRef.current.src = nextSrc;
      stateRef.current.videoId = vid;
      stateRef.current.error = null;

      if (isHttpStreamUrl(nextSrc)) {
        stateRef.current.mode = 'http';
        stateRef.current.needsLoad = false;
        if (playerRef.current && readyRef.current) {
          try {
            playerRef.current.pauseVideo();
          } catch {
            // ignore
          }
        }
        const audio = htmlAudioRef.current;
        if (audio && isNew) {
          audio.src = nextSrc;
          audio.volume = stateRef.current.volume;
          audio.muted = stateRef.current.muted;
        }
      } else {
        stateRef.current.mode = 'yt';
        const audio = htmlAudioRef.current;
        if (audio) {
          audio.pause();
          audio.removeAttribute('src');
        }
        if (isNew) {
          stateRef.current.currentTime = 0;
          stateRef.current.pendingSeek = null;
          stateRef.current.needsLoad = Boolean(vid);
        }
        ensureYtPlayer();
        if (playerRef.current && readyRef.current && vid && !stateRef.current.loadedVideoId) {
          stateRef.current.loadedVideoId = vid;
          stateRef.current.needsLoad = false;
          playerRef.current.cueVideoById(vid);
        }
      }
    },
    get paused() {
      if (stateRef.current.mode === 'http' && htmlAudioRef.current) {
        return htmlAudioRef.current.paused;
      }
      return stateRef.current.paused;
    },
    get currentTime() {
      if (stateRef.current.mode === 'http' && htmlAudioRef.current) {
        return htmlAudioRef.current.currentTime;
      }
      if (playerRef.current && readyRef.current && !stateRef.current.paused) {
        try {
          return Number(playerRef.current.getCurrentTime?.() || stateRef.current.currentTime);
        } catch {
          return stateRef.current.currentTime;
        }
      }
      return stateRef.current.currentTime;
    },
    set currentTime(val) {
      const target = Math.max(0, Number(val) || 0);
      stateRef.current.currentTime = target;
      if (stateRef.current.mode === 'http' && htmlAudioRef.current) {
        try {
          htmlAudioRef.current.currentTime = target;
        } catch {
          // ignore
        }
        return;
      }
      if (playerRef.current && readyRef.current && !stateRef.current.needsLoad) {
        try {
          playerRef.current.seekTo(target, true);
          stateRef.current.pendingSeek = null;
        } catch {
          stateRef.current.pendingSeek = target;
        }
      } else {
        stateRef.current.pendingSeek = target;
      }
    },
    get duration() {
      if (stateRef.current.mode === 'http' && htmlAudioRef.current) {
        return htmlAudioRef.current.duration || stateRef.current.duration;
      }
      if (playerRef.current && readyRef.current) {
        try {
          const d = Number(playerRef.current.getDuration?.() || 0);
          if (d > 0) return d;
        } catch {
          // ignore
        }
      }
      return stateRef.current.duration;
    },
    get volume() {
      return stateRef.current.volume;
    },
    set volume(val) {
      const clamped = Math.max(0, Math.min(1, Number(val) || 0));
      stateRef.current.volume = clamped;
      if (htmlAudioRef.current) {
        htmlAudioRef.current.volume = clamped;
      }
      if (playerRef.current && readyRef.current) {
        try {
          playerRef.current.setVolume(Math.round(clamped * 100));
        } catch {
          // ignore
        }
      }
    },
    get muted() {
      return stateRef.current.muted;
    },
    set muted(val) {
      const nextMuted = Boolean(val);
      stateRef.current.muted = nextMuted;
      if (htmlAudioRef.current) {
        htmlAudioRef.current.muted = nextMuted;
      }
      if (playerRef.current && readyRef.current) {
        try {
          if (nextMuted) playerRef.current.mute();
          else playerRef.current.unMute();
        } catch {
          // ignore
        }
      }
    },
    get error() {
      if (stateRef.current.mode === 'http' && htmlAudioRef.current) {
        return htmlAudioRef.current.error || stateRef.current.error;
      }
      return stateRef.current.error;
    },
    play() {
      if (stateRef.current.mode === 'http' && htmlAudioRef.current) {
        return htmlAudioRef.current.play().catch((err) => {
          if (err?.name === 'AbortError') return;
          fallbackToYtPlayer();
        });
      }
      const vid = stateRef.current.videoId;
      if (!vid) return Promise.resolve();
      ensureYtPlayer();
      const player = playerRef.current;
      if (player && readyRef.current) {
        try {
          if (stateRef.current.needsLoad || stateRef.current.loadedVideoId !== vid || stateRef.current.error) {
            stateRef.current.error = null;
            stateRef.current.switching = true;
            stateRef.current.needsLoad = false;
            stateRef.current.loadedVideoId = vid;
            player.loadVideoById({
              videoId: vid,
              startSeconds: stateRef.current.pendingSeek ?? stateRef.current.currentTime ?? 0,
            });
            stateRef.current.pendingSeek = null;
          } else {
            stateRef.current.switching = false;
            player.playVideo();
          }
          stateRef.current.paused = false;
        } catch {
          stateRef.current.switching = false;
          stateRef.current.pendingPlay = true;
        }
      } else {
        stateRef.current.pendingPlay = true;
      }
      return Promise.resolve();
    },
    pause() {
      stateRef.current.pendingPlay = false;
      stateRef.current.switching = false;
      stateRef.current.paused = true;
      if (htmlAudioRef.current && !htmlAudioRef.current.paused) {
        htmlAudioRef.current.pause();
      }
      if (playerRef.current && readyRef.current) {
        try {
          playerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
    },
    removeAttribute(attr) {
      if (attr === 'src') {
        stateRef.current.src = '';
        stateRef.current.videoId = '';
        stateRef.current.loadedVideoId = '';
        stateRef.current.paused = true;
        stateRef.current.pendingPlay = false;
        if (htmlAudioRef.current) htmlAudioRef.current.removeAttribute('src');
      }
    },
    load() {
      if (stateRef.current.mode === 'http' && htmlAudioRef.current) {
        htmlAudioRef.current.load();
      } else if (playerRef.current && readyRef.current && !stateRef.current.videoId) {
        try {
          playerRef.current.stopVideo();
        } catch {
          // ignore
        }
      }
    },
  }), []);

  return (
    <>
      <audio
        ref={htmlAudioRef}
        crossOrigin="anonymous"
        preload="metadata"
        onTimeUpdate={() => {
          if (stateRef.current.mode === 'http') callbacksRef.current.onTimeUpdate?.();
        }}
        onLoadedMetadata={() => {
          if (stateRef.current.mode === 'http') callbacksRef.current.onLoadedMetadata?.();
        }}
        onPlay={() => {
          if (stateRef.current.mode === 'http') {
            stateRef.current.paused = false;
            callbacksRef.current.onPlay?.();
          }
        }}
        onPause={() => {
          if (stateRef.current.mode === 'http') {
            stateRef.current.paused = true;
            callbacksRef.current.onPause?.();
          }
        }}
        onEnded={() => {
          if (stateRef.current.mode === 'http') {
            stateRef.current.paused = true;
            callbacksRef.current.onEnded?.();
          }
        }}
        onError={() => {
          fallbackToYtPlayer();
        }}
      />
      <div
        ref={containerRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: '-9999px',
          width: '1px',
          height: '1px',
          opacity: 0,
          pointerEvents: 'none',
          overflow: 'hidden',
        }}
      />
    </>
  );
}
