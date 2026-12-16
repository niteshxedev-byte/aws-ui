import { memo } from 'react';
import { RiPlayFill, RiArrowRightSLine } from '@remixicon/react';
import { prefetchAlbumDetails } from '../services/api';

function NewThisWeek({ albums = [], onPlayAlbum, onSelectAlbum, isLoading = false }) {
  return (
    <section
      data-scroll
      data-scroll-speed="0.06"
      aria-busy={isLoading && !albums.length}
      className="space-y-4 overflow-hidden select-none anim-fade-in"
    >
      <div className="flex justify-between items-center">
        <div className="group inline-flex items-center space-x-1.5 font-display font-bold text-white hover:text-[#FA2D48] text-xl sm:text-2xl transition-colors">
          <span>New This Week</span>
          <RiArrowRightSLine className="inline-block w-5 h-5 text-[#8E8E93] transition-transform group-hover:translate-x-1" />
        </div>
      </div>

      {isLoading || !albums.length ? (
        <div className="gap-4 sm:gap-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-12 xl:grid-cols-8" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="space-y-2">
              <div className="border border-[#28282A] rounded-xl w-full aspect-square skeleton-shimmer" />
              <div className="space-y-1.5">
                <div className="rounded w-4/5 h-3.5 skeleton-shimmer" />
                <div className="rounded w-1/2 h-2.5 skeleton-shimmer" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="gap-4 sm:gap-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-12 xl:grid-cols-8">
          {albums.map((album) => (
          <div
            key={album.id}
            onMouseEnter={() => album.id && prefetchAlbumDetails(album.id)}
            onFocus={() => album.id && prefetchAlbumDetails(album.id)}
            onClick={() => {
              if (onSelectAlbum) {
                onSelectAlbum(album);
              } else {
                onPlayAlbum(album);
              }
            }}
            className="group space-y-2 cursor-pointer"
          >
            <div className="relative bg-[#1E1E22] shadow-md border border-[#28282A] rounded-xl w-full aspect-square overflow-hidden">
              <img
                src={album.cover}
                alt={album.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
                decoding="async"
              />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayAlbum(album);
                }}
                className="right-2.5 bottom-2.5 absolute flex justify-center items-center bg-[#FA2D48] opacity-0 group-hover:opacity-100 shadow-lg rounded-full w-10 h-10 text-white hover:scale-110 transition-[opacity,transform] translate-y-2 group-hover:translate-y-0 duration-200 cursor-pointer transform"
                title={`Play ${album.title}`}
              >
                <RiPlayFill className="ml-0.5 w-5 h-5 text-white" />
              </button>
            </div>
            <div className="space-y-0.5">
              <h3 className="font-semibold text-white group-hover:text-[#FA2D48] text-xs sm:text-sm truncate transition-colors">
                {album.title}
              </h3>
              <p className="text-[#8E8E93] text-[11px] truncate">
                {album.artist}
              </p>
            </div>
          </div>
        ))}
        </div>
      )}
    </section>
  );
}

export default memo(NewThisWeek);
