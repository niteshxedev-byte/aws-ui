import { useState, useEffect } from 'react';
import {
  RiHeart3Fill,
  RiHistoryLine,
  RiPlayListLine,
  RiPlayFill,
  RiPauseFill,
  RiAddLine,
  RiDeleteBinLine,
  RiMusic2Line,
  RiUser3Line,
  RiDiscLine,
} from '@remixicon/react';
import {
  fetchFavorites,
  fetchFavoriteArtists,
  fetchFavoriteAlbums,
  fetchHistory,
  fetchPlaylists,
  createPlaylist,
  deletePlaylist,
  toggleFavoriteApi,
  toggleFavoriteArtistApi,
  toggleFavoriteAlbumApi,
} from '../services/api';

export default function LibraryView({
  onPlaySong,
  currentTrack,
  isPlaying,
  onToggleFavoriteGlobal,
  onSelectPlaylist,
  onSelectArtist,
  onSelectAlbum,
}) {
  const [activeTab, setActiveTab] = useState('Favorites'); // 'Favorites' | 'Artists' | 'Albums' | 'History' | 'Playlists'
  const [favorites, setFavorites] = useState([]);
  const [favoriteArtists, setFavoriteArtists] = useState([]);
  const [favoriteAlbums, setFavoriteAlbums] = useState([]);
  const [history, setHistory] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      fetchFavorites(),
      fetchFavoriteArtists(),
      fetchFavoriteAlbums(),
      fetchHistory(),
      fetchPlaylists(),
    ]).then(([favs, artists, albums, hist, lists]) => {
      if (!isMounted) return;
      if (Array.isArray(favs)) setFavorites(favs);
      if (Array.isArray(artists)) setFavoriteArtists(artists);
      if (Array.isArray(albums)) setFavoriteAlbums(albums);
      if (Array.isArray(hist)) setHistory(hist);
      if (Array.isArray(lists)) setPlaylists(lists);
      setDataLoaded(true);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleCreatePlaylist = async (e) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    const pl = await createPlaylist(newPlaylistName.trim());
    if (pl) {
      setPlaylists((prev) => [pl, ...prev]);
      setNewPlaylistName('');
      setShowCreateModal(false);
    }
  };

  const handleDeletePlaylist = async (id) => {
    const ok = await deletePlaylist(id);
    if (ok) {
      setPlaylists((prev) => prev.filter((p) => p._id !== id));
    }
  };

  const handleToggleFav = async (song) => {
    await toggleFavoriteApi(song);
    onToggleFavoriteGlobal?.();
    setFavorites((prev) =>
      prev.filter((f) => (f.songId || f.id) !== (song.songId || song.id))
    );
  };

  const handleRemoveArtist = async (artist) => {
    await toggleFavoriteArtistApi({ id: artist.itemId, name: artist.title });
    setFavoriteArtists((prev) => prev.filter((a) => a.itemId !== artist.itemId));
  };

  const handleRemoveAlbum = async (album) => {
    await toggleFavoriteAlbumApi({ id: album.itemId, title: album.title });
    setFavoriteAlbums((prev) => prev.filter((a) => a.itemId !== album.itemId));
  };

  return (
    <div className="space-y-8 mx-auto px-6 sm:px-10 lg:px-12 2xl:px-16 py-6 pb-32 w-full max-w-[2200px] select-none anim-fade-in">
      {/* Page Title & Tab Selector */}
      <div className="flex sm:flex-row flex-col justify-between sm:items-center gap-4">
        <div>
          <h1 className="font-display font-bold text-white text-3xl sm:text-4xl tracking-tight">
            Library
          </h1>
          <p className="mt-1 text-white/50 text-xs sm:text-sm">
            Your collection of favorite tracks, recent listening history, and personal playlists.
          </p>
        </div>

        {/* Library Subtabs */}
        <div className="flex flex-wrap items-center self-start sm:self-auto gap-1.5 bg-white/[0.05] p-1 border border-white/10 rounded-xl font-semibold text-xs">
          <button
            onClick={() => setActiveTab('Favorites')}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${activeTab === 'Favorites'
                ? 'bg-[#FA2D48] text-white shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
          >
            <RiHeart3Fill className="w-3.5 h-3.5" />
            <span>Songs</span>
          </button>

          <button
            onClick={() => setActiveTab('Artists')}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${activeTab === 'Artists'
                ? 'bg-[#FA2D48] text-white shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
          >
            <RiUser3Line className="w-3.5 h-3.5" />
            <span>Artists</span>
          </button>

          <button
            onClick={() => setActiveTab('Albums')}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${activeTab === 'Albums'
                ? 'bg-[#FA2D48] text-white shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
          >
            <RiDiscLine className="w-3.5 h-3.5" />
            <span>Albums</span>
          </button>

          <button
            onClick={() => setActiveTab('History')}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${activeTab === 'History'
                ? 'bg-[#FA2D48] text-white shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
          >
            <RiHistoryLine className="w-3.5 h-3.5" />
            <span>History</span>
          </button>

          <button
            onClick={() => setActiveTab('Playlists')}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${activeTab === 'Playlists'
                ? 'bg-[#FA2D48] text-white shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
          >
            <RiPlayListLine className="w-3.5 h-3.5" />
            <span>Playlists</span>
          </button>
        </div>
      </div>

      {/* Main Tab Content */}
      {!dataLoaded ? (
        <div className="py-20 text-white/40 text-xs text-center">
          <span className="inline-block mr-2 border-2 border-white/20 border-t-[#FA2D48] rounded-full w-6 h-6 align-middle animate-spin" />
          Loading your library...
        </div>
      ) : (
        <>
          {/* TAB 1: Favorites */}
          {activeTab === 'Favorites' && (
            <section className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="font-mono font-semibold text-white/40 text-xs uppercase tracking-wider">
                  {favorites.length} Liked Songs
                </span>
              </div>

              {favorites.length === 0 ? (
                <div className="space-y-2 bg-white/[0.02] p-8 py-20 border border-white/10 rounded-2xl text-center">
                  <RiHeart3Fill className="mx-auto w-10 h-10 text-white/20" />
                  <p className="font-semibold text-white text-sm">No favorite songs yet</p>
                  <p className="mx-auto max-w-sm text-white/40 text-xs">
                    Click the heart icon on any playing song or track row to save it directly to your library.
                  </p>
                </div>
              ) : (
                <div className="bg-white/[0.02] border border-white/10 rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
                  {favorites.map((song, idx) => {
                    const isCurrent =
                      currentTrack?.id === song.songId || currentTrack?.videoId === song.videoId;
                    const isTrackPlaying = isCurrent && isPlaying;

                    return (
                      <div
                        key={song._id || song.songId || idx}
                        onClick={() => onPlaySong(song)}
                        className={`group flex items-center justify-between px-4 sm:px-6 py-3.5 hover:bg-white/[0.06] transition-colors cursor-pointer ${isCurrent ? 'bg-white/[0.08]' : ''
                          }`}
                      >
                        <div className="flex flex-1 items-center space-x-4 pr-4 min-w-0">
                          <span className="w-6 font-mono text-white/40 text-xs text-center shrink-0">
                            {idx + 1}
                          </span>

                          <div className="relative bg-white/10 shadow-sm rounded-lg w-10 h-10 overflow-hidden shrink-0">
                            <img
                              src={song.cover}
                              alt={song.title}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                const vid = song.videoId || (song.id && !song.id.startsWith('song-') ? song.id : null);
                                if (vid) {
                                  e.currentTarget.src = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
                                } else {
                                  e.currentTarget.src = 'https://i.ytimg.com/vi/QWfHUU4tz5c/hqdefault.jpg';
                                }
                              }}
                            />
                            <div className="absolute inset-0 flex justify-center items-center bg-black/40 opacity-0 group-hover:opacity-100 text-white transition-opacity">
                              {isTrackPlaying ? (
                                <RiPauseFill className="w-4 h-4 text-[#FA2D48]" />
                              ) : (
                                <RiPlayFill className="w-4 h-4" />
                              )}
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-sm font-medium truncate ${isCurrent ? 'text-[#FA2D48] font-semibold' : 'text-white'
                                }`}
                            >
                              {song.title}
                            </p>
                            <p className="text-white/40 text-xs truncate">
                              {song.artist}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-4 shrink-0">
                          <span className="font-mono tabular-nums text-white/40 text-xs">
                            {song.duration || '3:30'}
                          </span>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleFav(song);
                            }}
                            className="p-1 text-[#FA2D48] hover:scale-110 active:scale-95 transition-transform cursor-pointer"
                            title="Remove from favorites"
                          >
                            <RiHeart3Fill className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 2: History */}
          {activeTab === 'History' && (
            <section className="space-y-4">
              <span className="font-mono font-semibold text-white/40 text-xs uppercase tracking-wider">
                {history.length} Recently Played Songs
              </span>

              {history.length === 0 ? (
                <div className="space-y-2 bg-white/[0.02] p-8 py-20 border border-white/10 rounded-2xl text-center">
                  <RiHistoryLine className="mx-auto w-10 h-10 text-white/20" />
                  <p className="font-semibold text-white text-sm">No listening history yet</p>
                  <p className="mx-auto max-w-sm text-white/40 text-xs">
                    Start playing tracks to build your listening history and personal taste profile.
                  </p>
                </div>
              ) : (
                <div className="bg-white/[0.02] border border-white/10 rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
                  {history.map((song, idx) => (
                    <div
                      key={song._id || idx}
                      onClick={() => onPlaySong(song)}
                      className="group flex justify-between items-center hover:bg-white/[0.06] px-4 sm:px-6 py-3.5 transition-colors cursor-pointer"
                    >
                      <div className="flex flex-1 items-center space-x-4 pr-4 min-w-0">
                        <span className="w-6 font-mono text-white/40 text-xs text-center shrink-0">
                          {idx + 1}
                        </span>

                        <img
                          src={song.cover}
                          alt={song.title}
                          className="bg-white/10 rounded-lg w-10 h-10 object-cover shrink-0"
                          onError={(e) => {
                            const vid = song.videoId || (song.id && !song.id.startsWith('song-') ? song.id : null);
                            if (vid) {
                              e.currentTarget.src = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
                            } else {
                              e.currentTarget.src = 'https://i.ytimg.com/vi/QWfHUU4tz5c/hqdefault.jpg';
                            }
                          }}
                        />

                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-white group-hover:text-[#FA2D48] text-sm truncate transition-colors">
                            {song.title}
                          </p>
                          <p className="text-white/40 text-xs truncate">
                            {song.artist}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-3 shrink-0">
                        <span className="font-mono text-white/40 text-xs">
                          {song.playedAt ? new Date(song.playedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                        <div className="flex justify-center items-center bg-white/10 opacity-0 group-hover:opacity-100 rounded-full w-8 h-8 text-white transition-opacity">
                          <RiPlayFill className="ml-0.5 w-4 h-4" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 1B: Liked Artists */}
          {activeTab === 'Artists' && (
            <section className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="font-mono font-semibold text-white/40 text-xs uppercase tracking-wider">
                  {favoriteArtists.length} Liked Artists
                </span>
              </div>

              {favoriteArtists.length === 0 ? (
                <div className="space-y-2 bg-white/[0.02] p-8 py-20 border border-white/10 rounded-2xl text-center">
                  <RiUser3Line className="mx-auto w-10 h-10 text-white/20" />
                  <p className="font-semibold text-white text-sm">No favorite artists yet</p>
                  <p className="text-white/40 text-xs">Open any artist page and tap Favorite to save them here.</p>
                </div>
              ) : (
                <div className="gap-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {favoriteArtists.map((artist) => (
                    <div
                      key={artist.itemId}
                      onClick={() => onSelectArtist?.({ id: artist.itemId, name: artist.title, thumbnail: artist.cover })}
                      className="group relative flex flex-col items-center space-y-2.5 bg-white/[0.03] hover:bg-white/[0.07] p-4 border border-white/10 rounded-2xl text-center transition-all cursor-pointer"
                    >
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveArtist(artist);
                        }}
                        className="top-2.5 right-2.5 absolute bg-black/50 hover:bg-black/80 opacity-0 group-hover:opacity-100 p-1.5 rounded-full text-[#FA2D48] transition-all cursor-pointer"
                        title="Remove artist"
                      >
                        <RiHeart3Fill className="w-3.5 h-3.5" />
                      </button>
                      <div className="bg-white/10 shadow-lg border border-white/15 rounded-full w-24 h-24 overflow-hidden">
                        {artist.cover ? (
                          <img src={artist.cover} alt={artist.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="flex justify-center items-center w-full h-full">
                            <RiUser3Line className="w-8 h-8 text-white/30" />
                          </div>
                        )}
                      </div>
                      <div className="w-full min-w-0">
                        <p className="font-semibold text-white group-hover:text-[#FA2D48] text-sm truncate transition-colors">
                          {artist.title}
                        </p>
                        {artist.subtitle && (
                          <p className="text-[11px] text-white/40 truncate">{artist.subtitle}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 1C: Liked Albums */}
          {activeTab === 'Albums' && (
            <section className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="font-mono font-semibold text-white/40 text-xs uppercase tracking-wider">
                  {favoriteAlbums.length} Saved Albums
                </span>
              </div>

              {favoriteAlbums.length === 0 ? (
                <div className="space-y-2 bg-white/[0.02] p-8 py-20 border border-white/10 rounded-2xl text-center">
                  <RiDiscLine className="mx-auto w-10 h-10 text-white/20" />
                  <p className="font-semibold text-white text-sm">No saved albums yet</p>
                  <p className="text-white/40 text-xs">Open any album and tap Favorite to save it to your library.</p>
                </div>
              ) : (
                <div className="gap-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {favoriteAlbums.map((album) => (
                    <div
                      key={album.itemId}
                      onClick={() => onSelectAlbum?.({ id: album.itemId, title: album.title, artist: album.subtitle, cover: album.cover })}
                      className="group relative space-y-2 cursor-pointer"
                    >
                      <div className="relative bg-white/10 shadow-md border border-white/10 rounded-xl aspect-square overflow-hidden">
                        {album.cover ? (
                          <img src={album.cover} alt={album.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                        ) : (
                          <div className="flex justify-center items-center w-full h-full">
                            <RiDiscLine className="w-8 h-8 text-white/30" />
                          </div>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveAlbum(album);
                          }}
                          className="top-2 right-2 absolute bg-black/60 hover:bg-black/85 opacity-0 group-hover:opacity-100 p-1.5 rounded-full text-[#FA2D48] transition-all cursor-pointer"
                          title="Remove album"
                        >
                          <RiHeart3Fill className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-white group-hover:text-[#FA2D48] text-xs sm:text-sm truncate transition-colors">
                          {album.title}
                        </p>
                        <p className="text-[11px] text-white/40 truncate">{album.subtitle}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 3: Playlists */}
          {activeTab === 'Playlists' && (
            <section className="space-y-6">
              <div className="flex justify-between items-center">
                <span className="font-mono font-semibold text-white/40 text-xs uppercase tracking-wider">
                  {playlists.length} Custom Playlists
                </span>

                <button
                  onClick={() => setShowCreateModal(true)}
                  className="flex items-center space-x-1.5 bg-[#FA2D48] hover:bg-[#e0263f] shadow-md px-3 py-1.5 rounded-full font-semibold text-white text-xs active:scale-95 transition-all cursor-pointer"
                >
                  <RiAddLine className="w-4 h-4" />
                  <span>New Playlist</span>
                </button>
              </div>

              {playlists.length === 0 ? (
                <div className="space-y-2 bg-white/[0.02] p-8 py-20 border border-white/10 rounded-2xl text-center">
                  <RiPlayListLine className="mx-auto w-10 h-10 text-white/20" />
                  <p className="font-semibold text-white text-sm">No playlists created yet</p>
                  <p className="mx-auto max-w-sm text-white/40 text-xs">
                    Create custom playlists to organize your favorite tracks into personalized mixes.
                  </p>
                </div>
              ) : (
                <div className="gap-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {playlists.map((pl) => {
                    const plTracks = pl.tracks || [];
                    const plCover = pl.cover && !pl.cover.includes('cream-mw2') ? pl.cover : (plTracks[0]?.cover || null);
                    const plName = pl.name || pl.title || 'Playlist';

                    return (
                      <div
                        key={pl._id}
                        onClick={() => onSelectPlaylist?.(pl)}
                        className="group relative flex flex-col space-y-2 bg-white/[0.03] hover:bg-white/[0.07] p-3 border border-white/10 rounded-2xl transition-all cursor-pointer"
                      >
                        <div className="relative flex justify-center items-center bg-gradient-to-br from-[#FA2D48]/30 to-[#121214] shadow-md border border-white/10 rounded-xl w-full aspect-square overflow-hidden">
                          {plCover ? (
                            <img
                              src={plCover}
                              alt={plName}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <RiMusic2Line className="w-10 h-10 text-white/50 group-hover:scale-110 transition-transform" />
                          )}

                          {/* Quick Play Overlay Button */}
                          {plTracks.length > 0 && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onPlaySong?.(plTracks[0]);
                              }}
                              className="absolute inset-0 flex justify-center items-center bg-black/40 opacity-0 group-hover:opacity-100 text-white transition-opacity cursor-pointer"
                              title="Play playlist"
                              aria-label="Play playlist"
                            >
                              <div className="flex justify-center items-center bg-[#FA2D48] shadow-lg rounded-full w-11 h-11 active:scale-95 transition-transform">
                                <RiPlayFill className="ml-0.5 w-5 h-5 text-white" />
                              </div>
                            </button>
                          )}

                          {/* Delete Playlist Button */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeletePlaylist(pl._id);
                            }}
                            className="top-2 right-2 z-10 absolute bg-black/70 opacity-0 group-hover:opacity-100 p-1.5 rounded-full text-white/70 hover:text-red-400 transition-opacity cursor-pointer"
                            title="Delete playlist"
                          >
                            <RiDeleteBinLine className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="min-w-0">
                          <h4 className="font-semibold text-white group-hover:text-[#FA2D48] text-sm truncate transition-colors">
                            {plName}
                          </h4>
                          <p className="font-mono text-white/40 text-xs">
                            {plTracks.length} tracks
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* Create Playlist Modal */}
      {showCreateModal && (
        <div className="z-50 fixed inset-0 flex justify-center items-center bg-black/70 backdrop-blur-md p-4">
          <form
            onSubmit={handleCreatePlaylist}
            className="space-y-4 bg-[#1A1A1E] shadow-2xl p-6 border border-white/15 rounded-2xl w-full max-w-sm select-none"
          >
            <h3 className="font-bold text-white text-lg tracking-tight">Create New Playlist</h3>
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="e.g. Late Night Vibes"
              autoFocus
              className="bg-white/5 px-4 py-2.5 border border-white/15 focus:border-[#FA2D48] rounded-xl outline-none w-full text-white text-sm placeholder-white/40"
            />
            <div className="flex justify-end items-center space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="hover:bg-white/10 px-4 py-2 rounded-xl font-semibold text-white/70 hover:text-white text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newPlaylistName.trim()}
                className="bg-[#FA2D48] hover:bg-[#e0263f] disabled:opacity-50 px-5 py-2 rounded-xl font-semibold text-white text-xs transition-colors cursor-pointer"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
