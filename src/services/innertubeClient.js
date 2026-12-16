/**
 * Browser-side YouTube Music InnerTube client.
 * Requests originate directly from the user's browser — never proxied through AWS.
 */

const DEFAULT_INNERTUBE_BASE = 'https://music.youtube.com/youtubei/v1';

const REGION_STORAGE_KEY = 'bitchord_region_gl';

const TIMEZONE_TO_GL = {
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Europe/London': 'GB',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Australia/Sydney': 'AU',
  'America/Toronto': 'CA',
  'America/Sao_Paulo': 'BR',
};

export function setInnerTubeRegion(gl) {
  const normalized = String(gl || '').trim().toUpperCase();
  try {
    if (typeof localStorage !== 'undefined') {
      if (/^[A-Z]{2}$/.test(normalized)) {
        localStorage.setItem(REGION_STORAGE_KEY, normalized);
      } else {
        localStorage.removeItem(REGION_STORAGE_KEY);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function getInnerTubeRegion() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(REGION_STORAGE_KEY);
      if (saved && /^[A-Z]{2}$/.test(saved)) return saved;
    }
  } catch {
    // ignore
  }

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_TO_GL[tz]) {
      return TIMEZONE_TO_GL[tz];
    }
  } catch {
    // ignore
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.language) {
      const parts = navigator.language.split('-');
      if (parts.length >= 2 && /^[A-Za-z]{2}$/.test(parts[1])) {
        return parts[1].toUpperCase();
      }
    }
  } catch {
    // ignore
  }

  return 'US';
}

export function getInnerTubeBaseUrls() {
  const env =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env
      : undefined;
  const primary = env?.VITE_INNERTUBE_BASE_URL || '';
  const extra = env?.VITE_INNERTUBE_FALLBACK_URLS || '';
  const combined = [primary, extra]
    .join(',')
    .split(',')
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (combined.length > 0) {
    return Array.from(new Set(combined));
  }
  return [env?.DEV ? '/youtubei/v1' : DEFAULT_INNERTUBE_BASE];
}

export function getInnerTubeBaseUrl() {
  return getInnerTubeBaseUrls()[0];
}

export function getInnerTubeApiKey() {
  const envVal =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_INNERTUBE_API_KEY
      : undefined;
  return envVal || '';
}

export class InnerTubeError extends Error {
  constructor(code, message, status = 0) {
    super(message);
    this.name = 'InnerTubeError';
    this.code = code; // 'CORS_OR_NETWORK' | 'RATE_LIMITED' | 'INNERTUBE_ERROR'
    this.status = status;
  }
}

function textFromRuns(obj) {
  if (!obj) return '';
  if (typeof obj.simpleText === 'string') return obj.simpleText;
  if (Array.isArray(obj.runs)) {
    return obj.runs.map((r) => r?.text || '').join('');
  }
  return '';
}

function pickThumbnail(renderer) {
  const thumbs =
    renderer?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails ||
    renderer?.thumbnail?.thumbnails ||
    [];
  if (!Array.isArray(thumbs) || thumbs.length === 0) return '';
  return thumbs[thumbs.length - 1]?.url || thumbs[0]?.url || '';
}

