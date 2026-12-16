import { useState, useEffect } from 'react';
import {
  RiPlayFill,
  RiPauseFill,
  RiArrowLeftLine,
  RiCloseLine,
  RiShuffleLine,
  RiDiscLine,
  RiHeartLine,
  RiHeartFill,
} from '@remixicon/react';
import { fetchAlbumDetails, fetchFavoriteAlbums, toggleFavoriteAlbumApi } from '../services/api';

/**
 * AlbumView — Recreated from BitChord & Apple Music Album Page specifications:
 * 1. Apple radiosity artwork glow (blurred saturated backdrop shadow).
 * 2. Album metadata lockup (Title, Clickable Artist, Year, Tracks, Total Duration).
 * 3. Primary action buttons: Play & Shuffle.
 * 4. Numbered tracklist with hover play button, active playing indicators, and instant streaming.
 * 5. Full responsiveness with mobile-optimized layout and back navigation.
 */
export default function AlbumView({
  albumId,
  initialAlbum,
  onClose,
  onPlaySong,
  onSelectArtist,
  currentTrack,
  isPlaying,
}) {
  const [album, setAlbum] = useState(null);
  const [isFavorited, setIsFavorited] = useState(false);

  useEffect(() => {
    if (!albumId) return;
    let isMounted = true;
    fetchFavoriteAlbums().then((list) => {
      if (isMounted) {
        setIsFavorited(list.some((a) => a.itemId === albumId));
      }
    });
    return () => {
      isMounted = false;
    };
  }, [albumId]);

  const handleToggleFavoriteAlbum = async () => {
    const next = !isFavorited;
    setIsFavorited(next);
    await toggleFavoriteAlbumApi({
      id: albumId,
      title: album?.title || initialAlbum?.title || 'Album',
      artist: album?.artist || initialAlbum?.artist || '',
      cover: album?.cover || initialAlbum?.cover || '',
    });
  };

  useEffect(() => {
    if (!albumId) return;

    let isMounted = true;

    fetchAlbumDetails(albumId).then((data) => {
      if (!isMounted) return;
      if (data) {
        setAlbum(data);
      } else {
        // Fallback with initial info
        setAlbum({
          id: albumId,
          title: initialAlbum?.title || 'Album',
          artist: initialAlbum?.artist || 'Unknown Artist',
          year: initialAlbum?.year || '',
          cover: initialAlbum?.cover || 'https://i.ytimg.com/vi/QWfHUU4tz5c/hqdefault.jpg',
          trackCount: 0,
          tracks: [],
        });
      }
    });

    return () => {
      isMounted = false;
    };
  }, [albumId]);

  if (!albumId) return null;

  const loading = !album || album.id !== albumId;

  const title = album?.title || initialAlbum?.title || 'Album';
  const artist = album?.artist || initialAlbum?.artist || 'Artist';
  const year = album?.year || initialAlbum?.year || '';
  const cover = album?.cover || initialAlbum?.cover || 'https://i.ytimg.com/vi/QWfHUU4tz5c/hqdefault.jpg';
  const tracks = album?.tracks || [];

  // Calculate total duration in minutes
  const totalSecs = tracks.reduce((acc, t) => acc + (t.durationSecs || 0), 0);
  const totalMins = Math.round(totalSecs / 60);
  const durationSummary = totalMins > 0 ? `${totalMins} minutes` : '';

  const metaParts = [year, tracks.length > 0 ? `${tracks.length} songs` : null, durationSummary].filter(Boolean);

  const handlePlayAll = () => {
    if (tracks.length > 0) {
      onPlaySong(tracks[0]);
    }
  };

  const handleShuffle = () => {
    if (tracks.length > 0) {
      const randomIndex = Math.floor(Math.random() * tracks.length);
      onPlaySong(tracks[randomIndex]);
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
          {title}
        </span>

        <button
          onClick={onClose}
          className="flex justify-center items-center bg-white/10 hover:bg-white/20 rounded-full w-8 h-8 text-white/80 hover:text-white transition-colors cursor-pointer"
          title="Close Album View"
        >
          <RiCloseLine className="w-5 h-5" />
        </button>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 mx-auto px-4 sm:px-8 py-8 sm:py-12 pb-36 w-full max-w-6xl">
        {loading ? (
          <div className="space-y-10" aria-busy="true" aria-label="Loading album details">
            <span className="sr-only">Loading album details...</span>
            <div className="flex md:flex-row flex-col items-center md:items-end gap-6 sm:gap-10" aria-hidden="true">
              <div className="w-48 sm:w-60 md:w-64 aspect-square rounded-2xl shrink-0 skeleton-shimmer" />
              <div className="flex-1 space-y-3 w-full max-w-md">
                <div className="h-3 w-20 rounded skeleton-shimmer" />
                <div className="h-8 w-3/4 rounded skeleton-shimmer" />
                <div className="h-4 w-1/2 rounded skeleton-shimmer" />
                <div className="flex gap-3 pt-3">
                  <div className="h-10 w-28 rounded-full skeleton-shimmer" />
                  <div className="h-10 w-28 rounded-full skeleton-shimmer" />
                </div>
              </div>
            </div>
            <div className="space-y-2" aria-hidden="true">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="flex items-center space-x-4 p-3 rounded-xl bg-white/[0.02] border border-white/5">
                  <div className="w-6 h-4 rounded skeleton-shimmer" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-1/2 rounded skeleton-shimmer" />
                    <div className="h-2.5 w-1/3 rounded skeleton-shimmer" />
                  </div>
                  <div className="w-10 h-3 rounded skeleton-shimmer" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-10">
            {/* 1. BitChord / Apple DetailHeader (Artwork + Metadata + Play Actions) */}
            <section className="flex md:flex-row flex-col items-center md:items-end gap-6 sm:gap-10">
              {/* Artwork with Radiosity Glow Shadow */}
              <div className="relative w-48 sm:w-60 md:w-64 aspect-square shrink-0">
                {/* Lightweight ambient glow behind artwork */}
                <div
                  className="-z-10 absolute -inset-4 opacity-55 rounded-3xl pointer-events-none"
                  style={{
                    background: 'radial-gradient(circle at 50% 50%, rgba(250,45,72,0.28) 0%, transparent 70%)',
                  }}
                  aria-hidden="true"
                />
                <img
                  src={cover}
                  alt={title}
                  decoding="async"
                  className="shadow-2xl border border-white/15 rounded-2xl w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.src = 'https://i.ytimg.com/vi/QWfHUU4tz5c/hqdefault.jpg';
                  }}
                />
              </div>

              {/* Album Metadata & Actions */}
              <div className="flex flex-col flex-1 items-center md:items-start min-w-0 md:text-left text-center">
                <span className="flex items-center gap-1.5 mb-1.5 font-bold text-[11px] text-white/50 uppercase tracking-widest">
                  <RiDiscLine className="w-3.5 h-3.5 text-[#FA2D48]" />
                  Album
                </span>

                <h1 className="font-extrabold text-white text-2xl sm:text-3xl lg:text-4xl line-clamp-2 leading-tight tracking-tight">
                  {title}
                </h1>

                {/* Clickable Artist Name */}
                <div className="mt-1.5 sm:mt-2">
                  <button
                    onClick={() => onSelectArtist?.({ name: artist })}
                    className="font-semibold text-[#FA2D48] hover:text-white text-base sm:text-lg hover:underline transition-colors cursor-pointer"
                    title={`View ${artist}`}
                  >
                    {artist}
                  </button>
                </div>

                {/* Subtitle & Meta */}
                {metaParts.length > 0 && (
                  <p className="mt-2 font-medium text-white/50 text-xs sm:text-sm">
                    {metaParts.join(' • ')}
                  </p>
                )}

                {/* Primary Action Buttons: Play & Shuffle */}
                <div className="flex items-center gap-3 mt-6">
                  <button
                    onClick={handlePlayAll}
                    disabled={tracks.length === 0}
                    className="inline-flex justify-center items-center gap-2 bg-[#FA2D48] hover:bg-[#e0263f] disabled:opacity-50 shadow-[#FA2D48]/25 shadow-lg px-6 py-2.5 rounded-full font-semibold text-white text-sm active:scale-95 transition-all cursor-pointer"
                  >
                    <RiPlayFill className="ml-0.5 w-5 h-5" />
                    <span>Play</span>
                  </button>

                  <button
                    onClick={handleShuffle}
                    disabled={tracks.length === 0}
                    className="inline-flex justify-center items-center gap-2 bg-white/10 hover:bg-white/15 disabled:opacity-50 px-5 py-2.5 border border-white/10 rounded-full font-semibold text-white text-sm active:scale-95 transition-all cursor-pointer"
                  >
                    <RiShuffleLine className="w-4 h-4 text-white/80" />
                    <span>Shuffle</span>
                  </button>

                  <button
                    onClick={handleToggleFavoriteAlbum}
                    className={`inline-flex justify-center items-center gap-2 px-5 py-2.5 border rounded-full font-semibold text-sm active:scale-95 transition-all cursor-pointer ${
                      isFavorited
                        ? 'bg-[#FA2D48]/20 border-[#FA2D48]/50 text-[#FA2D48]'
                        : 'bg-white/10 hover:bg-white/15 border-white/10 text-white'
                    }`}
                    title={isFavorited ? 'Remove Album from Library' : 'Save Album to Library'}
                  >
                    {isFavorited ? (
                      <RiHeartFill className="w-4 h-4 text-[#FA2D48]" />
                    ) : (
                      <RiHeartLine className="w-4 h-4 text-white/80" />
                    )}
                    <span>{isFavorited ? 'Saved' : 'Favorite'}</span>
                  </button>
                </div>
              </div>
            </section>

            {/* 2. Numbered Tracklist Table */}
            <section className="bg-white/[0.03] border border-white/10 rounded-2xl overflow-hidden">
              <div className="divide-y divide-white/[0.06]">
                {tracks.map((track, idx) => {
                  const isCurrent =
                    currentTrack?.id === track.id || currentTrack?.videoId === track.videoId;
                  const isTrackPlaying = isCurrent && isPlaying;

                  return (
                    <div
                      key={track.id || idx}
                      onClick={() => onPlaySong(track)}
                      className={`group flex items-center justify-between px-4 sm:px-6 py-3.5 hover:bg-white/[0.06] transition-colors cursor-pointer ${
                        isCurrent ? 'bg-white/[0.08]' : ''
                      }`}
                    >
                      {/* Left: Track Index / Play icon & Title */}
                      <div className="flex flex-1 items-center space-x-4 pr-4 min-w-0">
                        {/* Track Number / Play Trigger */}
                        <div className="flex justify-center items-center w-8 shrink-0">
                          {isTrackPlaying ? (
                            <div className="flex items-end gap-[2px] h-4">
                              <span className="bg-[#FA2D48] rounded-full w-1 h-full animate-music-bar-1" />
                              <span className="bg-[#FA2D48] rounded-full w-1 h-2/3 animate-music-bar-2" />
                              <span className="bg-[#FA2D48] rounded-full w-1 h-4/5 animate-music-bar-3" />
                            </div>
                          ) : (
                            <>
                              <span className="group-hover:hidden font-mono text-white/40 text-xs">
                                {track.trackNumber || idx + 1}
                              </span>
                              <div className="hidden group-hover:flex justify-center items-center text-white">
                                {isCurrent ? (
                                  <RiPauseFill className="w-4 h-4 text-[#FA2D48]" />
                                ) : (
                                  <RiPlayFill className="w-4 h-4" />
                                )}
                              </div>
                            </>
                          )}
                        </div>

                        {/* Title and Featured Artists */}
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm font-medium truncate ${
                              isCurrent ? 'text-[#FA2D48] font-semibold' : 'text-white'
                            }`}
                          >
                            {track.title}
                          </p>
                          {track.artist && track.artist !== artist && (
                            <p className="text-white/40 text-xs truncate">
                              {track.artist}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Right: Duration */}
                      <span className="font-mono tabular-nums text-white/40 text-xs shrink-0">
                        {track.duration}
                      </span>
                    </div>
                  );
                })}
              </div>

              {tracks.length === 0 && (
                <div className="p-12 text-white/40 text-xs text-center">
                  No tracks available for this album.
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

