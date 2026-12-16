import { memo, useState, useEffect, useRef } from 'react';
import {
  RiSearchLine,
  RiCloseLine,
  RiPlayFill,
  RiPauseFill,
  RiUser3Line,
} from '@remixicon/react';
import { searchMusic, recordSearchHistory } from '../services/api';

/**
 * SearchOverlay — modeled on BitChord Search & Apple Music:
 * 1. Categorized Search: Artists (circular cards) & Songs.
 * 2. Instant Artist Selection: Tapping an artist opens their full discography & top songs.
 * 3. Instant Song Playback with live stream.
 * 4. Filter tabs: All, Artists, Songs.
 */
function SearchOverlay({
  isOpen,
  onClose,
  onPlaySong,
  onSelectArtist,
  onSelectAlbum,
  currentTrack,
  isPlaying,
  searchHistory = [],
  onDeleteSearchHistory,
  onClearSearchHistory,
  onSearchRecorded,
}) {
  const [query, setQuery] = useState('');
  const [songs, setSongs] = useState([]);
  const [artists, setArtists] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [activeTab, setActiveTab] = useState('All'); // 'All' | 'Artists' | 'Albums' | 'Songs'
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [retryToken, setRetryToken] = useState(0);
  const inputRef = useRef(null);
  const searchAbortRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 100);
    return () => clearTimeout(focusTimer);
  }, [isOpen]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }

    const controller = new AbortController();
    searchAbortRef.current = controller;

    const timer = setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      const res = await searchMusic(trimmed, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setSongs(res.songs || []);
      setArtists(res.artists || []);
      setAlbums(res.albums || []);
      if (res.error && res.errorCode !== 'ABORTED') {
        setSearchError(res.error);
      } else {
        const typeKey = activeTab.toLowerCase();
        const saved = await recordSearchHistory({
          query: trimmed,
          type: ['all', 'songs', 'artists', 'albums'].includes(typeKey) ? typeKey : 'all',
        });
        if (saved && onSearchRecorded) onSearchRecorded(saved);
      }
      setIsSearching(false);
    }, 320);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, retryToken]);

  const handleClose = () => {
    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
      searchAbortRef.current = null;
    }
    setQuery('');
    setSongs([]);
    setArtists([]);
    setAlbums([]);
    setIsSearching(false);
    onClose?.();
  };

  const handleQueryChange = (val) => {
    setQuery(val);
    if (!val.trim()) {
      setSongs([]);
      setArtists([]);
      setAlbums([]);
      setIsSearching(false);
    }
  };

  if (!isOpen) return null;

  const showArtists = activeTab === 'All' || activeTab === 'Artists';
  const showAlbums = activeTab === 'All' || activeTab === 'Albums';
  const showSongs = activeTab === 'All' || activeTab === 'Songs';
  const hasResults = songs.length > 0 || artists.length > 0 || albums.length > 0;

  return (
    <div className="z-[58] fixed inset-0 flex justify-center items-start pt-14 sm:pt-20 p-4">
      {/* Dark Blur Backdrop */}
      <div
        onClick={handleClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-md animate-fade-in"
      />

      {/* Search Container */}
      <div className="relative bg-[#18181B] shadow-2xl border border-[#2E2E32] rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden select-none">
        {/* Search Bar Input */}
        <div className="flex items-center px-4 py-3 border-[#28282C] border-b">
          <RiSearchLine className="w-5 h-5 text-[#8E8E93] mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Search artists, songs, or albums..."
            className="flex-1 bg-transparent text-white placeholder-[#6E6E73] text-sm sm:text-base outline-none"
          />
          {query && (
            <button
              onClick={() => handleQueryChange('')}
              className="p-1 text-[#8E8E93] hover:text-white transition-colors cursor-pointer mr-2"
            >
              <RiCloseLine className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={handleClose}
            className="hover:bg-[#28282C] px-2.5 py-1 rounded-lg text-white/80 hover:text-white text-xs transition-colors cursor-pointer font-mono"
          >
            ESC
          </button>
        </div>

        {/* Filter Tabs when query exists */}
        {query && hasResults && (
          <div className="flex items-center space-x-2 px-4 py-2 border-b border-[#28282C] bg-[#141416]/50 text-xs">
            {['All', 'Artists', 'Albums', 'Songs'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                  activeTab === tab
                    ? 'bg-white text-black font-semibold shadow-sm'
                    : 'text-white/60 hover:text-white hover:bg-white/10'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        )}

        {/* Results Area */}
        <div className="flex-1 p-3 sm:p-5 overflow-y-auto space-y-6">
          {isSearching && (
            <div className="py-14 text-center text-[#8E8E93] text-xs">
              <span className="inline-block border-2 border-white/20 border-t-[#FA2D48] rounded-full w-5 h-5 animate-spin mr-2.5 align-middle" />
              Searching music & artists...
            </div>
          )}

          {!isSearching && hasResults && (
            <>
              {/* 1. Artists Section (BitChord Circular Shelf) */}
              {showArtists && artists.length > 0 && (
                <section>
                  <h3 className="text-xs uppercase tracking-wider text-white/40 font-semibold mb-3 px-1">
                    Artists
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {artists.slice(0, 6).map((artist) => (
                      <div
                        key={artist.id}
                        onClick={() => {
                          onSelectArtist?.(artist);
                          handleClose();
                        }}
                        className="group flex items-center space-x-3 p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 hover:border-white/15 cursor-pointer transition-all"
                      >
                        <div className="relative w-12 h-12 rounded-full overflow-hidden shrink-0 bg-white/10 border border-white/10 shadow-sm">
                          <img
                            src={artist.thumbnail}
                            alt={artist.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            onError={(e) => {
                              e.currentTarget.src = 'https://i.ytimg.com/vi/QWfHUU4tz5c/hqdefault.jpg';
                            }}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-[#FA2D48] transition-colors">
                            {artist.name}
                          </p>
                          <p className="text-[11px] text-white/50 truncate">
                            {artist.subscribers || 'Artist'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 2. Albums Section */}
              {showAlbums && albums.length > 0 && (
                <section>
                  <h3 className="text-xs uppercase tracking-wider text-white/40 font-semibold mb-3 px-1">
                    Albums
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {albums.slice(0, 8).map((album) => (
                      <div
                        key={album.id}
                        onClick={() => {
                          onSelectAlbum?.(album);
                          handleClose();
                        }}
                        className="group flex flex-col space-y-2 p-2 rounded-xl bg-white/[0.02] hover:bg-white/[0.06] border border-white/5 hover:border-white/15 cursor-pointer transition-all"
                      >
                        <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-white/5 shadow-md border border-white/10">
                          <img
                            src={album.cover}
                            alt={album.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => {
                              e.currentTarget.src = 'https://i.ytimg.com/vi/QWfHUU4tz5c/hqdefault.jpg';
                            }}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-white truncate group-hover:text-[#FA2D48] transition-colors">
                            {album.title}
                          </p>
                          <p className="text-[11px] text-white/50 truncate">
                            {[album.artist, album.year].filter(Boolean).join(' • ')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 2. Songs Section */}
              {showSongs && songs.length > 0 && (
                <section>
                  <h3 className="text-xs uppercase tracking-wider text-white/40 font-semibold mb-3 px-1">
                    Songs
                  </h3>
                  <div className="space-y-1">
                    {songs.slice(0, 25).map((song) => {
                      const isCurrent =
                        currentTrack?.id === song.id || currentTrack?.videoId === song.videoId;
                      return (
                        <div
                          key={song.id || song.videoId}
                          onClick={() => {
                            onPlaySong(song);
                            handleClose();
                          }}
                          className={`group flex items-center justify-between p-2 rounded-xl cursor-pointer transition-colors ${
                            isCurrent ? 'bg-white/15' : 'hover:bg-white/[0.07]'
                          }`}
                        >
                          <div className="flex flex-1 items-center space-x-3 min-w-0 pr-3">
                            {/* Artwork with play state */}
                            <div className="relative bg-[#26262B] rounded-lg w-11 h-11 overflow-hidden shrink-0 border border-white/10">
                              <img
                                src={song.cover}
                                alt={song.title}
                                loading="lazy"
                                decoding="async"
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
                              <div
                                className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity ${
                                  isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                                }`}
                              >
                                {isCurrent && isPlaying ? (
                                  <RiPauseFill className="w-4 h-4 text-white" />
                                ) : (
                                  <RiPlayFill className="w-4 h-4 text-white ml-0.5" />
                                )}
                              </div>
                            </div>

                            {/* Song info */}
                            <div className="flex-1 min-w-0">
                              <div
                                className={`text-xs sm:text-sm font-semibold truncate ${
                                  isCurrent ? 'text-[#FA2D48]' : 'text-white'
                                }`}
                              >
                                {song.title}
                              </div>
                              <div className="text-white/50 text-[11px] sm:text-xs truncate">
                                {song.artist}
                              </div>
                            </div>
                          </div>

                          <div className="text-white/40 text-xs font-mono shrink-0">
                            {song.duration}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}

          {!isSearching && searchError && query && (
            <div className="my-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-200 flex items-center justify-between gap-3">
              <span>{searchError}</span>
              <button
                type="button"
                onClick={() => setRetryToken((n) => n + 1)}
                className="shrink-0 rounded-lg bg-red-500/20 px-3 py-1.5 font-medium text-white hover:bg-red-500/30"
              >
                Retry
              </button>
            </div>
          )}

          {!isSearching && !searchError && query && !hasResults && (
            <div className="py-14 text-center text-[#8E8E93] text-xs">
              No results found for &ldquo;{query}&rdquo;
            </div>
          )}

          {!query && (
            <div className="py-6 text-[#6E6E73] text-xs">
              {searchHistory.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <span className="uppercase tracking-wider text-[11px] font-semibold text-[#8E8E93]">
                      Recent Searches
                    </span>
                    {onClearSearchHistory && (
                      <button
                        type="button"
                        onClick={onClearSearchHistory}
                        className="text-[11px] text-[#8E8E93] hover:text-white"
                      >
                        Clear all
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {searchHistory.map((item) => (
                      <div
                        key={item.id || `${item.query}-${item.type}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E32] bg-[#222226] px-3 py-1.5 text-white/85 hover:border-white/30"
                      >
                        <button
                          type="button"
                          onClick={() => handleQueryChange(item.query)}
                          className="text-xs hover:text-white"
                        >
                          {item.query}
                        </button>
                        {onDeleteSearchHistory && item.id && (
                          <button
                            type="button"
                            onClick={() => onDeleteSearchHistory(item.id)}
                            aria-label={`Remove ${item.query}`}
                            className="text-white/40 hover:text-white"
                          >
                            <RiCloseLine className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center">
                  <RiUser3Line className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  Search artists, songs, and albums
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(SearchOverlay);
