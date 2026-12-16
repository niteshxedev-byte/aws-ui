import { memo } from 'react';
import {
  RiCloseLine,
  RiDeleteBinLine,
  RiPlayFill,
  RiMusic2Line,
} from '@remixicon/react';

/**
 * UpNextDrawer — Modeled directly on BitChord's UpNext.tsx & Apple Music:
 * 1. Shows currently playing track with live equalizer wave.
 * 2. Next In Queue shelf with real queued tracks.
 * 3. Quick Actions: Play now, remove track (✕), clear queue.
 * 4. AutoPlay / Recommended radio tracks based on current playback.
 */
function UpNextDrawer({
  isOpen,
  onClose,
  currentTrack,
  isPlaying,
  queue = [],
  onPlaySong,
  onRemoveFromQueue,
  onClearQueue,
}) {
  if (!isOpen) return null;

  return (
    <aside
      aria-label="Up Next Queue"
      className="fixed top-0 right-0 bottom-0 z-40 w-full sm:w-96 bg-[#161618]/98 border-l border-white/10 shadow-2xl flex flex-col select-none animate-slide-left"
    >
      {/* Header */}
      <header className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#121214]/60">
        <div className="flex items-center space-x-2">
          <RiMusic2Line className="w-5 h-5 text-[#FA2D48]" />
          <h2 className="text-base font-bold text-white tracking-tight">Up Next</h2>
          <span className="text-xs font-mono text-white/40 px-2 py-0.5 rounded-full bg-white/5 border border-white/10">
            {queue.length}
          </span>
        </div>

        <div className="flex items-center space-x-2">
          {queue.length > 0 && (
            <button
              onClick={onClearQueue}
              className="text-xs text-white/50 hover:text-white px-2.5 py-1 rounded-md hover:bg-white/10 transition-colors flex items-center gap-1 cursor-pointer"
              title="Clear entire queue"
            >
              <RiDeleteBinLine className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}

          <button
            onClick={onClose}
            className="p-1 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Close queue"
          >
            <RiCloseLine className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 pb-28">
        {/* 1. Now Playing Lockup */}
        {currentTrack && (
          <section className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/40">
              Now Playing
            </span>
            <div className="flex items-center space-x-3.5 p-3 rounded-xl bg-white/[0.06] border border-white/10 shadow-md">
              <div className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 shadow-md border border-white/10">
                <img
                  src={currentTrack.cover}
                  alt={currentTrack.title}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    const vid = currentTrack.videoId || (currentTrack.id && !currentTrack.id.startsWith('song-') ? currentTrack.id : null);
                    if (vid) {
                      e.currentTarget.src = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
                    } else {
                      e.currentTarget.src = 'https://i.ytimg.com/vi/QWfHUU4tz5c/hqdefault.jpg';
                    }
                  }}
                />
                {isPlaying && (
                  <div className="absolute inset-0 bg-black/40 flex items-end justify-center pb-2 gap-0.5">
                    <span className="w-1 bg-[#FA2D48] rounded-full animate-music-bar-1 h-3" />
                    <span className="w-1 bg-[#FA2D48] rounded-full animate-music-bar-2 h-2" />
                    <span className="w-1 bg-[#FA2D48] rounded-full animate-music-bar-3 h-4" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate">
                  {currentTrack.title}
                </p>
                <p className="text-xs text-white/50 truncate">
                  {currentTrack.artist}
                </p>
              </div>

              <span className="text-xs text-white/40 font-mono shrink-0 tabular-nums">
                {currentTrack.duration || '3:30'}
              </span>
            </div>
          </section>
        )}

        {/* 2. Playing Next */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/40">
              Playing Next
            </span>
            <span className="text-[11px] font-mono text-white/30">
              {queue.length} upcoming
            </span>
          </div>

          {queue.length === 0 ? (
            <div className="p-8 text-center bg-white/[0.02] border border-white/5 rounded-xl text-white/40 text-xs space-y-1">
              <p>Queue is empty.</p>
              <p className="text-[11px] text-white/30">
                Playing songs will automatically populate recommendations.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {queue.map((track, idx) => (
                <div
                  key={`${track.id || track.videoId}-${idx}`}
                  onClick={() => onPlaySong(track)}
                  className="group relative flex items-center justify-between p-2 rounded-xl hover:bg-white/[0.06] transition-colors cursor-pointer border border-transparent hover:border-white/5"
                >
                  <div className="flex items-center space-x-3 min-w-0 flex-1 pr-2">
                    {/* Cover art with hover remove button */}
                    <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-white/5 border border-white/10">
                      <img
                        src={track.cover}
                        alt={track.title}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const vid = track.videoId || (track.id && !track.id.startsWith('song-') ? track.id : null);
                          if (vid) {
                            e.currentTarget.src = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
                          } else {
                            e.currentTarget.src = 'https://i.ytimg.com/vi/QWfHUU4tz5c/hqdefault.jpg';
                          }
                        }}
                      />
                      {/* Play trigger on hover */}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                        <RiPlayFill className="w-4 h-4" />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-medium text-white truncate group-hover:text-[#FA2D48] transition-colors">
                        {track.title}
                      </p>
                      <p className="text-[11px] text-white/40 truncate">
                        {track.artist}
                      </p>
                    </div>
                  </div>

                  {/* Actions & Duration */}
                  <div className="flex items-center space-x-2 shrink-0">
                    <span className="text-[11px] font-mono text-white/40 group-hover:hidden tabular-nums">
                      {track.duration || '3:30'}
                    </span>

                    {/* Remove from queue button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveFromQueue?.(idx);
                      }}
                      className="hidden group-hover:flex items-center justify-center w-6 h-6 rounded-full hover:bg-white/10 text-white/50 hover:text-white transition-colors cursor-pointer"
                      title="Remove from queue"
                    >
                      <RiCloseLine className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}

export default memo(UpNextDrawer);
