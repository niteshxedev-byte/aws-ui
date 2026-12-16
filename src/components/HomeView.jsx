import { memo, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  RiPlayFill,
  RiPauseFill,
  RiSparklingFill,
  RiHistoryLine,
  RiArrowRightSLine,
  RiRefreshLine,
} from '@remixicon/react';
import { fetchHomeFeed, fetchRecommendations, prefetchTrack, prefetchAlbumDetails } from '../services/api';
import HeroCarousel from './HeroCarousel';
import BestNewSongs from './BestNewSongs';
import NewThisWeek from './NewThisWeek';
import Footer from './Footer';

/**
 * HomeView — Apple Music Home & BitChord Feed:
 * 1. Hero Featured Carousel (Trending & Featured releases)
 * 2. Quick Picks: Personalized YouTube Music recommendations with direct 1-click play.
 * 3. Best New Songs: Curated top tracks with equalizer.
 * 4. New This Week: Curated Albums grid.
 * 5. Recently Played: Playback history with instant replay.
 */
function HomeView({
  onPlaySong,
  onSelectAlbum,
  onSelectArtist,
  currentTrack,
  isPlaying,
  history = [],
  heroItems = [],
  albumsList = [],
  songColumns = [[], [], [], []],
  isExploreLoading = false,
  onRetryExplore,
}) {
  const [quickPicks, setQuickPicks] = useState([]);
  const [feedSections, setFeedSections] = useState([]);
  const [loadingQuickPicks, setLoadingQuickPicks] = useState(true);
  const [recommendations, setRecommendations] = useState([]);
  const [loadingRecs, setLoadingRecs] = useState(true);
  const [isRefreshingRecs, setIsRefreshingRecs] = useState(false);
  const isMountedRef = useRef(true);
  const recsAbortRef = useRef(null);

  const loadRecommendations = useCallback((forceRefresh = false) => {
    if (recsAbortRef.current) recsAbortRef.current.abort();
    const controller = new AbortController();
    recsAbortRef.current = controller;

    if (forceRefresh) setIsRefreshingRecs(true);
    else setLoadingRecs(true);

    return fetchRecommendations(16, forceRefresh, { signal: controller.signal })
      .then((res) => {
        if (!isMountedRef.current || controller.signal.aborted) return;
        if (res?.recommendations?.length > 0) {
          setRecommendations(res.recommendations);
        }
      })
      .finally(() => {
        if (!isMountedRef.current || controller.signal.aborted) return;
        setLoadingRecs(false);
        setIsRefreshingRecs(false);
      });
  }, []);

  const loadInitialHome = useCallback(() => {
    setLoadingQuickPicks(true);
    return fetchHomeFeed(1)
      .then((res) => {
        if (!isMountedRef.current) return;
        if (res?.quickPicks?.length > 0) {
          setQuickPicks(res.quickPicks);
        }
        if (res?.sections?.length > 0) {
          setFeedSections(res.sections);
        }
      })
      .finally(() => {
        if (isMountedRef.current) setLoadingQuickPicks(false);
      });
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    loadInitialHome();
    loadRecommendations(false);
    return () => {
      isMountedRef.current = false;
      if (recsAbortRef.current) recsAbortRef.current.abort();
    };
  }, [loadInitialHome, loadRecommendations]);

  const recentHistory = useMemo(() => history.slice(0, 16), [history]);

  // Blend top TF.js personalized recommendations into Quick Picks (first 6 slots + live picks)
  const blendedQuickPicks = useMemo(() => {
    const merged = [];
    const seen = new Set();
    for (const item of [...recommendations.slice(0, 6), ...quickPicks]) {
      const key = item?.videoId || item?.id;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
      if (merged.length >= 32) break;
    }
    return merged;
  }, [recommendations, quickPicks]);

  // Blend personalized recommendations into Best New Songs (4 columns x 4 rows)
  const blendedSongColumns = useMemo(() => {
    const baseSongs = songColumns.flat();
    const recSlice = recommendations.length > 6 ? recommendations.slice(6, 12) : recommendations.slice(0, 6);
    const merged = [];
    const seen = new Set();
    for (const item of [...recSlice, ...baseSongs]) {
      const key = item?.videoId || item?.id;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
      if (merged.length >= 16) break;
    }
    const cols = [[], [], [], []];
    merged.forEach((song, idx) => {
      cols[Math.floor(idx / 4) % 4].push(song);
    });
    return cols;
  }, [recommendations, songColumns]);

  // Blend top TF.js recommendations into the Hero Carousel
  const blendedHeroItems = useMemo(() => {
    const recHeroes = recommendations.slice(0, 5).map((item) => ({
      ...item,
      id: item.videoId || item.id,
      category: 'FOR YOU',
      subtitle: item.artist,
      caption: item.reason || item.artist,
      bgImage: item.cover,
    }));
    const merged = [];
    const seen = new Set();
    for (const item of [...recHeroes, ...heroItems]) {
      const key = item?.videoId || item?.id;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
    return merged;
  }, [recommendations, heroItems]);

  return ( <>
    <div className="space-y-12 mx-auto px-6 sm:px-10 lg:px-12 2xl:px-16 py-6 w-full max-w-[2200px] select-none anim-fade-in">
      {/* Page Title */}
      <div>
        <h1 className="font-display font-bold text-white text-3xl sm:text-4xl tracking-tight">
          Home
        </h1>
        <p className="text-xs sm:text-sm text-white/50 mt-1">
          Personalized music tailored to your rhythm and listening history.
        </p>
      </div>

      {/* 1. Hero Featured Carousel (Live API Driven + TF.js Recommendations) */}
      <section className="space-y-3">
        <HeroCarousel
          items={blendedHeroItems}
          onPlayTrack={onPlaySong}
          isLoading={isExploreLoading}
        />
      </section>

      {/* 2. Quick Picks Section (Real YouTube Music Feed) */}
      {(loadingQuickPicks || quickPicks.length > 0) && (
      <section className="space-y-4" aria-busy={loadingQuickPicks}>
        <div className="flex items-center space-x-2">
          <RiSparklingFill className="w-5 h-5 text-[#FA2D48]" />
          <h2 className="font-display font-bold text-white text-xl sm:text-2xl tracking-tight">
            Quick Picks
          </h2>
        </div>

        {loadingQuickPicks ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div
                key={i}
                className="flex items-center space-x-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/5"
              >
                <div className="w-12 h-12 rounded-lg shrink-0 skeleton-shimmer" />
                <div className="flex-1 space-y-1.5 min-w-0">
                  <div className="h-3.5 w-3/4 rounded skeleton-shimmer" />
                  <div className="h-2.5 w-1/2 rounded skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {blendedQuickPicks.map((song) => {
              const isCurrent =
                currentTrack?.id === song.id || currentTrack?.videoId === song.videoId;
              const isTrackPlaying = isCurrent && isPlaying;

              return (
                <div
                  key={song.id || song.videoId}
                  onClick={() => onPlaySong(song)}
                  onMouseEnter={() => song.videoId && prefetchTrack(song.videoId)}
                  onFocus={() => song.videoId && prefetchTrack(song.videoId)}
                  className={`group flex items-center space-x-3 p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 hover:border-white/15 transition-colors cursor-pointer ${
                    isCurrent ? 'bg-white/[0.08] border-white/20' : ''
                  }`}
                >
                  <div className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-white/10 shadow-md">
                    <img
                      src={song.cover}
                      alt={song.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        const vid = song.videoId || (song.id && !song.id.startsWith('song-') ? song.id : null);
                        if (vid) {
                          e.currentTarget.src = `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`;
                        } else {
                          e.currentTarget.src = 'https://i.ytimg.com/vi/QWfHUU4tz5c/mqdefault.jpg';
                        }
                      }}
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                      {isTrackPlaying ? (
                        <RiPauseFill className="w-5 h-5 text-[#FA2D48]" />
                      ) : (
                        <RiPlayFill className="w-5 h-5" />
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs sm:text-sm font-semibold truncate ${
                        isCurrent ? 'text-[#FA2D48]' : 'text-white'
                      }`}
                    >
                      {song.title}
                    </p>
                    <p
                      onClick={(e) => {
                        if (onSelectArtist) {
                          e.stopPropagation();
                          onSelectArtist({ name: song.artist });
                        }
                      }}
                      className="text-[11px] text-white/50 hover:text-white hover:underline transition-colors truncate"
                    >
                      {song.artist}
                    </p>
                  </div>

                  <span className="text-[11px] text-white/40 font-mono shrink-0 tabular-nums">
                    {song.duration}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* 3. Best New Songs (Live 4-Columns Grid with Skeleton Loading) */}
      {(isExploreLoading || blendedSongColumns.some((c) => c.length > 0)) && (
        <section className="space-y-4">
          <BestNewSongs
            songColumns={blendedSongColumns}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            onPlaySong={onPlaySong}
            isLoading={isExploreLoading}
          />
        </section>
      )}

      {/* 4. New This Week (Live Albums Grid with Skeleton Loading) */}
      {(isExploreLoading || albumsList.length > 0) && (
        <section className="space-y-4">
          <NewThisWeek
            albums={albumsList}
            onPlayAlbum={onPlaySong}
            onSelectAlbum={onSelectAlbum}
            isLoading={isExploreLoading}
          />
        </section>
      )}

      {/* 5. Recently Played Section (From Session / MongoDB) */}
      {history.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center space-x-2">
            <RiHistoryLine className="w-5 h-5 text-white/60" />
            <h2 className="font-display font-bold text-white text-xl sm:text-2xl tracking-tight">
              Recently Played
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4">
            {recentHistory.map((item, idx) => (
              <div
                key={`${item.songId || item.id}-${idx}`}
                onClick={() => onPlaySong(item)}
                className="group flex flex-col space-y-2 cursor-pointer"
              >
                <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-white/5 shadow-md border border-white/10">
                  <img
                    src={item.cover}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      const vid = item.videoId || (item.songId && !item.songId.startsWith('song-') ? item.songId : null) || (item.id && !item.id.startsWith('song-') ? item.id : null);
                      if (vid) {
                        e.currentTarget.src = `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`;
                      } else {
                        e.currentTarget.style.display = 'none';
                      }
                    }}
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                    <RiPlayFill className="w-8 h-8 ml-0.5" />
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-white truncate group-hover:text-[#FA2D48] transition-colors">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-white/50 truncate">
                    {item.artist}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. Discovery Sections (Initial Feed) */}
      {feedSections.map((section, sectionIdx) => (
        <section key={section.id || `${section.title}-${sectionIdx}`} className="space-y-4 anim-fade-in">
          <div className="flex items-center space-x-1.5">
            <h2 className="font-display font-bold text-white text-xl sm:text-2xl tracking-tight">
              {section.title}
            </h2>
            <RiArrowRightSLine className="w-5 h-5 text-[#8E8E93]" />
          </div>

          <div className="gap-4 sm:gap-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-12 xl:grid-cols-8">
            {section.items.map((item, idx) => {
              const isCurrent =
                item.videoId && (currentTrack?.id === item.id || currentTrack?.videoId === item.videoId);
              const isTrackPlaying = isCurrent && isPlaying;

              return (
                <div
                  key={`${section.id}-${item.id || idx}`}
                  onClick={() => {
                    if (item.videoId) {
                      onPlaySong(item);
                    } else if (onSelectAlbum) {
                      onSelectAlbum(item);
                    }
                  }}
                  onMouseEnter={() => {
                    if (item.videoId) prefetchTrack(item.videoId);
                    else if (item.id) prefetchAlbumDetails(item.id);
                  }}
                  onFocus={() => {
                    if (item.videoId) prefetchTrack(item.videoId);
                    else if (item.id) prefetchAlbumDetails(item.id);
                  }}
                  className="group space-y-2 cursor-pointer"
                >
                  <div className="relative bg-[#1E1E22] shadow-md border border-[#28282A] rounded-xl w-full aspect-square overflow-hidden">
                    <img
                      src={item.cover}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                      decoding="async"
                    />
                    <div
                      className={`right-2.5 bottom-2.5 absolute flex justify-center items-center bg-[#FA2D48] shadow-lg rounded-full w-10 h-10 text-white transition-[opacity,transform] duration-200 ${
                        isTrackPlaying
                          ? 'opacity-100 translate-y-0'
                          : 'opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0'
                      }`}
                    >
                      {isTrackPlaying ? (
                        <RiPauseFill className="w-5 h-5 text-white" />
                      ) : (
                        <RiPlayFill className="w-5 h-5 ml-0.5 text-white" />
                      )}
                    </div>
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <h3
                      className={`font-semibold text-xs sm:text-sm truncate transition-colors ${
                        isCurrent ? 'text-[#FA2D48]' : 'text-white group-hover:text-[#FA2D48]'
                      }`}
                    >
                      {item.title}
                    </h3>
                    <p className="text-[#8E8E93] text-[11px] truncate">
                      {item.artist}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {/* 7. Personalized Recommendations (TF.js: History, Likes, Artists & Playlists) */}
      {(loadingRecs || recommendations.length > 0) && (
        <section className="space-y-4 anim-fade-in" aria-busy={loadingRecs}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <RiSparklingFill className="w-5 h-5 text-[#FA2D48]" />
              <h2 className="font-display font-bold text-white text-xl sm:text-2xl tracking-tight">
                Recommended For You
              </h2>
            </div>

            <button
              onClick={() => loadRecommendations(true)}
              disabled={isRefreshingRecs || loadingRecs}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/80 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              title="Refresh recommendations"
            >
              <RiRefreshLine className={`w-3.5 h-3.5 ${isRefreshingRecs ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {loadingRecs ? (
            <div className="gap-4 sm:gap-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8 xl:grid-cols-8" aria-hidden="true">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className="space-y-2">
                  <div className="w-full aspect-square rounded-xl border border-[#28282A] skeleton-shimmer" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-4/5 rounded skeleton-shimmer" />
                    <div className="h-2.5 w-1/2 rounded skeleton-shimmer" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="gap-4 sm:gap-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8 xl:grid-cols-8">
              {recommendations.map((item, idx) => {
                const isCurrent =
                  item.videoId && (currentTrack?.id === item.id || currentTrack?.videoId === item.videoId);
                const isTrackPlaying = isCurrent && isPlaying;

                return (
                  <div
                    key={`rec-${item.videoId || item.id || idx}`}
                    onClick={() => onPlaySong(item)}
                    onMouseEnter={() => item.videoId && prefetchTrack(item.videoId)}
                    onFocus={() => item.videoId && prefetchTrack(item.videoId)}
                    className="group space-y-2 cursor-pointer"
                  >
                    <div className="relative bg-[#1E1E22] shadow-md border border-[#28282A] rounded-xl w-full aspect-square overflow-hidden">
                      <img
                        src={item.cover}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          if (item.videoId) {
                            e.currentTarget.src = `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`;
                          }
                        }}
                      />
                      <div
                        className={`right-2.5 bottom-2.5 absolute flex justify-center items-center bg-[#FA2D48] shadow-lg rounded-full w-10 h-10 text-white transition-[opacity,transform] duration-200 ${
                          isTrackPlaying
                            ? 'opacity-100 translate-y-0'
                            : 'opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0'
                        }`}
                      >
                        {isTrackPlaying ? (
                          <RiPauseFill className="w-5 h-5 text-white" />
                        ) : (
                          <RiPlayFill className="w-5 h-5 ml-0.5 text-white" />
                        )}
                      </div>
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <h3
                        className={`font-semibold text-xs sm:text-sm truncate transition-colors ${
                          isCurrent ? 'text-[#FA2D48]' : 'text-white group-hover:text-[#FA2D48]'
                        }`}
                      >
                        {item.title}
                      </h3>
                      <p className="text-[#8E8E93] text-[11px] truncate">
                        {item.artist}
                      </p>
                      {item.reason && (
                        <p className="text-white/35 text-[10px] truncate">
                          {item.reason}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Fallback Retry Banner if Backend Unreachable */}
      {!isExploreLoading && !loadingQuickPicks && heroItems.length === 0 && quickPicks.length === 0 && feedSections.length === 0 && recommendations.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 px-4 rounded-2xl bg-white/[0.03] border border-white/10 text-center space-y-3">
          <p className="text-sm text-white/70">Unable to reach the music feed right now.</p>
          <button
            onClick={() => {
              onRetryExplore?.();
              loadInitialHome();
              loadRecommendations(true);
            }}
            className="px-5 py-2 rounded-full bg-[#FA2D48] hover:bg-[#E0263E] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Retry Loading Feed
          </button>
        </div>
      )}


      </div>
        <Footer/>

        </>
  );
}

export default memo(HomeView);
