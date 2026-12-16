import { useState, useEffect } from 'react';
import {
  RiPlayFill,
  RiPauseFill,
  RiArrowLeftLine,
  RiCloseLine,
  RiUserFollowLine,
  RiHeartLine,
  RiHeartFill,
} from '@remixicon/react';
import { fetchArtistDetails, fetchFavoriteArtists, toggleFavoriteArtistApi } from '../services/api';


export default function ArtistView({
  artistId,
  artistName: initialName,
  artistThumbnail,
  onClose,
  onPlaySong,
  onSelectAlbum,
  currentTrack,
  isPlaying,
}) {
  const [artist, setArtist] = useState(null);
  const [isFavorited, setIsFavorited] = useState(false);

  useEffect(() => {
    if (!artistId) return;
    let isMounted = true;
    fetchFavoriteArtists().then((list) => {
      if (isMounted) {
        setIsFavorited(list.some((a) => a.itemId === artistId));
      }
    });
    return () => {
      isMounted = false;
    };
  }, [artistId]);

  const handleToggleFavoriteArtist = async () => {
    const next = !isFavorited;
    setIsFavorited(next);
    await toggleFavoriteArtistApi({
      id: artistId,
      name: artist?.name || initialName || 'Artist',
      subscribers: artist?.subscribers || '',
      cover: artist?.heroImage || artistThumbnail || '',
    });
  };

  useEffect(() => {
    if (!artistId) return;

    const controller = new AbortController();
    let isMounted = true;

    fetchArtistDetails(artistId, { signal: controller.signal }).then((data) => {
      if (!isMounted || controller.signal.aborted) return;
      if (data) {
        setArtist(data);
      } else {
        // Fallback with initial info
        setArtist({
          id: artistId,
          name: initialName || 'Artist',
          heroImage: artistThumbnail || 'https://i.ytimg.com/vi/QWfHUU4tz5c/hqdefault.jpg',
          subscribers: null,
          topSongs: [],
          albums: [],
          description: null,
        });
      }
    });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [artistId]);

  if (!artistId) return null;

  const loading = !artist || artist.id !== artistId;

  const displayName = artist?.name || initialName || 'Artist';
  const heroImage = artist?.heroImage || artistThumbnail || 'https://i.ytimg.com/vi/QWfHUU4tz5c/hqdefault.jpg';
  const topSongs = artist?.topSongs || [];
  const albums = artist?.albums || [];

  const handlePlayAll = () => {
    if (topSongs.length > 0) {
      onPlaySong(topSongs[0]);
    }
  };

  return (
    <div className="z-40 fixed inset-0 flex flex-col bg-[#121214] overflow-y-auto text-white select-none">
      {/* Sticky Top Navigation Bar */}
      <header className="top-0 z-30 sticky flex justify-between items-center bg-[#121214]/95 px-4 sm:px-8 py-3 border-white/10 border-b">
        <button
          onClick={onClose}
          className="flex items-center space-x-2 bg-white/10 hover:bg-white/15 px-3 py-1.5 rounded-full font-medium text-white/80 hover:text-white text-xs sm:text-sm active:scale-95 transition-all cursor-pointer"
        >
          <RiArrowLeftLine className="w-4 h-4" />
          <span>Back</span>
        </button>

        <span className="max-w-[200px] sm:max-w-xs font-semibold text-white/90 text-sm truncate">
          {displayName}
        </span>

        <button
          onClick={onClose}
          className="flex justify-center items-center bg-white/10 hover:bg-white/20 rounded-full w-8 h-8 text-white/80 hover:text-white transition-colors cursor-pointer"
          title="Close Artist View"
        >
          <RiCloseLine className="w-5 h-5" />
        </button>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 pb-32">
        {/* Full-Bleed Hero Banner (BitChord 1.93:1 Aspect Blend) */}
        <div className="relative bg-gradient-to-br from-[#242429] to-[#121214] w-full h-[40vh] sm:h-[50vh] max-h-[520px] overflow-hidden">
          {heroImage && (
            <img
              src={heroImage}
              alt={displayName}
              className="brightness-90 w-full h-full object-cover object-top scale-100 transition-transform duration-700 filter transform"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          )}

          {/* Liquid Dark Bottom Fade into Background */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#121214] via-[#121214]/60 to-transparent" />

          {/* Hero Artist Metadata & Big Play Button */}
          <div className="bottom-4 sm:bottom-6 z-10 absolute inset-x-0 flex flex-col items-center sm:items-start px-4 sm:px-10 sm:text-left text-center">
            <h1 className="drop-shadow-[0_4px_24px_rgba(0,0,0,0.8)] font-black text-white text-3xl sm:text-5xl md:text-6xl tracking-tight">
              {displayName}
            </h1>

            {artist?.subscribers && (
              <div className="flex items-center space-x-1.5 mt-1.5 font-medium text-white/70 text-xs sm:text-sm">
                <RiUserFollowLine className="w-3.5 h-3.5 text-white/50" />
                <span>{artist.subscribers}</span>
              </div>
            )}

            {/* Big 56px Apple Music Play Button */}
            <div className="flex items-center space-x-4 mt-4">
              <button
                onClick={handlePlayAll}
                disabled={topSongs.length === 0}
                className="flex justify-center items-center bg-[#FA2D48] hover:bg-[#ff3b56] disabled:opacity-50 shadow-[0_8px_24px_rgba(250,45,72,0.45)] rounded-full w-12 sm:w-14 h-12 sm:h-14 text-white active:scale-95 transition-all cursor-pointer"
                title={`Play ${displayName}`}
                aria-label={`Play ${displayName}`}
              >
                <RiPlayFill className="fill-current ml-0.5 w-6 sm:w-7 h-6 sm:h-7" />
              </button>
              <span className="font-semibold text-white/80 text-xs sm:text-sm uppercase tracking-wide">
                Play Top Songs
              </span>

              <button
                onClick={handleToggleFavoriteArtist}
                className={`inline-flex items-center space-x-2 px-4 py-2 rounded-full border text-xs sm:text-sm font-semibold transition-all cursor-pointer active:scale-95 ${
                  isFavorited
                    ? 'bg-[#FA2D48]/20 border-[#FA2D48]/50 text-[#FA2D48]'
                    : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
                }`}
                title={isFavorited ? 'Remove from Library' : 'Save Artist to Library'}
              >
                {isFavorited ? (
                  <RiHeartFill className="w-4 h-4 text-[#FA2D48]" />
                ) : (
                  <RiHeartLine className="w-4 h-4" />
                )}
                <span>{isFavorited ? 'Following' : 'Favorite'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Loading Spinner */}
        {loading && (
          <div className="flex flex-col justify-center items-center py-20 text-white/50">
            <span className="inline-block mb-3 border-2 border-white/20 border-t-[#FA2D48] rounded-full w-7 h-7 animate-spin" />
            <p className="font-mono text-xs tracking-wider">Loading artist discography...</p>
          </div>
        )}

        {!loading && (
          <div className="space-y-10 mx-auto mt-6 sm:mt-10 px-4 sm:px-8 max-w-6xl">
            {/* 1. Top Songs Shelf */}
            {topSongs.length > 0 && (
              <section>
                <div className="flex justify-between items-center mb-4">
                  <h2 className="font-bold text-white text-xl sm:text-2xl tracking-tight">
                    Top Songs
                  </h2>
                  <span className="font-mono text-white/40 text-xs">
                    {topSongs.length} tracks
                  </span>
                </div>

                <div className="gap-2 sm:gap-3 grid grid-cols-1 md:grid-cols-2">
                  {topSongs.map((song) => {
                    const isCurrent =
                      currentTrack?.id === song.id || currentTrack?.videoId === song.videoId;
                    return (
                      <div
                        key={song.id || song.videoId}
                        onClick={() => onPlaySong(song)}
                        className={`group flex items-center justify-between p-2.5 sm:p-3 rounded-xl cursor-pointer transition-colors ${
                          isCurrent ? 'bg-white/15' : 'hover:bg-white/10'
                        }`}
                      >
                        <div className="flex flex-1 items-center space-x-3.5 pr-3 min-w-0">
                          {/* Rank number or playing indicator */}
                          <div className="group-hover:hidden w-6 font-mono font-semibold text-white/40 text-sm text-center shrink-0">
                            {isCurrent && isPlaying ? (
                              <span className="inline-flex items-end space-x-0.5 h-3.5">
                                <span className="bg-[#FA2D48] rounded-full w-1 h-full animate-pulse" />
                                <span className="bg-[#FA2D48] rounded-full w-1 h-2/3 animate-pulse delay-100" />
                                <span className="bg-[#FA2D48] rounded-full w-1 h-full animate-pulse delay-200" />
                              </span>
                            ) : (
                              song.rank || '•'
                            )}
                          </div>

                          <div className="hidden group-hover:flex justify-center w-6 shrink-0">
                            {isCurrent && isPlaying ? (
                              <RiPauseFill className="w-4 h-4 text-white" />
                            ) : (
                              <RiPlayFill className="w-4 h-4 text-white" />
                            )}
                          </div>

                          {/* Song Artwork Thumbnail */}
                          <img
                            src={song.cover}
                            alt={song.title}
                            loading="lazy"
                            decoding="async"
                            className="shadow-md border border-white/10 rounded-lg w-11 h-11 object-cover shrink-0"
                            onError={(e) => {
                              const vid = song.videoId || (song.id && !song.id.startsWith('song-') ? song.id : null);
                              if (vid) {
                                e.currentTarget.src = `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`;
                              } else {
                                e.currentTarget.src = 'https://i.ytimg.com/vi/QWfHUU4tz5c/mqdefault.jpg';
                              }
                            }}
                          />

                          {/* Title & Album */}
                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-sm font-semibold truncate ${
                                isCurrent ? 'text-[#FA2D48]' : 'text-white'
                              }`}
                            >
                              {song.title}
                            </p>
                            <p className="text-white/50 text-xs truncate">
                              {song.album || song.artist}
                            </p>
                          </div>
                        </div>

                        {/* Song Duration */}
                        <span className="font-mono text-white/40 text-xs shrink-0">
                          {song.duration}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 2. Discography / Albums Shelf */}
            {albums.length > 0 && (
              <section>
                <div className="flex justify-between items-center mb-4">
                  <h2 className="font-bold text-white text-xl sm:text-2xl tracking-tight">
                    Discography & Releases
                  </h2>
                  <span className="font-mono text-white/40 text-xs">
                    {albums.length} releases
                  </span>
                </div>

                <div className="gap-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {albums.map((album, idx) => (
                    <div
                      key={album.id || idx}
                      onClick={() => onSelectAlbum?.(album)}
                      className="group flex flex-col space-y-2 cursor-pointer"
                    >
                      <div className="relative bg-white/5 shadow-md border border-white/10 rounded-xl w-full aspect-square overflow-hidden">
                        <img
                          src={album.cover}
                          alt={album.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          onError={(e) => {
                            e.currentTarget.src = heroImage;
                          }}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-white group-hover:text-[#FA2D48] text-xs sm:text-sm truncate transition-colors">
                          {album.title}
                        </p>
                        {album.year && (
                          <p className="font-mono text-[11px] text-white/50 truncate">
                            {album.year}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 3. About the Artist */}
            {artist?.description && (
              <section className="bg-white/[0.03] p-5 sm:p-7 border border-white/10 rounded-2xl">
                <h2 className="mb-2 font-bold text-white text-lg sm:text-xl tracking-tight">
                  About {displayName}
                </h2>
                <p className="max-w-3xl text-white/60 text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                  {artist.description}
                </p>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
