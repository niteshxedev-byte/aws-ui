/**
 * Browser-side YouTube Music InnerTube client.
 * Requests originate directly from the user's browser — never proxied through AWS.
 */

const DEFAULT_INNERTUBE_BASE = 'https://music.youtube.com/youtubei/v1';

export function getInnerTubeBaseUrl() {
  const envVal =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_INNERTUBE_BASE_URL
      : undefined;
  return (envVal || DEFAULT_INNERTUBE_BASE).replace(/\/+$/, '');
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
  let top = null;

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
        songs.push({
          id: vid,
          videoId: vid,
          title: topTitle,
          artist: topSub || 'Unknown Artist',
          cover: cover || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          duration: '3:30',
          durationSecs: 210,
        });
      } else if (bid) {
        top = { id: bid, browseId: bid, name: topTitle, subtitle: topSub, cover };
      }
    }

    const shelf = section?.musicShelfRenderer;
    if (!shelf || !Array.isArray(shelf.contents)) continue;

    for (const entry of shelf.contents) {
      const item = entry?.musicResponsiveListItemRenderer;
      if (!item) continue;
      const parsed = parseResponsiveItem(item);
      if (!parsed) continue;
      if (parsed.kind === 'song') songs.push(parsed.value);
      else if (parsed.kind === 'artist') artists.push(parsed.value);
      else if (parsed.kind === 'album') albums.push(parsed.value);
    }
  }

  return { songs, artists, albums, top };
}

/**
 * Execute an InnerTube `/search` request directly from the browser.
 */
export async function searchInnerTube(query, options = {}) {
  const trimmed = String(query || '').trim();
  if (!trimmed) {
    return { songs: [], artists: [], albums: [], top: null, error: null, errorCode: null };
  }

  const baseUrl = getInnerTubeBaseUrl();
  const apiKey = getInnerTubeApiKey();
  const url = apiKey
    ? `${baseUrl}/search?key=${encodeURIComponent(apiKey)}&prettyPrint=false`
    : `${baseUrl}/search?prettyPrint=false`;

  const body = {
    context: {
      client: {
        clientName: 'WEB_REMIX',
        clientVersion: '1.20241120.01.00',
        hl: 'en',
        gl: 'US',
      },
    },
    query: trimmed,
  };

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
    throw new InnerTubeError(
      'CORS_OR_NETWORK',
      'Direct browser request to InnerTube was blocked by CORS or network policy.',
      0,
    );
  }

  if (res.status === 429) {
    throw new InnerTubeError(
      'RATE_LIMITED',
      'InnerTube rate limit reached (HTTP 429). Please wait a moment before searching again.',
      429,
    );
  }

  if (!res.ok) {
    throw new InnerTubeError(
      'INNERTUBE_ERROR',
      `InnerTube returned HTTP ${res.status}.`,
      res.status,
    );
  }

  const json = await res.json();
  if (json?.error) {
    throw new InnerTubeError(
      'INNERTUBE_ERROR',
      json.error.message || 'InnerTube returned an API error.',
      json.error.code || 500,
    );
  }

  return {
    ...parseInnerTubeSearchResponse(json),
    error: null,
    errorCode: null,
  };
}