function parseDurationSecs(label) {
  if (!label || typeof label !== 'string') return 0;
  const parts = label.trim().split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function parseResponsiveItem(item) {
  const flexCols = item?.flexColumns || [];
  const titleCol = flexCols[0]?.musicResponsiveListItemFlexColumnRenderer?.text;
  const subCol = flexCols[1]?.musicResponsiveListItemFlexColumnRenderer?.text;
  const title = textFromRuns(titleCol);
  const subText = textFromRuns(subCol);

  const navEndpoint =
    item?.navigationEndpoint ||
    titleCol?.runs?.[0]?.navigationEndpoint ||
    item?.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint;

  const videoId =
    item?.playlistItemData?.videoId ||
    navEndpoint?.watchEndpoint?.videoId ||
    null;
  const browseId = navEndpoint?.browseEndpoint?.browseId || null;
  const pageType =
    navEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs
      ?.browseEndpointContextMusicConfig?.pageType || '';

  const cover = pickThumbnail(item);
  const subParts = subText
    .split('•')
    .map((s) => s.trim())
    .filter(Boolean);

  if (pageType.includes('ARTIST') || browseId?.startsWith('UC')) {
    return {
      kind: 'artist',
      value: {
        id: browseId || title,
        browseId,
        name: title,
        subtitle: subText || 'Artist',
        cover,
      },
    };
  }

  if (pageType.includes('ALBUM') || browseId?.startsWith('MPREb')) {
    return {
      kind: 'album',
      value: {
        id: browseId || title,
        browseId,
        title,
        artist: subParts[1] || subParts[0] || 'Various Artists',
        year: subParts[subParts.length - 1] || '',
        cover,
      },
    };
  }

  if (videoId) {
    const lastPart = subParts[subParts.length - 1] || '';
    const hasDuration = /^\d+:\d{2}(:\d{2})?$/.test(lastPart);
    const duration = hasDuration ? lastPart : '3:30';
    const artist =
      subParts.find((p) => p !== 'Song' && p !== 'Video' && p !== duration) ||
      subParts[0] ||
      'Unknown Artist';

    return {
      kind: 'song',
      value: {
        id: videoId,
        videoId,
        title,
        artist,
        album: subParts.length >= 3 && !hasDuration ? subParts[2] : '',
        cover: cover || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration,
        durationSecs: parseDurationSecs(duration),
      },
    };
  }

  return null;
}

export function parseInnerTubeSearchResponse(json) {
  const songs = [];
  const artists = [];
  const albums = [];
  const seenSongs = new Set();
  const seenArtists = new Set();
  const seenAlbums = new Set();
  let top = null;

  const pushParsed = (parsed) => {
    if (!parsed) return;
    if (parsed.kind === 'song') {
      const key = parsed.value.videoId || parsed.value.id;
      if (key && !seenSongs.has(key)) {
        seenSongs.add(key);
        songs.push(parsed.value);
      }
    } else if (parsed.kind === 'artist') {
      const key = parsed.value.id;
      if (key && !seenArtists.has(key)) {
        seenArtists.add(key);
        artists.push(parsed.value);
      }
    } else if (parsed.kind === 'album') {
      const key = parsed.value.id;
      if (key && !seenAlbums.has(key)) {
        seenAlbums.add(key);
        albums.push(parsed.value);
      }
    }
  };

  const tabs =
    json?.contents?.tabbedSearchResultsRenderer?.tabs || [];
  const sections =
    tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];

  for (const section of sections) {
    const card = section?.musicCardShelfRenderer;
    if (card) {
      const topTitle = textFromRuns(card.title);
      const topSub = textFromRuns(card.subtitle);
      const topNav = card.title?.runs?.[0]?.navigationEndpoint || card.onTap;
      const vid = topNav?.watchEndpoint?.videoId || null;
      const bid = topNav?.browseEndpoint?.browseId || null;
      const cover = pickThumbnail(card);
      if (vid) {
        top = { id: vid, videoId: vid, title: topTitle, artist: topSub, cover };
        pushParsed({
          kind: 'song',
          value: {
            id: vid,
            videoId: vid,
            title: topTitle,
            artist: topSub || 'Unknown Artist',
            cover: cover || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
            duration: '3:30',
            durationSecs: 210,
          },
        });
      } else if (bid) {
        top = { id: bid, browseId: bid, name: topTitle, subtitle: topSub, cover };
      }

      if (Array.isArray(card.contents)) {
        for (const entry of card.contents) {
          if (entry?.musicResponsiveListItemRenderer) {
            pushParsed(parseResponsiveItem(entry.musicResponsiveListItemRenderer));
          }
        }
      }
    }

    const shelf = section?.musicShelfRenderer;
    if (shelf && Array.isArray(shelf.contents)) {
      for (const entry of shelf.contents) {
        if (entry?.musicResponsiveListItemRenderer) {
          pushParsed(parseResponsiveItem(entry.musicResponsiveListItemRenderer));
        }
      }
    }

    const itemSection = section?.itemSectionRenderer;
    if (itemSection && Array.isArray(itemSection.contents)) {
      for (const entry of itemSection.contents) {
        if (entry?.musicResponsiveListItemRenderer) {
          pushParsed(parseResponsiveItem(entry.musicResponsiveListItemRenderer));
        } else if (entry?.musicShelfRenderer && Array.isArray(entry.musicShelfRenderer.contents)) {
          for (const nested of entry.musicShelfRenderer.contents) {
            if (nested?.musicResponsiveListItemRenderer) {
              pushParsed(parseResponsiveItem(nested.musicResponsiveListItemRenderer));
            }
          }
        }
      }
    }
  }

  return { songs, artists, albums, top };
}

function parseTwoRowItem(item) {
  if (!item) return null;
  const title = textFromRuns(item.title);
  const subText = textFromRuns(item.subtitle);
  const navEndpoint =
    item.navigationEndpoint ||
    item.thumbnailOverlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint;
  const videoId = navEndpoint?.watchEndpoint?.videoId || null;
  const browseId = navEndpoint?.browseEndpoint?.browseId || null;
  const pageType =
    navEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs
      ?.browseEndpointContextMusicConfig?.pageType || '';
  const cover = pickThumbnail(item) || (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '');
  const subParts = subText.split('•').map((s) => s.trim()).filter(Boolean);

  if (pageType.includes('ARTIST') || browseId?.startsWith('UC')) {
    return {
      kind: 'artist',
      value: {
        id: browseId || title,
        browseId,
        name: title,
        subtitle: subText || 'Artist',
        cover,
      },
    };
  }

  if (pageType.includes('ALBUM') || browseId?.startsWith('MPREb')) {
    return {
      kind: 'album',
      value: {
        id: browseId || title,
        browseId,
        title,
        artist: subParts[1] || subParts[0] || 'Various Artists',
        year: '',
        cover,
      },
    };
  }

  if (videoId) {
    return {
      kind: 'song',
      value: {
        id: videoId,
        videoId,
        title,
        artist: subParts[0] || 'Unknown Artist',
        album: '',
        cover,
        duration: '3:30',
        durationSecs: 210,
      },
    };
  }

  return null;
}

