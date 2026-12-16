import {
  browseAlbumInnerTube,
  browseArtistInnerTube,
  browseInnerTube,
  searchInnerTube,
} from './innertubeClient.js';

const ENV_API_BASE =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_API_BASE_URL
    : undefined;
const API_BASE = (ENV_API_BASE || '/api').replace(/\/+$/, '');

const ENV_MUSIC_API_BASE =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_MUSIC_API_BASE_URL
    : undefined;
const MUSIC_API_BASE = (
  ENV_MUSIC_API_BASE !== undefined
    ? ENV_MUSIC_API_BASE
    : API_BASE.startsWith('http')
    ? API_BASE
    : 'https://musicserver.niteshxe.dev/api'
).replace(/\/+$/, '');

let musicServerDownUntil = 0;

function isMusicServerAvailable() {
  return Boolean(MUSIC_API_BASE) && Date.now() >= musicServerDownUntil;
}

function markMusicServerDown() {
  if (MUSIC_API_BASE) {
    musicServerDownUntil = Date.now() + 60_000;
  }
}

export function getStreamUrl(videoId) {
  const id = encodeURIComponent(String(videoId || ''));
  return isMusicServerAvailable() ? `${MUSIC_API_BASE}/music/stream/${id}` : `yt:${id}`;
}

// ==========================================
// Session & Auth Storage Helpers
// ==========================================
export function getStoredToken() {
  try {
    return localStorage.getItem('bitchord_auth_token');
  } catch {
    return null;
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('bitchord_user_info');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredAuth(token, user) {
  try {
    if (token) localStorage.setItem('bitchord_auth_token', token);
    if (user) localStorage.setItem('bitchord_user_info', JSON.stringify(user));
  } catch (err) {
    console.warn('[Auth] Storage save error:', err);
  }
}

export function clearStoredAuth() {
  try {
    localStorage.removeItem('bitchord_auth_token');
    localStorage.removeItem('bitchord_user_info');
  } catch (err) {
    console.warn('[Auth] Storage clear error:', err);
  }
}

export function getAuthHeaders() {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function hasAuthToken() {
  return Boolean(getStoredToken());
}

// ==========================================
// Authentication APIs
// ==========================================
export async function registerUser({ userName, email, password }) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName, email, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.error || 'Registration failed');
  }
  if (data.token && data.user) {
    setStoredAuth(data.token, data.user);
  }
  return data;
}

export async function verifyRegisterOtp({ email, otp }) {
  const res = await fetch(`${API_BASE}/auth/verify-register-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.error || 'OTP verification failed');
  }
  if (data.token && data.user) {
    setStoredAuth(data.token, data.user);
  }
  return data;
}

export async function forgotPasswordApi(email) {
  const res = await fetch(`${API_BASE}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.error || 'Failed to send reset code');
  }
  return data;
}

