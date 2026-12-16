import { useState } from 'react';
import {
  RiPlayFill,
  RiPauseFill,
  RiArrowLeftLine,
  RiCloseLine,
  RiShuffleLine,
  RiDeleteBinLine,
  RiMusic2Line,
} from '@remixicon/react';
import { removeTrackFromPlaylist } from '../services/api';

export default function PlaylistView({
  playlist,
  onClose,
  onPlaySong,
  currentTrack,
  isPlaying,
  onUpdatePlaylist,
}) {
  const [localPlaylist, setLocalPlaylist] = useState(playlist);

  if (!playlist) return null;

  const currentPl = localPlaylist || playlist;
  const tracks = currentPl.tracks || [];
  const displayName = currentPl.name || currentPl.title || 'Playlist';

  // Calculate total duration in minutes
  const totalSecs = tracks.reduce((acc, t) => acc + (t.durationSecs || 180), 0);
  const totalMins = Math.round(totalSecs / 60);
  const durationSummary = totalMins > 0 ? `${totalMins} minutes` : `${tracks.length} songs`;

  // Cover image from first track or fallback
  const firstCover = tracks[0]?.cover;
  const coverImage = currentPl.cover && !currentPl.cover.includes('cream-mw2')
    ? currentPl.cover
    : (firstCover || null);

  const handlePlayAll = () => {
    if (tracks.length > 0) {
      onPlaySong(tracks[0]);
    }
  };

  const handleShuffle = () => {
    if (tracks.length > 0) {
      const idx = Math.floor(Math.random() * tracks.length);
      onPlaySong(tracks[idx]);
    }
  };

  const handleRemoveTrack = async (e, songId) => {
    e.stopPropagation();
    const updated = await removeTrackFromPlaylist(currentPl._id, songId);
    if (updated) {
      setLocalPlaylist(updated);
      onUpdatePlaylist?.(updated);
    } else {
      const newTracks = tracks.filter((t) => (t.id || t.songId || t.videoId) !== songId);
      const updatedLocal = { ...currentPl, tracks: newTracks };
      setLocalPlaylist(updatedLocal);
      onUpdatePlaylist?.(updatedLocal);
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
          title="Close Playlist View"
        >
          <RiCloseLine className="w-5 h-5" />
        </button>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 mx-auto px-4 sm:px-8 py-8 sm:py-12 pb-36 w-full max-w-6xl">
        <div className="space-y-10">
          {/* 1. Playlist Detail Header (Artwork + Info + Actions) */}
          <section className="flex md:flex-row flex-col items-center md:items-end gap-6 sm:gap-10">
            {/* Artwork Card */}
            <div className="relative w-48 sm:w-60 md:w-64 aspect-square shrink-0">
              {coverImage ? (
                <>
                  <div
                    className="-z-10 absolute -inset-4 opacity-55 rounded-3xl pointer-events-none"
                    style={{
                      background: 'radial-gradient(circle at 50% 50%, rgba(250,45,72,0.28) 0%, transparent 70%)',
                    }}
                    aria-hidden="true"
                  />
                  <img
                    src={coverImage}
                    alt={displayName}
                    decoding="async"
                    className="shadow-2xl border border-white/15 rounded-2xl w-full h-full object-cover"
                  />
                </>
              ) : (
                <div className="shadow-2xl border border-white/15 rounded-2xl w-full h-full bg-gradient-to-br from-[#FA2D48]/40 via-[#9333EA]/30 to-[#121214] flex flex-col items-center justify-center p-6 text-center">
                  <RiMusic2Line className="w-16 h-16 text-white/60 mb-2" />
                  <span className="text-xs uppercase tracking-wider text-white/60 font-semibold font-mono">
                    Custom Playlist
                  </span>
                </div>
              )}
            </div>

            {/* Metadata & Actions */}
            <div className="flex-1 space-y-4 md:text-left text-center min-w-0">
              <div>
                <span className="font-mono font-semibold text-[#FA2D48] text-xs uppercase tracking-wider">
                  Playlist
                </span>
                <h1 className="mt-1 font-bold text-white text-2xl sm:text-4xl md:text-5xl tracking-tight truncate">
                  {displayName}
                </h1>
                <p className="mt-2 text-white/50 text-xs sm:text-sm">
                  Personal Mix · {tracks.length} songs · {durationSummary}
                </p>
              </div>

              {/* Action Buttons: Play All & Shuffle */}
              <div className="flex justify-center md:justify-start items-center space-x-3 pt-2">
                <button
                  onClick={handlePlayAll}
                  disabled={tracks.length === 0}
                  className="flex items-center space-x-2 bg-[#FA2D48] hover:bg-[#ff3b56] disabled:opacity-50 px-6 py-2.5 rounded-full font-semibold text-white text-sm shadow-md active:scale-95 transition-all cursor-pointer"
                >
                  <RiPlayFill className="fill-current w-4.5 h-4.5" />
                  <span>Play</span>
                </button>

                <button
                  onClick={handleShuffle}
                  disabled={tracks.length === 0}
                  className="flex items-center space-x-2 bg-white/10 hover:bg-white/15 disabled:opacity-50 px-5 py-2.5 rounded-full font-medium text-white text-sm active:scale-95 transition-all cursor-pointer"
                >
                  <RiShuffleLine className="w-4.5 h-4.5 text-white/70" />
                  <span>Shuffle</span>
                </button>
              </div>
            </div>
          </section>

          {/* 2. Tracklist */}
          <section className="space-y-2">
            <h2 className="font-bold text-white text-lg sm:text-xl tracking-tight mb-4">
              Tracks
            </h2>

            {tracks.length === 0 ? (
              <div className="py-20 text-center bg-white/[0.02] border border-white/10 rounded-2xl p-8 space-y-3">
                <RiMusic2Line className="w-12 h-12 text-white/20 mx-auto" />
                <p className="text-base font-semibold text-white">This playlist is empty</p>
                <p className="text-xs text-white/40 max-w-sm mx-auto">
                  Add tracks from Search, Home, or Artist pages to start building your mix.
                </p>
              </div>
            ) : (
              <div className="bg-white/[0.02] border border-white/10 rounded-2xl overflow-hidden divide-y divide-white/[0.06]">
                {tracks.map((track, idx) => {
                  const trackId = track.id || track.songId || track.videoId;
                  const currentId = currentTrack?.id || currentTrack?.songId || currentTrack?.videoId;
                  const isCurrent = trackId && currentId && trackId === currentId;

                  return (
                    <div
                      key={`${trackId || idx}-${idx}`}
                      onClick={() => onPlaySong(track)}
                      className={`group flex items-center justify-between px-4 sm:px-6 py-3 hover:bg-white/[0.06] transition-colors cursor-pointer ${
                        isCurrent ? 'bg-white/[0.08]' : ''
                      }`}
                    >
                      <div className="flex items-center space-x-3.5 sm:space-x-4 min-w-0 flex-1 pr-4">
                        {/* Track Number / Play Indicator */}
                        <div className="w-6 font-mono font-medium text-white/40 text-xs sm:text-sm text-center shrink-0">
                          {isCurrent && isPlaying ? (
                            <span className="inline-flex items-end space-x-0.5 h-3.5">
                              <span className="bg-[#FA2D48] rounded-full w-1 h-full animate-pulse" />
                              <span className="bg-[#FA2D48] rounded-full w-1 h-2/3 animate-pulse delay-100" />
                              <span className="bg-[#FA2D48] rounded-full w-1 h-full animate-pulse delay-200" />
                            </span>
                          ) : (
                            <span className="group-hover:hidden">{idx + 1}</span>
                          )}
                          <div className="hidden group-hover:flex justify-center">
                            {isCurrent && isPlaying ? (
                              <RiPauseFill className="w-4 h-4 text-white" />
                            ) : (
                              <RiPlayFill className="w-4 h-4 text-white" />
                            )}
                          </div>
                        </div>

                        {/* Song Cover Thumbnail */}
                        <img
                          src={track.cover || 'https://i.ytimg.com/vi/QWfHUU4tz5c/mqdefault.jpg'}
                          alt={track.title}
                          loading="lazy"
                          decoding="async"
                          className="w-10 h-10 rounded-lg object-cover shrink-0 bg-white/10 border border-white/10"
                          onError={(e) => {
                            const vid = track.videoId || (track.id && !track.id.startsWith('song-') ? track.id : null);
                            if (vid) {
                              e.currentTarget.src = `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`;
                            } else {
                              e.currentTarget.src = 'https://i.ytimg.com/vi/QWfHUU4tz5c/mqdefault.jpg';
                            }
                          }}
                        />

                        {/* Title & Artist */}
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-semibold truncate ${
                              isCurrent ? 'text-[#FA2D48]' : 'text-white group-hover:text-white'
                            }`}
                          >
                            {track.title}
                          </p>
                          <p className="text-xs text-white/50 truncate">
                            {track.artist}
                          </p>
                        </div>
                      </div>

                      {/* Right: Duration & Delete */}
                      <div className="flex items-center space-x-3 shrink-0">
                        <span className="text-xs text-white/40 font-mono">
                          {track.duration || '3:00'}
                        </span>

                        <button
                          onClick={(e) => handleRemoveTrack(e, trackId)}
                          className="p-1.5 rounded-lg text-white/40 hover:text-red-400 hover:bg-white/10 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                          title="Remove from playlist"
                        >
                          <RiDeleteBinLine className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
