import { memo } from 'react';
import { RiPlayFill, RiMoreFill, RiArrowRightSLine } from '@remixicon/react';
import { prefetchTrack } from '../services/api';

function BestNewSongs({
  songColumns = [],
  currentTrack,
  isPlaying,
  onPlaySong,
  isLoading = false,
}) {
  const hasSongs = songColumns.some((col) => col && col.length > 0);

  return (
    <section
      data-scroll
      data-scroll-speed="0.03"
      aria-busy={isLoading && !hasSongs}
      className="space-y-4 select-none anim-fade-in"
    >
      <div className="flex justify-between items-center">
        <div className="group inline-flex items-center space-x-1.5 font-display font-bold text-white hover:text-[#FA2D48] text-xl sm:text-2xl transition-colors">
          <span>Best New Songs</span>
          <RiArrowRightSLine className="w-5 h-5 text-[#8E8E93] group-hover:translate-x-1 transition-transform inline-block" />
        </div>
      </div>

      {/* 4 Clean Columns Grid (Skeleton while loading) */}
      {isLoading || !hasSongs ? (
        <div className="gap-x-6 gap-y-2 2xl:gap-x-10 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
          {[0, 1, 2, 3].map((colIdx) => (
            <div key={colIdx} className="flex flex-col space-y-1 min-w-0">
              {[0, 1, 2, 3].map((rowIdx) => (
                <div
                  key={rowIdx}
                  className="flex items-center space-x-3 py-2 px-2 -mx-2 border-b border-[#242426] last:border-b-0"
                >
                  <div className="w-11 h-11 rounded-md shrink-0 skeleton-shimmer" />
                  <div className="flex-1 space-y-1.5 min-w-0">
                    <div className="h-3.5 w-3/4 rounded skeleton-shimmer" />
                    <div className="h-2.5 w-1/2 rounded skeleton-shimmer" />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="gap-x-6 gap-y-2 2xl:gap-x-10 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
          {songColumns.map((colSongs, colIdx) => (
          <div key={colIdx} className="flex flex-col space-y-1 min-w-0">
            {colSongs.map((song) => {
              const isCurrent = currentTrack?.id === song.id;
              return (
                <div
                  key={song.id}
                  onClick={() => onPlaySong(song)}
                  onMouseEnter={() => song.videoId && prefetchTrack(song.videoId)}
                  onFocus={() => song.videoId && prefetchTrack(song.videoId)}
                  className={`group flex items-center justify-between py-2 px-2 -mx-2 rounded-lg cursor-pointer transition-colors border-b border-[#242426] last:border-b-0 ${
                    isCurrent ? 'bg-[#282828]' : 'hover:bg-[#1E1E20]'
                  }`}
                >
                  <div className="flex flex-1 items-center space-x-3 pr-2 min-w-0">
                    {/* Album Art Thumbnail (44px) */}
                    <div className="relative bg-[#242426] rounded-md w-11 h-11 overflow-hidden shrink-0">
                      <img
                        src={song.cover}
                        alt={song.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                      <div
                        className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity ${
                          isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        {isCurrent && isPlaying ? (
                          <div className="flex items-end space-x-0.5 h-3.5">
                            <span className="bg-white w-0.5 h-full animate-pulse" />
                            <span className="bg-white w-0.5 h-2/3 animate-pulse" />
                            <span className="bg-white w-0.5 h-full animate-pulse" />
                          </div>
                        ) : (
                          <RiPlayFill className="w-4 h-4 text-white ml-0.5" />
                        )}
                      </div>
                    </div>

                    {/* Song Title & Artist */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-1.5">
                        <span
                          className={`text-sm font-medium truncate ${
                            isCurrent ? 'text-[#FA2D48]' : 'text-white'
                          }`}
                        >
                          {song.title}
                        </span>
                        {song.explicit && (
                          <span className="bg-[#3A3A3C] px-1 py-0.2 rounded font-mono font-bold text-[#D1D1D6] text-[9px] shrink-0">
                            E
                          </span>
                        )}
                      </div>
                      <div className="text-[#8E8E93] text-xs truncate">
                        {song.artist}
                      </div>
                    </div>
                  </div>

                  {/* Three Dots More Menu */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                    className="p-1.5 text-[#6E6E73] hover:text-white transition-colors cursor-pointer shrink-0"
                    title="Options"
                  >
                    <RiMoreFill className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        ))}
        </div>
      )}
    </section>
  );
}

export default memo(BestNewSongs);