export async function resetPasswordApi({ email, otp, newPassword }) {
  const res = await fetch(`${API_BASE}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp, newPassword }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.error || 'Password reset failed');
  }
  return data;
}

export async function loginUser({ identifier, password }) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.error || 'Login failed');
  }
  if (data.token && data.user) {
    setStoredAuth(data.token, data.user);
  }
  return data;
}

export async function fetchCurrentUser() {
  const token = getStoredToken();
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) {
      if (res.status === 401) {
        clearStoredAuth();
      }
      return null;
    }
    const data = await res.json();
    if (data.user) {
      setStoredAuth(token, data.user);
    }
    return data.user;
  } catch (err) {
    console.warn('[Auth] fetchCurrentUser error:', err.message);
    return null;
  }
}

// ==========================================
// Music Discovery & Catalog APIs (Browser-side InnerTube)
// ==========================================
const HOME_DISCOVERY_QUERIES = [
  'trending music hits',
  'new pop indie music',
  'chill electronic lo-fi',
  'top rock hip hop',
];

function mapHeroFromInnerTube(songs = [], albums = []) {
  const items = [];
  for (const song of songs.slice(0, 5)) {
    items.push({
      id: song.videoId || song.id,
      videoId: song.videoId || song.id,
      title: song.title,
      category: 'FEATURED',
      subtitle: song.artist || 'Featured Track',
      caption: song.artist || '',
      bgImage: song.cover,
      cover: song.cover,
      artist: song.artist,
      duration: song.duration,
      durationSecs: song.durationSecs,
    });
  }
  if (items.length === 0) {
    for (const album of albums.slice(0, 3)) {
      items.push({
        id: album.id,
        title: album.title,
        category: 'ALBUM',
        subtitle: album.artist || 'Featured Album',
        caption: album.year || '',
        bgImage: album.cover,
        cover: album.cover,
        artist: album.artist,
      });
    }
  }
  return items;
}

let explorePromiseCache = null;

export function fetchExplore() {
  if (explorePromiseCache) return explorePromiseCache;
  explorePromiseCache = (async () => {
    if (isMusicServerAvailable()) {
      try {
        const res = await fetch(`${MUSIC_API_BASE}/music/explore`);
        if (res.ok) {
          const json = await res.json();
          if (json?.data && (json.data.bestNewSongs?.length || json.data.hero?.length)) {
            return json.data;
          }
        } else if (res.status >= 500) {
          markMusicServerDown();
        }
      } catch (err) {
        markMusicServerDown();
        console.warn('[MusicAPI] fetchExplore failed, falling back to InnerTube proxy:', err?.message);
      }
    }

    try {
      let res = await browseInnerTube('FEmusic_explore');
      if (!res?.songs?.length && !res?.albums?.length) {
        res = await searchInnerTube('top hits new music');
      }
      const bestNewSongs = Array.isArray(res?.songs) ? res.songs : [];
      const newThisWeek = Array.isArray(res?.albums) ? res.albums : [];
      const hero = mapHeroFromInnerTube(bestNewSongs, newThisWeek);
      if (hero.length === 0 && bestNewSongs.length === 0 && newThisWeek.length === 0) {
        return null;
      }
      return { hero, bestNewSongs, newThisWeek };
    } catch (err) {
      console.warn('[InnerTube] fetchExplore fallback:', err?.message);
      return null;
    }
  })().then((data) => {
    if (!data) explorePromiseCache = null;
    return data;
  });
  return explorePromiseCache;
}

const homeFeedPromiseCache = new Map();
const albumPromiseCache = new Map();
const prefetchedTracksSet = new Set();

function setBoundedMap(map, key, value, maxSize) {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  if (map.size > maxSize) {
    const oldestKey = map.keys().next().value;
    map.delete(oldestKey);
  }
}

export function fetchHomeFeed(page = 1) {
  const pageNum = Math.max(1, Number(page) || 1);
  if (homeFeedPromiseCache.has(pageNum)) {
    return homeFeedPromiseCache.get(pageNum);
  }

  const promise = (async () => {
    if (isMusicServerAvailable()) {
      try {
        const res = await fetch(`${MUSIC_API_BASE}/music/home?page=${encodeURIComponent(pageNum)}`);
        if (res.ok) {
          const json = await res.json();
          if (json?.data && (json.data.quickPicks?.length || json.data.sections?.length)) {
            return json.data;
          }
        } else if (res.status >= 500) {
          markMusicServerDown();
        }
      } catch (err) {
        markMusicServerDown();
        console.warn('[MusicAPI] fetchHomeFeed failed, falling back to InnerTube proxy:', err?.message);
      }
    }

    const res =
      pageNum === 1
        ? await browseInnerTube('FEmusic_explore').then(async (exploreRes) => {
            if (exploreRes?.songs?.length > 0 || exploreRes?.sections?.length > 0) {
              return exploreRes;
            }
            return searchInnerTube(HOME_DISCOVERY_QUERIES[0], { filter: 'songs' });
          })
        : await searchInnerTube(HOME_DISCOVERY_QUERIES[(pageNum - 1) % HOME_DISCOVERY_QUERIES.length], {
            filter: 'songs',
          });

    const songs = (Array.isArray(res?.songs) ? res.songs : []).filter(
      (s) => !s.durationSecs || s.durationSecs <= 900,
    );
    const albums = Array.isArray(res?.albums) ? res.albums : [];
    const sections = Array.isArray(res?.sections) && res.sections.length > 0 ? [...res.sections] : [];
    if (sections.length === 0) {
      if (songs.length > 0) {
        sections.push({ id: `trending-songs-${pageNum}`, title: 'Trending Songs', items: songs });
      }
      if (albums.length > 0) {
        sections.push({ id: `featured-albums-${pageNum}`, title: 'Featured Albums', items: albums });
      }
    }
    return {
      page: pageNum,
      quickPicks: songs,
      sections,
      hasMore: pageNum < HOME_DISCOVERY_QUERIES.length,
    };
  })().catch((err) => {
    homeFeedPromiseCache.delete(pageNum);
    console.warn('[InnerTube] fetchHomeFeed error:', err?.message);
    return { page: pageNum, quickPicks: [], sections: [], hasMore: false };
  });

  setBoundedMap(homeFeedPromiseCache, pageNum, promise, 20);
  return promise;
}

export function prefetchHomeFeed(page) {
  const pageNum = Math.max(1, Number(page) || 1);
  if (homeFeedPromiseCache.has(pageNum)) return;
  fetchHomeFeed(pageNum);
}

export async function fetchRecommendations(limit = 36, refresh = false, options = {}) {
  if (!hasAuthToken()) {
    return { recommendations: [], signals: null, isColdStart: true };
  }
  try {
    const res = await fetch(
      `${API_BASE}/music/recommendations?limit=${encodeURIComponent(limit)}${refresh ? '&refresh=true' : ''}`,
      { headers: getAuthHeaders(), signal: options?.signal }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const dbRecs = Array.isArray(data?.recommendations) ? data.recommendations : [];
    const signals = data?.signals || null;

    // Enrich DB taste signals (topArtists) with fresh songs from the InnerTube proxy
    let seedArtists = Array.isArray(signals?.topArtists)
      ? signals.topArtists.filter(Boolean).slice(0, 3)
      : [];

    if (seedArtists.length === 0) {
      const [historyItems, searchItems] = await Promise.all([
        fetchHistory().catch(() => []),
        fetchSearchHistory().catch(() => []),
      ]);
      const fromHistory = historyItems
        .map((h) => h?.artist?.split(',')?.[0]?.trim())
        .filter((a) => a && a !== 'Unknown Artist');
      const fromSearch = searchItems
        .map((s) => s?.query?.trim())
        .filter(Boolean);
      seedArtists = Array.from(new Set([...fromHistory, ...fromSearch])).slice(0, 3);
    }

    const merged = [];
    const seen = new Set();
    const addTrack = (track) => {
      const key = track?.videoId || track?.id;
      if (!key || seen.has(key)) return;
      if (track.durationSecs && track.durationSecs > 900) return;
      seen.add(key);
      merged.push(track);
    };

    for (const r of dbRecs) addTrack(r);

    if (seedArtists.length > 0 && !options?.signal?.aborted) {
      const proxyResults = await Promise.all(
        seedArtists.map((artist) =>
          searchInnerTube(artist, { filter: 'songs', signal: options?.signal })
            .then((r) => ({ artist, songs: r?.songs || [] }))
            .catch(() => ({ artist, songs: [] })),
        ),
      );
      for (const { artist, songs } of proxyResults) {
        for (const song of songs.slice(0, 8)) {
          addTrack({
            ...song,
            reason: `Inspired by ${artist}`,
          });
        }
      }
    }

    return {
      recommendations: merged.slice(0, limit),
      signals,
      isColdStart: Boolean(data?.isColdStart) && merged.length === 0,
    };
  } catch (err) {
    if (err?.name !== 'AbortError') {
      console.warn('[API] fetchRecommendations error:', err.message);
    }
    return { recommendations: [], signals: null, isColdStart: true };
  }
}

export function prefetchTrack(videoId) {
  if (!isMusicServerAvailable() || !videoId || prefetchedTracksSet.has(videoId)) return;
  prefetchedTracksSet.add(videoId);
  if (prefetchedTracksSet.size > 120) {
    prefetchedTracksSet.delete(prefetchedTracksSet.values().next().value);
  }
  fetch(`${MUSIC_API_BASE}/music/prefetch/${encodeURIComponent(videoId)}`).catch(() => {
    prefetchedTracksSet.delete(videoId);
  });
}

export async function fetchUpNext(videoId) {
  if (!videoId) return [];
  if (isMusicServerAvailable()) {
    try {
      const res = await fetch(`${MUSIC_API_BASE}/music/upnext/${encodeURIComponent(videoId)}`);
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.tracks) && json.tracks.length > 0) {
          return json.tracks;
        }
      } else if (res.status >= 500) {
        markMusicServerDown();
      }
    } catch (err) {
      markMusicServerDown();
      console.warn('[MusicAPI] fetchUpNext failed, falling back to InnerTube proxy:', err?.message);
    }
  }

  try {
    let res = await searchInnerTube(String(videoId), { filter: 'songs' });
    let tracks = (res?.songs || []).filter(
      (t) => (t.videoId || t.id) !== videoId && (!t.durationSecs || t.durationSecs <= 900),
    );
    if (tracks.length === 0) {
      res = await searchInnerTube('popular music hits', { filter: 'songs' });
      tracks = (res?.songs || []).filter(
        (t) => (t.videoId || t.id) !== videoId && (!t.durationSecs || t.durationSecs <= 900),
      );
    }
    return tracks;
  } catch (err) {
    console.warn('[InnerTube] fetchUpNext error:', err?.message);
    return [];
  }
}

export async function searchTracks(query, options = {}) {
  if (!query) return [];
  if (isMusicServerAvailable()) {
    try {
      const res = await fetch(
        `${MUSIC_API_BASE}/music/search?q=${encodeURIComponent(query)}`,
        { signal: options?.signal },
      );
      if (res.ok) {
        const json = await res.json();
        const songs = json?.data?.songs || json?.songs || [];
        if (Array.isArray(songs) && songs.length > 0) return songs;
      } else if (res.status >= 500) {
        markMusicServerDown();
      }
    } catch (err) {
      if (err?.name === 'AbortError') return [];
      markMusicServerDown();
      console.warn('[MusicAPI] searchTracks failed, falling back to InnerTube proxy:', err?.message);
    }
  }

  try {
    const res = await searchInnerTube(query, { ...options, filter: 'songs' });
    return (res.songs || []).filter((s) => !s.durationSecs || s.durationSecs <= 900);
  } catch (err) {
    if (err?.name !== 'AbortError') {
      console.warn('[InnerTube] searchTracks error:', err?.message);
    }
    return [];
  }
}

export async function searchMusic(query, options = {}) {
  if (!query) return { songs: [], artists: [], albums: [], top: null, error: null, errorCode: null };
  if (isMusicServerAvailable()) {
    try {
      const res = await fetch(
        `${MUSIC_API_BASE}/music/search?q=${encodeURIComponent(query)}`,
        { signal: options?.signal },
      );
      if (res.ok) {
        const json = await res.json();
        const data = json?.data || json;
        if (data && (data.songs?.length || data.artists?.length || data.albums?.length)) {
          return {
            songs: data.songs || [],
            artists: data.artists || [],
            albums: data.albums || [],
            top: data.top || null,
            error: null,
            errorCode: null,
          };
        }
      } else if (res.status >= 500) {
        markMusicServerDown();
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { songs: [], artists: [], albums: [], top: null, error: null, errorCode: 'ABORTED' };
      }
      markMusicServerDown();
      console.warn('[MusicAPI] searchMusic failed, falling back to InnerTube proxy:', err?.message);
    }
  }

  try {
    return await searchInnerTube(query, options);
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { songs: [], artists: [], albums: [], top: null, error: null, errorCode: 'ABORTED' };
    }
    const message = err?.message || 'InnerTube search failed.';
    const errorCode = err?.code || 'INNERTUBE_ERROR';
    console.warn('[InnerTube] searchMusic error:', errorCode, message);
    return { songs: [], artists: [], albums: [], top: null, error: message, errorCode };
  }
}

export async function recordSearchHistory({ query, type = 'all' }) {
  const trimmed = String(query || '').trim();
  if (!trimmed || !hasAuthToken()) return null;
  try {
    const res = await fetch(`${API_BASE}/search-history`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ query: trimmed, type }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.item || null;
  } catch {
    return null;
  }
}

export async function fetchSearchHistory() {
  if (!hasAuthToken()) return [];
  try {
    const res = await fetch(`${API_BASE}/search-history`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json.items || json.history || [];
  } catch {
    return [];
  }
}

export async function deleteSearchHistoryItem(id) {
  if (!id || !hasAuthToken()) return false;
  try {
    const res = await fetch(`${API_BASE}/search-history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function clearSearchHistory() {
  if (!hasAuthToken()) return false;
  try {
    const res = await fetch(`${API_BASE}/search-history`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchArtistDetails(artistId, options = {}) {
  if (!artistId) return null;
  const idStr = String(artistId);
  if (isMusicServerAvailable()) {
    try {
      const res = await fetch(`${MUSIC_API_BASE}/music/artist/${encodeURIComponent(idStr)}`, {
        signal: options?.signal,
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.data) return json.data;
      } else if (res.status >= 500) {
        markMusicServerDown();
      }
    } catch (err) {
      if (err?.name === 'AbortError') return null;
      markMusicServerDown();
      console.warn('[MusicAPI] fetchArtistDetails failed, falling back to InnerTube proxy:', err?.message);
    }
  }

  try {
    if (idStr.startsWith('UC')) {
      const browsed = await browseArtistInnerTube(idStr, options);
      if (browsed) return browsed;
    }

    const res = await searchInnerTube(idStr, options);
    const artists = Array.isArray(res?.artists) ? res.artists : [];
    const songs = Array.isArray(res?.songs) ? res.songs : [];
    const albums = Array.isArray(res?.albums) ? res.albums : [];
    const matched =
      artists.find((a) => a.id === idStr || a.browseId === idStr) ||
      artists[0] ||
      (res?.top && !res.top.videoId ? res.top : null);

    if (matched?.browseId?.startsWith('UC')) {
      const browsed = await browseArtistInnerTube(matched.browseId, options);
      if (browsed) return browsed;
    }

    if (!matched && songs.length === 0 && albums.length === 0) {
      return null;
    }

    return {
      id: matched?.id || idStr,
      name: matched?.name || idStr,
      heroImage: matched?.cover || songs[0]?.cover || albums[0]?.cover || '',
      subscribers: matched?.subtitle || null,
      topSongs: songs,
      albums,
      description: null,
    };
  } catch (err) {
    if (err?.name !== 'AbortError') {
      console.warn('[InnerTube] fetchArtistDetails error:', err?.message);
    }
    return null;
  }
}

export function fetchAlbumDetails(albumId) {
  if (!albumId) return Promise.resolve(null);
  if (albumPromiseCache.has(albumId)) {
    return albumPromiseCache.get(albumId);
  }

  const idStr = String(albumId);
  const promise = (async () => {
    if (isMusicServerAvailable()) {
      try {
        const res = await fetch(`${MUSIC_API_BASE}/music/album/${encodeURIComponent(idStr)}`);
        if (res.ok) {
          const json = await res.json();
          if (json?.data) return json.data;
        } else if (res.status >= 500) {
          markMusicServerDown();
        }
      } catch (err) {
        markMusicServerDown();
        console.warn('[MusicAPI] fetchAlbumDetails failed, falling back to InnerTube proxy:', err?.message);
      }
    }

    const browsed =
      idStr.startsWith('MPREb') || idStr.startsWith('OLAK5uy')
        ? await browseAlbumInnerTube(idStr)
        : null;
    if (browsed) return browsed;

    const res = await searchInnerTube(idStr);
    const albums = Array.isArray(res?.albums) ? res.albums : [];
    const songs = Array.isArray(res?.songs) ? res.songs : [];
    const matched =
      albums.find((a) => a.id === idStr || a.browseId === idStr) ||
      albums[0] ||
      null;

    if (matched?.browseId) {
      const matchedBrowse = await browseAlbumInnerTube(matched.browseId);
      if (matchedBrowse) return matchedBrowse;
    }

    if (!matched && songs.length === 0) {
      return null;
    }

    return {
      id: matched?.id || idStr,
      title: matched?.title || idStr,
      artist: matched?.artist || songs[0]?.artist || 'Various Artists',
      year: matched?.year || '',
      cover: matched?.cover || songs[0]?.cover || '',
      trackCount: songs.length,
      tracks: songs,
    };
  })()
    .catch((err) => {
      albumPromiseCache.delete(albumId);
      console.warn('[InnerTube] fetchAlbumDetails error:', err?.message);
      return null;
    });

  setBoundedMap(albumPromiseCache, albumId, promise, 40);
  return promise;
}

export function prefetchAlbumDetails(albumId) {
  if (!albumId || albumPromiseCache.has(albumId)) return;
  fetchAlbumDetails(albumId);
}

export async function fetchTrackLyrics(track) {
  if (!track) return null;
  const title = track.title || '';
  const artist = track.artist || '';
  const videoId = track.videoId || track.id || '';
  const duration = track.durationSecs || 0;

  try {
    const url = `${API_BASE}/music/lyrics?title=${encodeURIComponent(title)}&artist=${encodeURIComponent(artist)}&videoId=${encodeURIComponent(videoId)}&duration=${duration}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json;
  } catch (err) {
    console.warn('[API] fetchTrackLyrics error:', err.message);
    return null;
  }
}

// ==========================================
// User Library APIs (Favorites, History, Playlists)
// ==========================================
export async function fetchFavorites() {
  if (!hasAuthToken()) return [];
  try {
    const res = await fetch(`${API_BASE}/library/favorites`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.favorites || [];
  } catch (err) {
    console.warn('[API] fetchFavorites error:', err.message);
    return [];
  }
}

export async function toggleFavoriteApi(track) {
  if (!track || !hasAuthToken()) return null;
  try {
    const res = await fetch(`${API_BASE}/library/favorites`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({
        songId: track.id || track.videoId,
        videoId: track.videoId || track.id,
        title: track.title,
        artist: track.artist,
        album: track.album || '',
        cover: track.cover || '',
        duration: track.duration || '3:00',
        durationSecs: track.durationSecs || 180,
        palette: track.palette || [],
      }),
    });
    return await res.json();
  } catch (err) {
    console.warn('[API] toggleFavoriteApi error:', err.message);
    return null;
  }
}

export async function fetchFavoriteArtists() {
  if (!hasAuthToken()) return [];
  try {
    const res = await fetch(`${API_BASE}/library/artists`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.artists || [];
  } catch (err) {
    console.warn('[API] fetchFavoriteArtists error:', err.message);
    return [];
  }
}

export async function toggleFavoriteArtistApi(artist) {
  if (!artist || !hasAuthToken()) return null;
  try {
    const res = await fetch(`${API_BASE}/library/artists`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({
        artistId: artist.artistId || artist.id || artist.itemId,
        name: artist.name || artist.title,
        subscribers: artist.subscribers || artist.subtitle || '',
        cover: artist.heroImage || artist.cover || artist.thumbnail || '',
      }),
    });
    return await res.json();
  } catch (err) {
    console.warn('[API] toggleFavoriteArtistApi error:', err.message);
    return null;
  }
}

export async function fetchFavoriteAlbums() {
  if (!hasAuthToken()) return [];
  try {
    const res = await fetch(`${API_BASE}/library/albums`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.albums || [];
  } catch (err) {
    console.warn('[API] fetchFavoriteAlbums error:', err.message);
    return [];
  }
}

export async function toggleFavoriteAlbumApi(album) {
  if (!album || !hasAuthToken()) return null;
  try {
    const res = await fetch(`${API_BASE}/library/albums`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({
        albumId: album.albumId || album.id || album.itemId,
        title: album.title || album.name,
        artist: album.artist || album.subtitle || '',
        cover: album.cover || '',
      }),
    });
    return await res.json();
  } catch (err) {
    console.warn('[API] toggleFavoriteAlbumApi error:', err.message);
    return null;
  }
}

export async function logTrackPlay(track) {
  if (!track || !hasAuthToken()) return;
  try {
    await fetch(`${API_BASE}/library/history`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({
        songId: track.id || track.videoId,
        videoId: track.videoId || track.id,
        title: track.title,
        artist: track.artist,
        album: track.album || '',
        cover: track.cover || '',
        durationSecs: track.durationSecs || 0,
      }),
    });
  } catch {
    // Non-blocking history logging
  }
}

export async function fetchHistory() {
  if (!hasAuthToken()) return [];
  try {
    const res = await fetch(`${API_BASE}/library/history`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.history || [];
  } catch (err) {
    console.warn('[API] fetchHistory error:', err.message);
    return [];
  }
}

export async function fetchPlaylists() {
  if (!hasAuthToken()) return [];
  try {
    const res = await fetch(`${API_BASE}/library/playlists`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.playlists || [];
  } catch (err) {
    console.warn('[API] fetchPlaylists error:', err.message);
    return [];
  }
}

export async function createPlaylist(name) {
  if (!hasAuthToken()) return null;
  try {
    const res = await fetch(`${API_BASE}/library/playlists`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.playlist;
  } catch (err) {
    console.warn('[API] createPlaylist error:', err.message);
    return null;
  }
}

export async function addTrackToPlaylist(playlistId, track) {
  if (!hasAuthToken()) return null;
  try {
    const res = await fetch(`${API_BASE}/library/playlists/${encodeURIComponent(playlistId)}/tracks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify(track),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.playlist;
  } catch (err) {
    console.warn('[API] addTrackToPlaylist error:', err.message);
    return null;
  }
}

export async function deletePlaylist(playlistId) {
  if (!hasAuthToken()) return false;
  try {
    const res = await fetch(`${API_BASE}/library/playlists/${encodeURIComponent(playlistId)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return res.ok;
  } catch (err) {
    console.warn('[API] deletePlaylist error:', err.message);
    return false;
  }
}

export async function removeTrackFromPlaylist(playlistId, songId) {
  if (!hasAuthToken()) return null;
  try {
    const res = await fetch(`${API_BASE}/library/playlists/${encodeURIComponent(playlistId)}/tracks/${encodeURIComponent(songId)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.playlist;
  } catch (err) {
    console.warn('[API] removeTrackFromPlaylist error:', err.message);
    return null;
  }
}

// ==========================================
// Party / Listen Together APIs
// ==========================================
function generateSecureId(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}`;
}

export function getOrCreateDeviceId() {
  try {
    let id = sessionStorage.getItem('bitchord_device_id');
    if (!id) {
      id = generateSecureId('tab');
      sessionStorage.setItem('bitchord_device_id', id);
    }
    return id;
  } catch {
    return generateSecureId('tab');
  }
}

export function getCurrentUserId() {
  const user = getStoredUser();
  if (user?.id) return user.id;
  try {
    let guestId = localStorage.getItem('bitchord_guest_id');
    if (!guestId) {
      guestId = generateSecureId('guest');
      localStorage.setItem('bitchord_guest_id', guestId);
    }
    return guestId;
  } catch {
    return 'guest';
  }
}

export async function createPartyApi({ userId, deviceId, displayName, initialTrack, isPlaying, positionMs } = {}) {
  const user = getStoredUser();
  const effectiveUserId = userId || user?.id || getCurrentUserId();
  const effectiveDeviceId = deviceId || getOrCreateDeviceId();
  const effectiveDisplayName = displayName || user?.userName || 'Host';

  const res = await fetch(`${API_BASE}/parties`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(effectiveUserId),
    },
    body: JSON.stringify({
      userId: effectiveUserId,
      deviceId: effectiveDeviceId,
      displayName: effectiveDisplayName,
      initialTrack,
      isPlaying,
      positionMs,
    }),
  });
  if (!res.ok) throw new Error(`Failed to create party: ${res.status}`);
  return await res.json();
}

export async function joinPartyApi(code, { userId, deviceId, displayName } = {}) {
  const user = getStoredUser();
  const effectiveUserId = userId || user?.id || getCurrentUserId();
  const effectiveDeviceId = deviceId || getOrCreateDeviceId();
  const effectiveDisplayName = displayName || user?.userName || 'Listener';

  const res = await fetch(`${API_BASE}/parties/${encodeURIComponent(code)}/join`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(effectiveUserId),
    },
    body: JSON.stringify({
      userId: effectiveUserId,
      deviceId: effectiveDeviceId,
      displayName: effectiveDisplayName,
    }),
  });
  if (!res.ok) throw new Error(`Failed to join party: ${res.status}`);
  return await res.json();
}

export async function sendPartyControlApi(code, token, action, payload = {}) {
  const res = await fetch(`${API_BASE}/parties/${encodeURIComponent(code)}/control`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      action,
      token,
      ...payload,
    }),
  });
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    throw new Error(errJson.message || `HTTP ${res.status}`);
  }
  return await res.json();
}

export async function leavePartyApi(code, token) {
  try {
    const res = await fetch(`${API_BASE}/parties/${encodeURIComponent(code)}/leave`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    return res.ok;
  } catch (err) {
    console.warn('[API] leaveParty error:', err.message);
    return false;
  }
}

export function getPartyWebSocketBase() {
  if (typeof window === 'undefined') {
    return 'ws://localhost:5000';
  }

  const isSecure = window.location.protocol === 'https:';
  const proto = isSecure ? 'wss:' : 'ws:';
  const envWs =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_WS_URL
      : undefined;

  if (envWs) {
    return envWs.replace(/\/+$/, '');
  }

  if (API_BASE.startsWith('http://') || API_BASE.startsWith('https://')) {
    try {
      const apiUrl = new URL(API_BASE);
      const wsProto = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProto}//${apiUrl.host}`;
    } catch {
      // fall through
    }
  }

  // Automatically connect using current browser host (e.g. ws://localhost:5173)
  return `${proto}//${window.location.host}`;
}

export function createPartySocket(code, token, onMessage, onOpen, onClose) {
  const wsBase = getPartyWebSocketBase();
  const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : '';
  const wsUrl = `${wsBase}/ws/parties/${encodeURIComponent(code)}${tokenQuery}`;
  const protocols = token ? ['bitchord.v1', `bitchord.token.${token}`] : ['bitchord.v1'];

  let activeWs = null;
  let hasOpened = false;
  let closedByClient = false;

  try {
    activeWs = new WebSocket(wsUrl, protocols);
  } catch {
    onClose?.();
    return null;
  }

  const handleOpen = () => {
    hasOpened = true;
    onOpen?.();
  };

  const handleMessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage?.(data);
    } catch {
      // Ignore malformed WebSocket frames
    }
  };

  const handleClose = () => {
    if (!closedByClient) {
      onClose?.();
    }
  };

  activeWs.onopen = handleOpen;
  activeWs.onmessage = handleMessage;
  activeWs.onerror = () => {
    // If the proxy failed to connect and we are on a LAN IP (not port 5000), try fallback directly to port 5000
    if (!hasOpened && !closedByClient && typeof window !== 'undefined' && window.location.port !== '5000') {
      const directProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const directUrl = `${directProto}//${window.location.hostname}:5000/ws/parties/${encodeURIComponent(code)}${tokenQuery}`;
      try {
        const fallbackWs = new WebSocket(directUrl, protocols);
        activeWs = fallbackWs;
        fallbackWs.onopen = handleOpen;
        fallbackWs.onmessage = handleMessage;
        fallbackWs.onerror = handleClose;
        fallbackWs.onclose = handleClose;
        return;
      } catch {
        handleClose();
      }
    }
  };

  activeWs.onclose = handleClose;

  return {
    get readyState() {
      return activeWs ? activeWs.readyState : WebSocket.CLOSED;
    },
    send(data) {
      if (activeWs && activeWs.readyState === WebSocket.OPEN) {
        activeWs.send(data);
      }
    },
    close(codeArg, reasonArg) {
      closedByClient = true;
      if (activeWs) {
        activeWs.onopen = null;
        activeWs.onmessage = null;
        activeWs.onerror = null;
        activeWs.onclose = null;
        try {
          activeWs.close(codeArg, reasonArg);
        } catch {
          // ignore
        }
        activeWs = null;
      }
    },
  };
}

export function getDeviceLabel() {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent || '';
  const browser = ua.includes('Edg')
    ? 'Edge'
    : ua.includes('Chrome')
    ? 'Chrome'
    : ua.includes('Firefox')
    ? 'Firefox'
    : ua.includes('Safari')
    ? 'Safari'
    : 'Browser';
  const os = ua.includes('Android')
    ? 'Android'
    : ua.includes('iPhone') || ua.includes('iPad')
    ? 'iOS'
    : ua.includes('Mac')
    ? 'macOS'
    : ua.includes('Windows')
    ? 'Windows'
    : ua.includes('Linux')
    ? 'Linux'
    : 'Desktop';
  return `${browser} on ${os}`;
}

export function createDeviceSocket(jwtToken, deviceId, deviceName, onMessage, onOpen, onClose) {
  if (!jwtToken) return null;
  const wsBase = getPartyWebSocketBase();
  const params = new URLSearchParams({
    token: jwtToken,
    deviceId: deviceId || getOrCreateDeviceId(),
    deviceName: deviceName || getDeviceLabel(),
    deviceType: 'web',
  });
  const wsUrl = `${wsBase}/ws/devices?${params.toString()}`;

  let ws ;
  try {
    ws = new WebSocket(wsUrl);
  } catch (err) {
    console.warn('[DeviceSocket] Failed to construct WebSocket:', err);
    onClose?.();
    return null;
  }

  ws.onopen = () => {
    onOpen?.();
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage?.(data);
    } catch (e) {
      console.warn('[DeviceSocket] parse error:', e);
    }
  };

  ws.onclose = () => {
    onClose?.();
  };

  return ws;
}