export function parseInnerTubeBrowseResponse(json) {
  const songs = [];
  const artists = [];
  const albums = [];
  const sections = [];
  const seenSongs = new Set();
  const seenArtists = new Set();
  const seenAlbums = new Set();

  const tabs = json?.contents?.singleColumnBrowseResultsRenderer?.tabs || [];
  const rawSections = tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];

  for (let idx = 0; idx < rawSections.length; idx += 1) {
    const raw = rawSections[idx];
    const shelf = raw?.musicCarouselShelfRenderer || raw?.musicShelfRenderer;
    if (!shelf || !Array.isArray(shelf.contents)) continue;

    const title =
      textFromRuns(shelf.header?.musicCarouselShelfBasicHeaderRenderer?.title) ||
      textFromRuns(shelf.title) ||
      '';
    const sectionItems = [];

    for (const entry of shelf.contents) {
      const parsed = entry?.musicResponsiveListItemRenderer
        ? parseResponsiveItem(entry.musicResponsiveListItemRenderer)
        : entry?.musicTwoRowItemRenderer
        ? parseTwoRowItem(entry.musicTwoRowItemRenderer)
        : null;
      if (!parsed) continue;

      sectionItems.push(parsed.value);
      if (parsed.kind === 'song') {
        const key = parsed.value.videoId || parsed.value.id;
        if (key && !seenSongs.has(key)) {
          seenSongs.add(key);
          songs.push(parsed.value);
        }
      } else if (parsed.kind === 'artist') {
        const key = parsed.value.id;
        if (key && !seenArtists.has(key)) {
          seenArtists.add(key);
          artists.push(parsed.value);
        }
      } else if (parsed.kind === 'album') {
        const key = parsed.value.id;
        if (key && !seenAlbums.has(key)) {
          seenAlbums.add(key);
          albums.push(parsed.value);
        }
      }
    }

    if (sectionItems.length > 0 && title) {
      sections.push({
        id: `browse-${idx}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        title,
        items: sectionItems,
      });
    }
  }

  return { songs, artists, albums, sections };
}

async function postInnerTube(endpoint, payload, options = {}) {
  const baseUrls = Array.isArray(options?.baseUrls) && options.baseUrls.length > 0
    ? options.baseUrls
    : getInnerTubeBaseUrls();
  const apiKey = getInnerTubeApiKey();

  const body = {
    context: {
      client: {
        clientName: 'WEB_REMIX',
        clientVersion: '1.20241120.01.00',
        hl: 'en',
        gl: options?.gl || getInnerTubeRegion(),
      },
    },
    ...payload,
  };

  let lastError = null;
  for (const baseUrl of baseUrls) {
    const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
    const url = apiKey
      ? `${cleanBase}/${endpoint}?key=${encodeURIComponent(apiKey)}&prettyPrint=false`
      : `${cleanBase}/${endpoint}?prettyPrint=false`;

    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: options?.signal,
      });
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      lastError = new InnerTubeError(
        'CORS_OR_NETWORK',
        'Direct browser request to InnerTube was blocked by CORS or network policy.',
        0,
      );
      continue;
    }

    if (res.status === 429) {
      lastError = new InnerTubeError(
        'RATE_LIMITED',
        'InnerTube rate limit reached (HTTP 429). Please wait a moment before searching again.',
        429,
      );
      continue;
    }

    if (!res.ok) {
      lastError = new InnerTubeError(
        'INNERTUBE_ERROR',
        `InnerTube request failed with HTTP ${res.status}`,
        res.status,
      );
      continue;
    }

    const json = await res.json();
    if (json?.error) {
      lastError = new InnerTubeError(
        'INNERTUBE_ERROR',
        json.error.message || 'InnerTube returned an API error.',
        json.error.code || 500,
      );
      continue;
    }

    return json;
  }

  throw (
    lastError ||
    new InnerTubeError('INNERTUBE_ERROR', 'All InnerTube endpoints failed.', 0)
  );
}

export async function browseInnerTube(browseId, options = {}) {
  const trimmed = String(browseId || '').trim();
  if (!trimmed) {
    return { songs: [], artists: [], albums: [], sections: [] };
  }
  const json = await postInnerTube('browse', { browseId: trimmed }, options);
  return parseInnerTubeBrowseResponse(json);
}

export function parseInnerTubeAlbumResponse(json, fallbackId = '') {
  const twoCol = json?.contents?.twoColumnBrowseResultsRenderer;
  const header =
    twoCol?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]?.musicResponsiveHeaderRenderer ||
    json?.header?.musicDetailHeaderRenderer ||
    null;

  const title = textFromRuns(header?.title) || '';
  const artist =
    textFromRuns(header?.straplineTextOne) ||
    textFromRuns(header?.subtitle)?.split('•')?.[0]?.trim() ||
    'Various Artists';
  const subtitle = textFromRuns(header?.subtitle) || '';
  const yearMatch = subtitle.match(/\b(19|20)\d{2}\b/);
  const year = yearMatch ? yearMatch[0] : '';
  const cover = pickThumbnail(header);

  const shelfContents =
    twoCol?.secondaryContents?.sectionListRenderer?.contents?.[0]?.musicShelfRenderer?.contents ||
    json?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]?.musicShelfRenderer?.contents ||
    [];

  const tracks = [];
  for (const entry of shelfContents) {
    const item = entry?.musicResponsiveListItemRenderer;
    if (!item) continue;
    const parsed = parseResponsiveItem(item);
    if (parsed?.kind === 'song') {
      tracks.push({
        ...parsed.value,
        artist:
          parsed.value.artist && parsed.value.artist !== 'Unknown Artist'
            ? parsed.value.artist
            : artist,
        album: parsed.value.album || title,
        cover: cover || parsed.value.cover,
      });
    }
  }

  if (!title && tracks.length === 0) return null;

  return {
    id: fallbackId || title,
    title: title || fallbackId,
    artist,
    year,
    cover: cover || tracks[0]?.cover || '',
    trackCount: tracks.length,
    tracks,
  };
}

export function parseInnerTubeArtistResponse(json, fallbackId = '') {
  const header =
    json?.header?.musicImmersiveHeaderRenderer ||
    json?.header?.musicVisualHeaderRenderer ||
    null;

  const name = textFromRuns(header?.title) || '';
  const heroImage = pickThumbnail(header);
  const subscribers =
    textFromRuns(header?.subscriptionButton?.subscribeButtonRenderer?.subscriberCountText) || null;
  let description = textFromRuns(header?.description) || null;

  const parsed = parseInnerTubeBrowseResponse(json);
  const tabs = json?.contents?.singleColumnBrowseResultsRenderer?.tabs || [];
  const rawSections = tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
  if (!description) {
    for (const s of rawSections) {
      if (s?.musicDescriptionShelfRenderer) {
        description = textFromRuns(s.musicDescriptionShelfRenderer.description) || null;
        if (description) break;
      }
    }
  }

  if (!name && parsed.songs.length === 0 && parsed.albums.length === 0) {
    return null;
  }

  return {
    id: fallbackId || name,
    name: name || fallbackId,
    heroImage: heroImage || parsed.songs[0]?.cover || parsed.albums[0]?.cover || '',
    subscribers,
    topSongs: parsed.songs.map((s) => ({
      ...s,
      artist: s.artist && s.artist !== 'Unknown Artist' ? s.artist : name || s.artist,
    })),
    albums: parsed.albums,
    description,
  };
}

export async function browseAlbumInnerTube(albumId, options = {}) {
  const trimmed = String(albumId || '').trim();
  if (!trimmed) return null;
  const json = await postInnerTube('browse', { browseId: trimmed }, options);
  return parseInnerTubeAlbumResponse(json, trimmed);
}

export async function browseArtistInnerTube(artistId, options = {}) {
  const trimmed = String(artistId || '').trim();
  if (!trimmed) return null;
  const json = await postInnerTube('browse', { browseId: trimmed }, options);
  return parseInnerTubeArtistResponse(json, trimmed);
}

/**
 * Execute an InnerTube `/search` request directly from the browser.
 */
const INNERTUBE_FILTER_PARAMS = {
  songs: 'EgWKAQIIAWoMEAMQBBAJEAoQBRAV',
};

export async function searchInnerTube(query, options = {}) {
  const trimmed = String(query || '').trim();
  if (!trimmed) {
    return { songs: [], artists: [], albums: [], top: null, error: null, errorCode: null };
  }

  const payload = { query: trimmed };
  if (options?.filter && INNERTUBE_FILTER_PARAMS[options.filter]) {
    payload.params = INNERTUBE_FILTER_PARAMS[options.filter];
  }

  const json = await postInnerTube('search', payload, options);
  return {
    ...parseInnerTubeSearchResponse(json),
    error: null,
    errorCode: null,
  };
}
